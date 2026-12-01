import { claimDraft } from '@/commands/events'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { hashDraftToken } from '@/domain/draftToken'
import { draftTokenFrom } from './draftSession'

/**
 * Claim the browser's draft for whoever is signed in - M1a slice A2.
 *
 * STATE-DRIVEN, NOT REDIRECT-DRIVEN. It runs whenever a signed-in session and a
 * draft cookie exist at the same time, so the draft is kept whether the
 * organizer came back through the approved return path, through onboarding, or
 * simply by opening the editor again later. A lost redirect cannot lose a draft.
 *
 * EVENTS PATH ONLY (12.42, ruling 5). Called from the Events draft route
 * handlers. Nothing in `/auth/callback`, the middleware, or any Board or Game
 * Day flow calls this, and nothing there needs to.
 *
 * IDEMPOTENT AND SILENT. Two tabs finishing sign-in together converge on one
 * claimed draft, and a cookie pointing at somebody else's or an expired draft
 * simply claims nothing - `claimDraft` answers NOT_FOUND and this returns
 * `claimed: false`. A failed claim never fails the request the caller was
 * making.
 */

export type SessionClaim = {
  /** True when this call turned an anonymous draft into an owned one. */
  claimed: boolean
  /** True when the cookie should be cleared: the draft is owned now. */
  clearCookie: boolean
  draftId: string | null
  eventId: string | null
}

const NOTHING: SessionClaim = { claimed: false, clearCookie: false, draftId: null, eventId: null }

export async function claimDraftForSession(req: Request, draftId?: string): Promise<SessionClaim> {
  const token = draftTokenFrom(req)
  if (!token) return NOTHING

  const actor = await humanOrganizerActor()
  if (!actor) return NOTHING

  // Without an explicit id the cookie's own draft is the subject. Resolved by
  // the command, which is where the hash comparison belongs.
  const id = draftId ?? null
  if (!id) return NOTHING

  const result = await claimDraft({ draftId: id, anonTokenHash: hashDraftToken(token) }, { actor })

  if (!result.ok) return NOTHING

  return {
    claimed: !result.data.alreadyClaimed,
    clearCookie: true,
    draftId: result.data.draftId,
    eventId: result.data.eventId,
  }
}
