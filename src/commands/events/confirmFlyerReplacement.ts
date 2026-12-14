import { Prisma } from '@prisma/client'
import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { lockDraft, mayAccess, isExpired } from '@/db/eventDrafts'
import { parseFieldOrigins, type ReadingValues } from '@/domain/flyer/provenance'
import { planCleanSlate, type ReplacementChoice } from '@/domain/flyer/replacement'
import { isKnownZone } from '@/domain/timezoneChoices'
import { DRAFT_DETAILS_VERSION } from '@/domain/draftDetails'
import { loadedFromDraft, loadedFromEvent } from '@/lib/events/loadDraft'
import { eventCurrentValues, eventReplacementRefusal, lockEventForFlyer } from '@/db/eventFlyerTarget'
import { writeEventValues } from './_shared/eventFlyerWrite'
import type { LoadedEvent } from '@/lib/events/editorFields'
import { applyAdmissionToDraft, applyDetectedToDraft, currentValues, writeValues } from './attachFlyer'
import { NO_ADMISSION, admissionTicketTypes, type DetectedAdmission } from '@/domain/flyer/admissionDetection'
import { readEventTicketTypes } from '@/db/ticketTypes'
import { writeEventTicketTypes } from './_shared/eventTicketTypesWrite'
import type { DetectedSectionsAndVip } from '@/domain/flyer/sectionDetection'

const NOTHING_DETECTED: DetectedSectionsAndVip = { on: false, sections: [], vipPackages: [] }

/**
 * The organizer's answer to "Upload new flyer" - "Overwrite existing
 * details?" (§12.125, superseding §12.108 and §12.109 here).
 *
 * ONLY AN ANSWER COMES HERE. Closing the prompt without answering, and a
 * reading that failed or was refused by a limit, send nothing, so the draft
 * and its cover stay exactly as they were. The reading has still been counted
 * - that happened before the question was asked (§12.72, unchanged).
 *
 * THE COVER AND THE DETAILS ARE ONE WRITE (§12.108 item 6, H-021). They go into
 * the same UPDATE statement, inside the draft's row lock, so no reader can ever
 * see one event's flyer beside another event's information.
 *
 * WHAT IS KEPT AND WHAT IS REPLACED IS DECIDED HERE, from the draft as stored,
 * not by the browser. The browser sends back only the reading the server gave
 * it a moment earlier, and the organizer's answer.
 *
 *   REPLACE   Yes - the clean slate (§12.108 item 3, kept by §12.125): every
 *             readable field takes the new flyer's value or is emptied;
 *             description, capacity and Sections & VIP rows are removed;
 *             origins are rebuilt from the new flyer alone; the zone is the
 *             new flyer's (else the one held, now AUTO). Page style is
 *             untouched.
 *   KEEP      No - the flyer picture changes and nothing else: no field, no
 *             origin, no zone, no section and no VIP package is touched.
 */

export type ConfirmFlyerReplacementInput = {
  draftId: string
  anonTokenHash?: string | null
  /** The held flyer, re-checked from its stored bytes by the route. */
  flyer: { flyerId: string; storagePath: string; publicPath: string; width: number; height: number }
  choice: ReplacementChoice
  /** The held reading's values, shape-checked by `readingValuesFrom`. */
  values: ReadingValues
  /** The zone the new flyer gave, or null. Anything not a known zone is ignored. */
  zone: string | null
  /** Sections & VIP the new flyer indicated (§12.118-§12.120); checked by the route. */
  detected?: DetectedSectionsAndVip
  /** Tickets as the new flyer stated it (§12.124 T2); checked by the route. */
  admission?: DetectedAdmission
}

export type ConfirmFlyerReplacementResult = {
  draftId: string
  coverImageUrl: string
  /** The draft as it now stands, for the editor to show. */
  loaded: LoadedEvent
}

export const confirmFlyerReplacement: Command<
  ConfirmFlyerReplacementInput,
  ConfirmFlyerReplacementResult
> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<ConfirmFlyerReplacementResult>('events.confirmFlyerReplacement', ctx.actor)
  if (refused) return refused
  return runCommand({
    name: 'events.confirmFlyerReplacement',
    input,
    ctx,
    execute: async (tx) => {
      const now = ctx.now ?? new Date()
      const userId = effectiveUserId(ctx.actor)

      const draft = await lockDraft(tx, input.draftId)
      if (!draft) return fail('NOT_FOUND', 'That draft no longer exists.')
      if (!mayAccess(draft, { userId, tokenHash: input.anonTokenHash ?? null })) {
        return fail('NOT_FOUND', 'That draft no longer exists.')
      }
      if (isExpired(draft, now)) return fail('NOT_FOUND', 'That draft has expired.')
      if (draft.eventId) return confirmOnEvent(tx, draft.eventId, draft.id, userId, input)

      const reread = async () => {
        const row = await tx.daaliEventDraft.findUniqueOrThrow({ where: { id: draft.id } })
        return ok({
          draftId: draft.id,
          coverImageUrl: row.coverImageUrl ?? input.flyer.publicPath,
          loaded: loadedFromDraft(row),
        })
      }

      // ALREADY APPLIED - a repeated click or a retried request. Nothing twice.
      if (draft.coverFlyerId === input.flyer.flyerId) return reread()

      // A flyer that is any other draft's or any event's cover is not this
      // organizer's to take.
      if (await flyerUsedElsewhere(tx, input.flyer.flyerId, { draftId: draft.id })) {
        return fail('NOT_FOUND', 'That flyer is no longer available.')
      }

      const cover = {
        coverFlyerId: input.flyer.flyerId,
        coverStoragePath: input.flyer.storagePath,
        coverImageUrl: input.flyer.publicPath,
        coverImageWidth: input.flyer.width,
        coverImageHeight: input.flyer.height,
        coverSource: 'FLYER' as const,
      }
      const newZone = input.zone && isKnownZone(input.zone) ? input.zone : null
      const current = currentValues(draft)

      if (input.choice === 'REPLACE') {
        const slate = planCleanSlate(current, input.values)
        await writeValues(
          tx,
          // Written as if the draft had no details document: the clean slate
          // keeps no section, and only a date-only start creates one again.
          { id: draft.id, timezone: draft.timezone, details: null },
          slate.values,
          slate.origins,
          now,
          newZone ?? draft.timezone,
          {
            ...cover,
            description: null,
            capacity: null,
            details: Prisma.DbNull,
            detailsVersion: DRAFT_DETAILS_VERSION,
          },
        )
        // The clean slate's Sections & VIP is the new flyer's, and so is its
        // Tickets step (§12.124 T2): on only if the new flyer mentions it.
        await applyDetectedToDraft(tx, draft.id, input.detected ?? NOTHING_DETECTED, 'replace')
        await applyAdmissionToDraft(tx, draft.id, input.admission ?? NO_ADMISSION, 'replace')
        return reread()
      }

      // KEEP (No): the picture changes; the details are kept as they are.
      await tx.daaliEventDraft.update({ where: { id: draft.id }, data: { ...cover, lastSavedAt: now } })
      return reread()
    },
  })
}

type Tx = Parameters<Parameters<typeof runCommand>[0]['execute']>[0]

async function flyerUsedElsewhere(
  tx: Tx,
  flyerId: string,
  self: { draftId?: string; eventId?: string },
): Promise<boolean> {
  const draft = await tx.daaliEventDraft.findFirst({
    where: { coverFlyerId: flyerId, ...(self.draftId ? { NOT: { id: self.draftId } } : {}) },
    select: { id: true },
  })
  if (draft) return true
  const event = await tx.daaliEvent.findFirst({
    where: { coverFlyerId: flyerId, ...(self.eventId ? { NOT: { id: self.eventId } } : {}) },
    select: { id: true },
  })
  return Boolean(event)
}

/**
 * The same confirmation, on a signed-in organizer's UNPUBLISHED event
 * (§12.111 R8, §12.116 ruling 4, §12.120). The rules are the draft's: cover and
 * details in one statement, Yes is the clean slate, No changes the picture
 * only (§12.125). See `writeEventValues` for the three columns an event
 * cannot leave blank.
 */
async function confirmOnEvent(
  tx: Tx,
  eventId: string,
  draftId: string,
  userId: string | null,
  input: ConfirmFlyerReplacementInput,
) {
  const event = await lockEventForFlyer(tx, eventId)
  const refused = eventReplacementRefusal<ConfirmFlyerReplacementResult>(event, userId)
  if (refused) return refused
  const e = event!

  const reread = async () => {
    const row = await tx.daaliEvent.findUniqueOrThrow({ where: { id: e.id } })
    const own = await tx.daaliEventDraft.findUniqueOrThrow({ where: { id: draftId }, select: { details: true } })
    const sections = await tx.daaliEventSection.findMany({
      where: { eventId: e.id },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: { name: true, guestCount: true, priceCents: true, quantity: true, sortOrder: true },
    })
    const vipPackages = await tx.daaliEventVipPackage.findMany({
      where: { eventId: e.id },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: { name: true, description: true, priceCents: true, quantity: true, sortOrder: true },
    })
    return ok<ConfirmFlyerReplacementResult>({
      draftId,
      coverImageUrl: row.coverImageUrl ?? input.flyer.publicPath,
      // An event has no column for "step on with nothing in it"; the flag
      // rides in this answer so the editor shows the step for this session.
      loaded: {
        ...loadedFromEvent(row, sections, vipPackages, own.details, await readEventTicketTypes(e.id, own.details, tx)),
        sectionsOn: (input.choice === 'REPLACE' && (input.detected?.on ?? false)) || undefined,
      },
    })
  }

  if (e.coverFlyerId === input.flyer.flyerId) return reread()
  if (await flyerUsedElsewhere(tx, input.flyer.flyerId, { draftId, eventId: e.id })) {
    return fail<ConfirmFlyerReplacementResult>('NOT_FOUND', 'That flyer is no longer available.')
  }

  const cover = {
    coverFlyerId: input.flyer.flyerId,
    coverStoragePath: input.flyer.storagePath,
    coverImageUrl: input.flyer.publicPath,
    coverImageWidth: input.flyer.width,
    coverImageHeight: input.flyer.height,
    coverSource: 'FLYER' as const,
  }
  const newZone = input.zone && isKnownZone(input.zone) ? input.zone : null
  const previous = parseFieldOrigins(e.fieldOrigins)
  const current = eventCurrentValues(e)

  if (input.choice === 'REPLACE') {
    const slate = planCleanSlate(current, input.values)
    // THE CLEAN SLATE ON AN EVENT: sections are rows, so they go with the
    // other previous event information (§12.108 item 3).
    await tx.daaliEventSection.deleteMany({ where: { eventId: e.id } })
    await tx.daaliEventVipPackage.deleteMany({ where: { eventId: e.id } })
    await createDetectedRows(tx, e.id, input.detected ?? NOTHING_DETECTED)
    await writeEventValues(tx, e, slate.values, slate.origins, previous, newZone, {
      ...cover,
      description: null,
      capacity: null,
    })
    // The event's Tickets step lives on its own draft row (§12.124 T2); its
    // ticket types are the new flyer's printed prices, kept where
    // `writeEventTicketTypes` keeps them (§12.127).
    await applyAdmissionToDraft(tx, draftId, input.admission ?? NO_ADMISSION, 'replace')
    await writeEventTicketTypes(tx, e.id, admissionTicketTypes(input.admission ?? NO_ADMISSION))
    return reread()
  }

  // KEEP (No): the picture changes; the details are kept as they are.
  await tx.daaliEvent.update({ where: { id: e.id }, data: cover })
  return reread()
}

/** The new flyer's detected entries as an event's rows. Blanks stay null. */
async function createDetectedRows(tx: Tx, eventId: string, detected: DetectedSectionsAndVip) {
  if (detected.sections.length) {
    await tx.daaliEventSection.createMany({
      data: detected.sections.map((s, i) => ({
        eventId, name: s.name, guestCount: s.guestCount, priceCents: s.priceCents,
        quantity: s.quantity, sortOrder: s.sortOrder ?? i,
      })),
    })
  }
  if (detected.vipPackages.length) {
    await tx.daaliEventVipPackage.createMany({
      data: detected.vipPackages.map((v, i) => ({
        eventId, name: v.name, description: v.description, priceCents: v.priceCents,
        quantity: v.quantity, sortOrder: v.sortOrder ?? i,
      })),
    })
  }
}
