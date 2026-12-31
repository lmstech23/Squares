import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { loadPublicEvent } from '@/lib/events/publicEvent'
import { livePageProps } from '@/lib/events/livePageProps'
import { LiveGuestPage } from '@/app/events/_components/live-guest-page'
import { HoldingPage } from '@/app/events/_components/holding-page'
import { eventLinkRedirect } from '@/db/seriesAddress'
import type { Metadata } from 'next'
import { eventTabTitle } from '@/lib/events/tabTitle'

export const dynamic = 'force-dynamic'

/** The tab names the event (§12.260), as the address page does. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const ev = await prisma.daaliEvent.findUnique({ where: { slug }, select: { title: true, status: true } })
  return { title: eventTabTitle(ev) }
}

/**
 * /e/<slug> - the event's internal address, which never retires (Rev 4 §6,
 * T9). With an ACTIVE page address it answers 307 to it, so old links and
 * email links land on the host's address; with none, it renders the page.
 *
 * A DATE OF A SERIES (R2, §12.250; SCHEDULING-R2-SCOPE.md 2.4) always renders
 * its own page, with "‹ All dates": the host's address opens the series page,
 * so a date never redirects to it. A single event is unchanged.
 */
export default async function EventBySlug({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const event = await prisma.daaliEvent.findUnique({ where: { slug }, select: { id: true, status: true, seriesId: true } })
  if (!event) notFound()
  if (event.status === 'DRAFT') return <HoldingPage />
  const active = await eventLinkRedirect(event)
  if (active) redirect(`/${active}`)

  const ev = await loadPublicEvent(event.id)
  if (!ev) notFound()
  const h = await headers()
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host') ?? 'localhost:3010'}`
  const organizer = await currentOrganizer()
  return <LiveGuestPage view={ev.view} event={livePageProps(ev, { origin, ownerUserId: organizer?.userId ?? null })} />
}
