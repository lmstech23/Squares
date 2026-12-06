import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { toResponse, idempotencyKeyFrom } from '@/lib/httpResult'
import { hashDraftToken } from '@/domain/draftToken'
import { draftTokenFrom, trustedIpHash } from '@/lib/events/draftSession'
import { attachFlyer } from '@/commands/events/attachFlyer'
import { checkFlyerFile, MAX_UPLOAD_BYTES } from '@/domain/flyer/fileChecks'
import { UPLOAD_MESSAGES } from '@/domain/flyer/messages'
import { flyerStore, storagePathFor } from '@/lib/flyer/storage'
import { downsampleForReader } from '@/lib/flyer/downsample'
import { FixtureFlyerReader } from '@/lib/flyer/fixtureReader'
import { readerKind } from '@/lib/flyer/readFlyer'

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
 *   4. hand the draft, the flyer and the reading to the command, which patches
 *      the cover BEFORE reading and owns every limit (12.7, 12.75)
 *
 * THE FILENAME IS NEVER CONSULTED. 12.78 settled acceptance by content: JPG,
 * JPEG, PNG, `.jfif` and static WebP. A `.jfif` is a JPEG inside and is
 * accepted; a PDF called `.png` is refused.
 *
 * A REFUSED FILE IS NOT STORED AND COSTS NOBODY AN ALLOWANCE. The quota is
 * counted inside the command, after the file is known to be good, which is what
 * makes a stream of junk uploads unable to burn an organizer's three readings.
 *
 * NO REAL READER EXISTS IN D1. `readerKind` fails closed onto the stand-in, and
 * the one branch that would select a billing reader refuses by name: switching
 * it on is D2 and needs its own authorization (12.81).
 */

export const runtime = 'nodejs'

/** A conservative reservation, in micros, for a reading that will bill. */
const ESTIMATE_MICROS = 20_000

function refuse(message: string, status = 422) {
  return NextResponse.json({ error: 'VALIDATION_FAILED', message }, { status })
}

export async function POST(req: Request) {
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

  // 4. The reading. D1 ships the stand-in only.
  if (readerKind() === 'claude') {
    return NextResponse.json(
      {
        error: 'INTERNAL',
        message:
          'The real flyer reader is Slice D2 and is not authorized yet (addendum 12.81).',
      },
      { status: 501 },
    )
  }

  let reading: Awaited<ReturnType<FixtureFlyerReader['read']>> = null
  try {
    const forReader = await downsampleForReader(bytes, check.format)
    reading = await new FixtureFlyerReader().read(forReader.bytes, forReader.format)
  } catch (err) {
    // A reader that throws is DALI'S OWN FAILURE. The flyer is already stored
    // and the command still attaches it; the organizer gets the "Oops..." page
    // with their flyer in place, and no allowance is consumed.
    console.error('[flyers] the reader failed', (err as Error).message)
    reading = null
  }

  const token = draftTokenFrom(req)
  // `null` for a visitor who is not signed in: the Events path works before
  // sign-in, and `{ kind: 'HUMAN' }` with no userId is how A2 expresses that.
  const actor = await humanOrganizerActor()

  const result = await attachFlyer(
    {
      draftId,
      anonTokenHash: token ? hashDraftToken(token) : null,
      flyer: {
        flyerId,
        storagePath,
        publicPath: `/f/${flyerId}`,
        width: check.width,
        height: check.height,
      },
      reading: reading
        ? {
            extraction: reading.extraction,
            // The stand-in bills nothing, so it reserves nothing. A reader that
            // reports usage reserves the estimate and reconciles after.
            estimateMicros: reading.usage ? ESTIMATE_MICROS : 0,
            actualMicros: reading.usage ? ESTIMATE_MICROS : 0,
          }
        : null,
      ipHash: trustedIpHash(req),
      sessionHash: token ? hashDraftToken(token) : null,
      replacing,
    },
    {
      actor: actor ?? { kind: 'HUMAN' },
      idempotencyKey: idempotencyKeyFrom(req) ?? undefined,
    },
  )

  if (!result.ok) {
    // If the draft was refused, the stored bytes are orphaned. Remove them
    // rather than leaving a file nothing points at.
    await flyerStore().remove(storagePath).catch(() => {})
    return toResponse(result)
  }

  return NextResponse.json(result.data, { status: 200 })
}
