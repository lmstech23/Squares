import { prisma } from '@/lib/prisma'
import { icsFor } from '@/lib/events/rsvpText'
import { resolveAppUrl } from '@/lib/appUrl'

/**
 * "Add to calendar" (§4.1, §12.4): the event as a calendar file. Published
 * events only; a draft has no calendar entry to give.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const e = await prisma.daaliEvent.findUnique({
    where: { slug },
    select: { id: true, title: true, startsAt: true, endsAt: true, venueName: true, venueAddress: true, status: true },
  })
  if (!e || e.status === 'DRAFT') return new Response('Not found', { status: 404 })
  const app = resolveAppUrl()
  const origin = app.ok ? app.origin : new URL(req.url).origin
  const body = icsFor({
    id: e.id,
    title: e.title,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    where: [e.venueName, e.venueAddress].filter(Boolean).join(', '),
    url: `${origin}/e/${slug}`,
    cancelled: e.status === 'CANCELLED',
  })
  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${slug}.ics"`,
      'Cache-Control': 'no-store',
    },
  })
}
