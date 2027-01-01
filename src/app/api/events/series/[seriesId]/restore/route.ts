import { NextResponse } from 'next/server'
import { readJsonBody } from '@/lib/events/requestBody'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { idempotencyKeyFrom, toResponse, unauthenticated } from '@/lib/httpResult'
import { restoreSeriesDate } from '@/commands/events/restoreSeriesDate'

export const runtime = 'nodejs'

/** POST /api/events/series/<id>/restore - "Restore this date" (R4; §12.206, §12.262). */
export async function POST(req: Request, { params }: { params: Promise<{ seriesId: string }> }) {
  const actor = await humanOrganizerActor()
  if (!actor) return unauthenticated()
  const { seriesId } = await params
  const read = await readJsonBody(req)
  if (!read.ok) return read.response
  const ruleId = typeof read.body.ruleId === 'string' ? read.body.ruleId : ''
  const slotDate = typeof read.body.slotDate === 'string' ? read.body.slotDate : ''
  const result = await restoreSeriesDate({ seriesId, ruleId, slotDate }, { actor, idempotencyKey: idempotencyKeyFrom(req) })
  if (!result.ok && result.code === 'NOT_FOUND') return NextResponse.json({ error: 'NOT_FOUND', message: result.message }, { status: 404 })
  return toResponse(result)
}
