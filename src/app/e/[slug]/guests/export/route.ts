import { prisma } from '@/lib/prisma'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { guestListFor, ownedEventBySlug } from '@/lib/events/guestList'
import { csvFilename, guestListCsv } from '@/lib/events/guestListCsv'

/**
 * "Export list" (§12.4, §12.6 "CSV"): the owner's guest list as CSV. Owner
 * only, enforced here; anyone else gets 404, as for the page (P-1).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const organizer = await currentOrganizer()
  const event = await ownedEventBySlug(slug, organizer?.userId)
  if (!event) return new Response('Not found', { status: 404 })
  const path = await prisma.daaliVanityPath.findFirst({
    where: { daaliEventId: event.id, status: 'ACTIVE' },
    select: { displayPath: true },
  })
  const { rows } = await guestListFor(event.id)
  const body = guestListCsv(rows, event.timezone)
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${csvFilename(path?.displayPath ?? slug, new Date(), event.timezone)}"`,
      'Cache-Control': 'no-store',
    },
  })
}
