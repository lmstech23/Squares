import { hashIp } from '@/db/anonDraftQuota'
import { DRAFT_TTL_SECONDS } from '@/domain/draftToken'

/**
 * The browser side of a draft, on the EVENTS PATH ONLY - M1a slice A2.
 *
 * WHERE THE AUTOMATIC CLAIM LIVES (12.42, ruling 5). `claimDraftForSession` is
 * called by the Events draft route handlers and by nothing else. It is NOT in
 * `/auth/callback`, NOT in the middleware, and NOT in any Board or Game Day
 * flow: a shared sign-in path that reached into Events would make every Board
 * sign-in depend on this slice.
 *
 * THE COOKIE. One HttpOnly cookie holds the token; only its SHA-256 is stored.
 * SameSite=Lax is deliberate and sufficient: the OAuth return is a top-level
 * navigation, which Lax cookies are sent on, so the draft survives the round
 * trip without the cookie being readable cross-site.
 */

export const DRAFT_COOKIE = 'daali_draft'

export type DraftCookieOptions = {
  httpOnly: true
  secure: boolean
  sameSite: 'lax'
  path: '/'
  maxAge: number
}

/**
 * Secure everywhere but plain-HTTP local development, where a Secure cookie is
 * never stored and the whole flow would appear to work and lose every draft.
 */
function secureCookies(): boolean {
  return process.env.NODE_ENV === 'production'
}

export function draftCookieOptions(maxAgeSeconds: number = DRAFT_TTL_SECONDS): DraftCookieOptions {
  return { httpOnly: true, secure: secureCookies(), sameSite: 'lax', path: '/', maxAge: maxAgeSeconds }
}

/** maxAge 0 expires it now. Used after a successful claim. */
export function clearedDraftCookieOptions(): DraftCookieOptions {
  return draftCookieOptions(0)
}

export function draftTokenFrom(req: Request): string | null {
  const header = req.headers.get('cookie')
  if (!header) return null
  return tokenFromCookieHeader(header)
}

/** The parse, shared by both readers so the cookie's name lives in one place. */
function tokenFromCookieHeader(header: string): string | null {
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === DRAFT_COOKIE) return rest.join('=') || null
  }
  return null
}

/**
 * The same token, for a SERVER COMPONENT - M1a slice B.
 *
 * A page has no `Request`; it reads cookies through `next/headers`. The store
 * is passed in rather than imported so this module stays free of Next and
 * remains unit-testable, and so the cookie's name and shape still have exactly
 * one definition.
 */
export function draftTokenFromCookies(
  store: { get(name: string): { value: string } | undefined },
): string | null {
  const c = store.get(DRAFT_COOKIE)
  return c && c.value ? c.value : null
}

/**
 * THE TRUSTED ADDRESS SOURCE, and why this order (12.43, ruling 7).
 *
 * CHECKED AGAINST VERCEL'S DOCUMENTATION, not assumed. On
 * vercel.com/docs/headers/request-headers the ONLY anti-spoofing guarantee
 * stated for an address header is for `x-forwarded-for`:
 *
 *   "If you are trying to use Vercel behind a proxy, we currently overwrite the
 *    X-Forwarded-For header and do not forward external IPs. This restriction
 *    is in place to prevent IP spoofing."
 *
 * `x-vercel-forwarded-for` and `x-real-ip` are documented only as "identical to
 * the x-forwarded-for header". Nothing there says either is stripped when a
 * CLIENT sends it - and the same docs DO say exactly that for another header
 * ("Vercel removes any x-vercel-waf-source header that the client sends"), so
 * the silence is meaningful.
 *
 * SO THE DOCUMENTED HEADER COMES FIRST. The first version of this function had
 * it backwards: it read the two headers with no stated protection and ignored
 * the one Vercel says it overwrites to prevent spoofing. On Vercel
 * `x-forwarded-for` is always present, so the fallbacks below matter only off
 * the platform, where nothing is guaranteed anyway.
 *
 * THE DEPLOYMENT ASSUMPTION, written down because the code cannot check it:
 * this app must run DIRECTLY on Vercel. Behind another proxy - or with the
 * Enterprise "trusted proxy" feature, which deliberately lets a custom
 * X-Forwarded-For through - the value is only as trustworthy as that proxy.
 * Recorded in docs/daali-events/slice-a2-drafts.md.
 *
 * NO HEADER AT ALL: the caller is bucketed as `unidentified` rather than
 * exempt. That is deliberately STRICTER than per-address counting - a
 * misconfiguration makes the limit bite harder and loudly instead of silently
 * disabling it (12.42, ruling 5). Local development lands here, which is
 * correct: there is no address to attribute.
 *
 * THE RAW VALUE NEVER LEAVES THIS FUNCTION. It is hashed on the way out, and
 * nothing here logs it.
 */
export function trustedIpHash(req: Request): string {
  const platform =
    req.headers.get('x-forwarded-for') ??
    req.headers.get('x-vercel-forwarded-for') ??
    req.headers.get('x-real-ip') ??
    ''
  // A chain means a proxy added entries; the client's own address is first.
  const first = platform.split(',')[0]?.trim() ?? ''
  return hashIp(first || 'unidentified')
}
