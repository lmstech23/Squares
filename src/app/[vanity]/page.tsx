import type { Metadata } from 'next'
import { recordFirstVisitSafely } from '@/db/vanityFirstVisit'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { toPathKey } from '@/domain/vanity'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { loadPublicEvent } from '@/lib/events/publicEvent'
import { livePageProps } from '@/lib/events/livePageProps'
import { LiveGuestPage } from '@/app/events/_components/live-guest-page'
import { HoldingPage } from '@/app/events/_components/holding-page'

export const dynamic = 'force-dynamic'

/**
 * daali.app/<address> - E1-4, to the vanity-path addendum Rev 4 §6.
 *
 *  1. Not an address's shape, or nobody holds it: not found, in the holding
 *     page's words ("This event isn't available.").
 *  2. A RETIRED address: 307 to the event's current address.
 *  3. Another spelling of an ACTIVE address (case, hyphens): 307 to the exact
 *     one. One address per page (T12).
 *  4. The event is not public (a draft): the holding page (T7).
 *  5. `firstResolvedAt` is set the first time it resolves.
 *  6. The guest page renders HERE; the address bar never changes (T11).
 */

type Params = { params: Promise<{ vanity: string }> }

async function resolve(vanity: string) {
  let raw: string
  try {
    raw = decodeURIComponent(vanity)
  } catch {
    return null
  }
  if (!/^[A-Za-z0-9-]{1,80}$/.test(raw)) return null
  const row = await prisma.daaliVanityPath.findUnique({
    where: { pathKey: toPathKey(raw) },
    select: { pathKey: true, displayPath: true, status: true, daaliEventId: true, firstResolvedAt: true },
  })
  return row ? { raw, row } : null
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const found = await resolve((await params).vanity)
  if (!found?.row.daaliEventId || found.row.status !== 'ACTIVE') return { title: 'Daali' }
  const ev = await prisma.daaliEvent.findUnique({ where: { id: found.row.daaliEventId }, select: { title: true, status: true } })
  if (!ev || ev.status === 'DRAFT') return { title: 'Daali' }
  return {
    title: `${ev.title} · Daali`,
    alternates: { canonical: `/${found.row.displayPath}` },
    openGraph: { title: ev.title, url: `/${found.row.displayPath}` },
  }
}

export default async function AddressPage({ params }: Params) {
  const found = await resolve((await params).vanity)
  if (!found) notFound()
  const { raw, row } = found

  if (row.status === 'RETIRED') {
    const current = row.daaliEventId
      ? await prisma.daaliVanityPath.findFirst({ where: { daaliEventId: row.daaliEventId, status: 'ACTIVE' }, select: { displayPath: true } })
      : null
    if (!current) notFound()
    redirect(`/${current.displayPath}`)
  }
  if (raw !== row.displayPath) redirect(`/${row.displayPath}`)
  if (!row.daaliEventId) return <HoldingPage />

  const ev = await loadPublicEvent(row.daaliEventId)
  if (!ev || ev.status === 'DRAFT') return <HoldingPage />

  // THE FIRST VISIT (Rev 4 §6 step 6), through its named helper (§12.169
  // decision 3): one statement that only ever records the first visit. A
  // failure to record it never stops the page from rendering.
  if (!row.firstResolvedAt) await recordFirstVisitSafely(row.pathKey)

  const h = await headers()
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host') ?? 'localhost:3010'}`
  const organizer = await currentOrganizer()
  return <LiveGuestPage view={ev.view} event={livePageProps(ev, { origin, ownerUserId: organizer?.userId ?? null })} />
}
