import { createHash, createHmac } from 'crypto'

/**
 * The anonymous organizer's draft token - M1a slice A2.
 *
 * AN ANONYMOUS ORGANIZER IS NOT A DATABASE ROLE and not a Supabase user. Every
 * guard in this application treats an anonymous Supabase user as signed out
 * (`organizer-state.ts`, the middleware, `auth.ts`), so using one would create
 * a second kind of "signed in" that those guards disagree about. An anonymous
 * organizer is a browser holding an unguessable token, and the server is what
 * checks it.
 *
 * ONLY THE SHA-256 IS STORED, as in `daali_game_day_links`. The token itself
 * lives in one HttpOnly cookie and nowhere else - not in the database, not in a
 * log, and never in a URL.
 *
 * THE DRAFT ID AUTHORIZES NOTHING. Authorization is the token hash or the
 * owner, which is why the id may safely appear in a path.
 *
 * PURE except for the random source.
 */

/** Seven days, from the LAST SUCCESSFUL SAVE (addendum 12.4, 12.42 ruling 1). */
export const DRAFT_TTL_DAYS = 7
export const DRAFT_TTL_SECONDS = DRAFT_TTL_DAYS * 24 * 60 * 60

/**
 * THE TWO SECRETS, and why they are two (addendum 12.44, ruling 5).
 *
 * ANON_DRAFT_IP_HASH_SECRET keys the stored address hash for the per-IP quota.
 * ANON_DRAFT_TOKEN_SECRET derives the anonymous browser token below.
 *
 * They were one secret for a day, which was a mistake: the token secret is a
 * RECOVERY CREDENTIAL - whoever holds it and a request key can mint the cookie
 * for that draft - while the address secret only salts a hash nobody can act
 * on. Giving one key two jobs means rotating it for one reason takes the other
 * with it, and it widens what a single leak is worth.
 *
 * Both are required, both fail closed, and neither is generated here.
 */
export const DRAFT_IP_SECRET_ENV = 'ANON_DRAFT_IP_HASH_SECRET'
export const DRAFT_TOKEN_SECRET_ENV = 'ANON_DRAFT_TOKEN_SECRET'

export type EnvLike = Record<string, string | undefined>

function requireSecret(name: string, env: EnvLike): string {
  const s = env[name]
  if (!s || s.length < 32) {
    throw new Error(`${name} must be set to at least 32 characters.`)
  }
  return s
}

/** For the per-IP quota's stored address hash. */
export function draftIpSecret(env: EnvLike = process.env): string {
  return requireSecret(DRAFT_IP_SECRET_ENV, env)
}

/** For deriving the anonymous browser token from a request key. */
export function draftTokenSecret(env: EnvLike = process.env): string {
  return requireSecret(DRAFT_TOKEN_SECRET_ENV, env)
}

export function hashDraftToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/**
 * IS THIS REQUEST KEY STRONG ENOUGH TO BE A RECOVERY CREDENTIAL?
 * (12.44, ruling 2.)
 *
 * The key is no longer only a duplicate-suppression device: the browser token
 * is derived from it, so whoever can guess a key can recover that draft. A
 * weak key - "1", "draft", a counter - would make somebody else's unfinished
 * event guessable, so a weak key is REFUSED rather than accepted and quietly
 * made safe.
 *
 * Accepted: a canonical UUIDv4 (122 random bits), or at least 32 URL-safe
 * characters, which is 190 bits from `randomBytes(24).toString('base64url')`.
 * Nothing shorter, and nothing with a shape this cannot measure.
 */
const UUID_ANY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const STRONG_OPAQUE = /^[A-Za-z0-9_-]{32,200}$/

/** A cheap diversity floor. It cannot measure entropy; it can refuse the
 *  absence of it - `A` thirty-two times is not a random key. */
const MIN_DISTINCT = 12

export function requestKeyIsStrong(key: string | null | undefined): boolean {
  if (!key) return false

  // ANYTHING UUID-SHAPED IS HELD TO v4. The opaque rule below would otherwise
  // accept the nil UUID and every v1 - 36 characters of [0-9a-f-] passes a
  // character-class test while carrying a timestamp and a MAC address, or no
  // entropy at all.
  if (UUID_ANY.test(key)) return UUID_V4.test(key)

  if (!STRONG_OPAQUE.test(key)) return false
  return new Set(key).size >= MIN_DISTINCT
}

/**
 * What the shared command runner sees instead of the key itself (12.44, ruling
 * 2). `runCommand` records `idempotencyKey` on the execution row, so handing it
 * the raw key would store a live recovery credential in the database. It gets a
 * SHA-256 instead: still unique per request, still matches a retry, and useless
 * to anyone who reads the row - the token needs the secret as well.
 */
export function requestKeyDigest(key: string): string {
  return createHash('sha256').update('daali-draft-request-key:v1:' + key).digest('hex')
}

/**
 * THE TOKEN FOR AN ANONYMOUS DRAFT, derived from the request key (12.44 ruling
 * 2, 12.43 ruling 3).
 *
 *     token = HMAC(ANON_DRAFT_TOKEN_SECRET, 'daali-draft-token:v1:' + key)
 *
 * WHY DERIVED AND NOT DRAWN. A create whose response is lost has still
 * committed. The retry must hand back the SAME cookie, or the draft it just
 * replayed stays unreachable - which is the opposite of what idempotency is
 * for. Derivation gives that with NO SECRET AT REST, the pattern
 * `accessToken.ts` already uses for participant links: only the SHA-256 of the
 * token is stored, and the plaintext exists in the response cookie and nowhere
 * else.
 *
 * NO RANDOM FALLBACK (12.44, ruling 2). A token that cannot be reproduced
 * cannot survive a lost response, so an anonymous create without a strong key
 * is refused instead of being served a token nobody can recover.
 *
 * ROTATING THE TOKEN SECRET: cookies already issued keep working, because what
 * is stored is the hash of the token the browser holds. What stops working is
 * RETRYING an older create - the same key now derives a different token, so
 * that browser cannot recover a draft whose response it lost. The draft itself
 * is unharmed and still expires on its own schedule.
 */
export function deriveDraftToken(requestKey: string, env: EnvLike = process.env): string {
  return createHmac('sha256', draftTokenSecret(env))
    .update('daali-draft-token:v1:' + requestKey)
    .digest('base64url')
}

/**
 * ONE SOURCE FOR BOTH HALVES OF THE EXPIRY.
 *
 * The database expiry and the cookie lifetime are derived from the same
 * timestamp by the same function, so they cannot drift (12.41 finding 3). A
 * save refreshes both; a read refreshes neither.
 */
export function draftLifetime(now: Date): { expiresAt: Date; maxAgeSeconds: number } {
  return {
    expiresAt: new Date(now.getTime() + DRAFT_TTL_SECONDS * 1000),
    maxAgeSeconds: DRAFT_TTL_SECONDS,
  }
}
