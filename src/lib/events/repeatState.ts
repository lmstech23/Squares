import type { DraftRepeat } from '@/domain/draftDetails'
import {
  monthWeekChoices, planSeries, repeatOptions, type DateTimeAnswers, type MonthWeek, type RepeatEndingKind,
  type RepeatFrequency, type SeriesPlan, SERIES_MAX, SERIES_MIN,
} from '@/domain/seriesDates'

/**
 * THE EDITOR'S "DOES THIS EVENT REPEAT?" STATE (R1-SCOPE 2.1).
 *
 * `choice` is the drop-down's value: '' for "Does not repeat" (the default),
 * otherwise a frequency, with the week for monthly by weekday
 * ("MONTHLY_BY_WEEKDAY:LAST"). The first date and the times are NOT held here:
 * they are the event's own Date, Starts and Ends fields, read at save time, so
 * the repeat can never disagree with the event it repeats.
 */
export type RepeatState = {
  choice: string
  ending: RepeatEndingKind | null
  /** The "After [ ] dates" box, as typed. */
  count: string
  /** The "On [ ]" date, "YYYY-MM-DD". */
  until: string
  skipped: string[]
  times: DateTimeAnswers
}

export const NO_REPEAT: RepeatState = { choice: '', ending: null, count: '', until: '', skipped: [], times: {} }

export type RepeatFields = { date: string; start: string; end: string; timezone: string }

/** The editor's state from what is stored. */
export function repeatStateFrom(r: DraftRepeat | null): RepeatState {
  if (!r) return NO_REPEAT
  return {
    choice: r.frequency === 'MONTHLY_BY_WEEKDAY' ? `MONTHLY_BY_WEEKDAY:${r.monthWeek}` : r.frequency,
    ending: r.ending ?? null,
    count: r.count !== undefined ? String(r.count) : '',
    until: r.until ?? '',
    skipped: [...r.skipped],
    times: r.times ?? {},
  }
}

function parseChoice(choice: string): { frequency: RepeatFrequency; monthWeek: MonthWeek | null } | null {
  if (!choice) return null
  const [f, w] = choice.split(':')
  if (f === 'MONTHLY_BY_WEEKDAY') return { frequency: 'MONTHLY_BY_WEEKDAY', monthWeek: (w as MonthWeek) ?? null }
  if (['DAILY', 'WEEKLY', 'EVERY_TWO_WEEKS', 'MONTHLY_BY_DATE'].includes(f)) return { frequency: f as RepeatFrequency, monthWeek: null }
  return null
}

/**
 * The choice still valid for this date. A monthly-by-weekday choice follows
 * the date to its own week when the date moves (the drop-down shows the new
 * wording); anything else is kept as it is.
 */
export function choiceForDate(choice: string, date: string): string {
  const parsed = parseChoice(choice)
  if (!parsed || parsed.frequency !== 'MONTHLY_BY_WEEKDAY' || !date) return choice
  const allowed = monthWeekChoices(date)
  return parsed.monthWeek && allowed.includes(parsed.monthWeek) ? choice : `MONTHLY_BY_WEEKDAY:${allowed[0]}`
}

/** The options for the drop-down, "Does not repeat" first. */
export function repeatChoices(date: string): { value: string; label: string }[] {
  return [{ value: '', label: 'Does not repeat' }, ...repeatOptions(date).map((o) => ({ value: o.value, label: o.label }))]
}

/**
 * What events.setRepeat is sent: null for "Does not repeat". Also null while
 * the event has no date or start time yet - the question is not shown then,
 * and nothing is saved over what is stored.
 */
export function repeatBody(s: RepeatState, f: RepeatFields): DraftRepeat | null {
  const parsed = parseChoice(choiceForDate(s.choice, f.date))
  if (!parsed || !f.date || !f.start) return null
  const out: DraftRepeat = {
    frequency: parsed.frequency,
    firstDate: f.date,
    startTime: f.start,
    skipped: s.skipped.filter((d) => d !== f.date).sort(),
  }
  if (parsed.monthWeek) out.monthWeek = parsed.monthWeek
  if (f.end) out.endTime = f.end
  // An ending is saved only once it is complete ("After" with SERIES_MIN to SERIES_MAX, "On"
  // with a date); until then the choice is kept without one, which publishing
  // refuses with "Choose how this event ends." - so a half-typed box never
  // makes the whole save fail.
  const n = /^\d{1,2}$/.test(s.count) ? Number(s.count) : NaN
  if (s.ending === 'AFTER_COUNT' && n >= SERIES_MIN && n <= SERIES_MAX) { out.ending = 'AFTER_COUNT'; out.count = n }
  if (s.ending === 'ON_DATE' && /^\d{4}-\d{2}-\d{2}$/.test(s.until) && s.until >= f.date) { out.ending = 'ON_DATE'; out.until = s.until }
  const times = Object.fromEntries(Object.entries(s.times).filter(([, v]) => v.start || v.end))
  if (Object.keys(times).length) out.times = times
  return out
}

/** Is anything chosen? */
export const repeats = (s: RepeatState): boolean => s.choice !== ''

/**
 * The preview the editor shows, from the same planSeries the publish command
 * uses - planned from what is TYPED, so "After 13 dates" shows its error here
 * even though the save holds back an ending that is not complete.
 */
export function repeatPlan(s: RepeatState, f: RepeatFields): SeriesPlan | null {
  const body = repeatBody(s, f)
  if (!body || !f.timezone) return null
  const typed = s.count.trim() === '' ? null : Number(s.count)
  return planSeries({
    frequency: body.frequency,
    monthWeek: body.monthWeek ?? null,
    firstDate: body.firstDate,
    startTime: body.startTime,
    endTime: body.endTime ?? null,
    timezone: f.timezone,
    ending: s.ending,
    count: s.ending === 'AFTER_COUNT' ? (typed !== null && Number.isFinite(typed) ? typed : null) : null,
    until: s.ending === 'ON_DATE' && s.until ? s.until : null,
    skipped: body.skipped,
    times: body.times ?? {},
  })
}

/** Tick or untick a date. The original date cannot be unticked. */
export function toggleDate(s: RepeatState, date: string, firstDate: string): RepeatState {
  if (date === firstDate) return s
  const skipped = s.skipped.includes(date) ? s.skipped.filter((d) => d !== date) : [...s.skipped, date].sort()
  return { ...s, skipped }
}

/** Record the host's answer for one time on one clock-change night. */
export function answerTime(s: RepeatState, date: string, which: 'start' | 'end', answer: { time?: string; which?: 'EARLIER' | 'LATER' } | null): RepeatState {
  const day = { ...(s.times[date] ?? {}) }
  if (answer) day[which] = answer
  else delete day[which]
  const times = { ...s.times, [date]: day }
  if (!day.start && !day.end) delete times[date]
  return { ...s, times }
}
