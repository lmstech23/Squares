import {
  addDays, formatClock, monthWeekChoices, nthWeekday, ordinalSuffix, parseYmd, resolveTime, shortDay, wallClock,
  MONTHS, ORDINAL_WORD, WEEKDAYS,
  type DateFlag, type MonthWeek, type RepeatFrequency, type TimeAnswer,
} from '../seriesDates'

/**
 * SCHEDULING: THE DATES A SCHEDULE MAKES (SCHEDULING-SCOPE.md §1.1, §2, §4;
 * SCHEDULING-INTERFACE.md). The multi-rule successor of R1's `planSeries`.
 *
 * A schedule is one or more RULES, each with one start time (rulings 2-6):
 * every day, weekly or every two weeks on chosen weekdays, monthly by weekday
 * or by date (both worded from the rule's first day, §12.154 c, her ruling 1 at
 * G3), or one hand-picked date. Their slots are merged in date order. A slot is
 * (rule, day); its start time is its rule's.
 *
 * For ONE rule it plans exactly what R1's `planSeries` plans (test N11): the
 * same dates, unticked and added dates, clock-change flags and month notes.
 * Across rules it adds what the scope requires: the same session twice is
 * refused (N6); two sessions on one local day are refused for the first
 * release (ruling 5, N5); sessions may not overlap, judged by their actual
 * instants, and two equal starts always overlap, with or without end times
 * (§2.2, N7, N8 - R1's check missed equal starts with no end).
 *
 * Limits are PASSED IN (settings.ts; never from billing, N9): the upcoming
 * limit, the minimum, the horizon's last day, the scan bound, and - once G6
 * has measured it - the per-publish limit. Exceptions (skipped slots and
 * clock-change answers) are read only while live: a withdrawn one is history
 * and changes nothing (AC1, N13).
 *
 * PURE. No database, no clock, no browser API beyond Intl.
 */

export type RuleKind = RepeatFrequency | 'ONE_DATE'

export type ScheduleRule = {
  /** Stable within a schedule: the rule's id once published, its position in a draft. */
  key: string
  kind: RuleKind
  /** WEEKLY and EVERY_TWO_WEEKS only: 0 = Sunday ... 6 = Saturday. */
  weekdays: number[] | null
  /** MONTHLY_BY_WEEKDAY only: one of the choices the first day allows. */
  monthWeek: MonthWeek | null
  /** The rule's first day, "YYYY-MM-DD", in the schedule's time zone; for ONE_DATE, the date. */
  anchorDate: string
  /** "HH:MM", local clock. */
  startTime: string
  endTime: string | null
  /** The rule makes no slot on or after this day (a rule ended at a date, scope §2.4). */
  endsBefore: string | null
}

/**
 * NEVER (§12.223-§12.225): "Never end". The planner creates what the limits
 * allow (the horizon, the upcoming limit, the per-publish limit), exactly as
 * an "On a date" ending past the horizon would; nothing is generated later.
 * Distinct from null, which still means "not chosen yet" (N4 unchanged).
 */
export type ScheduleEnding = { kind: 'AFTER_COUNT'; count: number } | { kind: 'ON_DATE'; until: string } | { kind: 'NEVER' } | null

export type ScheduleException =
  | { kind: 'SKIP'; ruleKey: string; date: string; withdrawn?: boolean }
  | { kind: 'CLOCK_CHOICE'; ruleKey: string; date: string; start?: TimeAnswer; end?: TimeAnswer; withdrawn?: boolean }

export type Schedule = {
  timezone: string
  rules: ScheduleRule[]
  ending: ScheduleEnding
  exceptions: ScheduleException[]
}

export type PlanLimits = {
  upcomingMax: number
  seriesMin: number
  /** The last day a date may be offered (settings.horizonEnd). */
  horizonEnd: string
  /** For the horizon note's wording. */
  horizonMonths: number
  scanLimit: number
  /** Set at G6 by measurement; absent until then. */
  perPublishMax?: number
}

export type SlotRef = { ruleKey: string; date: string }

export type PlanRow = {
  ruleKey: string
  slotDate: string
  slotStartTime: string
  /** The schedule's earliest slot: it cannot be unticked. */
  first: boolean
  /** Ticked: will be created. */
  included: boolean
  /** The unticked slot this one replaces, when it was added because of it. */
  addedFor: SlotRef | null
  startsAt: Date | null
  endsAt: Date | null
  flags: DateFlag[]
}

export type PlanError = { field: string; message: string }

export type SchedulePlan = {
  /** Every row the host sees, in order: created slots and unticked ones in range. */
  rows: PlanRow[]
  /** Only the slots that will be created, in order. */
  created: PlanRow[]
  notes: string[]
  errors: PlanError[]
  /** Created slots with at least one unanswered clock-change flag. */
  unresolved: number
  skippedCount: number
}

const isClock = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const slotKey = (ruleKey: string, date: string) => `${ruleKey}|${date}`
const weekdayOf = (s: string) => {
  const p = parseYmd(s)!
  return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()
}
const daysBetween = (a: string, b: string) => {
  const pa = parseYmd(a)!, pb = parseYmd(b)!
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86_400_000)
}
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const pad = (n: number) => String(n).padStart(2, '0')

/** "Dec 14, 2027" */
export function longDay(s: string): string {
  const p = parseYmd(s)
  return p ? `${MONTHS[p.m - 1].slice(0, 3)} ${p.d}, ${p.y}` : s
}

type Candidate = { date: string } | { skippedMonth: string; year: number }

/** Every slot day one rule makes, in order, from its first day. Months that cannot hold one are reported. */
function* ruleSlots(r: ScheduleRule): Generator<Candidate> {
  if (r.kind === 'ONE_DATE') {
    yield { date: r.anchorDate }
    return
  }
  if (r.kind === 'DAILY') {
    for (let d = r.anchorDate; ; d = addDays(d, 1)) yield { date: d }
  }
  if (r.kind === 'WEEKLY' || r.kind === 'EVERY_TWO_WEEKS') {
    const days = new Set(r.weekdays ?? [])
    // Weeks run Sunday to Saturday (0 = Sunday, as the rules table stores them);
    // every two weeks counts from the week holding the first day.
    const weekStart = addDays(r.anchorDate, -weekdayOf(r.anchorDate))
    for (let d = r.anchorDate; ; d = addDays(d, 1)) {
      if (!days.has(weekdayOf(d))) continue
      if (r.kind === 'EVERY_TWO_WEEKS' && Math.floor(daysBetween(weekStart, d) / 7) % 2 !== 0) continue
      yield { date: d }
    }
  }
  // Monthly: the first day, then each later month (R1's rule, §12.154 b, c).
  const p = parseYmd(r.anchorDate)!
  const wd = weekdayOf(r.anchorDate)
  yield { date: r.anchorDate }
  let y = p.y, m = p.m
  for (;;) {
    m += 1
    if (m > 12) { m = 1; y += 1 }
    if (r.kind === 'MONTHLY_BY_DATE') {
      if (p.d <= daysInMonth(y, m)) yield { date: `${y}-${pad(m)}-${pad(p.d)}` }
      else yield { skippedMonth: `${MONTHS[m - 1]}{year} is skipped: it has no ${p.d}${ordinalSuffix(p.d)}.`, year: y }
    } else {
      const hit = nthWeekday(y, m, wd, r.monthWeek ?? 'FIRST')
      if (hit) yield { date: hit }
      else yield { skippedMonth: `${MONTHS[m - 1]}{year} is skipped: it has no ${ORDINAL_WORD[r.monthWeek ?? 'FIRST']} ${WEEKDAYS[wd]}.`, year: y }
    }
  }
}

type Slot = { ruleKey: string; ruleIndex: number; date: string; startTime: string }

/**
 * The first pair of sessions that overlap, by actual instants, or null.
 * Two equal starts always overlap, with or without end times; a session with
 * no end occupies its start instant (scope §2.2).
 */
export function findOverlap<T extends { startsAt: Date | null; endsAt: Date | null }>(sessions: readonly T[]): [T, T] | null {
  const timed = sessions.filter((s) => s.startsAt).slice().sort((a, b) => a.startsAt!.getTime() - b.startsAt!.getTime())
  for (let i = 0; i + 1 < timed.length; i++) {
    const a = timed[i], b = timed[i + 1]
    if (a.startsAt!.getTime() === b.startsAt!.getTime()) return [a, b]
    const aEnd = a.endsAt ?? a.startsAt!
    if (aEnd.getTime() > b.startsAt!.getTime()) return [a, b]
  }
  return null
}

/** The plan for a schedule. Errors and unanswered flags block publishing; the preview shows them. */
export function planSchedule(schedule: Schedule, limits: PlanLimits): SchedulePlan {
  const errors: PlanError[] = []
  const notes: string[] = []
  const empty = (): SchedulePlan => ({ rows: [], created: [], notes, errors, unresolved: 0, skippedCount: 0 })
  const tz = schedule.timezone
  const rules = schedule.rules

  // ---- 0. What has to be right before any date is worked out.
  if (rules.length === 0) {
    errors.push({ field: 'schedule.rules', message: 'Choose a schedule first.' })
    return empty()
  }
  const keys = new Set<string>()
  for (const [i, r] of rules.entries()) {
    const f = `schedule.rules.${i}`
    if (!r.key || keys.has(r.key)) { errors.push({ field: f, message: 'Each part of the schedule needs its own key.' }); return empty() }
    keys.add(r.key)
    if (!parseYmd(r.anchorDate)) { errors.push({ field: `${f}.anchorDate`, message: 'Choose the date first.' }); return empty() }
    if (!isClock(r.startTime)) { errors.push({ field: `${f}.startTime`, message: 'Choose a start time first.' }); return empty() }
    if (r.endTime !== null && !isClock(r.endTime)) { errors.push({ field: `${f}.endTime`, message: 'Enter a valid end time.' }); return empty() }
    if (r.endTime !== null && r.endTime === r.startTime) {
      errors.push({ field: `${f}.endTime`, message: 'The end time can’t be the same as the start time.' })
      return empty()
    }
    if (r.kind === 'WEEKLY' || r.kind === 'EVERY_TWO_WEEKS') {
      const w = r.weekdays ?? []
      if (w.length === 0 || w.length > 7 || new Set(w).size !== w.length || w.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
        errors.push({ field: `${f}.weekdays`, message: 'Choose the days.' })
        return empty()
      }
    }
    if (r.kind === 'MONTHLY_BY_WEEKDAY' && (!r.monthWeek || !monthWeekChoices(r.anchorDate).includes(r.monthWeek))) {
      errors.push({ field: `${f}.monthWeek`, message: 'Choose how this event repeats.' })
      return empty()
    }
    if (r.endsBefore !== null && (!parseYmd(r.endsBefore) || r.endsBefore <= r.anchorDate)) {
      errors.push({ field: `${f}.endsBefore`, message: 'A part of the schedule ends before it starts.' })
      return empty()
    }
  }
  if (wallClock(rules[0].anchorDate, '12:00', tz) === null) {
    errors.push({ field: 'schedule.timezone', message: 'Choose a time zone first.' })
    return empty()
  }
  const ending = schedule.ending
  const allOneDate = rules.every((r) => r.kind === 'ONE_DATE')
  if (ending === null && !allOneDate) {
    errors.push({ field: 'schedule.ending', message: 'Choose a date, or tick Never end.' })
    return empty()
  }
  if (ending?.kind === 'AFTER_COUNT') {
    if (!Number.isInteger(ending.count) || ending.count < limits.seriesMin) {
      errors.push({ field: 'schedule.ending', message: `Choose at least ${limits.seriesMin} sessions.` })
      return empty()
    }
    if (ending.count > limits.upcomingMax) {
      errors.push({ field: 'schedule.ending', message: `A schedule can have up to ${limits.upcomingMax} upcoming sessions. Choose ${limits.upcomingMax} or fewer.` })
      return empty()
    }
  }
  const firstDay = rules.map((r) => r.anchorDate).sort()[0]
  if (ending?.kind === 'ON_DATE') {
    if (!parseYmd(ending.until)) { errors.push({ field: 'schedule.ending', message: 'Choose the last day.' }); return empty() }
    if (ending.until < firstDay) { errors.push({ field: 'schedule.ending', message: 'The last day can’t be before this event’s date.' }); return empty() }
  }

  // ---- Exceptions: only live ones count (AC1).
  const skipped = new Set<string>()
  const answers = new Map<string, { start?: TimeAnswer; end?: TimeAnswer }>()
  for (const x of schedule.exceptions) {
    if (x.withdrawn) continue
    const k = slotKey(x.ruleKey, x.date)
    if (x.kind === 'SKIP') {
      if (skipped.has(k)) { errors.push({ field: 'schedule.exceptions', message: `${shortDay(x.date)} is skipped twice.` }); return empty() }
      skipped.add(k)
    } else {
      if (answers.has(k)) { errors.push({ field: 'schedule.exceptions', message: `${shortDay(x.date)} has two clock-change answers.` }); return empty() }
      answers.set(k, { start: x.start, end: x.end })
    }
  }

  // ---- 1. Walk the merged slots. `baseline` is what would be created with
  //         nothing unticked; `created` is what will be. Their difference is
  //         the "added" slots (§12.187 answer 3).
  const gens = rules.map((r) => ruleSlots(r))
  const heads: (Candidate | null)[] = gens.map((g) => g.next().value ?? null)
  const monthNotes: { after: string; text: string; year: number }[] = []
  const seen: Slot[] = []
  const baseline: string[] = []
  const created: string[] = []
  const target = ending?.kind === 'AFTER_COUNT' ? ending.count : limits.upcomingMax
  let capped = false, horizonCut = false, scanHit = false, scanned = 0, isFirst = true

  const nextSlot = (): Slot | null => {
    for (;;) {
      let best = -1
      for (let i = 0; i < heads.length; i++) {
        const h = heads[i]
        if (!h) continue
        if ('skippedMonth' in h) {
          // A month note is reported in order and the walk moves on.
          monthNotes.push({ after: seen[seen.length - 1]?.date ?? firstDay, text: h.skippedMonth, year: h.year })
          heads[i] = gens[i].next().value ?? null
          scanned += 1
          i = -1
          continue
        }
        if (rules[i].endsBefore !== null && h.date >= rules[i].endsBefore!) { heads[i] = null; continue }
        if (best === -1) { best = i; continue }
        const b = heads[best] as { date: string }
        if (h.date < b.date || (h.date === b.date && rules[i].startTime < rules[best].startTime)) best = i
      }
      if (best === -1) return null
      const h = heads[best] as { date: string }
      heads[best] = gens[best].next().value ?? null
      return { ruleKey: rules[best].key, ruleIndex: best, date: h.date, startTime: rules[best].startTime }
    }
  }

  for (;;) {
    const s = nextSlot()
    if (!s) break
    if (++scanned > limits.scanLimit) { scanHit = true; break }
    // R1's order: the ending day, then the count; then the horizon.
    if (ending?.kind === 'ON_DATE' && s.date > ending.until) break
    if (isFirst) {
      isFirst = false
      if (skipped.has(slotKey(s.ruleKey, s.date))) {
        errors.push({ field: 'schedule.skipped', message: 'The first date can’t be unticked. Change the date instead.' })
        return empty()
      }
    }
    if (created.length >= target) {
      if (ending?.kind !== 'AFTER_COUNT') capped = true
      break
    }
    if (s.date > limits.horizonEnd) { horizonCut = true; break }
    seen.push(s)
    const k = slotKey(s.ruleKey, s.date)
    if (baseline.length < target) baseline.push(k)
    if (!skipped.has(k)) created.push(k)
  }

  const lastKey = created[created.length - 1]
  const lastIndex = lastKey ? seen.findIndex((s) => slotKey(s.ruleKey, s.date) === lastKey) : -1
  const last = lastIndex >= 0 ? seen[lastIndex].date : firstDay
  const spansYears = last.slice(0, 4) !== firstDay.slice(0, 4)
  for (const n of monthNotes) if (n.after < last) notes.push(n.text.replace('{year}', spansYears ? ` ${n.year}` : ''))
  if (capped) notes.push(`A schedule can have up to ${limits.upcomingMax} upcoming sessions. Your last date is ${shortDay(last)}.`)
  if (horizonCut) notes.push(`Dates stop at ${longDay(last)}. Sessions can be offered up to ${limits.horizonMonths} months ahead.`)
  if (scanHit) {
    errors.push({ field: 'schedule.ending', message: `Daali looked through ${limits.scanLimit} possible dates and stopped. Choose a nearer end date.` })
  }

  // ---- 2. Pair each added slot with an unticked slot it replaces, in order.
  const added = created.filter((k) => !baseline.includes(k))
  const freed = baseline.filter((k) => skipped.has(k))
  const addedFor = new Map<string, SlotRef>()
  added.forEach((k, i) => {
    if (freed[i]) { const [ruleKey, date] = freed[i].split('|'); addedFor.set(k, { ruleKey, date }) }
  })

  // ---- 3. Times, per slot, in local clock time on its own.
  const firstSlot = seen[0]
  const rows: PlanRow[] = seen.slice(0, lastIndex + 1).map((s) => {
    const r = rules[s.ruleIndex]
    const k = slotKey(s.ruleKey, s.date)
    const included = !skipped.has(k)
    const ans = answers.get(k)
    const flags: DateFlag[] = []
    let startsAt: Date | null = null
    let endsAt: Date | null = null
    if (included) {
      const st = resolveTime(s.date, r.startTime, tz, 'start', ans?.start)
      startsAt = st.at
      if (st.flag) flags.push(st.flag)
      if (r.endTime !== null) {
        const endDay = r.endTime < r.startTime ? addDays(s.date, 1) : s.date
        const en = resolveTime(endDay, r.endTime, tz, 'end', ans?.end)
        endsAt = en.at
        if (en.flag) flags.push(en.flag)
      }
    }
    return {
      ruleKey: s.ruleKey, slotDate: s.date, slotStartTime: r.startTime,
      first: s === firstSlot, included, addedFor: addedFor.get(k) ?? null, startsAt, endsAt, flags,
    }
  })
  const createdRows = rows.filter((r) => r.included)

  // ---- 4. What blocks publishing.
  if (createdRows.length < limits.seriesMin) {
    errors.push({ field: 'schedule.ending', message: `A repeating event needs at least ${limits.seriesMin} dates.` })
  }
  if (limits.perPublishMax !== undefined && createdRows.length > limits.perPublishMax) {
    errors.push({ field: 'schedule.ending', message: `Up to ${limits.perPublishMax} sessions can be published at once.` })
  }
  for (const r of createdRows) {
    if (r.startsAt && r.endsAt && r.endsAt.getTime() <= r.startsAt.getTime()) {
      errors.push({ field: `schedule.times.${r.ruleKey}.${r.slotDate}`, message: `${shortDay(r.slotDate)} would end before it starts. Choose another time.` })
    }
  }
  const byDay = new Map<string, PlanRow[]>()
  for (const r of createdRows) byDay.set(r.slotDate, [...(byDay.get(r.slotDate) ?? []), r])
  for (const [day, list] of byDay) {
    if (list.length < 2) continue
    const times = list.map((r) => r.slotStartTime)
    const dup = times.find((t, i) => times.indexOf(t) !== i)
    errors.push(dup !== undefined
      ? { field: 'schedule.rules', message: `The same session appears twice: ${shortDay(day)} at ${formatClock(dup)}.` }
      : { field: 'schedule.rules', message: `One session a day for now: ${shortDay(day)} has ${list.length}.` })
    break
  }
  const clash = findOverlap(createdRows)
  if (clash) {
    errors.push({ field: 'schedule.rules', message: `Sessions may not overlap: ${shortDay(clash[0].slotDate)} runs into ${shortDay(clash[1].slotDate)}.` })
  }
  const unresolved = createdRows.filter((r) => r.flags.some((f) => !f.resolved)).length

  return { rows, created: createdRows, notes, errors, unresolved, skippedCount: rows.length - createdRows.length }
}
