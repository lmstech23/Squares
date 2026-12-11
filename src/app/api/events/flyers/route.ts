import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { toResponse, idempotencyKeyFrom } from '@/lib/httpResult'
import { hashDraftToken } from '@/domain/draftToken'
import { draftTokenFrom, trustedIpHash } from '@/lib/events/draftSession'
import { attachFlyer } from '@/commands/events/attachFlyer'
import { beginFlyerRead } from '@/commands/events/beginFlyerRead'
import { checkFlyerFile, MAX_UPLOAD_BYTES } from '@/domain/flyer/fileChecks'
import { UPLOAD_MESSAGES } from '@/domain/flyer/messages'
import { flyerStore, storagePathFor } from '@/lib/flyer/storage'
import { downsampleForReader } from '@/lib/flyer/downsample'
import { FixtureFlyerReader } from '@/lib/flyer/fixtureReader'
import type { FlyerReader, FlyerReading } from '@/lib/flyer/readFlyer'
import { costMicros, modelById, reservationMicros } from '@/domain/flyer/providers'
import { readerDecision } from '@/domain/flyer/readerDecision'
import { planEditorValues, todayIn } from '@/domain/flyer/readingPlan'
import { zoneForReading } from '@/domain/flyer/cityZone'
import { diagnosticsDir, recordReading, type DiagnosticRecord } from '@/lib/flyer/diagnostics'
import { prisma } from '@/lib/prisma'
import { paletteFromImage } from '@/lib/flyer/palette'

/**
 * POST /api/events/flyers - upload a flyer and read it. M1a slice D1.
 *
 * NO SIGN-IN REQUIRED, like the rest of the Events path before publish.
 *
 * THE ORDER OF THE CHECKS IS THE DESIGN, cheapest refusal first, and nothing
 * expensive happens before a file has been established as acceptable:
 *
 *   1. the request is multipart and carries a draft id and a file
 *   2. the FILE'S OWN BYTES: size, format, animation, header (12.78)
 *   3. store the bytes
 *   4. `beginFlyerRead`: patch the cover, check the ceiling, count the attempt,
 *      apply the three limits, and RESERVE what the reading will cost
 *   5. read the flyer - outside any transaction
 *   6. `attachFlyer`: reconcile the reservation and merge
 *
 * THE MONEY IS RESERVED BEFORE THE CALL (§12.89 item b). Steps 4 and 6 are two
 * commands for that reason: a billing reader must not be called before the
 * ceiling has been checked and the money committed, and the transaction must
 * not be held open across a network round trip. The stand-in reserves zero and
 * takes the same path, so there is one set of limits, not two.
 *
 * THE FILENAME IS NEVER CONSULTED. 12.78 settled acceptance by content: JPG,
 * JPEG, PNG, `.jfif` and static WebP. A `.jfif` is a JPEG inside and is
 * accepted; a PDF called `.png` is refused.
 *
 * A REFUSED FILE IS NOT STORED AND COSTS NOBODY AN ALLOWANCE. The quota is
 * counted inside the command, after the file is known to be good, which is what
 * makes a stream of junk uploads unable to burn an organizer's three readings.
 *
 * WHICH READER RUNS IS CONFIGURATION, AND IT FAILS CLOSED. `readerKind` gives
 * the stand-in unless the real reader is selected AND Daaliyah's authorization
 * variable is set AND a key is present; `liveReadiness` is the single place all
 * three are checked, and a missing one refuses by name rather than quietly
 * reading with the stand-in or quietly spending money.
 */

export const runtime = 'nodejs'

/**
 * The reader for this request, and what one reading will be charged.
 *
 * ONE PLACE DECIDES BOTH, because the reservation has to be the configured
 * model's price and not a constant: §12.89 item b puts the model name in
 * configuration, and a hard-coded reservation would be wrong the moment the
 * model changed. The stand-in reserves zero.
 */
type ChosenReader =
  | {
      ok: true
      reader: FlyerReader
      reserveMicros: number
      cost: (usage: NonNullable<FlyerReading['usage']>) => number
      /** Which model, for the development diagnostics only. */
      model: { provider: string; id: string } | null
    }
  | { ok: false; message: string }

async function readerForRequest(): Promise<ChosenReader> {
  // ONE DECISION, MADE IN ONE PURE FUNCTION, so it can be proved rather than
  // read. §12.95 asked for proof that a running application can never
  // silently serve stand-in details when the real reader is selected;
  // `readerDecision` is where that is decided and
  // `src/domain/flyer/readerDecision.test.ts` is where it is proved.
  const decision = readerDecision()

  if (decision.use === 'stand-in') {
    return { ok: true, reader: new FixtureFlyerReader(), reserveMicros: 0, cost: () => 0, model: null }
  }
  if (decision.use === 'refuse') {
    return { ok: false, message: decision.message }
  }

  const model = modelById(decision.modelId)
  if (!model) return { ok: false, message: `No price is recorded for "${decision.modelId}".` }

  // IMPORTED ONLY ON THE PATH THAT USES IT, so the stand-in path never loads
  // a provider SDK and every D1 screen still works where none is installed.
  const reader =
    model.provider === 'anthropic'
      ? new (await import('@/lib/flyer/claudeReader')).ClaudeFlyerReader()
      : (await import('@/lib/flyer/providerReaders')).readerForModel(model.id)

  return {
    ok: true,
    reader,
    reserveMicros: reservationMicros(model),
    cost: (usage) => costMicros(usage, model),
    model: { provider: model.provider, id: model.id },
  }
}

function refuse(message: string, status = 422) {
  return NextResponse.json({ error: 'VALIDATION_FAILED', message }, { status })
}

export async function POST(req: Request) {
  const startedAt = Date.now()
  // 1. The request itself.
  const contentType = req.headers.get('content-type') ?? ''
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    return refuse('Send the flyer as a file upload.', 415)
  }

  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return refuse(UPLOAD_MESSAGES.UNREADABLE)
  }

  const draftId = form.get('draftId')
  if (typeof draftId !== 'string' || draftId === '') {
    return refuse('That upload did not say which draft it belongs to.')
  }
  const replacing = form.get('replacing') === 'true'
  // The organizer's device zone (§12.3), the fallback when the flyer's location
  // gives none. Validated in `attachFlyer`; anything unusable is ignored.
  const deviceZoneField = form.get('deviceZone')
  const deviceZone = typeof deviceZoneField === 'string' && deviceZoneField.length <= 64
    ? deviceZoneField
    : null

  const file = form.get('file')
  if (!(file instanceof Blob)) return refuse('Choose an image to upload.')

  // A cheap guard before the body is read into memory. The authoritative size
  // check is in checkFlyerFile, over the bytes actually received.
  if (file.size > MAX_UPLOAD_BYTES) return refuse(UPLOAD_MESSAGES.TOO_LARGE)

  const bytes = new Uint8Array(await file.arrayBuffer())

  // 2. THE BYTES DECIDE. Each rejection has its own approved message (12.78).
  const check = checkFlyerFile(bytes)
  if (!check.ok) {
    const message =
      check.rejection.kind === 'TOO_LARGE'
        ? UPLOAD_MESSAGES.TOO_LARGE
        : check.rejection.kind === 'ANIMATED'
          ? UPLOAD_MESSAGES.ANIMATED
          : check.rejection.kind === 'UNREADABLE'
            ? UPLOAD_MESSAGES.UNREADABLE
            : UPLOAD_MESSAGES.WRONG_TYPE
    return refuse(message)
  }

  // 3. Store the bytes. The id is minted here and is the only variable part of
  // the path - never anything the request supplied.
  const flyerId = randomUUID().replace(/-/g, '')
  const storagePath = storagePathFor(flyerId, check.format)
  try {
    await flyerStore().put(storagePath, bytes, check.format)
  } catch (err) {
    // A storage misconfiguration is Daali's failure, not the organizer's, and
    // it must not read as "your file was wrong".
    console.error('[flyers] could not store the flyer', (err as Error).message)
    return NextResponse.json(
      { error: 'INTERNAL', message: UPLOAD_MESSAGES.UNREADABLE },
      { status: 500 },
    )
  }

  // 3b. THE FLYER'S OWN COLOURS (§12.133, §12.134), worked out once, from the
  // image, now. They colour the guest page's glow and set its starting look.
  // Never in the way: a failure here leaves the host's page colours in place.
  // WORKED OUT here, KEPT by the upload's own command below (`beginFlyerRead`,
  // §12.169 decision 1): the route itself writes nothing.
  let palette: Awaited<ReturnType<typeof paletteFromImage>> | null = null
  try {
    palette = await paletteFromImage(bytes)
  } catch (err) {
    console.error('[flyers] could not work out the flyer colours', (err as Error).message)
  }

  // 4. WHICH READER, AND WHAT IT WILL COST. Decided before anything is
  // reserved, because the reservation is the configured model's price.
  const chosen = await readerForRequest()
  if (!chosen.ok) {
    await flyerStore().remove(storagePath).catch(() => {})
    return NextResponse.json({ error: 'INTERNAL', message: chosen.message }, { status: 501 })
  }

  const token = draftTokenFrom(req)
  // `null` for a visitor who is not signed in: the Events path works before
  // sign-in, and `{ kind: 'HUMAN' }` with no userId is how A2 expresses that.
  const actor = await humanOrganizerActor()
  const ctx = {
    actor: actor ?? ({ kind: 'HUMAN' } as const),
    idempotencyKey: idempotencyKeyFrom(req) ?? undefined,
  }
  const anonTokenHash = token ? hashDraftToken(token) : null
  const ipHash = trustedIpHash(req)

  // 5. THE COVER, THE LIMITS AND THE RESERVATION, before the reader is called.
  const begun = await beginFlyerRead(
    {
      draftId,
      anonTokenHash,
      flyer: {
        flyerId,
        storagePath,
        publicPath: `/f/${flyerId}`,
        width: check.width,
        height: check.height,
      },
      reserveMicros: chosen.reserveMicros,
      ipHash,
      sessionHash: anonTokenHash,
      replacing,
      palette,
    },
    ctx,
  )

  if (!begun.ok) {
    // If the draft was refused, the stored bytes are orphaned. Remove them
    // rather than leaving a file nothing points at.
    await flyerStore().remove(storagePath).catch(() => {})
    return toResponse(begun)
  }

  // A LIMIT STOPPED THE READING. The flyer is attached and the approved line is
  // shown; no reader was called, so nothing was spent beyond the reservation,
  // which was not written.
  if (begun.data.refusal) {
    // "Upload new flyer" (§12.108): the draft and its cover were left as they
    // were, so the new flyer's bytes are attached to nothing. Removed.
    if (replacing) await flyerStore().remove(storagePath).catch(() => {})
    return NextResponse.json(
      {
        ...begun.data,
        unreadable: false,
        applied: {},
        pending: null,
        datePopulation: null,
      },
      { status: 200 },
    )
  }

  // 6. THE READING ITSELF, outside every transaction.
  let reading: FlyerReading | null = null
  let aiMs: number | null = null
  try {
    const forReader = await downsampleForReader(bytes, check.format)
    const aiStarted = Date.now()
    try {
      reading = await chosen.reader.read(forReader.bytes, forReader.format)
    } finally {
      aiMs = Date.now() - aiStarted
    }
  } catch (err) {
    // A reader that throws is DAALI'S OWN FAILURE. The flyer is already stored
    // and attached; the organizer gets the "Oops..." page with their flyer in
    // place, the allowance is given back and the reservation is released.
    console.error('[flyers] the reader failed', (err as Error).message)
    reading = null
  }

  // 7. RECONCILE AND MERGE.
  const result = await attachFlyer(
    {
      draftId,
      anonTokenHash,
      flyer: { flyerId, publicPath: `/f/${flyerId}` },
      reading: reading
        ? {
            extraction: reading.extraction,
            actualMicros: reading.usage ? chosen.cost(reading.usage) : 0,
          }
        : null,
      reservedMicros: begun.data.reservedMicros,
      ipHash,
      sessionHash: anonTokenHash,
      replacing,
      deviceZone,
    },
    ctx,
  )

  const actualMicros = reading?.usage ? chosen.cost(reading.usage) : 0
  await diagnose({
    draftId,
    flyerId,
    chosen,
    reading,
    outcome: !result.ok
      ? 'failed'
      : result.data.unreadable
        ? 'unreadable'
        : result.data.pending
          ? 'pending'
          : 'applied',
    deviceZone,
    aiMs,
    startedAt,
    reservedMicros: begun.data.reservedMicros,
    actualMicros,
  })

  // A REPLACEMENT THAT COULD NOT BE READ leaves the draft and its cover
  // unchanged (§12.108 item 5); its bytes are attached to nothing. Removed.
  if (replacing && (!result.ok || result.data.unreadable)) {
    await flyerStore().remove(storagePath).catch(() => {})
  }

  if (!result.ok) return toResponse(result)

  return NextResponse.json(result.data, { status: 200 })
}

/**
 * The development-only record of this reading (§12.105 item 2). Does nothing
 * unless diagnostics are switched on; never throws; never delays the answer
 * by more than one read of the draft and one small file.
 */
async function diagnose(r: {
  draftId: string
  flyerId: string
  chosen: Extract<ChosenReader, { ok: true }>
  reading: FlyerReading | null
  outcome: DiagnosticRecord['outcome']
  deviceZone: string | null
  aiMs: number | null
  startedAt: number
  reservedMicros: number
  actualMicros: number
}): Promise<void> {
  if (!diagnosticsDir()) return
  try {
    const persisted = await prisma.daaliEventDraft.findUnique({
      where: { id: r.draftId },
      select: {
        title: true, startsAt: true, endsAt: true, timezone: true, timezoneSource: true,
        venueName: true, venueAddress: true, description: true, additionalInfo: true, capacity: true,
        details: true, fieldOrigins: true,
      },
    })
    // The same upload day `attachFlyer` used (§12.130), so the record shows
    // the decision the upload made.
    const plan = r.reading
      ? planEditorValues(r.reading.extraction, {
          today: todayIn(
            zoneForReading(r.reading.extraction, r.deviceZone)?.zone ?? persisted?.timezone ?? r.deviceZone,
            new Date(r.startedAt),
          ),
        })
      : null
    await recordReading({
      recordedAt: new Date().toISOString(),
      draftId: r.draftId,
      flyerId: r.flyerId,
      model: {
        reader: r.chosen.model ? 'real' : 'stand-in',
        provider: r.chosen.model?.provider ?? null,
        id: r.chosen.model?.id ?? null,
      },
      outcome: r.outcome,
      rawExtraction: r.reading?.raw ?? null,
      parsedExtraction: r.reading?.extraction ?? null,
      normalized: plan
        ? {
            values: plan.values,
            date: plan.date,
            doors: plan.doors,
            zone: r.reading ? zoneForReading(r.reading.extraction, r.deviceZone) : null,
            deviceZone: r.deviceZone,
          }
        : null,
      persisted,
      timing: { aiProcessingMs: r.aiMs, totalUploadMs: Date.now() - r.startedAt },
      cost: {
        reservedMicros: r.reservedMicros,
        actualMicros: r.actualMicros,
        actualUsd: (r.actualMicros / 1e6).toFixed(6),
        usage: r.reading?.usage ?? null,
      },
    })
  } catch {
    console.warn('[diagnostics] could not assemble a record')
  }
}
