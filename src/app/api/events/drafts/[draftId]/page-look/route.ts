import { NextResponse } from 'next/server'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { hashDraftToken } from '@/domain/draftToken'
import { draftTokenFrom } from '@/lib/events/draftSession'
import { readJsonBody } from '@/lib/events/requestBody'
import { findAuthorizedDraft } from '@/db/eventDrafts'
import { findEditableEventForOwner } from '@/db/eventEditor'
import { writePageLookChoice } from '@/db/pageLooks'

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

  const organizer = await currentOrganizer()
  const userId = organizer?.userId ?? null
  const token = draftTokenFrom(req)
  const draft = await findAuthorizedDraft(
    draftId,
    { userId, tokenHash: token ? hashDraftToken(token) : null },
    new Date(),
  )
  const notFound = NextResponse.json({ error: 'NOT_FOUND', message: 'That draft is no longer available.' }, { status: 404 })
  if (!draft) return notFound
  if (draft.eventId && !(await findEditableEventForOwner(draft.eventId, userId))) return notFound

  const kept = await writePageLookChoice(draft.id, look)
  if (!kept) {
    return NextResponse.json({ error: 'UNAVAILABLE', message: 'Light and Dark cannot be saved yet.' }, { status: 503 })
  }
  return NextResponse.json({ pageLook: look })
}
