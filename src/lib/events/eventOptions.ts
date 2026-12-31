/**
 * THE EDITOR'S TOP-RIGHT PILL, AND CANCELLING FROM "EDIT EVENT" (§12.230,
 * §12.231, §12.233; mockups V6CancelMenu and V6CancelConfirm).
 *
 *   a draft            "Draft options", exactly as before (§12.129): a
 *                      signed-in organizer's unpublished draft
 *   published, closed  "Event options": "PUBLISHED EVENT", the event's name
 *                      and "Cancel event" alone - no line under it (§12.231)
 *   cancelled          nothing: a cancelled event offers no "Cancel event"
 *
 * "Cancel event" asks with the existing confirmation, wording unchanged (the
 * guest list's, `event-actions.tsx`), and calls the existing route and
 * command (`POST /api/events/[id]/cancel`, `cancelEvent`, never for AI).
 * After it succeeds the host is taken to the event page, which says the event
 * is cancelled.
 *
 * PURE.
 */

export const EVENT_OPTIONS = {
  BUTTON: 'Event options',
  LABEL: 'PUBLISHED EVENT',
  UNTITLED: 'Untitled event',
  CANCEL: 'Cancel event',
} as const

/** The existing confirmation (T1, the guest list's), shared so the two places cannot drift. */
export const CANCEL_EVENT = {
  HEADING: 'Cancel this event?',
  LINE: 'Your event page will say the event is cancelled, and every guest who RSVP’d is emailed. This can’t be undone.',
  CONFIRM: 'Cancel event',
  BUSY: 'Cancelling…',
  KEEP: 'Keep event',
  FAILED: 'Check your connection and try again.',
} as const

export type EditorEventStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED'

/** Which pill the editor shows at the top right, if any. */
export function topRightOptions(o: { signedIn: boolean; eventStatus: EditorEventStatus | null; publishedAddress: string | null }): 'draft' | 'event' | null {
  if (o.eventStatus === 'PUBLISHED' || o.eventStatus === 'CLOSED') return o.signedIn ? 'event' : null
  if (o.eventStatus === 'CANCELLED') return null
  // A draft, as before (§12.129): a signed-in organizer, nothing published.
  return o.signedIn && !o.publishedAddress ? 'draft' : null
}

/** Where the host lands after cancelling: the event page, at its address, or its own link. */
export function eventPageHref(o: { publishedAddress: string | null; slug: string | null }): string | null {
  if (o.publishedAddress) return `/${o.publishedAddress}`
  if (o.slug) return `/e/${encodeURIComponent(o.slug)}`
  return null
}

/**
 * THE WAY BACK FROM THE EVENT PAGE (§12.241, §12.242, §12.244; V8HomeHost).
 * The Daali wordmark at the top left, for everyone, and "‹ My events" at the
 * start of the button row, for the signed-in owner only. Both lead to the
 * Daali Events home page.
 */
export const EVENTS_HOME = '/events'

/** "‹ All dates" on a date of a series (R2-5; §12.250): back to the series page. */
export const ALL_DATES = '‹ All dates'
export const MY_EVENTS = '‹ My events'
