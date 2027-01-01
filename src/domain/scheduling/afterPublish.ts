import { planSchedule, findOverlap, type Schedule, type ScheduleRule, type RuleKind } from './engine'
import { horizonEnd, type SchedulingSettings } from './settings'
import { shortDay, type MonthWeek, type TimeAnswer } from '@/domain/seriesDates'

/**
 * A PUBLISHED SCHEDULE (R4 and R5's "this date", ruled now by §12.262): what
 * the host can add, restore or move to, and the checks every one of those
 * passes (SCHEDULING-SCOPE.md 2.2, 2.7, 4.2; acceptance conditions AC2-AC4).
 *
 * PURE: no database, no clock (`now` is passed in).
 */

/** A date of the series as stored. */
export type StoredDate = {
  id: string
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED'
  startsAt: Date
  endsAt: Date | null
  seriesRuleId: string | null
  slotDate: string | null
  slotStartTime: string | null
}

/** A rule row as stored. */
export type StoredRule = {
  id: string
  kind: RuleKind
  weekdays: number[]
  monthWeek: MonthWeek | null
  anchorDate: string
  startTime: string
  endTime: string | null
  endsBefore: string | null
}

/** A live (not withdrawn) exception row. */
export type LiveException =
  | { kind: 'SKIP'; ruleId: string; date: string }
  | { kind: 'CLOCK_CHOICE'; ruleId: string; date: string; start?: TimeAnswer; end?: TimeAnswer }

export type Conflict = { kind: 'OVERLAP' | 'SAME_DAY'; withId: string | null; withStartsAt: Date }

/** A slot the rules make that is not a date yet. */
export type OpenSlot = {
  ruleId: string
  slotDate: string
  slotStartTime: string
  startsAt: Date | null
  endsAt: Date | null
  /** Falls on a clock change and has no answer: it cannot be created as it is. */
  unresolved: boolean
  /** It would overlap a date of the series, or share its day. */
  conflict: Conflict | null
}

const slotKey = (ruleId: string, date: string) => `${ruleId}|${date}`

/** Upcoming (scope 4.2, ruling 25): not cancelled, and its end (or start, with no end) still ahead. */
export function isUpcoming(d: Pick<StoredDate, 'status' | 'startsAt' | 'endsAt'>, now: Date): boolean {
  return d.status !== 'CANCELLED' && (d.endsAt ?? d.startsAt).getTime() > now.getTime()
}

export function upcomingCount(dates: readonly Pick<StoredDate, 'status' | 'startsAt' | 'endsAt'>[], now: Date): number {
  return dates.filter((d) => isUpcoming(d, now)).length
}

/** The calendar day of an instant in `timeZone`, "YYYY-MM-DD". */
export function localDay(at: Date, timeZone: string): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at)
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}


/**
 * Whether a session may sit beside the series' other dates (scope 2.2): it
 * may not overlap any of them by actual times, and no two non-cancelled dates
 * start on the same local day (ruling 5). Cancelled dates are ignored;
 * `ignoreId` is the date being moved.
 */
export function dateConflict(
  others: readonly Pick<StoredDate, 'id' | 'status' | 'startsAt' | 'endsAt'>[],
  session: { startsAt: Date; endsAt: Date | null },
  timeZone: string,
  ignoreId?: string,
): Conflict | null {
  const live = others.filter((o) => o.status !== 'CANCELLED' && o.id !== ignoreId)
  const day = localDay(session.startsAt, timeZone)
  for (const o of live) {
    if (localDay(o.startsAt, timeZone) === day) return { kind: 'SAME_DAY', withId: o.id, withStartsAt: o.startsAt }
  }
  for (const o of live) {
    const pair = findOverlap([{ id: o.id, startsAt: o.startsAt, endsAt: o.endsAt }, { id: null, startsAt: session.startsAt, endsAt: session.endsAt }])
    if (pair) return { kind: 'OVERLAP', withId: o.id, withStartsAt: o.startsAt }
  }
  return null
}

/** Several new sessions: against the series and against each other. The first problem, or null. */
export function sessionsConflict(
  others: readonly Pick<StoredDate, 'id' | 'status' | 'startsAt' | 'endsAt'>[],
  sessions: readonly { startsAt: Date; endsAt: Date | null; key: string }[],
  timeZone: string,
): { key: string; conflict: Conflict } | null {
  const placed: Pick<StoredDate, 'id' | 'status' | 'startsAt' | 'endsAt'>[] = [...others]
  for (const s of sessions) {
    const c = dateConflict(placed, s, timeZone)
    if (c) return { key: s.key, conflict: c }
    placed.push({ id: `new:${s.key}`, status: 'PUBLISHED', startsAt: s.startsAt, endsAt: s.endsAt })
  }
  return null
}

export type ScheduleState = {
  timezone: string
  rules: StoredRule[]
  exceptions: LiveException[]
  dates: StoredDate[]
}

export type AddOptions = {
  /** Slots the rules make ahead, inside the horizon, not a date and not skipped, in order; each says if it is blocked. */
  offer: OpenSlot[]
  /** Live skips still ahead and inside the horizon: "Skipped", with "Restore this date". */
  skipped: OpenSlot[]
  /** Dates that can still be added (60 upcoming, less those there are). */
  room: number
  /** The last day a date may be offered. */
  horizonEnd: string
}

/**
 * Every slot the rules make from today to the horizon, past the schedule's
 * own end (the approved V2After: "You can add N more dates, up to <date>"),
 * sorted into what can be added and what is skipped. An existing date's slot,
 * whatever its status, is never offered again: a cancelled date is never
 * regenerated and a moved one keeps its slot (guarantees 1 and 4).
 */
export function addOptions(state: ScheduleState, now: Date, settings: SchedulingSettings): AddOptions {
  const today = localDay(now, state.timezone)
  const horizon = horizonEnd(today, settings.horizonMonths)
  const schedule: Schedule = {
    timezone: state.timezone,
    rules: state.rules.map<ScheduleRule>((r) => ({
      key: r.id, kind: r.kind, weekdays: r.weekdays.length ? r.weekdays : null, monthWeek: r.monthWeek,
      anchorDate: r.anchorDate, startTime: r.startTime, endTime: r.endTime, endsBefore: r.endsBefore,
    })),
    ending: { kind: 'NEVER' },
    // Skips are sorted here, not by the planner, so a skipped slot is still seen.
    exceptions: state.exceptions
      .filter((x): x is Extract<LiveException, { kind: 'CLOCK_CHOICE' }> => x.kind === 'CLOCK_CHOICE')
      .map((x) => ({ kind: 'CLOCK_CHOICE' as const, ruleKey: x.ruleId, date: x.date, start: x.start, end: x.end })),
  }
  const plan = planSchedule(schedule, {
    upcomingMax: 400, seriesMin: 1, horizonEnd: horizon, horizonMonths: settings.horizonMonths, scanLimit: settings.scanLimit,
  })
  const taken = new Set(state.dates.filter((d) => d.seriesRuleId && d.slotDate).map((d) => slotKey(d.seriesRuleId!, d.slotDate!)))
  const skips = new Set(state.exceptions.filter((x) => x.kind === 'SKIP').map((x) => slotKey(x.ruleId, x.date)))
  const offer: OpenSlot[] = []
  const skipped: OpenSlot[] = []
  for (const r of plan.rows) {
    if (!r.startsAt || r.startsAt.getTime() <= now.getTime() || r.slotDate > horizon) continue
    const k = slotKey(r.ruleKey, r.slotDate)
    if (taken.has(k)) continue
    const slot: OpenSlot = {
      ruleId: r.ruleKey, slotDate: r.slotDate, slotStartTime: r.slotStartTime, startsAt: r.startsAt, endsAt: r.endsAt,
      unresolved: r.flags.some((f) => !f.resolved),
      conflict: dateConflict(state.dates, { startsAt: r.startsAt, endsAt: r.endsAt }, state.timezone),
    }
    if (skips.has(k)) skipped.push(slot)
    else offer.push(slot)
  }
  return { offer, skipped, room: Math.max(0, settings.upcomingMax - upcomingCount(state.dates, now)), horizonEnd: horizon }
}

/** "You can add 3 more dates. You picked 5. Uncheck 2 and try again." (the approved V2After words). */
export function overRoomMessage(room: number, picked: number): string {
  const dates = (n: number) => `${n} more ${n === 1 ? 'date' : 'dates'}`
  return `You can add ${dates(room)}. You picked ${picked}. Uncheck ${picked - room} and try again.`
}

/** Why a session can't sit beside the series' other dates, in words for beside the date (§12.228). */
export function conflictMessage(day: string, c: Conflict, timeZone: string): string {
  return c.kind === 'SAME_DAY'
    ? `${shortDay(day)} already has a date of this event.`
    : `${shortDay(day)} overlaps the date on ${shortDay(localDay(c.withStartsAt, timeZone))}.`
}

/**
 * WHY A SLOT CAN'T BE MADE A DATE, the same words from "Add more dates" and
 * "Restore this date" (AC2: every check, the same refusal), or null when it can.
 */
export function slotRefusal(slot: OpenSlot | undefined, date: string, timeZone: string): string | null {
  if (!slot) return `${shortDay(date)} can’t be added any more.`
  if (slot.unresolved) return `Clocks change on ${shortDay(date)}. This date needs a time.`
  if (slot.conflict) return conflictMessage(date, slot.conflict, timeZone)
  return null
}

