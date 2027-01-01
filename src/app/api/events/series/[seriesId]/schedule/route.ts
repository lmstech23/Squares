import { NextResponse } from 'next/server'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { publishedScheduleView } from '@/lib/events/publishedSchedule'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** GET /api/events/series/<id>/schedule - "Your schedule" for its owner (R4; §12.262). Anyone else: not found. */
export async function GET(_req: Request, { params }: { params: Promise<{ seriesId: string }> }) {
  const { seriesId } = await params
  const organizer = await currentOrganizer()
  const view = await publishedScheduleView(seriesId, organizer?.userId ?? null, new Date())
  if (!view) return NextResponse.json({ error: 'NOT_FOUND', message: 'That event is no longer available.' }, { status: 404 })
  return NextResponse.json(view, { headers: { 'Cache-Control': 'no-store' } })
}
