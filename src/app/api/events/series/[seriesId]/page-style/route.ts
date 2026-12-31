import { NextResponse } from 'next/server'
import { readJsonBody } from '@/lib/events/requestBody'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { idempotencyKeyFrom, toResponse, unauthenticated } from '@/lib/httpResult'
import { setSeriesPageStyle, type SetSeriesPageStyleInput } from '@/commands/events/setSeriesPageStyle'

/**
 * PUT /api/events/series/<id>/page-style - one page style for a whole series
 * (R2, §12.252; SCHEDULING-R2-SCOPE.md 5.5, 6.1): the title font, the page
 * colours and the host's Light / Dark choice, for the series page and every
 * date at once. Sent by the editor of any date of the series.
 *
 * The write is the command's (`events.setSeriesPageStyle`): the owner check,
 * readable colours, a safe repeat and the execution record. Anyone who is not
 * the owner is told NOT_FOUND.
 */

export const runtime = 'nodejs'

type Params = { params: Promise<{ seriesId: string }> }

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null)

export async function PUT(req: Request, { params }: Params) {
  const actor = await humanOrganizerActor()
  if (!actor) return unauthenticated()
  const { seriesId } = await params
  const read = await readJsonBody(req)
  if (!read.ok) return read.response
  const b = read.body
  const look = b.pageLook === 'LIGHT' || b.pageLook === 'DARK' ? b.pageLook : null

  const result = await setSeriesPageStyle(
    {
      seriesId,
      titleFont: b.titleFont as SetSeriesPageStyleInput['titleFont'],
      pageTheme: b.pageTheme as SetSeriesPageStyleInput['pageTheme'],
      pageCustomColor: text(b.pageCustomColor),
      pageBackgroundColor: text(b.pageBackgroundColor),
      pageBoxColor: text(b.pageBoxColor),
      pageTextColor: text(b.pageTextColor),
      pageLook: look,
    },
    { actor, idempotencyKey: idempotencyKeyFrom(req) },
  )
  if (!result.ok && result.code === 'NOT_FOUND') {
    return NextResponse.json({ error: 'NOT_FOUND', message: result.message }, { status: 404 })
  }
  return toResponse(result)
}
