import { NextResponse } from 'next/server'
import { readJsonBody } from '@/lib/events/requestBody'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { idempotencyKeyFrom, toResponse, unauthenticated } from '@/lib/httpResult'
import { addSeriesDates } from '@/commands/events/addSeriesDates'

export const runtime = 'nodejs'

/** POST /api/events/series/<id>/dates - "+ Add more dates" (R4; §12.262): all or nothing. */
export async function POST(req: Request, { params }: { params: Promise<{ seriesId: string }> }) {
  const actor = await humanOrganizerActor()
  if (!actor) return unauthenticated()
  const { seriesId } = await params
  const read = await readJsonBody(req)
  if (!read.ok) return read.response
  const raw = Array.isArray(read.body.dates) ? read.body.dates : []
  const dates = raw
    .filter((d): d is { ruleId: string; slotDate: string } => typeof d === 'object' && d !== null && typeof (d as Record<string, unknown>).ruleId === 'string' && typeof (d as Record<string, unknown>).slotDate === 'string')
    .map((d) => ({ ruleId: d.ruleId, slotDate: d.slotDate }))
  const result = await addSeriesDates({ seriesId, dates }, { actor, idempotencyKey: idempotencyKeyFrom(req) })
  if (!result.ok && result.code === 'NOT_FOUND') return NextResponse.json({ error: 'NOT_FOUND', message: result.message }, { status: 404 })
  return toResponse(result)
}
