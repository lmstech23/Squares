import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { toResponse, unauthenticated, idempotencyKeyFrom } from '@/lib/httpResult'
import { replaceLiveFlyer } from '@/commands/events/replaceLiveFlyer'
import { checkFlyerFile, MAX_UPLOAD_BYTES } from '@/domain/flyer/fileChecks'
import { UPLOAD_MESSAGES } from '@/domain/flyer/messages'
import { flyerStore, storagePathFor } from '@/lib/flyer/storage'

export const runtime = 'nodejs'

/**
 * POST /api/events/<id>/flyer - "Upload new flyer" on a PUBLISHED event
 * (§12.264): the picture only. The bytes are checked and stored exactly as
 * the first upload does them; then `events.replaceLiveFlyer` puts the picture
 * on the page (every date of a series). No reading, no reader, no AI call,
 * no "Overwrite existing details?".
 */
function refuse(message: string, status = 422) {
  return NextResponse.json({ error: 'VALIDATION_FAILED', message }, { status })
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await humanOrganizerActor()
  if (!actor) return unauthenticated()
  const { id } = await params

  if (!(req.headers.get('content-type') ?? '').toLowerCase().includes('multipart/form-data')) {
    return refuse('Send the flyer as a file upload.', 415)
  }
  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return refuse(UPLOAD_MESSAGES.UNREADABLE)
  }
  const file = form.get('file')
  if (!(file instanceof Blob)) return refuse('Choose an image to upload.')
  if (file.size > MAX_UPLOAD_BYTES) return refuse(UPLOAD_MESSAGES.TOO_LARGE)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const check = checkFlyerFile(bytes)
  if (!check.ok) {
    const k = check.rejection.kind
    return refuse(k === 'TOO_LARGE' ? UPLOAD_MESSAGES.TOO_LARGE : k === 'ANIMATED' ? UPLOAD_MESSAGES.ANIMATED : k === 'UNREADABLE' ? UPLOAD_MESSAGES.UNREADABLE : UPLOAD_MESSAGES.WRONG_TYPE)
  }

  const flyerId = randomUUID().replace(/-/g, '')
  const storagePath = storagePathFor(flyerId, check.format)
  try {
    await flyerStore().put(storagePath, bytes, check.format)
  } catch (err) {
    console.error('[flyers] could not store the flyer', (err as Error).message)
    return NextResponse.json({ error: 'INTERNAL', message: UPLOAD_MESSAGES.UNREADABLE }, { status: 500 })
  }

  const result = await replaceLiveFlyer(
    { eventId: id, flyer: { flyerId, storagePath, publicPath: `/f/${flyerId}`, width: check.width, height: check.height } },
    { actor, idempotencyKey: idempotencyKeyFrom(req) },
  )
  // Refused: the stored bytes are attached to nothing. Removed.
  if (!result.ok) await flyerStore().remove(storagePath).catch(() => {})
  return toResponse(result)
}
