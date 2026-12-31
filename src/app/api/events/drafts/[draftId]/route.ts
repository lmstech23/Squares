import { NextResponse } from 'next/server'
import { updateDraft, deleteDraft } from '@/commands/events'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { currentOrganizerUserId } from '@/lib/commands/organizerActor'
import { toResponse, unauthenticated, idempotencyKeyFrom } from '@/lib/httpResult'
import { hashDraftToken } from '@/domain/draftToken'
import { findAuthorizedDraft } from '@/db/eventDrafts'
import { claimDraftForSession } from '@/lib/events/claimDraftForSession'
import {
  DRAFT_COOKIE,
  draftCookieOptions,
  clearedDraftCookieOptions,
  draftTokenFrom,
} from '@/lib/events/draftSession'
import type { DraftPatch } from '@/domain/draftValidation'
import { COVER_FIELDS } from '@/domain/draftLimits'
import { readJsonBody } from '@/lib/events/requestBody'

/**
 * One draft - M1a slice A2. No page: A2 builds no screens.
 *
 * EVERY VERB CLAIMS FIRST, when a session and a draft cookie coexist. That is
 * the Events-path claim hook (12.42, ruling 5) and the reason signing in cannot
 * lose a draft: the claim is driven by state, not by the redirect that brought
 * the organizer here.
 *
 * AUTHORIZATION IS THE OWNER OR THE TOKEN HASH, never the id in this path, and
 * a failure is always NOT_FOUND - "it exists but is not yours" is not something
 * an unauthenticated caller gets to learn.
 */

type Params = { params: Promise<{ draftId: string }> }

const asDate = (v: unknown): Date | null => {
  if (v === null || v === undefined || v === '') return null
  const d = new Date(String(v))
  return d
}

const asInt = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  return Number(v)
}

/**
 * THE COVER IS NOT ACCEPTED FROM A BROWSER (12.43, ruling 1).
 *
 * A2 has no upload, so a cover arriving from a client is either a mistake or an
 * attempt to point a page at an image nobody vetted. The columns stay in the
 * schema for the approved upload slice, which will own the trusted ingestion
 * path and write them server-side. A request that carries one is REFUSED and
 * told which field, rather than quietly dropped: a client that thinks it set a
 * cover should learn that it did not.
 */
function coverFieldsIn(body: Record<string, unknown>): string[] {
  return COVER_FIELDS.filter((f) => f in body)
}

/** Only the approved M1a fields. An unknown key is ignored, never stored. */
function patchFrom(body: Record<string, unknown>): DraftPatch {
  const p: DraftPatch = {}
  const text = ['title', 'timezone', 'venueName', 'venueAddress', 'description',
    'additionalInfo', 'pageCustomColor', 'pageBackgroundColor', 'pageBoxColor', 'pageTextColor'] as const
  for (const k of text) {
    if (k in body) p[k] = body[k] === null ? null : String(body[k])
  }
  if ('startsAt' in body) p.startsAt = asDate(body.startsAt)
  if ('endsAt' in body) p.endsAt = asDate(body.endsAt)
  if ('capacity' in body) p.capacity = asInt(body.capacity)
  if ('timezoneSource' in body) p.timezoneSource = body.timezoneSource as DraftPatch['timezoneSource']
  if ('titleFont' in body) p.titleFont = body.titleFont as DraftPatch['titleFont']
  if ('pageTheme' in body) p.pageTheme = body.pageTheme as DraftPatch['pageTheme']
  return p
}

export async function GET(req: Request, { params }: Params) {
  const { draftId } = await params
  const claim = await claimDraftForSession(req, draftId)

  const token = draftTokenFrom(req)
  const userId = await currentOrganizerUserId()
  const draft = await findAuthorizedDraft(
    draftId,
    { userId, tokenHash: token ? hashDraftToken(token) : null },
    new Date(),
  )

  if (!draft) {
    const response = NextResponse.json(
      { error: 'NOT_FOUND', message: 'That draft is no longer available.', details: null },
      { status: 404 },
    )
    if (claim.clearCookie) response.cookies.set(DRAFT_COOKIE, '', clearedDraftCookieOptions())
    return response
  }

  const response = NextResponse.json({
    draftId: draft.id,
    source: draft.source,
    claimed: draft.ownerUserId !== null,
    eventId: draft.eventId,
    expiresAt: draft.expiresAt ? draft.expiresAt.toISOString() : null,
    lastSavedAt: draft.lastSavedAt ? draft.lastSavedAt.toISOString() : null,
    title: draft.title,
    startsAt: draft.startsAt ? draft.startsAt.toISOString() : null,
    endsAt: draft.endsAt ? draft.endsAt.toISOString() : null,
    timezone: draft.timezone,
    timezoneSource: draft.timezoneSource,
    venueName: draft.venueName,
    venueAddress: draft.venueAddress,
    description: draft.description,
    capacity: draft.capacity,
    additionalInfo: draft.additionalInfo,
    coverImageUrl: draft.coverImageUrl,
    coverImageWidth: draft.coverImageWidth,
    coverImageHeight: draft.coverImageHeight,
    coverSource: draft.coverSource,
    titleFont: draft.titleFont,
    pageTheme: draft.pageTheme,
    pageCustomColor: draft.pageCustomColor,
    pageBackgroundColor: draft.pageBackgroundColor,
    pageBoxColor: draft.pageBoxColor,
    pageTextColor: draft.pageTextColor,
    details: draft.details,
    detailsVersion: draft.detailsVersion,
  })

  // A READ REFRESHES NOTHING (12.42, ruling 1). The cookie is only cleared,
  // never extended, here.
  if (claim.clearCookie) response.cookies.set(DRAFT_COOKIE, '', clearedDraftCookieOptions())
  return response
}

export async function PATCH(req: Request, { params }: Params) {
  const { draftId } = await params

  // THE REQUEST IS CHECKED BEFORE ANYTHING HAPPENS TO THE DRAFT. A refused save
  // must leave no trace at all - not even a claim - so the size bound and the
  // cover refusal run before the claim below.
  const read = await readJsonBody(req)
  if (!read.ok) return read.response
  const body = read.body

  const cover = coverFieldsIn(body)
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

  // CLAIM NEXT. A signed-in organizer saving an anonymous draft takes ownership
  // here, which is also what lets this same request convert it.
  const claim = await claimDraftForSession(req, draftId)

  const actor = await humanOrganizerActor()
  const token = draftTokenFrom(req)

  const result = await updateDraft(
    {
      draftId,
      // After a claim the cookie no longer authorizes anything, and the row has
      // no hash left to match: the owner is what authorizes the save.
      anonTokenHash: !claim.clearCookie && token ? hashDraftToken(token) : null,
      patch: patchFrom(body),
      ...('details' in body ? { details: body.details } : {}),
      ...('detailsVersion' in body ? { detailsVersion: Number(body.detailsVersion) } : {}),
    },
    { actor: actor ?? { kind: 'HUMAN' }, idempotencyKey: idempotencyKeyFrom(req) },
  )

  const response = toResponse(result)

  if (claim.clearCookie) {
    response.cookies.set(DRAFT_COOKIE, '', clearedDraftCookieOptions())
  } else if (result.ok && token && result.data.maxAgeSeconds !== null) {
    // THE COOKIE IS REFRESHED WITH THE DATABASE EXPIRY, from the same
    // `draftLifetime` timestamp the command used (12.41 finding 3).
    response.cookies.set(DRAFT_COOKIE, token, draftCookieOptions(result.data.maxAgeSeconds))
  }

  return response
}

export async function DELETE(req: Request, { params }: Params) {
  const { draftId } = await params

  // A claim first here too: an organizer who signs in and immediately discards
  // the draft they just claimed must be deleting their own row, not acting on
  // an anonymous one through a cookie.
  const claim = await claimDraftForSession(req, draftId)

  const actor = await humanOrganizerActor()
  if (!actor) return unauthenticated()

  const result = await deleteDraft({ draftId }, { actor, idempotencyKey: idempotencyKeyFrom(req) })

  const response = toResponse(result)
  if (claim.clearCookie || result.ok) {
    response.cookies.set(DRAFT_COOKIE, '', clearedDraftCookieOptions())
  }
  return response
}
