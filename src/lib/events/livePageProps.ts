import { googleCalendarUrl } from './rsvpText'
import type { PublicEvent } from './publicEvent'
import type { LiveEvent } from '@/app/events/_components/live-guest-page'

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
    sharePath,
    calendarHref: `/e/${ev.slug}/calendar.ics`,
    googleCalendarHref: googleCalendarUrl({
      title: ev.title,
      startsAt: ev.startsAt,
      endsAt: ev.endsAt,
      where: ev.whereLine,
      url: `${opts.origin}${sharePath}`,
    }),
    // THE OWNER ONLY, decided on the server (§12.6 P-1).
    ownerLink: opts.ownerUserId && opts.ownerUserId === ev.organizerUserId ? `/e/${ev.slug}/guests` : null,
  }
}
