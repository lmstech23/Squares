import { dateLineText } from './guestPage'
import { UNTITLED_EVENT } from './unfinishedWork'

/**
 * MY EVENTS (§12.142, plan accepted §12.143): every event a signed-in host
 * owns, drafts included, and the one "Recent event" on the main page.
 *
 * NO NEW STATUS. The rows come from what exists today:
 *
 *   a draft not yet an event        -> Drafts   "Draft"      Continue setup
 *   an event with status DRAFT      -> Drafts   "Draft"      Continue setup
 *   PUBLISHED, start not passed     -> Published "Published" Manage
 *   CLOSED,    start not passed     -> Published "Closed"    Manage
 *   PUBLISHED or CLOSED, started    -> Past     "Past"       Manage
 *
 * A draft with a past date stays under Drafts: it was never published.
 * "Continue setup" opens the existing editor; "Manage" opens the host's own
 * event page, where "View guest list" and "Edit event" are. A row with no
 * address to open (an older event made before the editor, or a published
 * event with no active address) has no action. Only a draft that was never
 * published offers the trash can - the existing delete's own rule.
 *
 * Order: most recently changed first; the Recent event is the first row.
 *
 * PURE. No Prisma, no Next, no clock.
 */

export type OwnedRow = {
  /** The editor's address, when there is a draft row. */
  draftId: string | null
  /** Set once the draft has become an event. */
  eventId: string | null
  title: string | null
  startsAt: Date | null
  timezone: string | null
  coverImageUrl: string | null
  /** The event's status; null for a draft that is not an event yet. */
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED' | null
  publishedAt: Date | null
  /** The event's active page address. */
  displayPath: string | null
  /**
   * A date of a series (R2, scope 2.5): its own "/e/<slug>". The address is
   * the series'; each date's card manages its own date until R3 gives the
   * series one card. Absent or null for every other event.
   */
  dateLink?: string | null
  /** Last change: the event's once it exists, the draft's before that. */
  touchedAt: Date
  createdAt: Date
}

export type MyEventsFilter = 'ALL' | 'PUBLISHED' | 'DRAFTS' | 'PAST'

export const MY_EVENTS_FILTERS: { id: MyEventsFilter; label: string }[] = [
  { id: 'ALL', label: 'All events' },
  { id: 'PUBLISHED', label: 'Published' },
  { id: 'DRAFTS', label: 'Drafts' },
  { id: 'PAST', label: 'Past' },
]

export const NO_DATE_YET = 'No date yet'

export type MyEvent = {
  key: string
  name: string
  /** "December 12, 2026" (My Events). */
  date: string
  /** "Saturday, December 12, 2026" (Recent event). */
  dateLong: string
  group: Exclude<MyEventsFilter, 'ALL'>
  status: 'Draft' | 'Published' | 'Closed' | 'Cancelled' | 'Past'
  action: { label: 'Manage' | 'Continue setup'; href: string } | null
  /** The draft to delete with the trash can, or null when it cannot be. */
  deleteDraftId: string | null
  flyerUrl: string | null
}

/** The calendar day the event starts on, where it happens: "YYYY-MM-DD". */
export function eventDay(startsAt: Date | null, timezone: string | null): string | null {
  if (!startsAt || Number.isNaN(startsAt.getTime())) return null
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(startsAt)
    const get = (t: string) => parts.find((p) => p.type === t)?.value
    return `${get('year')}-${get('month')}-${get('day')}`
  } catch {
    return null
  }
}

/** "December 12, 2026" from "2026-12-12". */
export function shortDate(day: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' })
    .format(new Date(`${day}T12:00:00Z`))
}

const ms = (d: Date | null) => (d instanceof Date && !Number.isNaN(d.getTime()) ? d.getTime() : 0)

export function myEvents(rows: readonly OwnedRow[], now: Date): MyEvent[] {
  return rows
    .slice()
    .sort(
      (a, b) =>
        ms(b.touchedAt) - ms(a.touchedAt) ||
        ms(b.createdAt) - ms(a.createdAt) ||
        ((b.eventId ?? b.draftId ?? '') > (a.eventId ?? a.draftId ?? '') ? 1 : -1),
    )
    .map((r) => {
      const day = eventDay(r.startsAt, r.timezone)
      // A CANCELLED event (T1) keeps its place by date, like a closed one, and
      // always reads "Cancelled" - never "Closed", never "Past".
      const live = r.status === 'PUBLISHED' || r.status === 'CLOSED' || r.status === 'CANCELLED'
      const past = live && r.startsAt !== null && ms(r.startsAt) <= now.getTime()
      const group: MyEvent['group'] = !live ? 'DRAFTS' : past ? 'PAST' : 'PUBLISHED'
      const status: MyEvent['status'] =
        group === 'DRAFTS' ? 'Draft'
          : r.status === 'CANCELLED' ? 'Cancelled'
          : group === 'PAST' ? 'Past' : r.status === 'CLOSED' ? 'Closed' : 'Published'
      const action: MyEvent['action'] = !live
        ? r.draftId ? { label: 'Continue setup', href: `/events/drafts/${r.draftId}` } : null
        : r.displayPath ? { label: 'Manage', href: `/${r.displayPath}` }
        : r.dateLink ? { label: 'Manage', href: r.dateLink } : null
      return {
        key: r.eventId ?? r.draftId ?? '',
        name: r.title?.trim() || UNTITLED_EVENT,
        date: day ? shortDate(day) : NO_DATE_YET,
        dateLong: day ? dateLineText(day) ?? NO_DATE_YET : NO_DATE_YET,
        group,
        status,
        action,
        deleteDraftId: !live && r.draftId && r.publishedAt === null ? r.draftId : null,
        flyerUrl: r.coverImageUrl,
      }
    })
}

/** The filter, then the search: the event name, ignoring case. */
export function filterMyEvents(list: readonly MyEvent[], filter: MyEventsFilter, query: string): MyEvent[] {
  const q = query.trim().toLowerCase()
  return list.filter((e) => (filter === 'ALL' || e.group === filter) && (!q || e.name.toLowerCase().includes(q)))
}

/** The main page's "Recent event": the most recently changed, or none. */
export function recentEvent(list: readonly MyEvent[]): MyEvent | null {
  return list[0] ?? null
}
