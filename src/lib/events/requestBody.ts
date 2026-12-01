import { NextResponse } from 'next/server'
import { BODY_BYTES_MAX } from '@/domain/draftLimits'

/**
 * Read a JSON body with a bound on its size - M1a slice A2 (addendum 12.43,
 * ruling 2).
 *
 * WHY A BOUND. These routes accept writes from an unauthenticated caller. A
 * body is read into memory before anything validates a field, so the field
 * limits cannot protect the read itself. The bound is checked twice: the
 * declared `content-length` first, which costs nothing, and then the bytes
 * actually read, because a declared length is a claim.
 *
 * A REFUSAL IS A CONTROLLED ANSWER, not an exception: 413 for too large and 400
 * for unreadable or malformed, each with the same shape every other failure
 * uses, so the client reads them the same way. THREE WAYS A BODY CAN BE
 * UNUSABLE, and none of them may touch the draft: too large, unreadable, or not
 * JSON an object can come out of.
 */

export type BodyResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; response: NextResponse }

/**
 * MALFORMED IS REFUSED, NOT TREATED AS EMPTY (12.44, ruling 4).
 *
 * This used to read unparseable JSON as `{}`, which made a corrupted request a
 * successful empty save: it refreshed `lastSavedAt`, slid the expiry seven days
 * and re-issued the cookie. A request Daali could not read must change nothing
 * at all, and say so.
 */
function malformed(message: string): NextResponse {
  return NextResponse.json(
    { error: 'MALFORMED_BODY', message, details: null },
    { status: 400 },
  )
}

function tooLarge(): NextResponse {
  return NextResponse.json(
    {
      error: 'PAYLOAD_TOO_LARGE',
      message: 'That request is too large.',
      details: [{ field: 'body', message: `At most ${BODY_BYTES_MAX} bytes.` }],
    },
    { status: 413 },
  )
}

export async function readJsonBody(req: Request): Promise<BodyResult> {
  const declared = req.headers.get('content-length')
  if (declared && Number(declared) > BODY_BYTES_MAX) return { ok: false, response: tooLarge() }

  // A BODY THAT CANNOT BE READ IS REFUSED, NOT READ AS EMPTY (12.45).
  //
  // `req.text()` rejects when the request stream errors - a dropped
  // connection, a truncated upload, a client that went away mid-body. This
  // used to fall through as `{}`, which made a half-arrived request a
  // SUCCESSFUL EMPTY SAVE: it refreshed `lastSavedAt`, slid the expiry seven
  // days and re-issued the cookie, and on create it made a draft. The same
  // reasoning as malformed JSON, one step earlier in the pipe: a request Daali
  // could not read must change nothing and say so.
  let text: string
  try {
    text = await req.text()
  } catch {
    return { ok: false, response: malformed('That request body could not be read.') }
  }

  if (Buffer.byteLength(text, 'utf8') > BODY_BYTES_MAX) return { ok: false, response: tooLarge() }

  if (!text) return { ok: true, body: {} }

  try {
    const parsed = JSON.parse(text)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ok: false, response: malformed('A request body must be a JSON object.') }
    }
    return { ok: true, body: parsed as Record<string, unknown> }
  } catch {
    return { ok: false, response: malformed('That request body is not valid JSON.') }
  }
}
