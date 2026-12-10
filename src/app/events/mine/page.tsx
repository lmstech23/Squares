import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { findOwnedEvents } from '@/db/myEvents'
import { myEvents } from '@/lib/events/myEvents'
import { DaaliMark, EventsShell, EventsTopBar } from '../_components/chrome'
import { MyEventsView } from './my-events'

export const metadata: Metadata = { title: 'My Events · Daali' }
export const dynamic = 'force-dynamic'

/**
 * MY EVENTS (§12.142, plan accepted §12.143; reference picture 2): every event
 * the signed-in host owns, drafts included, with search and the four filters.
 *
 * READS ONLY. Deleting a draft goes through the existing delete route, which
 * checks ownership itself; "Continue setup" and "Manage" open the existing
 * editor and the host's own event page.
 *
 * SIGNED OUT: the existing sign-in, which brings them back here (the one
 * allowed return address the plan added).
 */
export default async function MyEventsPage() {
  const organizer = await currentOrganizer()
  if (!organizer) redirect(`/sign-in?next=${encodeURIComponent('/events/mine')}`)
  const now = new Date()
  const events = myEvents(await findOwnedEvents(organizer.userId, now), now)

  return (
    <EventsShell>
      <EventsTopBar signedIn next="/events/mine" email={organizer.email} />
      <MyEventsView events={events} />
      <footer style={{ padding: '28px 20px 36px', display: 'flex', justifyContent: 'center' }}>
        <DaaliMark size={18} />
      </footer>
    </EventsShell>
  )
}
