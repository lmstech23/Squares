/**
 * THE SERIES PAGE, AS DATA (R2; SCHEDULING-R2-SCOPE.md part 1; ruled §12.250,
 * §12.252; pictures R2-1 to R2-4, R2-6, R2-7).
 *
 * What a repeating event's address opens: the host, the title, the schedule
 * line, the venue line and "Share"; then "Dates", one box with a row per
 * upcoming date; then "About this event" and "Location". No flyer picture, no
 * fixed RSVP button - a guest picks a date with its row's "RSVP", which opens
 * that date's page. The host sees "‹ My events" and "Share" at the top and, on
 * each date, "N going" and "View guest list". "Edit event" is not here until
 * R5.
 *
 * THE SMALL CALLS (§12.250, accepted §12.252): the next six upcoming dates,
 * then "Show all N dates"; "N spots left" only when 5 or fewer places are left
 * on a date with a capacity; "Full" in place of the button on a full date,
 * "Closed" on a closed one; "No upcoming dates" when none is left.
 *
 * PURE. No React, no clock (`now` is passed in), no network.
 */
import { MONTHS, ORDINAL_WORD, WEEKDAYS, type MonthWeek } from '@/domain/seriesDates'
import { rsvpLabelFor, timeLineText, type GuestPageView } from './guestPage'

export type SeriesRuleFact = {
  kind: 'DAILY' | 'WEEKLY' | 'EVERY_TWO_WEEKS' | 'MONTHLY_BY_WEEKDAY' | 'MONTHLY_BY_DATE' | 'ONE_DATE'
  /** 0 = Sunday ... 6 = Saturday (weekly and every two weeks). */
  weekdays: number[]
  monthWeek: MonthWeek | null
  /** "YYYY-MM-DD", the rule's first day. */
  anchorDate: string
}

export type SeriesDateFact = {
  eventId: string
  slug: string
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED'
  startsAt: Date
  endsAt: Date | null
  timezone: string
  capacity: number | null
  /** Confirmed guests, party sizes added: the count the date's guest list shows. */
  going: number
  /** What admission the date offers, as its own page reads it (ticketsMode). */
  tickets: GuestPageView['tickets']
}

export type SeriesRow = {
  eventId: string
  /** The date's own page: the row's button opens it. */
  href: string
  /** The row's button: the date page's rule (rsvpLabelFor), its short form - "RSVP" for a free date. */
  rsvpLabel: string
  /** The host's "View guest list". */
  guestsHref: string
  /** The date tile: "JAN" and "5". */
  tileMonth: string
  tileDay: string
  /** "Tuesday, Jan 5" */
  dayLine: string
  /** "6:00 PM – 7:00 PM ET" */
  timeLine: string
  state: 'OPEN' | 'FULL' | 'CLOSED'
  /** "4 spots left", only when nearly full. */
  spotsLeft: string | null
  /** "14 going" (host view). */
  going: string
}

export type SeriesPageData = {
  scheduleLine: string | null
  venueLine: string | null
  rows: SeriesRow[]
  /** How many rows show before "Show all N dates". */
  firstShown: number
  /** "Show all 24 dates", or null when every row already shows. */
  showAll: string | null
  /** The header's buttons, in order. */
  buttons: ('MY_EVENTS' | 'SHARE')[]
}

/** Rows shown before "Show all N dates" (§12.250 small call). */
export const FIRST_SHOWN = 6
/** "Nearly full": this many places left, or fewer (§12.252, small call accepted). */
export const NEARLY_FULL = 5

const SHORT_MONTHS = MONTHS.map((m) => m.slice(0, 3))

/** "YYYY-MM-DD" and "HH:MM" of an instant, in a zone. */
export function localOf(at: Date, timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(at)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  const hour = get('hour') === '24' ? '00' : get('hour')
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${hour}:${get('minute')}` }
}

const ymd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }
}

/** "Tuesdays", "Tuesdays and Saturdays", "Mondays, Wednesdays and Fridays". */
function joinWords(words: string[]): string {
  if (words.length <= 1) return words[0] ?? ''
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

/**
 * The schedule's words (scope 1.3): "Tuesdays", "Every other Tuesday", "Every
 * day", "First Tuesday of each month", "Monthly on the 5th", "Selected dates".
 * Several weekly rules ("Different times for other days") read as one list.
 */
export function schedulePattern(rules: SeriesRuleFact[]): string {
  if (!rules.length) return 'Selected dates'
  const kinds = new Set(rules.map((r) => r.kind))
  if (kinds.size > 1) return 'Selected dates'
  const kind = rules[0].kind
  const days = [...new Set(rules.flatMap((r) => r.weekdays))].sort((a, b) => a - b)
  switch (kind) {
    case 'DAILY':
      return 'Every day'
    case 'WEEKLY':
      return days.length ? joinWords(days.map((d) => `${WEEKDAYS[d]}s`)) : 'Selected dates'
    case 'EVERY_TWO_WEEKS':
      return days.length ? `Every other ${joinWords(days.map((d) => WEEKDAYS[d]))}` : 'Selected dates'
    case 'MONTHLY_BY_WEEKDAY': {
      if (rules.length > 1 || !rules[0].monthWeek) return 'Selected dates'
      const word = ORDINAL_WORD[rules[0].monthWeek]
      return `${word[0].toUpperCase()}${word.slice(1)} ${WEEKDAYS[ymd(rules[0].anchorDate).wd]} of each month`
    }
    case 'MONTHLY_BY_DATE': {
      if (rules.length > 1) return 'Selected dates'
      const d = ymd(rules[0].anchorDate).d
      return `Monthly on the ${d}${ordinal(d)}`
    }
    default:
      return 'Selected dates'
  }
}

function ordinal(n: number): string {
  const t = n % 100
  if (t >= 11 && t <= 13) return 'th'
  return ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
}

/** "Jan 5 – Mar 27, 2027"; across years "Nov 3, 2026 – Feb 2, 2027"; one day "Jan 5, 2027". */
export function rangeText(first: string, last: string): string {
  const a = ymd(first)
  const b = ymd(last)
  const md = (x: { m: number; d: number }) => `${SHORT_MONTHS[x.m - 1]} ${x.d}`
  if (first === last) return `${md(a)}, ${a.y}`
  if (a.y === b.y) return `${md(a)} – ${md(b)}, ${b.y}`
  return `${md(a)}, ${a.y} – ${md(b)}, ${b.y}`
}

/** "Tuesdays and Saturdays · Jan 5 – Mar 27, 2027" (scope 1.3). */
export function scheduleLine(rules: SeriesRuleFact[], dates: SeriesDateFact[]): string | null {
  const days = dates
    .filter((d) => d.status === 'PUBLISHED' || d.status === 'CLOSED' || d.status === 'CANCELLED')
    .map((d) => localOf(d.startsAt, d.timezone).date)
    .sort()
  if (!days.length) return null
  return `${schedulePattern(rules)} · ${rangeText(days[0], days[days.length - 1])}`
}

/** "Riverside Park, Pavilion 2 · 450 River Rd, Atlanta, GA 30318", or either alone. */
export function venueLine(venueName: string | null, venueAddress: string | null): string | null {
  const parts = [venueName?.trim(), venueAddress?.trim()].filter((p): p is string => Boolean(p))
  return parts.length ? parts.join(' · ') : null
}

/** One upcoming date, as its row draws it. */
export function seriesRow(d: SeriesDateFact): SeriesRow {
  const start = localOf(d.startsAt, d.timezone)
  const end = d.endsAt ? localOf(d.endsAt, d.timezone) : null
  const day = ymd(start.date)
  const left = d.capacity === null ? null : Math.max(0, d.capacity - d.going)
  const state: SeriesRow['state'] = d.status === 'CLOSED' ? 'CLOSED' : left !== null && left <= 0 ? 'FULL' : 'OPEN'
  return {
    eventId: d.eventId,
    href: `/e/${encodeURIComponent(d.slug)}`,
    rsvpLabel: rsvpLabelFor(d.tickets, 'SHORT'),
    guestsHref: `/e/${encodeURIComponent(d.slug)}/guests`,
    tileMonth: SHORT_MONTHS[day.m - 1].toUpperCase(),
    tileDay: String(day.d),
    dayLine: `${WEEKDAYS[day.wd]}, ${SHORT_MONTHS[day.m - 1]} ${day.d}`,
    timeLine: timeLineText({ date: start.date, start: start.time, end: end?.time ?? '', timezone: d.timezone }) ?? '',
    state,
    spotsLeft: state === 'OPEN' && left !== null && left <= NEARLY_FULL ? `${left} ${left === 1 ? 'spot' : 'spots'} left` : null,
    going: `${d.going} going`,
  }
}

/**
 * The page's data: upcoming dates only (published or closed, not started yet -
 * My Events' own "past" rule), by start; cancelled dates never.
 */
export function seriesPageData(input: {
  rules: SeriesRuleFact[]
  dates: SeriesDateFact[]
  venueName: string | null
  venueAddress: string | null
  isOwner: boolean
  now: Date
}): SeriesPageData {
  const upcoming = input.dates
    .filter((d) => (d.status === 'PUBLISHED' || d.status === 'CLOSED') && d.startsAt.getTime() > input.now.getTime())
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || (a.eventId < b.eventId ? -1 : 1))
  const rows = upcoming.map(seriesRow)
  return {
    scheduleLine: scheduleLine(input.rules, input.dates),
    venueLine: venueLine(input.venueName, input.venueAddress),
    rows,
    firstShown: FIRST_SHOWN,
    showAll: rows.length > FIRST_SHOWN ? `Show all ${rows.length} dates` : null,
    buttons: input.isOwner ? ['MY_EVENTS', 'SHARE'] : ['SHARE'],
  }
}

/** "No upcoming dates" (§12.252, small call accepted). */
export const NO_UPCOMING = 'No upcoming dates'
