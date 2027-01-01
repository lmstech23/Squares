import { prisma } from '@/lib/prisma'
import { runCommand } from '@/lib/commands/runCommand'
import { requireOrganizer, requireOwnership, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command, type CommandResult } from '@/lib/commands/types'
import { validateDraftDetails, DRAFT_DETAILS_VERSION, withSectionsOn } from '@/domain/draftDetails'
import { Prisma } from '@prisma/client'
import { lockEventForSeating } from '@/db/capacity'
import { writeEventTicketTypes } from './_shared/eventTicketTypesWrite'

/**
 * The Sections & VIP step, after the draft has become an event -
 * M1a slice B (addendum 3.3 as limited by 12.4 and 12.5, 12.52 ruling 3).
 *
 * WHY IT EXISTS. Before slice B, `convertDraft` was the only writer of
 * `daali_event_sections` in the whole repository: sections could be edited on a
 * draft and never again afterwards. Conversion happens at the first complete
 * save, so an organizer who had typed a name, a date and a zone could no longer
 * change their sections at all.
 *
 * WHOLE-LIST REPLACE, and that needs saying out loud:
 *
 *   IN M1a SECTIONS ARE INFORMATION ONLY (D-1, 12.5: "Online reservations
 *   unavailable."). Nothing references a section row - there are no
 *   reservations, no money and no guest holding one - so replacing the list is
 *   exactly what editing the step means, and it keeps ONE validator and ONE
 *   ordering rule for the draft and the event alike.
 *
 *   *** REASSESS THIS BEFORE PAID SECTION RESERVATIONS (12.52, ruling 3). ***
 *   The day a guest can reserve an 8-person section, a replace would delete the
 *   row their reservation points at. That milestone needs per-row edits with
 *   their own rules, not this command with a wider type.
 *
 * VALIDATED BY THE DRAFT'S OWN VALIDATOR. `validateDraftDetails` holds the
 * approved section rules and bounds, and its field paths
 * (`details.sections[0].guestCount`) are the vocabulary the editor already
 * shows errors against - so a section edited before conversion and after it
 * behaves, and reports, identically.
 *
 * VALIDATE BEFORE THE FIRST WRITE, AND THROW AFTER IT. `runCommand` resolves
 * its transaction on a RETURNED failure (open engineering item 1), so a return
 * after the delete would commit the deletion. Every refusal below happens
 * before anything is written; the one post-write check throws.
 */

export type ReplaceEventSectionsInput = {
  eventId: string
  /** Unvalidated: the organizer's list, exactly as the route received it. */
  sections: unknown
  /** The step's VIP packages, unvalidated, replaced together with the sections. */
  vipPackages?: unknown
  /**
   * The Tickets step's ticket types (3.2; §12.127), unvalidated. Absent means
   * "leave them alone"; an empty list removes them. Saved in the same
   * transaction as the sections, wherever `writeEventTicketTypes` keeps them.
   */
  ticketTypes?: unknown
  /**
   * "Sections & VIP" chosen (Jan 1), kept on the event's own draft row so a
   * step with nothing in it yet is still there the next time the host edits.
   * Absent: left as it is.
   */
  sectionsOn?: boolean
}

export type ReplaceEventSectionsResult = {
  eventId: string
  sections: number
}

/** Thrown so the transaction rolls back; converted to a result by the catch. */
class ReplaceRollback extends Error {
  result: CommandResult<ReplaceEventSectionsResult>

  // No constructor parameter property: the test runner strips types rather
  // than compiling them, and a parameter property is a syntax error there.
  constructor(result: CommandResult<ReplaceEventSectionsResult>) {
    super('replaceEventSections: rolling back')
    this.name = 'ReplaceRollback'
    this.result = result
  }
}

export const replaceEventSections: Command<ReplaceEventSectionsInput, ReplaceEventSectionsResult> =
  async (input, ctx) => {
    const refused = refuseUnlessAiAllowed<ReplaceEventSectionsResult>('replaceEventSections', ctx.actor)
    if (refused) return refused
    const denied = requireOrganizer<ReplaceEventSectionsResult>(ctx.actor)
    if (denied) return denied

    // The draft's own rules, before a row is touched. `details` is the wrapper
    // the validator expects; the field paths it reports are the editor's.
    const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, {
      sections: input.sections,
      vipPackages: input.vipPackages ?? [],
      ticketTypes: input.ticketTypes ?? [],
    })
    if (!checked.ok) {
      return fail('VALIDATION_FAILED', 'Check the highlighted fields.', checked.errors)
    }
    const sections = checked.details?.sections ?? []
    const vipPackages = checked.details?.vipPackages ?? []
    const ticketTypes = checked.details?.ticketTypes ?? []

    const event = await prisma.daaliEvent.findUnique({
      where: { id: input.eventId },
      select: { id: true, organizerUserId: true, status: true },
    })
    if (!event) return fail('NOT_FOUND', 'That event no longer exists.')

    const notYours = requireOwnership<ReplaceEventSectionsResult>(ctx.actor, event)
    if (notYours) return notYours
    // T1: a cancelled event is final.
    if (event.status === 'CANCELLED') return fail('EVENT_CANCELLED', 'This event is cancelled. It can no longer be edited.')

    try {
      return await runCommand({
        name: 'replaceEventSections',
        input,
        ctx,
        eventId: event.id,
        execute: async (tx) => {
          /**
           * LOCK THE EVENT ROW FIRST, with the same helper every other writer
           * uses. Not for seats - sections hold none in M1a - but because a
           * delete-then-insert pair run twice concurrently can INTERLEAVE under
           * READ COMMITTED: the second delete re-evaluates its predicate after
           * the first commits and does not see the rows that first transaction
           * inserted, so the table ends up holding both lists. One lock per
           * event, taken first, is the project's existing answer to that.
           */
          const locked = await lockEventForSeating(tx, event.id)
          if (!locked) {
            // Deleted between the read above and this lock. Nothing has been
            // written yet, so returning is safe here.
            return fail<ReplaceEventSectionsResult>('NOT_FOUND', 'That event no longer exists.')
          }

          // THE WHOLE STEP IN ONE TRANSACTION: sections and VIP packages are
          // replaced together, so a failure leaves both as they were.
          await tx.daaliEventVipPackage.deleteMany({ where: { eventId: event.id } })
          if (vipPackages.length) {
            await tx.daaliEventVipPackage.createMany({
              data: vipPackages.map((v, i) => ({
                eventId: event.id,
                name: v.name,
                description: v.description,
                priceCents: v.priceCents,
                quantity: v.quantity,
                sortOrder: v.sortOrder ?? i,
              })),
            })
          }
          await tx.daaliEventSection.deleteMany({ where: { eventId: event.id } })

          if (sections.length) {
            const created = await tx.daaliEventSection.createMany({
              data: sections.map((s, i) => ({
                eventId: event.id,
                name: s.name,
                guestCount: s.guestCount,
                priceCents: s.priceCents,
                quantity: s.quantity,
                sortOrder: s.sortOrder ?? i,
              })),
            })

            // THROWN, NOT RETURNED: the delete has already happened, and a
            // returned failure would commit it, leaving the organizer's
            // sections gone (open engineering item 1).
            if (created.count !== sections.length) {
              throw new ReplaceRollback(
                fail<ReplaceEventSectionsResult>(
                  'INTERNAL',
                  'Those sections could not be saved. Nothing was changed.',
                ),
              )
            }
          }

          if (input.ticketTypes !== undefined) {
            await writeEventTicketTypes(tx, event.id, ticketTypes)
          }

          if (typeof input.sectionsOn === 'boolean') {
            const own = await tx.daaliEventDraft.findUnique({ where: { eventId: event.id }, select: { id: true, details: true } })
            if (own) {
              const details = withSectionsOn(own.details, input.sectionsOn)
              await tx.daaliEventDraft.update({
                where: { id: own.id },
                data: { details: details === null ? Prisma.DbNull : (details as Prisma.InputJsonValue), detailsVersion: DRAFT_DETAILS_VERSION },
              })
            }
          }

          return ok({ eventId: event.id, sections: sections.length })
        },
      })
    } catch (e) {
      if (e instanceof ReplaceRollback) return e.result
      throw e
    }
  }
