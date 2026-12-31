import { googleCalendarUrl } from './rsvpText'
import { EVENTS_HOME } from './eventOptions'
import type { PublicEvent } from './publicEvent'
import type { LiveEvent } from '@/app/events/_components/live-guest-page'

const isOwner = (ev: PublicEvent, userId: string | null) => Boolean(userId) && userId === ev.organizerUserId

/** What the wired guest page needs, from the loaded event (E1-4, E2). */
export function livePageProps(ev: PublicEvent, opts: { origin: string; ownerUserId: string | null }): LiveEvent {
  const sharePath = ev.displayPath ? `/${ev.displayPath}` : `/e/${ev.slug}`
  return {
    id: ev.id,
    title: ev.title,
    whenLine: ev.whenLine,
    whereLine: ev.whereLine,
    cutoff: ev.cutoff,
    rsvp: ev.rsvp,
    seatsLeft: ev.seatsLeft,
    // The host's "Guests can change or cancel their RSVP" (§12.158; T1).
    guestChangesAllowed: ev.guestChangesAllowed,
    sharePath,
    calendarHref: `/e/${ev.slug}/calendar.ics`,
    googleCalendarHref: googleCalendarUrl({
      title: ev.title,
      startsAt: ev.startsAt,
      endsAt: ev.endsAt,
      where: ev.whereLine,
      url: `${opts.origin}${sharePath}`,
    }),
    // "‹ MY EVENTS" (§12.244): the owner only, back to the Events home page.
    myEventsLink: isOwner(ev, opts.ownerUserId) ? EVENTS_HOME : null,
    // "‹ ALL DATES" (R2-5; §12.250): a date of a series, for everyone, back to
    // the series page at the address the host chose. Null on a single event.
    allDatesLink: ev.seriesAddress ? `/${ev.seriesAddress}` : null,
    // THE OWNER ONLY, decided on the server (§12.6 P-1).
    ownerLink: isOwner(ev, opts.ownerUserId) ? `/e/${ev.slug}/guests` : null,
    // "EDIT EVENT" (§12.143): the existing editor, owner only, and only for an
    // event that has one - an event made before the editor has no draft row.
    // A cancelled event is final (T1): nothing left to edit.
    editLink: isOwner(ev, opts.ownerUserId) && ev.draftId && ev.status !== 'CANCELLED' ? `/events/drafts/${ev.draftId}` : null,
  }
}
