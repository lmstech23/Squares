import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { rsvpForToken } from '@/lib/rsvpToken'
import { loadPublicEvent } from '@/lib/events/publicEvent'
import { changesClosed } from '@/domain/rsvpCutoff'
import { ManageRsvp } from '@/app/events/_components/manage-rsvp'
import { MAX_PARTY } from '@/commands/registrations/registerForEvent'

export const metadata: Metadata = { title: 'Your RSVP · Daali', robots: { index: false } }
export const dynamic = 'force-dynamic'

/**
 * The private "Change or cancel RSVP" link (G-43, E2-4, E2-5): /e/<slug>/rsvp/<token>,
 * the address the confirmation screen and email carry. The token is the
 * credential (§12.51 ruling 2); a wrong token, or one for another event, is
 * not found and says nothing more.
 */
export default async function ManageRsvpPage({ params }: { params: Promise<{ slug: string; token: string }> }) {
  const { slug, token } = await params
  const found = await rsvpForToken(decodeURIComponent(token))
  if (!found?.registration) notFound()
  const ev = await loadPublicEvent(found.person.eventId)
  if (!ev || ev.slug !== slug || ev.status === 'DRAFT') notFound()

  const reg = found.registration
  // T1: a cancelled event first; then a cancelled RSVP; then the host's
  // "Guests can change or cancel their RSVP" switched off (read-only); then
  // the cutoff.
  const initial =
    ev.status === 'CANCELLED' ? 'G'
      : reg.status === 'CANCELLED' ? 'D'
      : !ev.guestChangesAllowed ? 'F'
      : changesClosed(ev.startsAt, new Date()) ? 'E' : 'A'
  const most = Math.max(reg.partySize, Math.min(MAX_PARTY, reg.partySize + (ev.seatsLeft ?? MAX_PARTY)))
  return (
    <ManageRsvp
      token={decodeURIComponent(token)}
      view={ev.view}
      title={ev.title}
      whenLine={ev.whenLine}
      whereLine={ev.whereLine}
      cutoff={ev.cutoff}
      eventHref={ev.displayPath ? `/${ev.displayPath}` : `/e/${ev.slug}`}
      initial={initial}
      partySize={reg.partySize}
      most={most}
    />
  )
}
