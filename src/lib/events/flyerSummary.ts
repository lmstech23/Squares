import { foundLine, foundLineIsEmpty, summariseNote, type FoundParts } from '@/domain/flyer/messages'
import { splitWallClock } from './flyerToEditor'

/**
 * Turning a held replacement plan into the approved "We found …" line -
 * M1a slice D1, corrected by 12.83.
 *
 * THE DESIGN SHOWS VALUES, NOT FIELD NAMES:
 *
 *     We found Sat, Jan 16, 2027 · 8 PM · The Velvet Room.
 *
 * So this formats the values the way the design prints them: an abbreviated
 * weekday and date, a time with no leading zero and no minutes when they are
 * zero, and the venue as read.
 *
 * FORMATTED FROM WALL CLOCK, NEVER THROUGH `new Date()` ON THE WHOLE STRING.
 * The plan carries local wall clock; parsing it as an instant would shift it by
 * the viewer's offset and print a date the flyer never said - which is the
 * mistake `zoned-time.ts` exists to prevent elsewhere, and it would be
 * especially bad here, in the one sentence the organizer reads before deciding.
 */

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** `2027-01-16` into `Sat, Jan 16, 2027`. */
export function formatReadDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return ''
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  // UTC, so the weekday is computed from the date as written rather than from
  // an instant that could land on the day before in a western zone.
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
  return `${weekday}, ${MONTHS[month - 1]} ${day}, ${year}`
}

/** `20:00` into `8 PM`; `20:30` into `8:30 PM`. */
export function formatReadTime(time: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!m) return ''
  const hour = Number(m[1])
  const minute = m[2]
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const twelve = hour % 12 === 0 ? 12 : hour % 12
  return minute === '00' ? `${twelve} ${suffix}` : `${twelve}:${minute} ${suffix}`
}

/**
 * EVERY FIELD THE PLAN WILL WRITE, as one sentence - 12.89 item a.
 *
 * It used to read four keys of the plan and ignore the rest, so a rescan whose
 * only new value was Additional Info printed "Daali found no details it can
 * fill in from this flyer." and then filled one in. This reads the whole plan,
 * so the sentence cannot contradict what Yes does.
 *
 * THE END TIME JOINS THE START, as the reading screen already prints it:
 * "2 to 8 PM" when both share a half of the day, "11 AM to 2 PM" when they do
 * not. A separate bit for the end time would read as a second event.
 */
export function summariseFound(replace: Record<string, string | null | undefined>): string {
  return foundLine(foundPartsFor(replace))
}

/** The same decision, without the sentence - for tests and callers that ask. */
export function summaryIsEmpty(replace: Record<string, string | null | undefined>): boolean {
  return foundLineIsEmpty(foundPartsFor(replace))
}

function foundPartsFor(replace: Record<string, string | null | undefined>): FoundParts {
  const start = replace.startsAt ? splitWallClock(replace.startsAt) : null
  const end = replace.endsAt ? splitWallClock(replace.endsAt) : null
  return {
    date: start?.date ? formatReadDate(start.date) : null,
    time: clockRange(start?.time ?? null, end?.time ?? null),
    venueName: replace.venueName ?? null,
    venueAddress: replace.venueAddress ?? null,
    title: replace.title ?? null,
    note: summariseNote(replace.description ?? replace.additionalInfo),
  }
}

/**
 * "2 PM", or "2 to 8 PM" when an end time was read too.
 *
 * The same rule `readingHighlights` uses below, lifted out so the two cannot
 * drift: an organizer who sees "2 to 8 PM" on the reading screen must not see
 * "2 PM" in the box that asks whether to keep it.
 */
export function clockRange(start: string | null, end: string | null): string | null {
  const from = start ? formatReadTime(start) : ''
  const to = end ? formatReadTime(end) : ''
  if (!from) return to || null
  if (!to) return from
  const sameHalf = from.slice(-2) === to.slice(-2)
  return sameHalf ? `${from.replace(/ (AM|PM)$/, '')} to ${to}` : `${from} to ${to}`
}

/** One ticked row on the reading screen. */
export type ReadingHighlight = { label: string; value: string }

/**
 * The ticked list on "Reading the flyer…" - M1a slice D1, to the approved
 * design (§12.59, required by §12.84).
 *
 * THREE ROWS AT MOST: event name, date and time, location - the three the
 * board shows, in that order.
 *
 * ONLY WHAT THE READING RETURNED (§12.84). A detail that was not read is NOT
 * LISTED, rather than listed as empty or as a dash: the list is a statement of
 * what Daali found, and a row with nothing in it would be a claim that it
 * found something.
 *
 * "Sat, Dec 12, 2026 · 2 to 8 PM" is the board's form, and the end time only
 * appears when the flyer printed one.
 */
export function readingHighlights(
  applied: Record<string, string | null | undefined>,
): ReadingHighlight[] {
  const rows: ReadingHighlight[] = []

  if (applied.title) rows.push({ label: 'Event name', value: applied.title })

  if (applied.startsAt) {
    const from = splitWallClock(applied.startsAt)
    if (from?.date) {
      const date = formatReadDate(from.date)
      const endParts = applied.endsAt ? splitWallClock(applied.endsAt) : null
      // ONE RULE FOR BOTH SCREENS: `clockRange` is what the "Use these details"
      // box prints too, so the reading screen and the box cannot disagree about
      // the same two times.
      const clock = clockRange(from.time ?? null, endParts?.time ?? null)
      rows.push({ label: 'Date and time', value: clock ? `${date} · ${clock}` : date })
    }
  }

  const where = applied.venueName || applied.venueAddress
  if (where) rows.push({ label: 'Location', value: where })

  return rows
}
