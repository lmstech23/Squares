import { dateLineText } from './guestPage'
import { UNTITLED_EVENT } from './unfinishedWork'

/**
 * "YOUR PUBLISHED EVENTS" on the Events main page (§12.139).
 *
 * A signed-in host sees each event they have published, in the style of
 * "Continue your draft": the flyer, the name, the date. The card opens the
 * event's own page at its address, where the owner already has "View guest
 * list".
 *
 * Only events with an address are listed: the address is where the card goes,
 * and a published event without one has no page to open.
 *
 * PURE. No Prisma, no Next, no clock.
 */

export type PublishedEventRow = {
  eventId: string
  title: string | null
  startsAt: Date
  timezone: string
  coverImageUrl: string | null
  publishedAt: Date | null
  displayPath: string | null
}

export type PublishedEventCard = {
  eventId: string
  href: string
  name: string
  /** "Saturday, December 12, 2026", in the event's own zone. */
  dateLine: string | null
  flyerUrl: string | null
}

/** The calendar day the event starts on, where it happens: "YYYY-MM-DD". */
export function eventDay(startsAt: Date, timezone: string): string | null {
  if (Number.isNaN(startsAt.getTime())) return null
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(startsAt)
    const get = (t: string) => parts.find((p) => p.type === t)?.value
    return `${get('year')}-${get('month')}-${get('day')}`
  } catch {
    return null
  }
}

/** The cards, newest publication first; events with no address are left out. */
export function publishedEventCards(rows: readonly PublishedEventRow[]): PublishedEventCard[] {
  return rows
    .filter((r) => r.displayPath)
    .slice()
    .sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0) || (a.eventId < b.eventId ? 1 : -1))
    .map((r) => {
      const day = eventDay(r.startsAt, r.timezone)
      return {
        eventId: r.eventId,
        href: `/${r.displayPath}`,
        name: r.title?.trim() || UNTITLED_EVENT,
        dateLine: day ? dateLineText(day) : null,
        flyerUrl: r.coverImageUrl,
      }
    })
}
