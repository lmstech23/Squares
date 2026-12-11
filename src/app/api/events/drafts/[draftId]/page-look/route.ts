import { NextResponse } from 'next/server'
import { hashDraftToken } from '@/domain/draftToken'
import { draftTokenFrom } from '@/lib/events/draftSession'
import { readJsonBody } from '@/lib/events/requestBody'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { idempotencyKeyFrom, toResponse } from '@/lib/httpResult'
import { setPageLook } from '@/commands/events/setPageLook'

/**
 * PUT /api/events/drafts/<id>/page-look - the host's Light / Dark choice for
 * the guest page (§12.134). Saved with the rest of the editor's changes.
 *
 * Only the host writes this: Daali never sets a look on its own, so a choice
 * made here is never changed automatically (§12.134 item 3). Who may write is
 * who may edit: the draft's owner or its anonymous holder, and for a converted
 * event only its owner, while it is editable. Anyone else is told NOT_FOUND.
 *
 * Until the page-look migration is applied the choice cannot be kept, and the
 * answer says so with 503, so the editor reports the save as failed rather
 * than pretending.
 */

export const runtime = 'nodejs'

type Params = { params: Promise<{ draftId: string }> }

export async function PUT(req: Request, { params }: Params) {
  const { draftId } = await params
  const read = await readJsonBody(req)
  if (!read.ok) return read.response
  const look = read.body.look
  if (look !== 'LIGHT' && look !== 'DARK') {
    return NextResponse.json(
      { error: 'VALIDATION_FAILED', message: 'Choose Light or Dark.', details: [{ field: 'pageLook', message: 'Choose Light or Dark.' }] },
      { status: 422 },
    )
  }

  // THE WRITE IS A COMMAND (§12.169 decision 1): the owner check, a safe
  // repeat of the request, its command execution record and the actor are
  // all `setPageLook`'s. The answers below are the ones this route always gave.
  const token = draftTokenFrom(req)
  const actor = await humanOrganizerActor()
  const result = await setPageLook(
    { draftId, anonTokenHash: token ? hashDraftToken(token) : null, look },
    { actor: actor ?? { kind: 'HUMAN' }, idempotencyKey: idempotencyKeyFrom(req) },
  )
  if (!result.ok) {
    if (result.code === 'NOT_FOUND') {
      return NextResponse.json({ error: 'NOT_FOUND', message: result.message }, { status: 404 })
    }
    return toResponse(result)
  }
  if (!result.data.kept) {
    return NextResponse.json({ error: 'UNAVAILABLE', message: 'Light and Dark cannot be saved yet.' }, { status: 503 })
  }
  return NextResponse.json({ pageLook: result.data.pageLook })
}
