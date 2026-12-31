import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { guestListFor, ownedEventBySlug } from '@/lib/events/guestList'
import { loadPublicEvent } from '@/lib/events/publicEvent'
import { DaaliMark, EventsShell, INK, MUTED } from '@/app/events/_components/chrome'
import { GuestList } from '@/app/events/_components/guest-list'
import { EventActions } from '@/app/events/_components/event-actions'
import { kickQueue } from '@/notifications/kick'

export const metadata: Metadata = { title: 'Guest list · Daali' }
export const dynamic = 'force-dynamic'

/**
 * The owner's guest list at its permanent address (§12.6 P-1). The signed-in
 * owner only, enforced here; everyone else gets not found - neither the page
 * nor a hint that it exists.
 */
export default async function GuestListPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const organizer = await currentOrganizer()
  const event = await ownedEventBySlug(slug, organizer?.userId)
  if (!event) notFound()
  const [list, ev] = await Promise.all([guestListFor(event.id), loadPublicEvent(event.id)])
  const when = [ev?.view.dateLine, ev?.view.venueName].filter(Boolean).join(' · ')
  // No scheduler in this phase (§12.165): the host opening the guest list also
  // sends anything the queue is still holding (a retry waiting its turn).
  kickQueue()
  // T1: the status says which of the three it is - never "Published" for all.
  const badge =
    event.status === 'CANCELLED' ? { text: 'Cancelled', fg: '#A11B2B', bg: '#FBE1E4' }
      : event.status === 'CLOSED' ? { text: 'RSVPs closed', fg: '#3B4450', bg: '#ECEBE7' }
      : { text: 'Published', fg: '#0B5D2A', bg: '#DDF3E3' }

  return (
    <EventsShell maxWidth={1040}>
      <main style={{ padding: '28px clamp(16px, 4vw, 40px) 24px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        <Link href={ev?.displayPath ? `/${ev.displayPath}` : ev?.seriesAddress ? `/${ev.seriesAddress}` : `/events`} style={{ alignSelf: 'flex-start', color: INK, fontSize: 15, fontWeight: 600, textDecoration: 'none' }}>
          ‹ Back
        </Link>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0, fontSize: 'clamp(26px, 3vw, 34px)', fontWeight: 800, letterSpacing: '-0.02em' }}>{event.title}</h1>
            {event.status !== 'DRAFT' ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: badge.bg, color: badge.fg, borderRadius: 999, padding: '4px 10px', fontSize: 13, fontWeight: 700 }}>
                <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 99, background: badge.fg }} />
                {badge.text}
              </span>
            ) : null}
          </span>
          {when ? <span style={{ fontSize: 15, color: MUTED }}>{when}</span> : null}
        </div>
        {event.status === 'PUBLISHED' || event.status === 'CLOSED' || event.status === 'CANCELLED' ? (
          <EventActions eventId={event.id} status={event.status} />
        ) : null}
        <GuestList
          rows={list.rows.map((r) => ({ id: r.id, name: r.name, email: r.email, partySize: r.partySize, status: r.status }))}
          canRemove={event.status !== 'CANCELLED'}
          registeredGuests={list.registeredGuests}
          freeRsvps={list.freeRsvps}
          exportHref={`/e/${slug}/guests/export`}
        />
      </main>
      <footer style={{ padding: '28px 20px 36px', display: 'flex', justifyContent: 'center' }}>
        <DaaliMark size={18} />
      </footer>
    </EventsShell>
  )
}
