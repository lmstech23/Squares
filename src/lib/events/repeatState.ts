import type { DraftRepeat } from '@/domain/draftDetails'
import type { DraftSchedule, DraftScheduleRule } from '@/domain/scheduling/schedule'
import { scheduleFromDraft } from '@/domain/scheduling/schedule'
import { planSchedule, type SchedulePlan } from '@/domain/scheduling/engine'
import { INITIAL_SCHEDULING_SETTINGS, horizonEnd } from '@/domain/scheduling/settings'
import {
  MONTHS, ORDINAL_WORD, WEEKDAYS, formatClock, monthWeekChoices, ordinalSuffix, parseYmd,
  type MonthWeek, type TimeAnswer,
} from '@/domain/seriesDates'

/**
 * THE EDITOR'S SCHEDULING STATE (G7; SCHEDULING-INTERFACE.md; the approved
 * mockup of §12.213). Formerly R1's "Does this event repeat?" state: the same
 * module, now holding the Scheduling step's choices.
 *
 *   frequency   '' until chosen (first open, V3CarryIn), then One time, Daily,
 *               Weekly, Every 2 weeks, Monthly or Custom dates (V2Frequency).
 *   startsOn, start, end
 *               carried in from Verify Details on first open (V3CarryIn); the
 *               event's own date and times are then set FROM the schedule's
 *               first session when it saves (SCHEDULING-INTERFACE.md item 17).
 *   weekdays    the day squares (weekly, every 2 weeks); with "Different times
 *               for other days", one time per chosen day (rulings 3-5).
 *   monthly     two choices worded from the start date - no free lists (her
 *               ruling 1 at G3, §12.154 c).
 *   custom      hand-picked dates, each with its own time (rulings 5, 6).
 *   ending      "Repeat until" a date, or "Never end" (§12.223-§12.225). The
 *               screen no longer offers "After N sessions"; the engine and its
 *               approved tests keep it, unused (§12.223).
 *   skipped, times
 *               unticked dates and clock-change answers, BY SLOT (rule, day)
 *               (scope §2.7): rule keys are stable - 'r1' for one rule, 'd<0-6>'
 *               per weekday with different times, 'c<YYYY-MM-DD>' per custom date.
 *
 * What is saved (`repeatBody`) is the draft's `schedule` shape, validated
 * strictly on the server (scheduling/schedule.ts). The dates shown
 * (`repeatPlan`) come from the same planner, limits and horizon publishing
 * uses, so what the host approves is what is created.
 *
 * PURE. No Prisma, no Next, no clock (today is passed in).
 */

export type Frequency = '' | 'ONE_TIME' | 'DAILY' | 'WEEKLY' | 'EVERY_TWO_WEEKS' | 'MONTHLY' | 'CUSTOM'
export type SlotRef = { rule: string; date: string }
export type SlotAnswer = SlotRef & { start?: TimeAnswer; end?: TimeAnswer }

export type RepeatState = {
  frequency: Frequency
  startsOn: string
  start: string
  end: string
  weekdays: number[]
  differentTimes: boolean
  /** With different times: one session time per chosen weekday. */
  dayTimes: Record<string, { start: string; end: string }>
  /** Monthly: '' (not chosen), 'BY_DATE', or 'MONTHLY_BY_WEEKDAY:<week>'. */
  monthly: string
  custom: { date: string; start: string; end: string }[]
  ending: 'AFTER_COUNT' | 'ON_DATE' | 'NEVER' | null
  /** The "After [ ] sessions" box, as typed. */
  count: string
  until: string
  skipped: SlotRef[]
  times: SlotAnswer[]
}

export const NO_REPEAT: RepeatState = {
  frequency: '', startsOn: '', start: '', end: '', weekdays: [], differentTimes: false, dayTimes: {},
  monthly: '', custom: [], ending: null, count: '', until: '', skipped: [], times: [],
}

/** The event's own fields the schedule starts from (Verify Details). */
export type RepeatFields = { date: string; start: string; end: string; timezone: string }

const weekdayOf = (date: string): number => {
  const p = parseYmd(date)
  return p ? new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay() : 0
}

/** First open (V3CarryIn): the date, time and time zone already on Verify Details; nothing chosen yet. */
export function carryIn(f: RepeatFields): RepeatState {
  return { ...NO_REPEAT, startsOn: f.date, start: f.start, end: f.end, weekdays: f.date ? [weekdayOf(f.date)] : [] }
}

/** Is a repeating schedule chosen? ('' and One time are not.) */
export const repeats = (s: RepeatState): boolean => s.frequency !== '' && s.frequency !== 'ONE_TIME'

/** The Frequency drop-down (V2Frequency). "One time" first: a schedule is never assumed. */
export function repeatChoices(date: string): { value: Exclude<Frequency, ''>; label: string }[] {
  void date
  return [
    { value: 'ONE_TIME', label: 'One time' },
    { value: 'DAILY', label: 'Daily' },
    { value: 'WEEKLY', label: 'Weekly' },
    { value: 'EVERY_TWO_WEEKS', label: 'Every 2 weeks' },
    { value: 'MONTHLY', label: 'Monthly' },
    { value: 'CUSTOM', label: 'Custom dates' },
  ]
}

/**
 * The choice still valid for this date. A monthly-by-weekday choice follows
 * the date to its own week when the date moves (the drop-down shows the new
 * wording); anything else is kept as it is.
 */
export function choiceForDate(choice: string, date: string): string {
  const [f, w] = choice.split(':')
  if (f !== 'MONTHLY_BY_WEEKDAY' || !date) return choice
  const allowed = monthWeekChoices(date)
  return w && allowed.includes(w as MonthWeek) ? choice : `MONTHLY_BY_WEEKDAY:${allowed[0]}`
}

/** Monthly's choices, worded from the start date (V2Monthly): "The 9th of every month", "The second Saturday of every month". */
export function monthlyChoices(startsOn: string): { value: string; label: string }[] {
  const p = parseYmd(startsOn)
  if (!p) return []
  const day = WEEKDAYS[weekdayOf(startsOn)]
  return [
    { value: 'BY_DATE', label: `The ${p.d}${ordinalSuffix(p.d)} of every month` },
    ...monthWeekChoices(startsOn).map((w) => ({ value: `MONTHLY_BY_WEEKDAY:${w}`, label: `The ${ORDINAL_WORD[w]} ${day} of every month` })),
  ]
}

const isClock = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const isDate = (v: string) => parseYmd(v) !== null

/** The rules the choices describe, or null while something they need is missing. */
function rulesOf(s: RepeatState): DraftScheduleRule[] | null {
  const timed = (r: Omit<DraftScheduleRule, 'startTime' | 'endTime'>, start: string, end: string): DraftScheduleRule | null =>
    isClock(start) ? { ...r, startTime: start, ...(isClock(end) && end !== start ? { endTime: end } : {}) } : null
  if (s.frequency === 'CUSTOM') {
    const rules = s.custom.filter((c) => isDate(c.date)).map((c) => timed({ key: `c${c.date}`, kind: 'ONE_DATE', anchorDate: c.date }, c.start, c.end))
    return rules.length && rules.every(Boolean) ? (rules as DraftScheduleRule[]) : null
  }
  if (!isDate(s.startsOn)) return null
  if (s.frequency === 'DAILY') { const r = timed({ key: 'r1', kind: 'DAILY', anchorDate: s.startsOn }, s.start, s.end); return r ? [r] : null }
  if (s.frequency === 'WEEKLY' || s.frequency === 'EVERY_TWO_WEEKS') {
    const days = [...new Set(s.weekdays)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b)
    if (!days.length) return null
    if (!s.differentTimes) {
      const r = timed({ key: 'r1', kind: s.frequency, weekdays: days, anchorDate: s.startsOn }, s.start, s.end)
      return r ? [r] : null
    }
    const rules = days.map((d) => timed({ key: `d${d}`, kind: s.frequency as 'WEEKLY', weekdays: [d], anchorDate: s.startsOn }, s.dayTimes[d]?.start ?? '', s.dayTimes[d]?.end ?? ''))
    return rules.every(Boolean) ? (rules as DraftScheduleRule[]) : null
  }
  if (s.frequency === 'MONTHLY') {
    const choice = choiceForDate(s.monthly, s.startsOn)
    if (choice === 'BY_DATE') { const r = timed({ key: 'r1', kind: 'MONTHLY_BY_DATE', anchorDate: s.startsOn }, s.start, s.end); return r ? [r] : null }
    const [f, w] = choice.split(':')
    if (f !== 'MONTHLY_BY_WEEKDAY' || !w) return null
    const r = timed({ key: 'r1', kind: 'MONTHLY_BY_WEEKDAY', monthWeek: w as MonthWeek, anchorDate: s.startsOn }, s.start, s.end)
    return r ? [r] : null
  }
  return null
}

function bodyWith(s: RepeatState, ending: DraftSchedule['ending']): DraftSchedule | null {
  if (!repeats(s)) return null
  const rules = rulesOf(s)
  if (!rules) return null
  const keys = new Set(rules.map((r) => r.key))
  const skipped = s.skipped.filter((x) => keys.has(x.rule)).sort((a, b) => (a.date + a.rule).localeCompare(b.date + b.rule))
  const times = s.times.filter((x) => keys.has(x.rule) && (x.start || x.end))
  return { rules, ending, skipped, times }
}

/**
 * What events.setSchedule is sent: null for no schedule (nothing chosen, or
 * One time). Also null while what a rule needs is missing, so nothing is saved
 * over what is stored. An ending is saved only once it is complete ("After"
 * with 2 to the upcoming limit, "On" with a date); until then the schedule is
 * kept without one, which publishing refuses with "Choose a date, or tick
 * Never end." (§12.248) - so a half-typed box never makes the whole save fail. Hand-picked dates
 * need no ending.
 */
export function repeatBody(s: RepeatState, f: RepeatFields): DraftSchedule | null {
  void f
  const n = /^\d{1,3}$/.test(s.count) ? Number(s.count) : NaN
  let ending: DraftSchedule['ending'] = null
  if (s.ending === 'AFTER_COUNT' && n >= INITIAL_SCHEDULING_SETTINGS.seriesMin && n <= INITIAL_SCHEDULING_SETTINGS.upcomingMax) ending = { kind: 'AFTER_COUNT', count: n }
  if (s.ending === 'ON_DATE' && isDate(s.until)) ending = { kind: 'ON_DATE', until: s.until }
  if (s.ending === 'NEVER') ending = { kind: 'NEVER' }
  return bodyWith(s, ending)
}

/**
 * The dates the step shows, from the same planner, limits and horizon the
 * publish command uses - planned from what is TYPED, so "After 61 sessions"
 * shows its refusal here even though the save holds the ending back.
 */
export function repeatPlan(s: RepeatState, f: RepeatFields, today?: string): SchedulePlan | null {
  if (!f.timezone) return null
  const n = s.count.trim() === '' ? NaN : Number(s.count)
  const ending: DraftSchedule['ending'] = s.ending === 'AFTER_COUNT' ? (Number.isFinite(n) ? { kind: 'AFTER_COUNT', count: n } : null)
    : s.ending === 'ON_DATE' && isDate(s.until) ? { kind: 'ON_DATE', until: s.until }
    : s.ending === 'NEVER' ? { kind: 'NEVER' } : null
  const body = bodyWith(s, ending)
  if (!body) return null
  const st = INITIAL_SCHEDULING_SETTINGS
  return planSchedule(scheduleFromDraft(body, f.timezone), {
    upcomingMax: st.upcomingMax, seriesMin: st.seriesMin, scanLimit: st.scanLimit, perPublishMax: st.perPublishMax,
    horizonMonths: st.horizonMonths, horizonEnd: today ? horizonEnd(today, st.horizonMonths) : '9999-12-31',
  })
}

/** The editor's state from what is stored: the scheduling `schedule`, or R1's flat `repeat` (ruling 20). */
export function repeatStateFrom(stored: DraftSchedule | DraftRepeat | null): RepeatState {
  if (!stored) return NO_REPEAT
  if ('frequency' in stored) {
    // R1's one rule, as the Scheduling step shows it.
    const r = stored
    const s: RepeatState = {
      ...NO_REPEAT, startsOn: r.firstDate, start: r.startTime, end: r.endTime ?? '',
      frequency: r.frequency === 'MONTHLY_BY_WEEKDAY' || r.frequency === 'MONTHLY_BY_DATE' ? 'MONTHLY' : r.frequency,
      weekdays: r.frequency === 'WEEKLY' || r.frequency === 'EVERY_TWO_WEEKS' ? [weekdayOf(r.firstDate)] : [],
      monthly: r.frequency === 'MONTHLY_BY_DATE' ? 'BY_DATE' : r.frequency === 'MONTHLY_BY_WEEKDAY' ? `MONTHLY_BY_WEEKDAY:${r.monthWeek}` : '',
      ending: r.ending ?? null, count: r.count !== undefined ? String(r.count) : '', until: r.until ?? '',
      skipped: r.skipped.map((date) => ({ rule: 'r1', date })),
      times: Object.entries(r.times ?? {}).map(([date, a]) => ({ rule: 'r1', date, ...a })),
    }
    return s
  }
  const rules = stored.rules
  const first = rules[0]
  const base: RepeatState = {
    ...NO_REPEAT,
    ending: stored.ending?.kind ?? null,
    count: stored.ending?.kind === 'AFTER_COUNT' ? String(stored.ending.count) : '',
    until: stored.ending?.kind === 'ON_DATE' ? stored.ending.until : '',
    skipped: stored.skipped.map((x) => ({ rule: x.rule, date: x.date })),
    times: stored.times.map((x) => ({ ...x })),
  }
  if (rules.every((r) => r.kind === 'ONE_DATE')) {
    return { ...base, frequency: 'CUSTOM', custom: rules.map((r) => ({ date: r.anchorDate, start: r.startTime, end: r.endTime ?? '' })) }
  }
  const common = { startsOn: first.anchorDate, start: first.startTime, end: first.endTime ?? '' }
  if (first.kind === 'DAILY') return { ...base, ...common, frequency: 'DAILY' }
  if (first.kind === 'MONTHLY_BY_DATE') return { ...base, ...common, frequency: 'MONTHLY', monthly: 'BY_DATE' }
  if (first.kind === 'MONTHLY_BY_WEEKDAY') return { ...base, ...common, frequency: 'MONTHLY', monthly: `MONTHLY_BY_WEEKDAY:${first.monthWeek}` }
  if (rules.length === 1) return { ...base, ...common, frequency: first.kind as 'WEEKLY', weekdays: [...(first.weekdays ?? [])] }
  return {
    ...base, ...common, frequency: first.kind as 'WEEKLY', differentTimes: true,
    weekdays: rules.map((r) => r.weekdays![0]),
    dayTimes: Object.fromEntries(rules.map((r) => [String(r.weekdays![0]), { start: r.startTime, end: r.endTime ?? '' }])),
  }
}

/**
 * The session time a slot's rule gives it, as the host set it: 'r1' the one
 * session time, 'd<weekday>' that day's time, 'c<date>' that date's time.
 * Null when the rule has no time.
 */
function sessionTimeOf(s: RepeatState, rule: string): string | null {
  const pair = (t: { start: string; end: string } | undefined) => (t ? `${t.start}-${t.end}` : null)
  if (rule === 'r1') return pair({ start: s.start, end: s.end })
  const day = /^d([0-6])$/.exec(rule)
  if (day) return pair(s.dayTimes[day[1]])
  const date = /^c(\d{4}-\d{2}-\d{2})$/.exec(rule)
  if (date) return pair(s.custom.find((c) => c.date === date[1]))
  return null
}

/**
 * "+ Different times for other days" on or off (G7, §12.248 item 3). The same
 * dates keep their unticks: with one time every slot is rule 'r1'; with a time
 * per day it is 'd<weekday>', so each is moved to its new key for the same
 * date. A clock-change answer moves with it only while its session time is the
 * same as before the switch; one whose time the switch changes was given for a
 * different clock time, so it is cleared and asked again.
 */
export function withDifferentTimes(s: RepeatState, on: boolean): RepeatState {
  const rekey = (rule: string, date: string) => (on ? (rule === 'r1' ? `d${weekdayOf(date)}` : rule) : (/^d[0-6]$/.test(rule) ? 'r1' : rule))
  const next: RepeatState = {
    ...s,
    differentTimes: on,
    dayTimes: on ? Object.fromEntries(s.weekdays.map((d) => [d, s.dayTimes[d] ?? { start: s.start, end: s.end }])) : s.dayTimes,
    skipped: s.skipped.map((x) => ({ ...x, rule: rekey(x.rule, x.date) })),
  }
  next.times = s.times
    .map((x) => ({ before: sessionTimeOf(s, x.rule), answer: { ...x, rule: rekey(x.rule, x.date) } }))
    .filter(({ before, answer }) => before !== null && before === sessionTimeOf(next, answer.rule))
    .map(({ answer }) => answer)
  return next
}

/**
 * CLOCK-CHANGE ANSWERS ARE FOR ONE CLOCK TIME (§12.248, settling AC11). After
 * any change in the step, an answer whose slot's session time changed is
 * cleared, so the night is asked about again; changing one day's time clears
 * only that day's answers. When the start date moves, an answer whose date is
 * no longer in the schedule is cleared too (so if the date comes back it is
 * asked again); answers for dates still there, at the same time, are kept.
 * Unticked dates are never touched: they stay with their calendar dates.
 * An answer the change re-keyed ("Different times", above) or just gave is
 * left as it is.
 */
export function keepValidAnswers(prev: RepeatState, next: RepeatState, f: RepeatFields, today?: string): RepeatState {
  const same = (a: SlotRef, b: SlotRef) => a.rule === b.rule && a.date === b.date
  let times = next.times.filter((x) => {
    if (!prev.times.some((p) => same(p, x))) return true
    return sessionTimeOf(prev, x.rule) === sessionTimeOf(next, x.rule)
  })
  if (prev.startsOn !== next.startsOn && times.length) {
    const plan = repeatPlan({ ...next, times }, f, today)
    if (plan) times = times.filter((x) => plan.rows.some((r) => r.ruleKey === x.rule && r.slotDate === x.date))
  }
  return times.length === next.times.length ? next : { ...next, times }
}

/**
 * THE TIME ZONE CHANGED (§12.248 item 1). Every clock-change answer was given
 * for the old zone's clocks, so every one is cleared and asked again. Unticked
 * dates are kept: they are calendar dates in the event's own zone.
 */
export function afterZoneChange(s: RepeatState): RepeatState {
  return s.times.length ? { ...s, times: [] } : s
}

/** Tick or untick a date. The schedule's first session cannot be unticked (change Starts on instead). */
export function toggleDate(s: RepeatState, slot: SlotRef, first: SlotRef | null): RepeatState {
  if (first && slot.rule === first.rule && slot.date === first.date) return s
  const has = s.skipped.some((x) => x.rule === slot.rule && x.date === slot.date)
  const skipped = has ? s.skipped.filter((x) => !(x.rule === slot.rule && x.date === slot.date)) : [...s.skipped, slot]
  return { ...s, skipped }
}

/** Record (or clear, with null) the host's answer for one time on one clock-change night, for one slot. */
export function answerTime(s: RepeatState, slot: SlotRef, which: 'start' | 'end', answer: TimeAnswer | null): RepeatState {
  const others = s.times.filter((x) => !(x.rule === slot.rule && x.date === slot.date))
  const cur: SlotAnswer = { ...(s.times.find((x) => x.rule === slot.rule && x.date === slot.date) ?? slot) }
  if (answer) cur[which] = answer
  else delete cur[which]
  return { ...s, times: cur.start || cur.end ? [...others, cur] : others }
}

/** "Save and continue" is off while the plan is missing, refused, or has an unanswered clock-change night (AC10). */
export function canContinue(s: RepeatState, plan: SchedulePlan | null): boolean {
  if (!repeats(s)) return true
  return plan !== null && plan.errors.length === 0 && plan.unresolved === 0 && plan.created.length > 0
}

/** Where a refused "Save and continue" points (§12.228): the field its message sits beside. */
export type ScheduleProblemAt = 'weekdays' | 'startsOn' | 'time' | 'dates' | 'until' | 'clock' | 'yourDates'
export type ScheduleProblem = { at: ScheduleProblemAt; message: string }

/** The message for "Repeat until" left empty with "Never end" unticked (§12.228 item 11, her words). */
export const UNTIL_MISSING = 'Choose a date, or tick Never end.'

/**
 * WHY "SAVE AND CONTINUE" IS REFUSED (§12.228): null when the step may
 * continue, otherwise the first thing to fix, in plain words, and the field it
 * belongs beside. Never refuses where canContinue would not, and refuses
 * everywhere canContinue does, so a refusal always has a message. The one
 * addition: an "After N sessions" ending carried in from before §12.223 is no
 * longer on the screen, so it asks for a date or "Never end" instead of
 * continuing with a choice the host cannot see.
 */
export function scheduleProblem(s: RepeatState, plan: SchedulePlan | null): ScheduleProblem | null {
  if (!repeats(s)) return null
  const weekly = s.frequency === 'WEEKLY' || s.frequency === 'EVERY_TWO_WEEKS'
  if (s.frequency === 'CUSTOM') {
    const dated = s.custom.filter((c) => isDate(c.date))
    if (dated.length < INITIAL_SCHEDULING_SETTINGS.seriesMin) {
      return { at: 'dates', message: `A repeating event needs at least ${INITIAL_SCHEDULING_SETTINGS.seriesMin} dates.` }
    }
    if (dated.some((c) => !isClock(c.start))) return { at: 'dates', message: 'Choose a start time for each date.' }
  } else {
    if (!isDate(s.startsOn)) return { at: 'startsOn', message: 'Choose a start date.' }
    if (weekly && s.weekdays.length === 0) return { at: 'weekdays', message: 'Choose at least one day to repeat on.' }
    const starts = weekly && s.differentTimes ? s.weekdays.map((d) => s.dayTimes[d]?.start ?? '') : [s.start]
    if (starts.some((t) => !isClock(t))) return { at: 'time', message: 'Choose a start time.' }
    if (s.ending !== 'NEVER' && !(s.ending === 'ON_DATE' && isDate(s.until))) return { at: 'until', message: UNTIL_MISSING }
  }
  if (!plan) return { at: 'yourDates', message: 'Choose a schedule first.' }
  const err = plan.errors[0]
  if (err) {
    const at: ScheduleProblemAt = err.field === 'schedule.ending' ? (s.frequency === 'CUSTOM' ? 'dates' : 'until') : 'yourDates'
    return { at, message: err.message }
  }
  if (plan.unresolved > 0) {
    return { at: 'clock', message: plan.unresolved === 1 ? 'Choose a time for this date, or skip it.' : `Choose a time for each of the ${plan.unresolved} marked dates, or skip them.` }
  }
  if (plan.created.length === 0) return { at: 'yourDates', message: 'Choose a schedule first.' }
  return null
}

/**
 * The event's own date, start and end, from the schedule's first session
 * (SCHEDULING-INTERFACE.md item 17), as the details save sends them.
 */
export function firstSessionFields(s: RepeatState, plan: SchedulePlan | null): { date: string; start: string; end: string } | null {
  const first = plan?.created[0]
  if (!first) return null
  if (s.frequency === 'CUSTOM') {
    const c = s.custom.find((x) => `c${x.date}` === first.ruleKey)
    return c ? { date: c.date, start: c.start, end: c.end } : null
  }
  if (s.differentTimes) {
    const d = s.dayTimes[first.ruleKey.slice(1)]
    return d ? { date: first.slotDate, start: d.start, end: d.end } : null
  }
  return { date: first.slotDate, start: s.start, end: s.end }
}

// ---------------------------------------------------------------- wording --

const dayList = (days: number[]) => {
  const names = days.map((d) => WEEKDAYS[d])
  return names.length <= 2 ? names.join(' & ') : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`
}
const span = (a: string, b: string) => {
  const pa = parseYmd(a)!, pb = parseYmd(b)!
  if (a === b) return `${MONTHS[pa.m - 1]} ${pa.d}, ${pa.y}`
  if (pa.y === pb.y && pa.m === pb.m) return `${MONTHS[pa.m - 1]} ${pa.d}–${pb.d}, ${pa.y}`
  if (pa.y === pb.y) return `${MONTHS[pa.m - 1]} ${pa.d} – ${MONTHS[pb.m - 1]} ${pb.d}, ${pa.y}`
  return `${MONTHS[pa.m - 1]} ${pa.d}, ${pa.y} – ${MONTHS[pb.m - 1]} ${pb.d}, ${pb.y}`
}
const timeRange = (start: string, end: string) => (end ? `${formatClock(start)} – ${formatClock(end)}` : formatClock(start))

/**
 * The one-line summary Verify Details and the Publish card show (V4EditorVerify,
 * V3Publish): "Every Tuesday & Thursday · 6:00 PM – 7:00 PM", then
 * "8 sessions, January 5–28, 2027".
 */
export function scheduleSummary(s: RepeatState, plan: SchedulePlan | null): { rule: string; time: string; range: string; count: number } | null {
  if (!repeats(s) || !plan || !plan.created.length) return null
  const first = plan.created[0].slotDate, last = plan.created[plan.created.length - 1].slotDate
  const p = parseYmd(s.startsOn)
  let rule = ''
  let time = timeRange(s.start, s.end)
  if (s.frequency === 'DAILY') rule = 'Every day'
  else if (s.frequency === 'WEEKLY' || s.frequency === 'EVERY_TWO_WEEKS') {
    const days = [...new Set(s.weekdays)].sort((a, b) => a - b)
    const lead = s.frequency === 'WEEKLY' ? 'Every' : 'Every 2 weeks on'
    if (s.differentTimes) {
      rule = `${lead} ${days.map((d) => `${WEEKDAYS[d].slice(0, 3)} ${formatClock(s.dayTimes[d]?.start ?? '')}`).join(' and ')}`
      time = ''
    } else rule = `${lead} ${dayList(days)}`
  } else if (s.frequency === 'MONTHLY') {
    rule = monthlyChoices(s.startsOn).find((c) => c.value === choiceForDate(s.monthly, s.startsOn))?.label ?? ''
  } else if (s.frequency === 'CUSTOM') {
    rule = `${plan.created.length} hand-picked dates`
    time = ''
  }
  void p
  return { rule, time, range: span(first, last), count: plan.created.length }
}
