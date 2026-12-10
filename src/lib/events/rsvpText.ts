import { zoneShortLabel } from '@/domain/timezoneChoices'

/**
 * Words and files for the RSVP screens, the email and the guest list (E2).
 * Pure: no database, no clock unless given one.
 */

/**
 * The cutoff as guests read it: the event's local date, time and zone
 * (§12.50 ruling 3) - "Saturday, December 19, 2026 at 7:00 PM ET".
 */
export function cutoffText(startsAt: Date, timezone: string): string {
  const day = new Intl.DateTimeFormat('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: timezone,
  }).format(startsAt)
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(startsAt)
  return `${day} at ${time} ${zoneShortLabel(timezone, startsAt)}`
}

/** "RSVP × 2 · Free" (§4.1, Boards 6 and 7). */
export function rsvpLine(partySize: number): string {
  return `RSVP × ${partySize} · Free`
}

/** "See you there, Jordan." or "See you there." (§4.1). */
export function seeYouThere(name: string | null | undefined): string {
  const first = (name ?? '').trim().split(/\s+/)[0]
  return first ? `See you there, ${first}.` : 'See you there.'
}

const icsStamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')

/** RFC 5545 text escaping. */
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

const bytes = (s: string) => new TextEncoder().encode(s).length

/** Lines longer than 75 octets are folded (RFC 5545 §3.1). */
function fold(line: string): string {
  const out: string[] = []
  let rest = line
  while (bytes(rest) > 75) {
    let cut = 75
    while (bytes(rest.slice(0, cut)) > 75) cut--
    out.push(rest.slice(0, cut))
    rest = ' ' + rest.slice(cut)
  }
  out.push(rest)
  return out.join('\r\n')
}

/**
 * "Add to calendar" (§4.1, §12.4): a calendar file. Times in UTC, so every
 * calendar places the event correctly whatever the reader's zone. An event
 * with no end time is given none (the calendar shows it as a start).
 */
export function icsFor(e: {
  id: string
  title: string
  startsAt: Date
  endsAt: Date | null
  where: string
  url: string
  now?: Date
  /** T1: a cancelled event's file says so, and calendars mark it cancelled. */
  cancelled?: boolean
}): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Daali//Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.id}@daali.app`,
    `DTSTAMP:${icsStamp(e.now ?? new Date())}`,
    `DTSTART:${icsStamp(e.startsAt)}`,
    ...(e.endsAt ? [`DTEND:${icsStamp(e.endsAt)}`] : []),
    `SUMMARY:${icsText(e.title)}`,
    ...(e.where ? [`LOCATION:${icsText(e.where)}`] : []),
    `URL:${e.url}`,
    ...(e.cancelled ? ['STATUS:CANCELLED'] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}

/** The Google Calendar link beside the file (§12.4). */
export function googleCalendarUrl(e: { title: string; startsAt: Date; endsAt: Date | null; where: string; url: string }): string {
  const end = e.endsAt ?? new Date(e.startsAt.getTime() + 60 * 60 * 1000)
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    dates: `${icsStamp(e.startsAt)}/${icsStamp(end)}`,
    location: e.where,
    details: e.url,
  })
  return `https://calendar.google.com/calendar/render?${q}`
}
