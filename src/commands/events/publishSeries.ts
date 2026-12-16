import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { runCommand, isUniqueViolation } from '@/lib/commands/runCommand'
import { effectiveUserId, requireOrganizer, requireOwnership, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command, type CommandResult } from '@/lib/commands/types'
import { canTransition } from '@/domain/eventStatus'
import { validateForPublish } from '@/domain/eventValidation'
import { candidateSlug } from '@/domain/slug'
import { checkVanityPath } from '@/domain/vanity'
import { PUBLISH_ROWS, publishRows } from '@/domain/publishReadiness'
import { storedPublishFacts } from '@/db/publishFacts'
import {
  DRAFT_DETAILS_VERSION, repeatFrom, ruleFromRepeat, validateDraftDetails, type DraftDetails,
} from '@/domain/draftDetails'
import { planSeries, shortDay, type SeriesRow } from '@/domain/seriesDates'

/**
 * PUBLISH A REPEATING EVENT (R1; §12.153-§12.155, §12.183, §12.187;
 * R1-SCOPE 3.2). The publish route calls this INSTEAD OF publishEvent when the
 * event's draft holds a repeat choice; publishEvent itself is untouched, so
 * every single event publishes exactly as before.
 *
 * ONE TRANSACTION, ALL OR NOTHING:
 *   1. every check publishEvent makes (owner, status, the publish checklist,
 *      the address's shape) - before the transaction;
 *   2. the dates RECOMPUTED ON THE SERVER from the stored rule with the same
 *      planSeries the preview uses - never taken from the browser: 2 to 12
 *      dates including the original, no unanswered clock-change date, end not
 *      equal to start, no overlap. "Ends on a date" is held to 12 HERE (the
 *      database holds "after N dates" to 2..12 itself);
 *   3. claim the host's address for the FIRST date (temporary until R2,
 *      §12.187 answer 1: the other dates use their own Daali links);
 *   4. the series record, with the actor stamp (§12.189);
 *   5. publish the first date - the host's own event;
 *   6. each further date as its own published event, with its own link, its
 *      own start and end, and what "Copy a past event" (§2.4) carries; NOT the
 *      early bird end date (§2.4), guests, RSVPs, sales or command records.
 *
 * NEVER FOR AI: "Publish, close or cancel anything | Never | Organizer action
 * only" (Product Flow Spec); "AI never publishes" (flyer handoff §5 rule 8).
 *
 * THREE-PART REVIEW (§12.174):
 *   - Authorization: signed-in organizer, owner of the event - publishEvent's
 *     checks - before the transaction opens.
 *   - Idempotency: (a) a first date already published as a series answers with
 *     the same series again; (b) the database allows each date once per series
 *     (unique seriesId + occurrenceDate); (c) the address claim and the one-
 *     active-address rule turn a double click into one publish - publishEvent's
 *     collision handling, COPIED here so publishEvent stays byte-identical.
 *     Any failure throws, so nothing is claimed, no series exists, no date is
 *     published (runCommand commits when a command RETURNS a failure).
 *   - Actor attribution: the actor is checked (human; the owner) and stamped
 *     on the series row (actorKind, actorUserId). The command execution record
 *     carries no actor - it has no actor column and runCommand does not save
 *     it (R1-SCOPE 3.5).
 */

export type PublishSeriesInput = { eventId: string; displayPath: string }
export type PublishSeriesResult = {
  eventId: string
  slug: string
  vanityPath: string
  publishedAt: string
  seriesId: string
  /** Every date, the first included, in order. */
  dates: { eventId: string; slug: string; date: string }[]
}

/** Thrown inside `execute` to roll back with a result (see publishEvent's note). */
class SeriesRollback extends Error {
  result: CommandResult<PublishSeriesResult>
  constructor(result: CommandResult<PublishSeriesResult>) {
    super('publishSeries: rolling back')
    this.name = 'SeriesRollback'
    this.result = result
  }
}

/** The address claim collided; the answer is read after the rollback. */
class SeriesClaimCollision extends Error {
  kind: 'PATH_TAKEN' | 'EVENT_RACE'
  constructor(kind: 'PATH_TAKEN' | 'EVENT_RACE') {
    super('publishSeries: claim collision (' + kind + ')')
    this.name = 'SeriesClaimCollision'
    this.kind = kind
  }
}

/** Which unique index fired - the same two publishEvent tells apart. */
function uniqueIndexKind(e: unknown): 'PATH_TAKEN' | 'EVENT_RACE' | 'UNKNOWN' {
  const meta = (e as { meta?: { target?: unknown } }).meta
  const target = Array.isArray(meta?.target) ? meta.target.join(',') : String(meta?.target ?? '')
  const text = `${target} ${String((e as { message?: unknown }).message ?? '')}`
  if (/pathKey|daali_vanity_paths_pathKey_key/.test(text)) return 'PATH_TAKEN'
  if (/daaliEventId|daali_vanity_paths_active_event/.test(text)) return 'EVENT_RACE'
  return 'UNKNOWN'
}

/** What an already-published series answers with. Null when the event is not one. */
async function existingSeries(eventId: string): Promise<PublishSeriesResult | null> {
  const event = await prisma.daaliEvent.findUnique({
    where: { id: eventId },
    select: { id: true, slug: true, status: true, publishedAt: true, seriesId: true },
  })
  if (!event?.seriesId || !event.slug || !event.publishedAt) return null
  const [dates, address] = await Promise.all([
    prisma.daaliEvent.findMany({
      where: { seriesId: event.seriesId },
      select: { id: true, slug: true, occurrenceDate: true },
      orderBy: { occurrenceDate: 'asc' },
    }),
    prisma.daaliVanityPath.findFirst({ where: { daaliEventId: event.id, status: 'ACTIVE' }, select: { displayPath: true, pathKey: true } }),
  ])
  return {
    eventId: event.id,
    slug: event.slug,
    vanityPath: address?.displayPath ?? '',
    publishedAt: event.publishedAt.toISOString(),
    seriesId: event.seriesId,
    dates: dates.map((d) => ({ eventId: d.id, slug: d.slug ?? '', date: d.occurrenceDate!.toISOString().slice(0, 10) })),
  }
}

/** After a rolled-back claim collision: whose address is it? (publishEvent's rule, for a series.) */
async function resolveClaimCollision(
  eventId: string,
  requested: { pathKey: string; displayPath: string },
  kind: 'PATH_TAKEN' | 'EVENT_RACE',
): Promise<CommandResult<PublishSeriesResult>> {
  const done = await existingSeries(eventId)
  if (done) {
    const mine = await prisma.daaliVanityPath.findFirst({ where: { daaliEventId: eventId, status: 'ACTIVE' }, select: { pathKey: true, displayPath: true } })
    if (mine?.pathKey === requested.pathKey) return ok(done)
    return fail<PublishSeriesResult>('CONFLICT', `This event is already published at ${mine?.displayPath ?? ''}. Changing the address is not available yet.`,
      [{ field: 'displayPath', message: 'This event already has a different address.' }])
  }
  const holder = await prisma.daaliVanityPath.findUnique({ where: { pathKey: requested.pathKey }, select: { daaliEventId: true } })
  if (holder && holder.daaliEventId !== eventId) {
    return fail<PublishSeriesResult>('VANITY_PATH_TAKEN', 'That address is already taken. Try another.',
      [{ field: 'displayPath', message: 'That address is already taken. Try another.' }])
  }
  return fail<PublishSeriesResult>('CONFLICT', kind === 'EVENT_RACE'
    ? 'This event is already being published. Try again in a moment.'
    : 'That address could not be claimed just now. Try again.')
}

/** "YYYY-MM-DD" and "HH:MM" of an instant, in a time zone. */
function localParts(at: Date, timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(at)
  const get = (t: string) => parts.find((p) => p.type === t)!.value
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour') === '24' ? '00' : get('hour')}:${get('minute')}` }
}

const asDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)

/** A slug no event holds yet. The unique index stays the backstop (a collision rolls everything back). */
async function freeSlug(tx: Prisma.TransactionClient, title: string): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const s = candidateSlug(title)
    if (!(await tx.daaliEvent.findUnique({ where: { slug: s }, select: { id: true } }))) return s
  }
  throw new SeriesRollback(fail<PublishSeriesResult>('CONFLICT', 'Could not assign a unique link. Try again.'))
}

/** A further date's details document: the first date's, without the repeat, and with early bird off (§2.4). */
function detailsForCopy(details: unknown): DraftDetails | null {
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, details)
  if (!checked.ok || !checked.details) return null
  const next: DraftDetails = { ...checked.details }
  delete next.repeat
  if (next.ticketTypes) {
    next.ticketTypes = next.ticketTypes.map((t) => ({ ...t, earlyBird: false, earlyBirdPriceCents: null, earlyBirdEndsOn: null }))
  }
  return next
}

export const publishSeries: Command<PublishSeriesInput, PublishSeriesResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<PublishSeriesResult>('events.publishSeries', ctx.actor)
  if (refused) return refused
  const denied = requireOrganizer<PublishSeriesResult>(ctx.actor)
  if (denied) return denied

  const checked = checkVanityPath(input.displayPath ?? '')
  if (!checked.ok) {
    return fail<PublishSeriesResult>(checked.reason, checked.message, [{ field: 'displayPath', message: checked.message }])
  }

  const event = await prisma.daaliEvent.findUnique({
    where: { id: input.eventId },
    select: {
      id: true, organizerUserId: true, status: true, slug: true, publishedAt: true, title: true,
      startsAt: true, endsAt: true, timezone: true, seriesId: true,
    },
  })
  if (!event) return fail('NOT_FOUND', 'That event no longer exists.')
  const notYours = requireOwnership<PublishSeriesResult>(ctx.actor, event)
  if (notYours) return notYours

  // (a) Already published as a series: the same answer, if the same address.
  if (event.status === 'PUBLISHED' && event.seriesId) {
    const done = await existingSeries(event.id)
    const mine = await prisma.daaliVanityPath.findFirst({ where: { daaliEventId: event.id, status: 'ACTIVE' }, select: { pathKey: true, displayPath: true } })
    if (done && mine?.pathKey === checked.pathKey) return ok(done)
    return fail<PublishSeriesResult>('CONFLICT', `This event is already published at ${mine?.displayPath ?? ''}. Changing the address is not available yet.`,
      [{ field: 'displayPath', message: 'This event already has a different address.' }])
  }
  if (event.status === 'PUBLISHED') {
    return fail('CONFLICT', 'This event is already published as a single event.')
  }
  if (!canTransition(event.status, 'PUBLISHED')) {
    return fail('ILLEGAL_TRANSITION', `A ${event.status.toLowerCase()} event cannot be published.`)
  }
  const errors = validateForPublish(event)
  if (errors.length) return fail('VALIDATION_FAILED', 'This event is not ready to go live.', errors)
  const facts = await storedPublishFacts(event.id)
  const unfinished = facts ? publishRows(facts).filter((r) => r !== 'details') : []
  if (unfinished.length) {
    return fail('VALIDATION_FAILED', 'This event is not ready to go live.', unfinished.map((r) => ({ field: r, message: PUBLISH_ROWS[r].sub })))
  }

  // The rule, recomputed here from what is stored.
  const draft = await prisma.daaliEventDraft.findUnique({ where: { eventId: event.id }, select: { id: true, source: true, details: true } })
  const repeat = draft ? repeatFrom(draft.details) : null
  if (!draft || !repeat) return fail('VALIDATION_FAILED', 'This event does not repeat.', [{ field: 'repeat', message: 'This event does not repeat.' }])
  const rule = ruleFromRepeat(repeat, event.timezone)
  const plan = planSeries(rule)
  if (plan.errors.length) return fail('VALIDATION_FAILED', 'Check the dates on Verify Details.', plan.errors)
  if (plan.unresolved > 0) {
    const n = plan.unresolved
    return fail('VALIDATION_FAILED', `${n} ${n === 1 ? 'date needs' : 'dates need'} a time. Fix it on Verify Details.`,
      plan.created.filter((r) => r.flags.some((f) => !f.resolved)).map((r) => ({ field: `repeat.times.${r.date}`, message: `${shortDay(r.date)} needs a time.` })))
  }
  // Belt and braces: the database holds "after N dates" to 2..12; "ends on a
  // date" is held to 12 by planSeries, and checked again here.
  if (plan.created.length < 2 || plan.created.length > 12) {
    return fail('VALIDATION_FAILED', 'A repeating event has 2 to 12 dates.', [{ field: 'repeat.count', message: 'A repeating event has 2 to 12 dates.' }])
  }

  // The rule must describe THIS event: its date and times as the host typed them.
  const first = plan.created[0]
  const local = localParts(event.startsAt, event.timezone)
  const firstFlagged = first.flags.length > 0
  const endMatches = (rule.endTime === null) === (event.endsAt === null)
    && (first.endsAt === null || event.endsAt === null || first.endsAt.getTime() === event.endsAt.getTime() || firstFlagged)
  if (first.date !== repeat.firstDate || local.date !== repeat.firstDate
    || (!firstFlagged && first.startsAt!.getTime() !== event.startsAt.getTime()) || !endMatches) {
    return fail('CONFLICT', 'The date or time changed after the repeat was chosen. Check the dates on Verify Details.',
      [{ field: 'repeat', message: 'Check the dates on Verify Details.' }])
  }

  const publishedAt = ctx.now ?? new Date()
  const ownerUserId = event.organizerUserId
  const actorUserId = effectiveUserId(ctx.actor) ?? ownerUserId

  try {
    return await runCommand({
      name: 'events.publishSeries',
      input,
      ctx,
      eventId: event.id,
      execute: async (tx) => {
        // 3. The address, for the first date. An INSERT, decided by the unique index.
        try {
          await tx.daaliVanityPath.create({
            data: { pathKey: checked.pathKey, displayPath: checked.displayPath, ownerUserId, daaliEventId: event.id, status: 'ACTIVE' },
          })
        } catch (e) {
          if (!isUniqueViolation(e)) throw e
          const kind = uniqueIndexKind(e)
          if (kind === 'UNKNOWN') throw e
          throw new SeriesClaimCollision(kind)
        }

        // 4. The series - the rule, with the actor stamp.
        const series = await tx.daaliEventSeries.create({
          data: {
            ownerUserId,
            frequency: rule.frequency,
            monthWeek: rule.monthWeek,
            firstDate: asDate(rule.firstDate),
            startTime: rule.startTime,
            endTime: rule.endTime,
            timezone: rule.timezone,
            ending: rule.ending!,
            endingCount: rule.ending === 'AFTER_COUNT' ? rule.count : null,
            endingDate: rule.ending === 'ON_DATE' ? asDate(rule.until!) : null,
            skippedDates: rule.skipped.map(asDate),
            timeChoices: Object.keys(rule.times).length ? (rule.times as Prisma.InputJsonValue) : Prisma.DbNull,
            actorKind: ctx.actor.kind,
            actorUserId,
          },
          select: { id: true },
        })

        // 5. The first date: the host's own event.
        const firstSlug = event.slug ?? (await freeSlug(tx, event.title))
        await tx.daaliEvent.update({
          where: { id: event.id },
          data: {
            slug: firstSlug, status: 'PUBLISHED', publishedAt,
            seriesId: series.id, occurrenceDate: asDate(first.date),
            startsAt: first.startsAt!, endsAt: first.endsAt,
          },
        })

        // 6. Each further date, from the first date's own rows.
        const src = await tx.daaliEvent.findUniqueOrThrow({ where: { id: event.id } })
        const [sections, vips, ticketTypes, ticketSetting, pageLook] = await Promise.all([
          tx.daaliEventSection.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: 'asc' } }),
          tx.daaliEventVipPackage.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: 'asc' } }),
          tx.daaliEventTicketType.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: 'asc' } }),
          tx.daaliTicketSetting.findUnique({ where: { draftId: draft.id } }),
          tx.daaliPageLookChoice.findUnique({ where: { draftId: draft.id } }),
        ])
        const copyDetails = detailsForCopy(draft.details)
        const dates: PublishSeriesResult['dates'] = [{ eventId: event.id, slug: firstSlug, date: first.date }]

        for (const row of plan.created.slice(1) as SeriesRow[]) {
          const slug = await freeSlug(tx, src.title)
          const created = await tx.daaliEvent.create({
            data: {
              organizerUserId: ownerUserId,
              title: src.title,
              slug,
              description: src.description,
              startsAt: row.startsAt!,
              endsAt: row.endsAt,
              timezone: src.timezone,
              timezoneSource: src.timezoneSource,
              venueName: src.venueName,
              venueAddress: src.venueAddress,
              capacity: src.capacity,
              status: 'PUBLISHED',
              publishedAt,
              // The same flyer, by its one permanent address (/f/<id>): public
              // once the first date is published, and still after it is
              // cancelled. No copy, no new address; coverFlyerId stays on the
              // first date, where the address belongs.
              coverImageUrl: src.coverImageUrl,
              coverImageWidth: src.coverImageWidth,
              coverImageHeight: src.coverImageHeight,
              coverSource: src.coverSource,
              ...(src.fieldOrigins !== null ? { fieldOrigins: src.fieldOrigins as Prisma.InputJsonValue } : {}),
              additionalInfo: src.additionalInfo,
              titleFont: src.titleFont,
              pageTheme: src.pageTheme,
              pageCustomColor: src.pageCustomColor,
              seriesId: series.id,
              occurrenceDate: asDate(row.date),
            },
            select: { id: true },
          })
          if (sections.length) {
            await tx.daaliEventSection.createMany({
              data: sections.map((s) => ({ eventId: created.id, name: s.name, guestCount: s.guestCount, priceCents: s.priceCents, quantity: s.quantity, sortOrder: s.sortOrder })),
            })
          }
          if (vips.length) {
            await tx.daaliEventVipPackage.createMany({
              data: vips.map((v) => ({ eventId: created.id, name: v.name, description: v.description, priceCents: v.priceCents, quantity: v.quantity, sortOrder: v.sortOrder })),
            })
          }
          if (ticketTypes.length) {
            // §2.4: the early bird end date does not carry over, so early bird is off.
            await tx.daaliEventTicketType.createMany({
              data: ticketTypes.map((t) => ({
                eventId: created.id, name: t.name, priceCents: t.priceCents, quantity: t.quantity, sortOrder: t.sortOrder,
                earlyBird: false, earlyBirdPriceCents: null, earlyBirdEndsOn: null,
              })),
            })
          }
          // Each date keeps its settings where every page and route reads them:
          // on its own converted draft row.
          const copyDraft = await tx.daaliEventDraft.create({
            data: {
              source: draft.source,
              ownerUserId,
              claimedAt: publishedAt,
              eventId: created.id,
              convertedAt: publishedAt,
              title: src.title,
              details: copyDetails === null ? Prisma.DbNull : (copyDetails as Prisma.InputJsonValue),
              detailsVersion: DRAFT_DETAILS_VERSION,
            },
            select: { id: true },
          })
          if (ticketSetting) {
            await tx.daaliTicketSetting.create({
              data: { draftId: copyDraft.id, ticketsOn: ticketSetting.ticketsOn, ticketsFree: ticketSetting.ticketsFree, guestChangesAllowed: ticketSetting.guestChangesAllowed },
            })
          }
          if (pageLook) {
            await tx.daaliPageLookChoice.create({ data: { draftId: copyDraft.id, look: pageLook.look } })
          }
          dates.push({ eventId: created.id, slug, date: row.date })
        }

        return ok({
          eventId: event.id,
          slug: firstSlug,
          vanityPath: checked.displayPath,
          publishedAt: publishedAt.toISOString(),
          seriesId: series.id,
          dates,
        })
      },
    })
  } catch (e) {
    // Rolled back by the time this runs: nothing claimed, nothing published.
    if (e instanceof SeriesClaimCollision) return await resolveClaimCollision(event.id, checked, e.kind)
    if (e instanceof SeriesRollback) return e.result
    throw e
  }
}
