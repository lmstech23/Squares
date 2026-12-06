import { foundLine } from '@/domain/flyer/messages'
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

/** The approved sentence for a held plan. */
export function summariseFound(replace: Record<string, string | null | undefined>): string {
  const startsAt = replace.startsAt
  const parts = startsAt ? splitWallClock(startsAt) : null
  return foundLine({
    date: parts?.date ? formatReadDate(parts.date) : null,
    time: parts?.time ? formatReadTime(parts.time) : null,
    venueName: replace.venueName ?? null,
    title: replace.title ?? null,
  })
}
