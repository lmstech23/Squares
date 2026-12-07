/**
 * Turning what a flyer says into what the editor shows - M1a slice D1.
 *
 * TWO LAYERS, AND THEY ARE SCORED SEPARATELY (12.81). Extraction is what the
 * flyer prints; population is what reaches the date field. A reading can be
 * perfectly correct and populate nothing, and 12.81 requires that this count as
 * correct on both layers.
 *
 * DALI NEVER INVENTS A DATE. Two cases leave the date field EMPTY:
 *
 *   - a date with no year (12.75 item 7). No year is deduced from a weekday,
 *     even when only one year fits.
 *   - more than one date (12.75 item 8). No date is selected automatically.
 *
 * AND IN BOTH CASES NOTHING IS SAID (12.79). Daaliyah removed both messages -
 * "Do not displa the No year on flyer" and, on the chooser, "remove". The field
 * is simply empty and the organizer types the date. There is no constant for
 * either message anywhere in this slice, which is the structural way to be sure
 * neither can appear.
 *
 * DOORS IS THE START TIME (12.75 item 3, extended by 12.81). See `applyDoors`.
 */

import { preservedTimeLine } from './messages'
import type { ReadingValues } from './provenance'

/** One date a flyer prints. `year` absent means the flyer printed no year. */
export type ReadDate = {
  month: number
  day: number
  year?: number
  /** As printed, for the record. Never used to deduce a year. */
  weekday?: string
}

/** A time a flyer prints, and the word the flyer used for it, if any. */
export type ReadTime = {
  /** Already formatted as the flyer prints it, e.g. "9:00 PM". */
  text: string
  /**
   * The flyer's own word - "doors", "show", "music". `null` means the flyer
   * printed a time with no label at all.
   */
  label: string | null
}

export type FlyerExtraction = {
  title?: string
  /** EVERY date the flyer prints, in the order printed. */
  dates?: ReadDate[]
  /** EVERY advertised time, in the order printed. */
  times?: ReadTime[]
  endTime?: ReadTime
  venueName?: string
  venueAddress?: string
  city?: string
  additionalInfo?: string[]
}

export type DatePopulation =
  | { populate: true; date: ReadDate }
  /** Why the field stays empty. Recorded for scoring, never shown (12.79). */
  | { populate: false; reason: 'NO_DATE' | 'NO_YEAR' | 'MULTIPLE_DATES' }

/**
 * Does a date reach the field?
 *
 * ONE MECHANISM FOR BOTH EMPTY CASES, which is the simplification 12.79's
 * removal of the chooser produced: a yearless date and a multi-date flyer now
 * take the same path out of here, and neither has a message.
 */
export function populateDate(dates: ReadDate[] | undefined): DatePopulation {
  if (!dates || dates.length === 0) return { populate: false, reason: 'NO_DATE' }
  if (dates.length > 1) return { populate: false, reason: 'MULTIPLE_DATES' }
  const only = dates[0]
  if (only.year === undefined) return { populate: false, reason: 'NO_YEAR' }
  return { populate: true, date: only }
}

export type DoorsOutcome = {
  /** The time that becomes the event's start, or null if none was printed. */
  startTime: ReadTime | null
  /** Lines to append to Additional Info, in order. */
  preserved: string[]
}

/**
 * Doors is the start time; the other advertised time is preserved.
 *
 * 12.75 ruled this for a flyer stating BOTH doors and show. 12.81 extended it:
 * it "also applies when a doors time is stated beside an unlabelled advertised
 * time: doors is the start; the advertised time is preserved in Additional Info
 * without the word 'Show'."
 *
 * So the trigger is A DOORS TIME, not a doors/show pair. With no doors time
 * nothing is preserved and the first printed time is simply the start - two
 * bare times are not a doors/show pair and Daali does not guess that they are.
 *
 * The label written into Additional Info is the flyer's own. Where the flyer
 * printed none, `preservedTimeLine` uses the still-pending form rather than
 * inventing "Show" (12.81).
 */
export function applyDoors(times: ReadTime[] | undefined): DoorsOutcome {
  if (!times || times.length === 0) return { startTime: null, preserved: [] }

  const doorsAt = times.findIndex((t) => t.label !== null && /doors/i.test(t.label))
  if (doorsAt === -1) {
    // No doors time. The first printed time is the start, and nothing is
    // preserved - there is no second meaning to record.
    return { startTime: times[0], preserved: [] }
  }

  const doors = times[doorsAt]
  const others = times.filter((_, i) => i !== doorsAt)
  return {
    startTime: doors,
    preserved: others.map((t) => preservedTimeLine(t.label, t.text)),
  }
}

/**
 * Everything the editor should receive from one reading.
 *
 * `additionalInfo` is assembled here rather than by the caller so that the
 * preserved time line lands in the same field, in the same order, every time.
 */
export function planEditorValues(extraction: FlyerExtraction): {
  values: ReadingValues
  date: DatePopulation
  doors: DoorsOutcome
} {
  const date = populateDate(extraction.dates)
  const doors = applyDoors(extraction.times)

  const values: ReadingValues = {}
  if (extraction.title) values.title = extraction.title
  if (extraction.venueName) values.venueName = extraction.venueName
  if (extraction.venueAddress) values.venueAddress = extraction.venueAddress

  const info = [...(extraction.additionalInfo ?? []), ...doors.preserved]
  if (info.length) values.additionalInfo = info.join('\n')

  // THE DATE, THEN WHATEVER TIMES ARE USABLE (§12.105, §12.106).
  //
  //   start usable     "2027-04-17T11:00"  - a wall clock, zoned by the caller
  //   start unusable   "2027-04-17"        - the DATE ALONE. Never midnight:
  //                                          an unknown start is not 12:00 AM
  //
  // A time with no date has nothing to attach to, so nothing is written for a
  // date that did not populate - unchanged from before.
  if (date.populate) {
    const day = ymd(date.date)
    const startClock = doors.startTime ? parseTimeText(doors.startTime.text) : NO_CLOCK
    values.startsAt = startClock.start ? `${day}T${startClock.start}` : day

    // THE END: the flyer's own end time first, else the second half of a range
    // printed as one entry ("11 AM – 3 PM").
    const endClock = extraction.endTime
      ? endFromText(extraction.endTime.text)
      : startClock.end
    if (endClock) {
      // AN END EARLIER THAN THE START IS THE NEXT CALENDAR DAY (12.53 ruling 3).
      // Equal times stay on the one day, so the engine's existing "End time must
      // be after the start time." is what the organizer sees - never a silent
      // 24-hour event. With no usable start there is nothing to compare, and
      // the end stays on the date.
      const overnight =
        startClock.start !== null && minutesOf(endClock) < minutesOf(startClock.start)
      values.endsAt = `${overnight ? nextDay(day) : day}T${endClock}`
    }
  }

  return { values, date, doors }
}

const NO_CLOCK: ClockRange = { start: null, end: null }

/** "YYYY-MM-DD" for a populated date. */
function ymd(date: ReadDate): string {
  const p = (n: number, w = 2) => String(n).padStart(w, '0')
  return `${p(date.year as number, 4)}-${p(date.month)}-${p(date.day)}`
}

/**
 * The calendar day after "YYYY-MM-DD". Calendar arithmetic only - the zone and
 * any daylight-saving change are the caller's, when it resolves the wall clock.
 */
function nextDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) + 86_400_000).toISOString().slice(0, 10)
}

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** A start and an end, each "HH:mm" or null when not usable. */
export type ClockRange = { start: string | null; end: string | null }

/**
 * One clock time as a flyer prints it, to "HH:mm" - or NULL.
 *
 * NULL, NEVER MIDNIGHT (§12.105 item 6). This used to return "00:00" for
 * anything it could not read, so "11 AM – 3 PM" became a midnight start. A
 * time Daali cannot read is now no time at all, and the start is left blank.
 *
 *   "9:00 PM" "9 PM" "9pm" "9 p.m."   21:00
 *   "12 AM"  "midnight"              00:00 - an EXPLICIT midnight is kept
 *   "12 PM"  "noon"  "12 noon"       12:00
 *   "21:00"  "9:30"                  as written (a 24-hour clock)
 */
export function to24Hour(text: string): string | null {
  const t = text.trim().toLowerCase()
  if (/^(12\s*)?noon$/.test(t)) return '12:00'
  if (/^(12\s*)?midnight$/.test(t)) return '00:00'

  const m = /^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\.?$/.exec(t)
  if (m) {
    let hour = Number(m[1])
    const minute = m[2] ?? '00'
    if (hour < 1 || hour > 12 || Number(minute) > 59) return null
    const pm = m[3] === 'p'
    if (hour === 12) hour = pm ? 12 : 0
    else if (pm) hour += 12
    return `${String(hour).padStart(2, '0')}:${minute}`
  }

  const h24 = /^(\d{1,2}):(\d{2})$/.exec(t)
  if (h24) {
    const hh = Number(h24[1])
    const mm = Number(h24[2])
    return hh <= 23 && mm <= 59 ? `${String(hh).padStart(2, '0')}:${h24[2]}` : null
  }
  return null
}

const HAS_HALF = /([ap]\.?\s*m\.?|noon|midnight)\s*$/i

/** A part of a range with no AM/PM of its own: "11" in "11 – 3 PM". */
function bareClock(text: string): { hour: number; minute: string } | null {
  const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(text.trim())
  if (!m) return null
  const hour = Number(m[1])
  const minute = m[2] ?? '00'
  if (hour < 1 || hour > 12 || Number(minute) > 59) return null
  return { hour, minute }
}

function withHalf(bare: { hour: number; minute: string }, pm: boolean): string {
  let hour = bare.hour
  if (hour === 12) hour = pm ? 12 : 0
  else if (pm) hour += 12
  return `${String(hour).padStart(2, '0')}:${bare.minute}`
}

/**
 * A time entry, which may be ONE time or a RANGE printed as one entry
 * (§12.105 item 3). The extraction instructions keep a printed range as one
 * entry, so "11 AM – 3 PM" arrives exactly like that.
 *
 * Separators: hyphen, en dash, em dash, "to", "till", "until". Either side may
 * omit its AM/PM when the other gives one - "2 to 8 PM", "9 PM – 2" - and takes
 * the half that puts it on the right side of the other; a range where NEITHER
 * side says AM or PM is not read, rather than guessed.
 */
export function parseTimeText(text: string): ClockRange {
  const single = to24Hour(text)
  if (single) return { start: single, end: null }

  const parts = text
    .split(/\s*(?:[-–—‒]|\bto\b|\btill\b|\buntil\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length !== 2) return NO_CLOCK
  const [a, b] = parts

  // A side that says AM/PM (or noon/midnight) is read as written; a side that
  // does not is read against the other - "1:00 – 3 PM" is 1 PM, not 01:00.
  const halfA = HAS_HALF.test(a)
  const halfB = HAS_HALF.test(b)
  const fullA = halfA || !halfB ? to24Hour(a) : null
  const fullB = halfB || !halfA ? to24Hour(b) : null
  if (fullA && fullB) return { start: fullA, end: fullB }

  // One side carries the half, the other is bare.
  if (fullB) {
    const bare = bareClock(a)
    if (!bare) return { start: null, end: fullB }
    const same = withHalf(bare, fullB >= '12:00')
    const start = minutesOf(same) < minutesOf(fullB) ? same : withHalf(bare, !(fullB >= '12:00'))
    return { start, end: fullB }
  }
  if (fullA) {
    const bare = bareClock(b)
    if (!bare) return { start: fullA, end: null }
    const same = withHalf(bare, fullA >= '12:00')
    const end = minutesOf(same) > minutesOf(fullA) ? same : withHalf(bare, !(fullA >= '12:00'))
    return { start: fullA, end }
  }
  return NO_CLOCK
}

/** The end of an `endTime` entry: one time, or the end of a range. */
function endFromText(text: string): string | null {
  const single = to24Hour(text)
  if (single) return single
  return parseTimeText(text).end
}
