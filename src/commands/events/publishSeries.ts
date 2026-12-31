import { randomUUID } from 'node:crypto'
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
  DRAFT_DETAILS_VERSION, ruleFromRepeat, validateDraftDetails, type DraftDetails,
} from '@/domain/draftDetails'
import { shortDay } from '@/domain/seriesDates'
import { planSchedule } from '@/domain/scheduling/engine'
import { scheduleFromDraft, scheduleFromRule } from '@/domain/scheduling/schedule'
import { INITIAL_SCHEDULING_SETTINGS, horizonEnd } from '@/domain/scheduling/settings'
import { lockEventForSeriesPublish, seriesAddressOf } from '@/db/seriesAddress'
import { lockEventStyle } from '@/db/seriesStyle'
import { pageColorProblems } from '@/lib/events/pageColors'

/**
 * PUBLISH A REPEATING EVENT (R1; §12.153-§12.155, §12.183, §12.187;
 * R1-SCOPE 3.2). The publish route calls this INSTEAD OF publishEvent when the
 * event's draft holds a repeat choice; publishEvent itself is untouched, so
 * every single event publishes exactly as before.
 *
 * ONE TRANSACTION, ALL OR NOTHING:
 *   1. every check publishEvent makes (owner, status, the publish checklist,
 *      the address's shape) - before the transaction;
 *   2. the dates RECOMPUTED ON THE SERVER from the stored choice (R1's flat
 *      `repeat`, or the scheduling step's `schedule`) with the scheduling
 *      planner (SCHEDULING-SCOPE.md §2, §4) - never taken from the browser:
 *      2 to 60 upcoming dates, the 12-month horizon, no unanswered
 *      clock-change date, no duplicate, one a day, no overlap. A choice that
 *      cannot be read is refused (ruling 21);
 *   3. hold the host's event (`SELECT ... FOR UPDATE`), so two publishes of
 *      it are made one after the other (R2: the address no longer names it);
 *   4. the series record, with the actor stamp (§12.189), and its rules; then
 *      the host's address, claimed FOR THE SERIES (R2, §12.250; scope 2.2) -
 *      it opens the series page, and every date keeps its own /e/ link. This
 *      ends R1's temporary arrangement of §12.187 answer 1;
 *   5. the host's unticked dates and clock-change answers as schedule
 *      exceptions, BEFORE the dates (scope §2.7.4);
 *   6. publish the first date - the host's own event - setting its slot once;
 *   7. every further date as its own published event, with its own link, its
 *      own start and end, its own slot and what "Copy a past event" (§2.4)
 *      carries; NOT the early bird end date (§2.4), guests, RSVPs, sales or
 *      command records. BULK (scope §3.1, ruling 22): ids assigned first, slugs
 *      chosen in one read, then one multi-row insert per table, so the number
 *      of statements does not grow with the number of dates. runCommand is
 *      unchanged; its 5-second transaction limit still holds.
 *
 * NEVER FOR AI: "Publish, close or cancel anything | Never | Organizer action
 * only" (Product Flow Spec); "AI never publishes" (flyer handoff §5 rule 8).
 *
 * THREE-PART REVIEW (§12.174):
 *   - Authorization: signed-in organizer, owner of the event - publishEvent's
 *     checks - before the transaction opens.
 *   - Idempotency: (a) a first date already published as a series answers with
 *     the same series again; (b) the database allows each slot once (unique
 *     rule + slot day, and series + slot day + slot start time); (c) the event lock and the address
 *     claim turn a double click into one publish - publishEvent's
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
  if (/daaliEventId|daali_vanity_paths_active_event|daaliEventSeriesId|daali_vanity_paths_active_series/.test(text)) return 'EVENT_RACE'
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
      select: { id: true, slug: true, slotDate: true },
      orderBy: [{ slotDate: 'asc' }, { startsAt: 'asc' }],
    }),
    seriesAddressOf(event.seriesId),
  ])
  return {
    eventId: event.id,
    slug: event.slug,
    vanityPath: address?.displayPath ?? '',
    publishedAt: event.publishedAt.toISOString(),
    seriesId: event.seriesId,
    dates: dates.map((d) => ({ eventId: d.id, slug: d.slug ?? '', date: d.slotDate!.toISOString().slice(0, 10) })),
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
    const mine = await seriesAddressOf(done.seriesId)
    if (mine?.pathKey === requested.pathKey) return ok(done)
    return fail<PublishSeriesResult>('CONFLICT', `This event is already published at ${mine?.displayPath ?? ''}. Changing the address is not available yet.`,
      [{ field: 'displayPath', message: 'This event already has a different address.' }])
  }
  const holder = await prisma.daaliVanityPath.findUnique({ where: { pathKey: requested.pathKey }, select: { daaliEventId: true } })
  if (holder) {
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

/**
 * `n` slugs no event holds yet, checked in ONE read per round (R1 checked one
 * at a time): taken or repeated candidates are drawn again, up to 8 rounds, as
 * R1's freeSlug did. The unique index stays the backstop: a collision at insert
 * rolls everything back (open engineering item 2).
 */
async function freeSlugs(tx: Prisma.TransactionClient, title: string, n: number): Promise<string[]> {
  const chosen = new Set<string>()
  for (let round = 0; round < 8 && chosen.size < n; round++) {
    const candidates = new Set<string>()
    while (candidates.size < n - chosen.size) {
      const s = candidateSlug(title)
      if (!chosen.has(s)) candidates.add(s)
    }
    const taken = new Set((await tx.daaliEvent.findMany({ where: { slug: { in: [...candidates] } }, select: { slug: true } })).map((e) => e.slug))
    for (const s of candidates) if (!taken.has(s)) chosen.add(s)
  }
  if (chosen.size < n) throw new SeriesRollback(fail<PublishSeriesResult>('CONFLICT', 'Could not assign a unique link. Try again.'))
  return [...chosen]
}

/** What a further date copies from the first (the columns read by name, scope §3). */
const COPY_SELECT = {
  title: true, description: true, timezone: true, timezoneSource: true, venueName: true, venueAddress: true, capacity: true,
  coverImageUrl: true, coverImageWidth: true, coverImageHeight: true, coverSource: true, fieldOrigins: true,
  additionalInfo: true, titleFont: true, pageTheme: true, pageCustomColor: true,
  pageBackgroundColor: true, pageBoxColor: true, pageTextColor: true,
} as const

/** A further date's details document: the first date's, without the repeat or schedule, and with early bird off (§2.4). */
function detailsForCopy(details: unknown): DraftDetails | null {
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, details)
  if (!checked.ok || !checked.details) return null
  const next: DraftDetails = { ...checked.details }
  delete next.repeat
  delete next.schedule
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
    const mine = await seriesAddressOf(event.seriesId)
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
  // READABLE COLOURS (R2, scope 5.3 and its appendix): Publish is refused
  // until "Choose your own" colours read, with the words shown under them.
  const style = await prisma.daaliEvent.findUnique({
    where: { id: event.id },
    select: { pageTheme: true, pageCustomColor: true, pageBackgroundColor: true, pageBoxColor: true, pageTextColor: true },
  })
  const unreadable = style ? pageColorProblems(style) : []
  if (unreadable.length) return fail('VALIDATION_FAILED', unreadable[0].message, unreadable)

  // The schedule, recomputed here from what is stored (never from the browser).
  const draft = await prisma.daaliEventDraft.findUnique({ where: { eventId: event.id }, select: { id: true, source: true, details: true } })
  const raw = draft?.details
  const hasKey = typeof raw === 'object' && raw !== null && !Array.isArray(raw) && ('repeat' in raw || 'schedule' in raw)
  if (!draft || !hasKey) return fail('VALIDATION_FAILED', 'This event does not repeat.', [{ field: 'repeat', message: 'This event does not repeat.' }])
  // Ruling 21: a choice that cannot be read is REFUSED, never published as a single event.
  const read = validateDraftDetails(DRAFT_DETAILS_VERSION, raw)
  const details = read.ok ? read.details : null
  if (!details || (!details.repeat && !details.schedule)) {
    return fail('VALIDATION_FAILED', 'The repeat choice can’t be read. Choose it again on Verify Details.',
      [{ field: 'repeat', message: 'The repeat choice can’t be read. Choose it again on Verify Details.' }])
  }
  const fromR1 = Boolean(details.repeat)
  const schedule = details.schedule
    ? scheduleFromDraft(details.schedule, event.timezone)
    : scheduleFromRule(ruleFromRepeat(details.repeat!, event.timezone))

  const publishedAt = ctx.now ?? new Date()
  const today = localParts(publishedAt, event.timezone).date
  const settings = INITIAL_SCHEDULING_SETTINGS
  // The per-publish limit is hers, 60 (§12.216), from the settings, never from
  // billing. The 5-second transaction limit still holds.
  const plan = planSchedule(schedule, {
    upcomingMax: settings.upcomingMax, seriesMin: settings.seriesMin, horizonEnd: horizonEnd(today, settings.horizonMonths),
    horizonMonths: settings.horizonMonths, scanLimit: settings.scanLimit, perPublishMax: settings.perPublishMax,
  })
  if (plan.errors.length) return fail('VALIDATION_FAILED', 'Check the dates on Verify Details.', plan.errors)
  if (plan.unresolved > 0) {
    const n = plan.unresolved
    return fail('VALIDATION_FAILED', `${n} ${n === 1 ? 'date needs' : 'dates need'} a time. Fix it on Verify Details.`,
      plan.created.filter((r) => r.flags.some((f) => !f.resolved)).map((r) => ({ field: `repeat.times.${r.slotDate}`, message: `${shortDay(r.slotDate)} needs a time.` })))
  }
  // R1's picker shows its dates without a clock, so it cannot show the 12-month
  // stop. Rather than create fewer dates than the host saw, refuse and say so.
  if (fromR1 && plan.notes.some((n) => n.startsWith('Dates stop at'))) {
    return fail('VALIDATION_FAILED', `Dates can be offered up to ${settings.horizonMonths} months ahead. Choose a nearer end.`,
      [{ field: 'repeat.count', message: `Dates can be offered up to ${settings.horizonMonths} months ahead. Choose a nearer end.` }])
  }
  // Belt and braces: the planner holds these; checked again here.
  if (plan.created.length < settings.seriesMin || plan.created.length > settings.upcomingMax) {
    return fail('VALIDATION_FAILED', `A repeating event has ${settings.seriesMin} to ${settings.upcomingMax} dates.`,
      [{ field: 'repeat.count', message: `A repeating event has ${settings.seriesMin} to ${settings.upcomingMax} dates.` }])
  }

  // The schedule must describe THIS event: its date and times as the host typed them.
  const first = plan.created[0]
  const firstRule = schedule.rules.find((r) => r.key === first.ruleKey)!
  const local = localParts(event.startsAt, event.timezone)
  const firstFlagged = first.flags.length > 0
  const endMatches = (firstRule.endTime === null) === (event.endsAt === null)
    && (first.endsAt === null || event.endsAt === null || first.endsAt.getTime() === event.endsAt.getTime() || firstFlagged)
  if (first.slotDate !== local.date || (fromR1 && details.repeat!.firstDate !== local.date)
    || (!firstFlagged && first.startsAt!.getTime() !== event.startsAt.getTime()) || !endMatches) {
    return fail('CONFLICT', 'The date or time changed after the repeat was chosen. Check the dates on Verify Details.',
      [{ field: 'repeat', message: 'Check the dates on Verify Details.' }])
  }

  const ownerUserId = event.organizerUserId
  const actorUserId = effectiveUserId(ctx.actor) ?? ownerUserId
  // Ids assigned before inserting, so every row can name its parent without reading back.
  const ruleId = new Map(schedule.rules.map((r) => [r.key, randomUUID()]))
  const inPlan = new Set(plan.rows.map((r) => `${r.ruleKey}|${r.slotDate}`))
  const createdKeys = new Set(plan.created.map((r) => `${r.ruleKey}|${r.slotDate}`))

  try {
    return await runCommand({
      name: 'events.publishSeries',
      input,
      ctx,
      eventId: event.id,
      execute: async (tx) => {
        // 3. The host's event, held: a second publish waits here, then finds
        //    the first one's series and answers as a double click.
        const held = await lockEventForSeriesPublish(tx, event.id)
        if (!held) throw new SeriesRollback(fail<PublishSeriesResult>('NOT_FOUND', 'That event no longer exists.'))
        if (held.seriesId) throw new SeriesClaimCollision('EVENT_RACE')
        // Readable colours again, with the row held (§12.256): a style save
        // that committed after the check above is seen here, not published.
        const heldStyle = await lockEventStyle(tx, event.id)
        const unreadableNow = heldStyle ? pageColorProblems(heldStyle) : []
        if (unreadableNow.length) throw new SeriesRollback(fail<PublishSeriesResult>('VALIDATION_FAILED', unreadableNow[0].message, unreadableNow))

        // 4. The series, with the actor stamp; then its rules, one statement.
        const series = await tx.daaliEventSeries.create({
          data: {
            ownerUserId,
            firstDate: asDate(first.slotDate),
            timezone: event.timezone,
            // "Never end" (§12.223-§12.225) is stored as no ending, which the
            // applied migration's S11/S12 already allow: no new migration.
            ending: schedule.ending && schedule.ending.kind !== 'NEVER' ? schedule.ending.kind : null,
            endingCount: schedule.ending?.kind === 'AFTER_COUNT' ? schedule.ending.count : null,
            endingDate: schedule.ending?.kind === 'ON_DATE' ? asDate(schedule.ending.until) : null,
            actorKind: ctx.actor.kind,
            actorUserId,
          },
          select: { id: true },
        })
        await tx.daaliEventSeriesRule.createMany({
          data: schedule.rules.map((r, i) => ({
            id: ruleId.get(r.key)!, seriesId: series.id, kind: r.kind, ...(r.weekdays ? { weekdays: r.weekdays } : {}),
            monthWeek: r.monthWeek, anchorDate: asDate(r.anchorDate), startTime: r.startTime, endTime: r.endTime, sortOrder: i,
          })),
        })

        // The address, FOR THE SERIES (R2, scope 2.2). An INSERT, decided by
        // the unique indexes (the key, and one active address per series).
        try {
          await tx.daaliVanityPath.create({
            data: { pathKey: checked.pathKey, displayPath: checked.displayPath, ownerUserId, daaliEventSeriesId: series.id, status: 'ACTIVE' },
          })
        } catch (e) {
          if (!isUniqueViolation(e)) throw e
          const kind = uniqueIndexKind(e)
          if (kind === 'UNKNOWN') throw e
          throw new SeriesClaimCollision(kind)
        }

        // 5. The host's decisions, as schedule exceptions, BEFORE the dates
        //    (scope §2.7.4): each unticked slot in the plan, and each
        //    clock-change answer for a slot that will be created.
        const exceptionRows = schedule.exceptions
          .filter((x) => !x.withdrawn && (x.kind === 'SKIP'
            ? inPlan.has(`${x.ruleKey}|${x.date}`) && !createdKeys.has(`${x.ruleKey}|${x.date}`)
            : createdKeys.has(`${x.ruleKey}|${x.date}`)))
          .map((x) => ({
            id: randomUUID(), seriesId: series.id, seriesRuleId: ruleId.get(x.ruleKey)!, slotDate: asDate(x.date), kind: x.kind,
            startTime: x.kind === 'CLOCK_CHOICE' ? x.start?.time ?? null : null,
            startPick: x.kind === 'CLOCK_CHOICE' ? x.start?.which ?? null : null,
            endTime: x.kind === 'CLOCK_CHOICE' ? x.end?.time ?? null : null,
            endPick: x.kind === 'CLOCK_CHOICE' ? x.end?.which ?? null : null,
            origin: 'AT_PUBLISH', actorKind: ctx.actor.kind, actorUserId,
          }))
        if (exceptionRows.length) await tx.daaliEventSeriesSlotException.createMany({ data: exceptionRows })

        // 6. The first date: the host's own event, its slot set once.
        const rest = plan.created.slice(1)
        const slugs = await freeSlugs(tx, event.title, rest.length + (event.slug ? 0 : 1))
        const firstSlug = event.slug ?? slugs.pop()!
        await tx.daaliEvent.update({
          where: { id: event.id },
          data: {
            slug: firstSlug, status: 'PUBLISHED', publishedAt,
            seriesId: series.id, seriesRuleId: ruleId.get(first.ruleKey)!, slotDate: asDate(first.slotDate), slotStartTime: first.slotStartTime,
            startsAt: first.startsAt!, endsAt: first.endsAt,
          },
          select: { id: true },
        })

        // 7. Every further date, from the first date's own rows, in a fixed
        //    number of statements whatever the number of dates (scope §3.1).
        const src = await tx.daaliEvent.findUniqueOrThrow({ where: { id: event.id }, select: COPY_SELECT })
        const [sections, vips, ticketTypes, ticketSetting, pageLook] = await Promise.all([
          tx.daaliEventSection.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: 'asc' } }),
          tx.daaliEventVipPackage.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: 'asc' } }),
          tx.daaliEventTicketType.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: 'asc' } }),
          tx.daaliTicketSetting.findUnique({ where: { draftId: draft.id } }),
          tx.daaliPageLookChoice.findUnique({ where: { draftId: draft.id } }),
        ])
        const copyDetails = detailsForCopy(draft.details)
        const dates: PublishSeriesResult['dates'] = [{ eventId: event.id, slug: firstSlug, date: first.slotDate }]
        const made = rest.map((row, i) => ({ row, eventId: randomUUID(), draftId: randomUUID(), slug: slugs[i] }))

        if (made.length) {
          await tx.daaliEvent.createMany({
            data: made.map(({ row, eventId, slug }) => ({
              id: eventId,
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
              pageBackgroundColor: src.pageBackgroundColor,
              pageBoxColor: src.pageBoxColor,
              pageTextColor: src.pageTextColor,
              seriesId: series.id,
              seriesRuleId: ruleId.get(row.ruleKey)!,
              slotDate: asDate(row.slotDate),
              slotStartTime: row.slotStartTime,
            })),
          })
          if (sections.length) {
            await tx.daaliEventSection.createMany({
              data: made.flatMap(({ eventId }) => sections.map((s) => ({ eventId, name: s.name, guestCount: s.guestCount, priceCents: s.priceCents, quantity: s.quantity, sortOrder: s.sortOrder }))),
            })
          }
          if (vips.length) {
            await tx.daaliEventVipPackage.createMany({
              data: made.flatMap(({ eventId }) => vips.map((v) => ({ eventId, name: v.name, description: v.description, priceCents: v.priceCents, quantity: v.quantity, sortOrder: v.sortOrder }))),
            })
          }
          if (ticketTypes.length) {
            // §2.4: the early bird end date does not carry over, so early bird is off.
            await tx.daaliEventTicketType.createMany({
              data: made.flatMap(({ eventId }) => ticketTypes.map((t) => ({
                eventId, name: t.name, priceCents: t.priceCents, quantity: t.quantity, sortOrder: t.sortOrder,
                earlyBird: false, earlyBirdPriceCents: null, earlyBirdEndsOn: null,
              }))),
            })
          }
          // Each date keeps its settings where every page and route reads them:
          // on its own converted draft row.
          await tx.daaliEventDraft.createMany({
            data: made.map(({ eventId, draftId }) => ({
              id: draftId,
              source: draft.source,
              ownerUserId,
              claimedAt: publishedAt,
              eventId,
              convertedAt: publishedAt,
              title: src.title,
              details: copyDetails === null ? Prisma.DbNull : (copyDetails as Prisma.InputJsonValue),
              detailsVersion: DRAFT_DETAILS_VERSION,
            })),
          })
          if (ticketSetting) {
            await tx.daaliTicketSetting.createMany({
              data: made.map(({ draftId }) => ({ draftId, ticketsOn: ticketSetting.ticketsOn, ticketsFree: ticketSetting.ticketsFree, guestChangesAllowed: ticketSetting.guestChangesAllowed })),
            })
          }
          if (pageLook) {
            await tx.daaliPageLookChoice.createMany({ data: made.map(({ draftId }) => ({ draftId, look: pageLook.look })) })
          }
        }
        for (const m of made) dates.push({ eventId: m.eventId, slug: m.slug, date: m.row.slotDate })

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
