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

  // THE DATE AND TIME ARE WRITTEN TOGETHER OR NOT AT ALL. A start time with no
  // date has nothing to attach to, and `startsAt` is one column.
  if (date.populate) {
    values.startsAt = isoStart(date.date, doors.startTime)
  }

  return { values, date, doors }
}

/**
 * A date, and a time if one was printed, as a local wall-clock ISO string.
 *
 * NO ZONE IS APPLIED HERE. 12.3 settled that the city sets the zone and it is
 * visible and editable; this returns wall clock and the caller resolves it.
 * Midnight when the flyer printed no time - the date is what was read, and the
 * absence of a time is not a reason to drop the date.
 */
function isoStart(date: ReadDate, time: ReadTime | null): string {
  const p = (n: number, w = 2) => String(n).padStart(w, '0')
  const day = `${p(date.year as number, 4)}-${p(date.month)}-${p(date.day)}`
  const clock = time ? to24Hour(time.text) : '00:00'
  return `${day}T${clock}`
}

/** "9:00 PM" to "21:00". Returns midnight for anything it cannot parse. */
export function to24Hour(text: string): string {
  const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?[Mm]\.?\s*$/.exec(text)
  if (!m) {
    const h24 = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(text)
    if (!h24) return '00:00'
    const hh = Number(h24[1])
    return hh <= 23 ? `${String(hh).padStart(2, '0')}:${h24[2]}` : '00:00'
  }
  let hour = Number(m[1])
  const minute = m[2] ?? '00'
  const pm = m[3].toLowerCase() === 'p'
  if (hour === 12) hour = pm ? 12 : 0
  else if (pm) hour += 12
  if (hour > 23) return '00:00'
  return `${String(hour).padStart(2, '0')}:${minute}`
}
