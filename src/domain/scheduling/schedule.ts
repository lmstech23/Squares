import type { MonthWeek, RepeatRule, TimeAnswer } from '../seriesDates'
import type { RuleKind, Schedule, ScheduleEnding, ScheduleException, ScheduleRule } from './engine'

/**
 * THE DRAFT'S SCHEDULE, AND R1'S FLAT REPEAT (SCHEDULING-SCOPE.md §2.7, ruling 20).
 *
 * Before publishing, the host's choices live in the draft's details document.
 * R1 stores ONE rule there (the flat `repeat`); the scheduling step stores a
 * schedule of several rules. Both must stay readable (ruling 20): R1's flat
 * shape converts to a one-rule schedule with `scheduleFromRule`, and plans
 * exactly as R1 did (test N11). The new shape is checked by
 * `validateDraftSchedule`, strictly, as R1's validator checks its own: unknown
 * fields refused, R1's bounds kept (200 unticked dates, 60 clock-change answers).
 *
 * Wiring this into the details validator and the commands is G6; this file is
 * pure and is used by nothing that writes.
 */

export const SCHEDULE_RULES_MAX = 60
export const SCHEDULE_SKIPPED_MAX = 200
export const SCHEDULE_TIMES_MAX = 60

export type DraftScheduleRule = {
  key: string
  kind: RuleKind
  weekdays?: number[]
  monthWeek?: MonthWeek
  anchorDate: string
  startTime: string
  endTime?: string
}
export type DraftSchedule = {
  rules: DraftScheduleRule[]
  ending: ScheduleEnding
  skipped: { rule: string; date: string }[]
  times: { rule: string; date: string; start?: TimeAnswer; end?: TimeAnswer }[]
}

type Check = { ok: true; schedule: DraftSchedule } | { ok: false; errors: { field: string; message: string }[] }

const KINDS: readonly RuleKind[] = ['DAILY', 'WEEKLY', 'EVERY_TWO_WEEKS', 'MONTHLY_BY_WEEKDAY', 'MONTHLY_BY_DATE', 'ONE_DATE']
const WEEKS: readonly MonthWeek[] = ['FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'LAST']
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v
const isClock = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const onlyKeys = (o: Record<string, unknown>, allowed: string[]) => Object.keys(o).every((k) => allowed.includes(k))

function answerOk(a: unknown): a is TimeAnswer {
  if (!isObj(a) || !onlyKeys(a, ['time', 'which'])) return false
  const hasTime = a.time !== undefined, hasWhich = a.which !== undefined
  if (hasTime === hasWhich) return false
  return hasTime ? isClock(a.time) : a.which === 'EARLIER' || a.which === 'LATER'
}

/** The new shape, checked strictly. Errors name the field under `details.schedule`. */
export function validateDraftSchedule(value: unknown): Check {
  const errors: { field: string; message: string }[] = []
  const bad = (field: string, message: string) => { errors.push({ field: `details.schedule${field}`, message }) }
  if (!isObj(value) || !onlyKeys(value, ['rules', 'ending', 'skipped', 'times'])) {
    bad('', 'The schedule is not in a form Daali can read.')
    return { ok: false, errors }
  }
  const rules = value.rules
  if (!Array.isArray(rules) || rules.length === 0 || rules.length > SCHEDULE_RULES_MAX) bad('.rules', `A schedule has 1 to ${SCHEDULE_RULES_MAX} parts.`)
  const keys = new Set<string>()
  if (Array.isArray(rules)) {
    rules.forEach((r, i) => {
      const f = `.rules.${i}`
      if (!isObj(r) || !onlyKeys(r, ['key', 'kind', 'weekdays', 'monthWeek', 'anchorDate', 'startTime', 'endTime'])) { bad(f, 'Not a schedule part.'); return }
      if (typeof r.key !== 'string' || r.key.length === 0 || r.key.length > 40 || keys.has(r.key)) bad(`${f}.key`, 'Each part needs its own key.')
      else keys.add(r.key)
      if (!KINDS.includes(r.kind as RuleKind)) bad(`${f}.kind`, 'Unknown frequency.')
      const weekly = r.kind === 'WEEKLY' || r.kind === 'EVERY_TWO_WEEKS'
      if (weekly) {
        const w = r.weekdays
        if (!Array.isArray(w) || w.length === 0 || w.length > 7 || new Set(w).size !== w.length || w.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) bad(`${f}.weekdays`, 'Choose the days.')
      } else if (r.weekdays !== undefined) bad(`${f}.weekdays`, 'Days belong to a weekly schedule only.')
      if (r.kind === 'MONTHLY_BY_WEEKDAY') { if (!WEEKS.includes(r.monthWeek as MonthWeek)) bad(`${f}.monthWeek`, 'Choose the week of the month.') }
      else if (r.monthWeek !== undefined) bad(`${f}.monthWeek`, 'A week of the month belongs to monthly by weekday only.')
      if (!isDate(r.anchorDate)) bad(`${f}.anchorDate`, 'Choose the date.')
      if (!isClock(r.startTime)) bad(`${f}.startTime`, 'Choose a start time.')
      if (r.endTime !== undefined && (!isClock(r.endTime) || r.endTime === r.startTime)) bad(`${f}.endTime`, 'Enter a valid end time.')
    })
  }
  const e = value.ending
  if (e !== null) {
    if (!isObj(e)) bad('.ending', 'Choose a date, or tick Never end.')
    else if (e.kind === 'AFTER_COUNT') { if (!onlyKeys(e, ['kind', 'count']) || !Number.isInteger(e.count) || (e.count as number) < 1 || (e.count as number) > 400) bad('.ending', 'Choose how many sessions.') }
    else if (e.kind === 'ON_DATE') { if (!onlyKeys(e, ['kind', 'until']) || !isDate(e.until)) bad('.ending', 'Choose the last day.') }
    else if (e.kind === 'NEVER') { if (!onlyKeys(e, ['kind'])) bad('.ending', 'Choose a date, or tick Never end.') }
    else bad('.ending', 'Choose a date, or tick Never end.')
  }
  const skipped = value.skipped
  if (!Array.isArray(skipped) || skipped.length > SCHEDULE_SKIPPED_MAX) bad('.skipped', `At most ${SCHEDULE_SKIPPED_MAX} unticked dates.`)
  else {
    const seen = new Set<string>()
    skipped.forEach((s, i) => {
      if (!isObj(s) || !onlyKeys(s, ['rule', 'date']) || typeof s.rule !== 'string' || !keys.has(s.rule) || !isDate(s.date)) { bad(`.skipped.${i}`, 'Not an unticked date of this schedule.'); return }
      const k = `${s.rule}|${s.date}`
      if (seen.has(k)) bad(`.skipped.${i}`, 'A date unticked twice.')
      seen.add(k)
    })
  }
  const times = value.times
  if (!Array.isArray(times) || times.length > SCHEDULE_TIMES_MAX) bad('.times', `At most ${SCHEDULE_TIMES_MAX} clock-change answers.`)
  else {
    const seen = new Set<string>()
    times.forEach((t, i) => {
      if (!isObj(t) || !onlyKeys(t, ['rule', 'date', 'start', 'end']) || typeof t.rule !== 'string' || !keys.has(t.rule) || !isDate(t.date)) { bad(`.times.${i}`, 'Not a clock-change answer of this schedule.'); return }
      if (t.start === undefined && t.end === undefined) bad(`.times.${i}`, 'An answer needs a start or an end.')
      if (t.start !== undefined && !answerOk(t.start)) bad(`.times.${i}.start`, 'A time or a pick, not both.')
      if (t.end !== undefined && !answerOk(t.end)) bad(`.times.${i}.end`, 'A time or a pick, not both.')
      const k = `${t.rule}|${t.date}`
      if (seen.has(k)) bad(`.times.${i}`, 'Two answers for one date.')
      seen.add(k)
    })
  }
  return errors.length ? { ok: false, errors } : { ok: true, schedule: value as DraftSchedule }
}

/** The draft's schedule as the planner reads it. Draft exceptions are live by definition. */
export function scheduleFromDraft(d: DraftSchedule, timezone: string): Schedule {
  const rules: ScheduleRule[] = d.rules.map((r) => ({
    key: r.key, kind: r.kind, weekdays: r.weekdays ?? null, monthWeek: r.monthWeek ?? null,
    anchorDate: r.anchorDate, startTime: r.startTime, endTime: r.endTime ?? null, endsBefore: null,
  }))
  const exceptions: ScheduleException[] = [
    ...d.skipped.map((s) => ({ kind: 'SKIP' as const, ruleKey: s.rule, date: s.date })),
    ...d.times.map((t) => ({ kind: 'CLOCK_CHOICE' as const, ruleKey: t.rule, date: t.date, start: t.start, end: t.end })),
  ]
  return { timezone, rules, ending: d.ending, exceptions }
}

/** R1's one rule (the flat `repeat`, via `ruleFromRepeat`) as a one-rule schedule (ruling 20). */
export function scheduleFromRule(rule: RepeatRule, key = 'r1'): Schedule {
  const p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rule.firstDate)
  const wd = p ? new Date(Date.UTC(Number(p[1]), Number(p[2]) - 1, Number(p[3]))).getUTCDay() : 0
  const weekly = rule.frequency === 'WEEKLY' || rule.frequency === 'EVERY_TWO_WEEKS'
  const ending: ScheduleEnding = rule.ending === 'AFTER_COUNT' ? { kind: 'AFTER_COUNT', count: rule.count ?? 0 }
    : rule.ending === 'ON_DATE' ? { kind: 'ON_DATE', until: rule.until ?? '' } : null
  const exceptions: ScheduleException[] = [
    ...rule.skipped.map((date) => ({ kind: 'SKIP' as const, ruleKey: key, date })),
    ...Object.entries(rule.times).map(([date, a]) => ({ kind: 'CLOCK_CHOICE' as const, ruleKey: key, date, start: a.start, end: a.end })),
  ]
  return {
    timezone: rule.timezone,
    rules: [{
      key, kind: rule.frequency, weekdays: weekly ? [wd] : null, monthWeek: rule.monthWeek,
      anchorDate: rule.firstDate, startTime: rule.startTime, endTime: rule.endTime, endsBefore: null,
    }],
    ending,
    exceptions,
  }
}
