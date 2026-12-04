import { NextResponse } from 'next/server'
import { isDraftEntryPath, UNSUPPORTED_ENTRY_PATH } from '@/domain/draftEntry'
import { createDraft } from '@/commands/events'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { toResponse, idempotencyKeyFrom } from '@/lib/httpResult'
import {
  deriveDraftToken, hashDraftToken, requestKeyDigest, requestKeyIsStrong,
} from '@/domain/draftToken'
import { findDraftByToken } from '@/db/eventDrafts'
import { COVER_FIELDS } from '@/domain/draftLimits'
import { readJsonBody } from '@/lib/events/requestBody'
import {
  DRAFT_COOKIE,
  draftCookieOptions,
  draftTokenFrom,
  trustedIpHash,
} from '@/lib/events/draftSession'

/**
 * POST /api/events/drafts - start a draft. NO SIGN-IN REQUIRED.
 *
 * THE TOKEN IS MINTED HERE AND HASHED BEFORE IT GOES ANY FURTHER. The command
 * layer and the database see only the hash; the token itself exists in the
 * response cookie and nowhere else.
 *
 * REPLACEMENT. The cookie's current token is passed as `replaceTokenHash`, so
 * starting again from the landing page creates a clean draft and discards the
 * previous unclaimed anonymous one in the same transaction (12.41, ruling 4).
 * The new cookie is only set on a response that succeeded, so a failed
 * replacement leaves the browser pointing at the draft it still has.
 *
 * NO PAGE. A2 builds no screens (12.42, ruling 7); this is the API the approved
 * editor page will call.
 */
export async function POST(req: Request) {
  const actor = await humanOrganizerActor()

  // An empty body is a plain "start a flyer draft". A huge one is refused
  // before it is parsed, and a malformed one is refused outright (12.43 ruling
  // 2, 12.44 ruling 4).
  const read = await readJsonBody(req)
  if (!read.ok) return read.response
  const body = read.body

  // No cover arrives with a draft in A2 (12.43, ruling 1).
  const cover = COVER_FIELDS.filter((f) => f in body)
  if (cover.length) {
    return NextResponse.json(
      {
        error: 'VALIDATION_FAILED',
        message: 'A cover image cannot be set here yet.',
        details: cover.map((field) => ({
          field,
          message: 'Cover images arrive with the upload step, not with a draft save.',
        })),
      },
      { status: 422 },
    )
  }

  /**
   * The entry path. Absent means FLYER, which is what every caller before
   * §12.57 sent and what the landing page's main button still means.
   *
   * MANUAL is "Build it yourself" (§12.57): the same draft with no flyer. It
   * needed no migration - `daali_event_draft_source` has held FLYER, DESCRIBED
   * and MANUAL since A2 - only this guard and the command's. DESCRIBED stays
   * refused, because it is not built.
   */
  const source = body.source === undefined ? 'FLYER' : body.source
  if (!isDraftEntryPath(source)) {
    return NextResponse.json(
      {
        error: 'VALIDATION_FAILED',
        message: UNSUPPORTED_ENTRY_PATH,
        details: [{ field: 'source', message: 'Unsupported entry path.' }],
      },
      { status: 422 },
    )
  }

  const requestKey = idempotencyKeyFrom(req)

  /**
   * AN ANONYMOUS CREATE NEEDS A STRONG REQUEST KEY (12.44, ruling 2).
   *
   * The browser token is derived from this key, so the key IS the recovery
   * credential for the draft. A missing one leaves nothing to derive from, and
   * a weak one would make an unfinished event guessable - so both are refused
   * here, before any row exists, rather than served a token that cannot
   * survive a lost response.
   *
   * A SIGNED-IN create needs no key: its draft is reached by ownership, and
   * there is no cookie to reproduce.
   */
  if (!actor && !requestKeyIsStrong(requestKey)) {
    return NextResponse.json(
      {
        error: 'VALIDATION_FAILED',
        message: 'This request needs a strong Idempotency-Key.',
        details: [{
          field: 'Idempotency-Key',
          message: 'Send a securely generated UUIDv4, or at least 32 URL-safe random characters.',
        }],
      },
      { status: 422 },
    )
  }

  const previous = draftTokenFrom(req)
  const token = actor ? null : deriveDraftToken(requestKey!)

  /**
   * THE DIGEST GOES TO THE SHARED RUNNER, NOT THE KEY (12.44, ruling 2).
   * `runCommand` records `idempotencyKey` on the execution row, and the raw key
   * can mint this draft's cookie. The digest matches a retry just as well and
   * is useless to anyone reading the row.
   *
   * AND THE ADDRESS HASH IS NOT PART OF THE INPUT (12.44, ruling 1). The runner
   * matches a retry on the hash of `input`, so including the caller's network
   * made a phone moving from Wi-Fi to cellular look like the same key with
   * different data - a 409 instead of the recovery it asked for. The quota
   * still counts by address; the retry no longer depends on it.
   */
  const keyDigest = requestKey ? requestKeyDigest(requestKey) : undefined

  const result = await createDraft(
    {
      source,
      anonTokenHash: token ? hashDraftToken(token) : null,
      replaceTokenHash: previous && !actor ? hashDraftToken(previous) : null,
      ipHash: actor ? null : trustedIpHash(req),
      requestKeyDigest: keyDigest ?? null,
    },
    { actor: actor ?? { kind: 'HUMAN' }, idempotencyKey: keyDigest },
  )

  const response = toResponse(result, 201)

  /**
   * THE COOKIE IS SET ONLY IF IT ACTUALLY OPENS THAT DRAFT (12.44, ruling 2).
   *
   * A replay returns the first create's answer, which may now be stale: the
   * draft may have been claimed (its token hash retired), deleted, or expired.
   * Handing back a cookie then would be a false recovery, so the token is
   * checked against what is live before it is issued.
   */
  if (result.ok && token) {
    const live = await findDraftByToken(hashDraftToken(token), new Date())
    if (live && live.id === result.data.draftId) {
      response.cookies.set(DRAFT_COOKIE, token, draftCookieOptions(result.data.maxAgeSeconds ?? undefined))
    }
  }

  return response
}
