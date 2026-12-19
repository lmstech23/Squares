import { tzOffsetMs } from '../lib/zoned-time'
import { INITIAL_SCHEDULING_SETTINGS } from './scheduling/settings'

/**
 * REPEATING EVENTS, R1 - THE DATES A RULE MAKES (§12.153-§12.155, §12.160,
 * §12.183, §12.187; R1-SCOPE.md sections 2 and 5).
 *
 * One function, `planSeries`, used by BOTH the editor's preview and the
 * publish command, so what the host approves is exactly what is created. The
 * server never takes the dates from the browser: it recomputes them from the
 * stored rule with this same code.
 *
 *   - Frequencies: every day, every week, every two weeks, monthly by weekday
 *     ("the second Friday", "the last Friday", "the fifth Friday"), monthly by
 *     date ("the 11th"). A month without the date or the fifth weekday is
 *     SKIPPED, never moved, and said so (§12.154 b, c).
 *   - Endings: after N dates, or on a date. N counts the dates actually
 *     created and includes the original (§12.155 item 4, §12.187 answer 3);
 *     never more than SERIES_MAX (60). "On a date" stops there and says so.
 *   - Unticked dates are not created and do not count. With "after N dates"
 *     the next date of the rule takes the place of each one, and is marked
 *     "Added because <date> is unticked" (§12.187 answer 3).
 *   - Daylight saving: each date is worked out in local clock time on its own.
 *     A start or end time that does not exist that night, or happens twice,
 *     is FLAGGED, never adjusted (§12.155 item 3). The host answers it - a
 *     valid time, or which of the two - or unticks the date. A date with an
 *     unanswered flag blocks publishing.
 *   - Past midnight: an end time earlier than the start ends the next day,
 *     and the date belongs to the day it starts (§12.154 5). Equal start and
 *     end is refused (§12.53 ruling 3). Dates may not overlap.
 *
 * PURE. No database, no clock, no browser API beyond Intl.
 */

/**
 * The most dates R1's picker plans: the scheduling settings' upcoming limit
 * (60, ruling 9, decision 9), replacing R1's 12. Passed from settings, never
 * from billing. R1's picker has no clock, so the 12-month horizon is applied by
 * the publish command (SCHEDULING-SCOPE.md §4).
 */
export const SERIES_MAX = INITIAL_SCHEDULING_SETTINGS.upcomingMax
export const SERIES_MIN = INITIAL_SCHEDULING_SETTINGS.seriesMin
/** Bound on dates scanned for one plan - far past 12 of any rule within range. */
const SCAN_LIMIT = 800

export type RepeatFrequency = 'DAILY' | 'WEEKLY' | 'EVERY_TWO_WEEKS' | 'MONTHLY_BY_WEEKDAY' | 'MONTHLY_BY_DATE'
export type MonthWeek = 'FIRST' | 'SECOND' | 'THIRD' | 'FOURTH' | 'FIFTH' | 'LAST'
export type RepeatEndingKind = 'AFTER_COUNT' | 'ON_DATE'

/** The host's answer for one time on one clock-change night. */
export type TimeAnswer = { time?: string; which?: 'EARLIER' | 'LATER' }
export type DateTimeAnswers = Record<string, { start?: TimeAnswer; end?: TimeAnswer }>

export type RepeatRule = {
  frequency: RepeatFrequency
  monthWeek: MonthWeek | null
  /** The original date, "YYYY-MM-DD", in the event's own time zone. */
  firstDate: string
  /** "HH:MM", local clock. */
  startTime: string
  endTime: string | null
  timezone: string
  ending: RepeatEndingKind | null
  count: number | null
  until: string | null
  /** Dates the host unticked. */
  skipped: readonly string[]
  times: DateTimeAnswers
}

export type FlagKind = 'GAP' | 'TWICE'
export type DateFlag = {
  which: 'start' | 'end'
  kind: FlagKind
  /** The clock time that is the problem, "HH:MM". */
  clock: string
  /** The calendar day it falls on ("YYYY-MM-DD"); the next day for an end past midnight. */
  day: string
  /** For TWICE: the two real instants. */
  earlier?: Date
  later?: Date
  resolved: boolean
  /** The host's answer, when it was not usable: what is wrong with it. */
  answerProblem?: string
}

export type SeriesRow = {
  date: string
  original: boolean
  /** Ticked: will be created. */
  included: boolean
  /** The unticked date this one replaces, when it was added because of it. */
  addedFor: string | null
  startsAt: Date | null
  endsAt: Date | null
  flags: DateFlag[]
}

export type SeriesError = { field: string; message: string }

export type SeriesPlan = {
  /** Every row the host should see, in date order: created dates and unticked ones in range. */
  rows: SeriesRow[]
  /** Only the dates that will be created, in order. */
  created: SeriesRow[]
  /** Plain sentences shown under the list. */
  notes: string[]
  errors: SeriesError[]
  /** Created dates with at least one unanswered flag. */
  unresolved: number
}

// ---------------------------------------------------------------- calendar --

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const ORDINAL_WORD: Record<MonthWeek, string> = { FIRST: 'first', SECOND: 'second', THIRD: 'third', FOURTH: 'fourth', FIFTH: 'fifth', LAST: 'last' }
const WEEK_NUMBER: Record<Exclude<MonthWeek, 'LAST'>, number> = { FIRST: 1, SECOND: 2, THIRD: 3, FOURTH: 4, FIFTH: 5 }
const BY_NUMBER: Exclude<MonthWeek, 'LAST'>[] = ['FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH']

type Ymd = { y: number; m: number; d: number }

export function parseYmd(s: string): Ymd | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return null
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3])
  const t = Date.UTC(y, mo - 1, d)
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== s) return null
  return { y, m: mo, d }
}

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const weekday = (s: string) => {
  const p = parseYmd(s)!
  return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()
}

export function addDays(s: string, n: number): string {
  const p = parseYmd(s)!
  return new Date(Date.UTC(p.y, p.m - 1, p.d + n)).toISOString().slice(0, 10)
}

export function ordinalSuffix(n: number): string {
  const t = n % 100
  if (t >= 11 && t <= 13) return 'th'
  return ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
}

/** "Fri, Dec 11" */
export function shortDay(s: string): string {
  const p = parseYmd(s)
  if (!p) return s
  return `${WEEKDAYS_SHORT[weekday(s)]}, ${MONTHS_SHORT[p.m - 1]} ${p.d}`
}

/** Which week of its month the date's weekday falls in, and whether it is the last. */
export function weekOfMonth(s: string): { n: number; isLast: boolean } {
  const p = parseYmd(s)!
  return { n: Math.ceil(p.d / 7), isLast: p.d + 7 > daysInMonth(p.y, p.m) }
}

/** The month-week choices the date allows (§12.154 c: a 5th weekday offers "last" and "fifth"). */
export function monthWeekChoices(firstDate: string): MonthWeek[] {
  const { n } = weekOfMonth(firstDate)
  return n === 5 ? ['LAST', 'FIFTH'] : [BY_NUMBER[n - 1]]
}

/** The repeat options, worded from the chosen date (R1-SCOPE 2.1). */
export function repeatOptions(firstDate: string): { value: string; label: string; frequency: RepeatFrequency; monthWeek: MonthWeek | null }[] {
  const p = parseYmd(firstDate)
  if (!p) return []
  const day = WEEKDAYS[weekday(firstDate)]
  const out: { value: string; label: string; frequency: RepeatFrequency; monthWeek: MonthWeek | null }[] = [
    { value: 'DAILY', label: 'Every day', frequency: 'DAILY', monthWeek: null },
    { value: 'WEEKLY', label: `Every week on ${day}`, frequency: 'WEEKLY', monthWeek: null },
    { value: 'EVERY_TWO_WEEKS', label: `Every two weeks on ${day}`, frequency: 'EVERY_TWO_WEEKS', monthWeek: null },
  ]
  for (const w of monthWeekChoices(firstDate)) {
    out.push({ value: `MONTHLY_BY_WEEKDAY:${w}`, label: `Monthly on the ${ORDINAL_WORD[w]} ${day}`, frequency: 'MONTHLY_BY_WEEKDAY', monthWeek: w })
  }
  out.push({ value: 'MONTHLY_BY_DATE', label: `Monthly on the ${p.d}${ordinalSuffix(p.d)}`, frequency: 'MONTHLY_BY_DATE', monthWeek: null })
  return out
}

/** The nth (or last) given weekday of a month, or null when the month has no such day. */
export function nthWeekday(y: number, m: number, wd: number, week: MonthWeek): string | null {
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  const firstOfKind = 1 + ((wd - first + 7) % 7)
  if (week === 'LAST') {
    const dim = daysInMonth(y, m)
    let d = firstOfKind
    while (d + 7 <= dim) d += 7
    return ymd(y, m, d)
  }
  const d = firstOfKind + 7 * (WEEK_NUMBER[week] - 1)
  return d <= daysInMonth(y, m) ? ymd(y, m, d) : null
}

type Candidate = { date: string } | { skippedMonth: string; year: number }

/** Every date the rule makes, in order, starting with the original. Months that cannot hold one are reported. */
function* candidates(rule: RepeatRule): Generator<Candidate> {
  const p = parseYmd(rule.firstDate)!
  yield { date: rule.firstDate }
  const step = rule.frequency === 'DAILY' ? 1 : rule.frequency === 'WEEKLY' ? 7 : rule.frequency === 'EVERY_TWO_WEEKS' ? 14 : 0
  if (step) {
    let d = rule.firstDate
    for (;;) {
      d = addDays(d, step)
      yield { date: d }
    }
  }
  const wd = weekday(rule.firstDate)
  let y = p.y, m = p.m
  for (;;) {
    m += 1
    if (m > 12) { m = 1; y += 1 }
    if (rule.frequency === 'MONTHLY_BY_DATE') {
      if (p.d <= daysInMonth(y, m)) yield { date: ymd(y, m, p.d) }
      else yield { skippedMonth: `${MONTHS[m - 1]}{year} is skipped: it has no ${p.d}${ordinalSuffix(p.d)}.`, year: y }
    } else {
      const hit = nthWeekday(y, m, wd, rule.monthWeek ?? 'FIRST')
      if (hit) yield { date: hit }
      else yield { skippedMonth: `${MONTHS[m - 1]}{year} is skipped: it has no ${ORDINAL_WORD[rule.monthWeek ?? 'FIRST']} ${WEEKDAYS[wd]}.`, year: y }
    }
  }
}

// ------------------------------------------------------------ wall clocks --

export type WallClock =
  | { kind: 'ok'; at: Date }
  | { kind: 'gap' }
  | { kind: 'twice'; earlier: Date; later: Date }

const DAY_MS = 86_400_000

/**
 * A local date and clock time in `timeZone`, WITHOUT resolving anything.
 * `parseZoned` (src/lib/zoned-time.ts) moves a missing time forward on its own,
 * which is right for a single event and is unchanged; a series date may not be
 * adjusted silently (§12.155 item 3), so this reports the two cases instead.
 * The same two-candidate method as parseZoned.
 */
export function wallClock(date: string, time: string, timeZone: string): WallClock | null {
  const p = parseYmd(date)
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time)
  if (!p || !t) return null
  const guess = Date.UTC(p.y, p.m - 1, p.d, Number(t[1]), Number(t[2]))
  let before: number, after: number
  try {
    before = tzOffsetMs(new Date(guess - DAY_MS), timeZone)
    after = tzOffsetMs(new Date(guess + DAY_MS), timeZone)
  } catch {
    return null
  }
  const real = Array.from(new Set([guess - before, guess - after]))
    .map((x) => new Date(x))
    .filter((c) => c.getTime() + tzOffsetMs(c, timeZone) === guess)
    .sort((a, b) => a.getTime() - b.getTime())
  if (real.length === 0) return { kind: 'gap' }
  if (real.length === 1) return { kind: 'ok', at: real[0] }
  return { kind: 'twice', earlier: real[0], later: real[real.length - 1] }
}

const isClock = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)

/** One time on one date, with the host's answer applied when the night needs one. */
export function resolveTime(
  day: string, clock: string, tz: string, which: 'start' | 'end', answer: TimeAnswer | undefined,
): { at: Date | null; flag: DateFlag | null } {
  const w = wallClock(day, clock, tz)
  if (!w) return { at: null, flag: null }
  if (w.kind === 'ok') return { at: w.at, flag: null }
  if (w.kind === 'gap') {
    const flag: DateFlag = { which, kind: 'GAP', clock, day, resolved: false }
    if (answer?.time !== undefined) {
      const chosen = isClock(answer.time) ? wallClock(day, answer.time, tz) : null
      if (chosen?.kind === 'ok') return { at: chosen.at, flag: { ...flag, resolved: true } }
      flag.answerProblem = chosen?.kind === 'gap'
        ? `${formatClock(answer.time!)} doesn't exist that night either.`
        : chosen?.kind === 'twice' ? `${formatClock(answer.time!)} happens twice that night. Choose another time.` : 'Enter a valid time.'
    }
    return { at: null, flag }
  }
  const flag: DateFlag = { which, kind: 'TWICE', clock, day, earlier: w.earlier, later: w.later, resolved: false }
  if (answer?.which === 'EARLIER') return { at: w.earlier, flag: { ...flag, resolved: true } }
  if (answer?.which === 'LATER') return { at: w.later, flag: { ...flag, resolved: true } }
  return { at: null, flag }
}

/** "11:00 PM" */
export function formatClock(hhmm: string): string {
  const t = /^(\d{2}):(\d{2})$/.exec(hhmm)
  if (!t) return hhmm
  const h = Number(t[1])
  return `${h % 12 === 0 ? 12 : h % 12}:${t[2]} ${h < 12 ? 'AM' : 'PM'}`
}

/**
 * The zone abbreviation FOR THAT DATE (PST in December, PDT in June), as a date
 * card in her picture shows it. The editor's zone picker uses the generic name
 * ("PT"); a date needs the specific one, because a series can cross a change.
 */
export function zoneOn(row: Pick<SeriesRow, 'date' | 'startsAt'>, timeZone: string): string {
  const p = parseYmd(row.date)
  const at = row.startsAt ?? (p ? new Date(Date.UTC(p.y, p.m - 1, p.d, 12)) : new Date(0))
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' })
      .formatToParts(at).find((x) => x.type === 'timeZoneName')
    return part?.value ?? ''
  } catch {
    return ''
  }
}

/** "Fri, Dec 11 · 11:00 PM–6:00 AM · PST" - the facts a date card in her picture shows. */
export function rowLine(row: SeriesRow, rule: Pick<RepeatRule, 'startTime' | 'endTime' | 'timezone' | 'times'>): string {
  const ans = rule.times[row.date]
  const start = row.flags.find((f) => f.which === 'start' && f.kind === 'GAP' && f.resolved) && ans?.start?.time ? ans.start.time : rule.startTime
  const end = row.flags.find((f) => f.which === 'end' && f.kind === 'GAP' && f.resolved) && ans?.end?.time ? ans.end.time : rule.endTime
  const times = end ? `${formatClock(start)}–${formatClock(end)}` : formatClock(start)
  const zone = zoneOn(row, rule.timezone)
  return [shortDay(row.date), times, zone].filter(Boolean).join(' · ')
}

/** The sentence a flagged date shows (R1-SCOPE 2.2). */
export function flagSentence(f: DateFlag): string {
  const clock = formatClock(f.clock)
  const when = f.which === 'end' ? `, when this date ends,` : ''
  if (f.kind === 'GAP') {
    return `Clocks go forward that night, so ${clock}${when} doesn't exist. Choose a ${f.which} time for this date, or untick it.`
  }
  return `Clocks go back that night, so ${clock}${when} happens twice. Choose which one, or untick this date.`
}

// ------------------------------------------------------------------- plan --

/**
 * The plan for a rule: which dates, which are unticked or added, each date's
 * start and end instants, its flags, and anything wrong. Errors and unresolved
 * flags block publishing; the preview shows them.
 */
export function planSeries(rule: RepeatRule): SeriesPlan {
  const errors: SeriesError[] = []
  const notes: string[] = []
  const empty: SeriesPlan = { rows: [], created: [], notes, errors, unresolved: 0 }

  if (!parseYmd(rule.firstDate)) {
    errors.push({ field: 'repeat.firstDate', message: 'Choose the date first.' })
    return empty
  }
  if (!isClock(rule.startTime)) {
    errors.push({ field: 'repeat.startTime', message: 'Choose a start time first.' })
    return empty
  }
  if (rule.endTime !== null && !isClock(rule.endTime)) {
    errors.push({ field: 'repeat.endTime', message: 'Enter a valid end time.' })
    return empty
  }
  if (rule.endTime !== null && rule.endTime === rule.startTime) {
    errors.push({ field: 'repeat.endTime', message: 'The end time can’t be the same as the start time.' })
    return empty
  }
  if (wallClock(rule.firstDate, '12:00', rule.timezone) === null) {
    errors.push({ field: 'repeat.timezone', message: 'Choose a time zone first.' })
    return empty
  }
  if (rule.frequency === 'MONTHLY_BY_WEEKDAY') {
    if (!rule.monthWeek || !monthWeekChoices(rule.firstDate).includes(rule.monthWeek)) {
      errors.push({ field: 'repeat.frequency', message: 'Choose how this event repeats.' })
      return empty
    }
  }
  if (rule.ending === null) {
    errors.push({ field: 'repeat.ending', message: 'Choose how this event ends.' })
    return empty
  }
  if (rule.ending === 'AFTER_COUNT') {
    if (rule.count === null || !Number.isInteger(rule.count) || rule.count < SERIES_MIN || rule.count > SERIES_MAX) {
      errors.push({ field: 'repeat.count', message: `Choose ${SERIES_MIN} to ${SERIES_MAX} dates, including this one.` })
      return empty
    }
  } else {
    if (rule.until === null || !parseYmd(rule.until)) {
      errors.push({ field: 'repeat.until', message: 'Choose the last day.' })
      return empty
    }
    if (rule.until < rule.firstDate) {
      errors.push({ field: 'repeat.until', message: 'The last day can’t be before this event’s date.' })
      return empty
    }
  }
  if (rule.skipped.includes(rule.firstDate)) {
    errors.push({ field: 'repeat.skipped', message: 'The first date can’t be unticked. Change the date instead.' })
    return empty
  }

  // 1. Walk the rule. `baseline` is what would be created with nothing
  //    unticked; `created` is what will be. Their difference is the "added"
  //    dates (§12.187 answer 3).
  const skipped = new Set(rule.skipped)
  const target = rule.ending === 'AFTER_COUNT' ? rule.count! : SERIES_MAX
  const seen: string[] = []
  const baseline: string[] = []
  const created: string[] = []
  const monthNotes: { after: string; text: string; year: number }[] = []
  let capped = false
  let scanned = 0
  for (const c of candidates(rule)) {
    if (++scanned > SCAN_LIMIT) break
    if ('skippedMonth' in c) {
      monthNotes.push({ after: seen[seen.length - 1] ?? rule.firstDate, text: c.skippedMonth, year: c.year })
      continue
    }
    if (rule.ending === 'ON_DATE' && c.date > rule.until!) break
    if (created.length >= target) {
      if (rule.ending === 'ON_DATE') capped = true
      break
    }
    seen.push(c.date)
    if (baseline.length < target) baseline.push(c.date)
    if (!skipped.has(c.date)) created.push(c.date)
  }
  const last = created[created.length - 1] ?? rule.firstDate
  // The year is named only when the dates span more than one, so "February
  // is skipped" is never said twice about two different Februaries.
  const spansYears = last.slice(0, 4) !== rule.firstDate.slice(0, 4)
  for (const n of monthNotes) if (n.after < last) notes.push(n.text.replace('{year}', spansYears ? ` ${n.year}` : ''))
  if (capped) notes.push(`${SERIES_MAX} dates is the most for now. Your last date is ${shortDay(last)}.`)

  // 2. Pair each added date with an unticked date it replaces, in order.
  const added = created.filter((d) => !baseline.includes(d))
  const freed = baseline.filter((d) => skipped.has(d))
  const addedFor = new Map<string, string>()
  added.forEach((d, i) => { if (freed[i]) addedFor.set(d, freed[i]) })

  // 3. Times, per date, in local clock time on its own.
  const overnight = rule.endTime !== null && rule.endTime < rule.startTime
  const rows: SeriesRow[] = seen.filter((d) => d <= last).map((date) => {
    const included = !skipped.has(date)
    const ans = rule.times[date]
    const flags: DateFlag[] = []
    let startsAt: Date | null = null
    let endsAt: Date | null = null
    if (included) {
      const s = resolveTime(date, rule.startTime, rule.timezone, 'start', ans?.start)
      startsAt = s.at
      if (s.flag) flags.push(s.flag)
      if (rule.endTime !== null) {
        const endDay = overnight ? addDays(date, 1) : date
        const e = resolveTime(endDay, rule.endTime, rule.timezone, 'end', ans?.end)
        endsAt = e.at
        if (e.flag) flags.push(e.flag)
      }
    }
    return { date, original: date === rule.firstDate, included, addedFor: addedFor.get(date) ?? null, startsAt, endsAt, flags }
  })
  const createdRows = rows.filter((r) => r.included)

  // 4. What blocks publishing.
  if (createdRows.length < SERIES_MIN) {
    errors.push({ field: 'repeat.count', message: `A repeating event needs at least ${SERIES_MIN} dates.` })
  }
  for (const r of createdRows) {
    if (r.startsAt && r.endsAt && r.endsAt.getTime() <= r.startsAt.getTime()) {
      errors.push({ field: `repeat.times.${r.date}`, message: `${shortDay(r.date)} would end before it starts. Choose another time.` })
    }
  }
  for (let i = 0; i + 1 < createdRows.length; i++) {
    const a = createdRows[i], b = createdRows[i + 1]
    const aEnd = a.endsAt ?? a.startsAt
    if (aEnd && b.startsAt && aEnd.getTime() > b.startsAt.getTime()) {
      errors.push({ field: 'repeat.frequency', message: `Dates may not overlap: ${shortDay(a.date)} runs into ${shortDay(b.date)}.` })
      break
    }
  }
  const unresolved = createdRows.filter((r) => r.flags.some((f) => !f.resolved)).length

  return { rows, created: createdRows, notes, errors, unresolved }
}

/** "6 dates, Dec 11 to Jan 15" - the Publish step's line (R1-SCOPE 2.3). */
export function datesSummary(plan: SeriesPlan): string {
  const c = plan.created
  if (!c.length) return ''
  const a = parseYmd(c[0].date)!, b = parseYmd(c[c.length - 1].date)!
  return `${c.length} dates, ${MONTHS_SHORT[a.m - 1]} ${a.d} to ${MONTHS_SHORT[b.m - 1]} ${b.d}`
}
