import { NextResponse } from 'next/server'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { toResponse, idempotencyKeyFrom } from '@/lib/httpResult'
import { hashDraftToken } from '@/domain/draftToken'
import { draftTokenFrom } from '@/lib/events/draftSession'
import { readJsonBody } from '@/lib/events/requestBody'
import { checkFlyerFile, FORMAT_EXTENSION, type FlyerFormat } from '@/domain/flyer/fileChecks'
import { flyerStore, storagePathFor } from '@/lib/flyer/storage'
import { isReplacementChoice, readingValuesFrom } from '@/domain/flyer/replacement'
import { confirmFlyerReplacement } from '@/commands/events/confirmFlyerReplacement'
import { DRAFT_DETAILS_VERSION, validateDraftDetails, type DraftSection, type DraftVipPackage } from '@/domain/draftDetails'
import { detectedAdmissionFrom } from '@/domain/flyer/admissionDetection'
import { readFlyerPalette } from '@/db/pageLooks'

/**
 * POST /api/events/drafts/<draftId>/flyer-replacement - the organizer's
 * answer to "Upload new flyer" (§12.108, §12.125).
 *
 * Body: { flyerId, choice: "REPLACE" | "KEEP", values, zone, detected }.
 * "REPLACE" is Yes and "KEEP" is No to "Overwrite existing details?" (§12.125).
 *
 * THE COVER IS NOT TAKEN FROM THE BROWSER (12.43 ruling 1 still holds). The
 * browser names the held flyer by its id; the bytes are read back from Daali's
 * own store and checked again, and the cover's path and size come from them.
 * An id that names nothing stored is refused.
 *
 * Only an answer is sent here. Closing the prompt sends nothing, so the draft
 * and its cover are left as they were.
 */

export const runtime = 'nodejs'

type Params = { params: Promise<{ draftId: string }> }

const FLYER_ID = /^[a-f0-9]{32}$/

function refuse(message: string, status = 422) {
  return NextResponse.json({ error: 'VALIDATION_FAILED', message, details: null }, { status })
}

export async function POST(req: Request, { params }: Params) {
  const { draftId } = await params
  const read = await readJsonBody(req)
  if (!read.ok) return read.response
  const body = read.body

  const flyerId = body.flyerId
  if (typeof flyerId !== 'string' || !FLYER_ID.test(flyerId)) return refuse('That flyer is not recognised.')
  if (!isReplacementChoice(body.choice)) return refuse('Choose how to apply the new flyer.')
  const values = readingValuesFrom(body.values ?? {})
  if (!values) return refuse('That reading is not recognised.')
  const zone = typeof body.zone === 'string' && body.zone.length <= 64 ? body.zone : null
  // Sections & VIP the new flyer indicated (§12.118-§12.120), as the server
  // returned them with the reading. Checked like any draft details document.
  const det = body.detected
  let detected = { on: false, sections: [] as DraftSection[], vipPackages: [] as DraftVipPackage[] }
  if (det !== undefined && det !== null) {
    if (typeof det !== 'object' || Array.isArray(det)) return refuse('That reading is not recognised.')
    const d = det as Record<string, unknown>
    const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, {
      sections: d.sections ?? [],
      vipPackages: d.vipPackages ?? [],
    })
    if (!checked.ok) return refuse('That reading is not recognised.')
    detected = {
      on: d.on === true,
      sections: checked.details?.sections ?? [],
      vipPackages: checked.details?.vipPackages ?? [],
    }
  }

  // Tickets as the new flyer stated it (§12.124 T2), as the server returned it.
  const admission = detectedAdmissionFrom(body.admission)
  if (!admission) return refuse('That reading is not recognised.')

  // The held flyer, from the store. Its format is not known here, so each of
  // the three is tried; the id is server-minted and the only variable part.
  let found: { storagePath: string; width: number; height: number } | null = null
  for (const format of Object.keys(FORMAT_EXTENSION) as FlyerFormat[]) {
    const storagePath = storagePathFor(flyerId, format)
    const bytes = await flyerStore().get(storagePath).catch(() => null)
    if (!bytes) continue
    const check = checkFlyerFile(bytes)
    if (check.ok && check.format === format) {
      found = { storagePath, width: check.width, height: check.height }
      break
    }
  }
  if (!found) {
    return NextResponse.json(
      { error: 'NOT_FOUND', message: 'That flyer is no longer available.', details: null },
      { status: 404 },
    )
  }

  const token = draftTokenFrom(req)
  const actor = await humanOrganizerActor()
  const result = await confirmFlyerReplacement(
    {
      draftId,
      anonTokenHash: token ? hashDraftToken(token) : null,
      flyer: { flyerId, ...found, publicPath: `/f/${flyerId}` },
      choice: body.choice,
      values,
      zone,
      detected,
      admission,
    },
    {
      actor: actor ?? ({ kind: 'HUMAN' } as const),
      idempotencyKey: idempotencyKeyFrom(req) ?? undefined,
    },
  )
  if (!result.ok) return toResponse(result)
  // The new flyer's own colours (§12.133): the guest page's glow follows it.
  return NextResponse.json({ ...result.data, coverPalette: await readFlyerPalette(flyerId) }, { status: 200 })
}
