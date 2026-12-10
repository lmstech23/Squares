/**
 * THE RSVP CUTOFF - §12.50 ruling 1, §12.51 ruling 3.
 *
 * Fixed at the event's scheduled start, as stored (an instant; the time zone is
 * only for showing it). At or after it, guests can no longer RSVP, change
 * their quantity or cancel. A changed start moves the cutoff with it, because
 * it is read from the event every time. Organizers keep guest-list management
 * after the start. Kept apart from status eligibility (`acceptsRegistrations`).
 */
export function changesClosed(startsAt: Date, now: Date): boolean {
  return now.getTime() >= startsAt.getTime()
}

/** Said when a new RSVP arrives after the start (design-session wording, §12.51). */
export const RSVPS_CLOSED = 'RSVPs are closed.'

/** Board 7 screen E's heading (§12.50). */
export const CHANGES_CLOSED_HEADING = 'Changes are closed.'
