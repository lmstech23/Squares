import { NextResponse } from 'next/server'
import { hashDraftToken } from '@/domain/draftToken'
import { draftTokenFrom } from '@/lib/events/draftSession'
import { readJsonBody } from '@/lib/events/requestBody'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { idempotencyKeyFrom, toResponse } from '@/lib/httpResult'
import { setSchedule } from '@/commands/events/setSchedule'

/**
 * PUT /api/events/drafts/<id>/schedule - the Scheduling step (G7). Body:
 * `{ "schedule": { ... } }`, or `{ "schedule": null }` for no schedule.
 * Saved with the rest of the editor's changes, after them, because the
 * draft's ordinary save replaces its details document.
 *
 * Who may write is who may edit: the draft's owner or its anonymous holder,
 * and for a converted event only its owner, while it is unpublished. Anyone
 * else is told NOT_FOUND (never "that draft exists but is not yours").
 */

export const runtime = 'nodejs'

type Params = { params: Promise<{ draftId: string }> }

export async function PUT(req: Request, { params }: Params) {
  const { draftId } = await params
  const read = await readJsonBody(req)
  if (!read.ok) return read.response
  if (!('schedule' in read.body)) {
    return NextResponse.json(
      { error: 'VALIDATION_FAILED', message: 'Check the schedule.', details: [{ field: 'schedule', message: 'The schedule is missing.' }] },
      { status: 422 },
    )
  }

  // THE WRITE IS A COMMAND: the owner check, a safe repeat of the request, its
  // command execution record and the actor check are all events.setSchedule's.
  const token = draftTokenFrom(req)
  const actor = await humanOrganizerActor()
  const result = await setSchedule(
    { draftId, anonTokenHash: token ? hashDraftToken(token) : null, schedule: read.body.schedule },
    { actor: actor ?? { kind: 'HUMAN' }, idempotencyKey: idempotencyKeyFrom(req) },
  )
  if (!result.ok) {
    if (result.code === 'NOT_FOUND') {
      return NextResponse.json({ error: 'NOT_FOUND', message: result.message }, { status: 404 })
    }
    return toResponse(result)
  }
  return NextResponse.json({ schedule: result.data.schedule })
}
