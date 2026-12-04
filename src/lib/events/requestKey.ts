/**
 * The anonymous draft's recovery credential - M1a slice B (addendum 12.52,
 * ruling 9; the obligation A2 recorded for the editor slice).
 *
 * WHAT IT IS. `POST /api/events/drafts` refuses an anonymous create without a
 * strong `Idempotency-Key`, and the browser's draft token is DERIVED from that
 * key:
 *
 *     token = HMAC(ANON_DRAFT_TOKEN_SECRET, 'daali-draft-token:v1:' + key)
 *
 * So the key is not a de-duplication nicety - it is the one thing that can
 * recover a draft whose create response was lost. Re-sending the same key
 * returns the same draft with a working cookie. Sending a new one creates a
 * second draft and spends a second allowance.
 *
 * WHERE IT LIVES: in memory, for the length of one attempt. Not localStorage,
 * not sessionStorage, not the URL, not a log, not analytics (12.52, ruling 9).
 * Anywhere persistent is a stored credential for somebody's unfinished event.
 * `retire()` is called once the attempt has succeeded AND the draft has been
 * confirmed reachable - until then the same key is what a retry needs.
 *
 * STRONG BY CONSTRUCTION. `crypto.randomUUID()` is a v4 UUID, which is exactly
 * what `requestKeyIsStrong` accepts; the fallback below is 32 URL-safe
 * characters from the same CSPRNG. There is no `Math.random()` path: the server
 * would refuse it, and a key that is guessable is a draft that is guessable.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

export function newRequestKey(): string {
  const c: Crypto | undefined = typeof globalThis.crypto !== 'undefined' ? globalThis.crypto : undefined

  if (c && typeof c.randomUUID === 'function') return c.randomUUID()

  // No randomUUID (an old embedded browser). 32 characters from the same CSPRNG
  // clears the strength floor: 64 symbols, so ~190 bits, and far more than the
  // twelve distinct characters the server requires.
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = new Uint8Array(32)
    c.getRandomValues(bytes)
    return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')
  }

  // DELIBERATELY FATAL. A fallback to Math.random() here would mint a
  // guessable recovery credential, and the server would refuse it anyway.
  throw new Error('No cryptographic random source: cannot start a draft safely.')
}

export type RequestKeyHolder = {
  /** The key for the current attempt, minted on first use. */
  current(): string
  /** Forget it: the attempt is finished, or is being abandoned for a new one. */
  retire(): void
  /** Testing and assertions only: has a key been minted? */
  held(): boolean
}

/**
 * A holder, rather than module state, so a test can drive it and two attempts
 * in one session cannot bleed into each other.
 */
export function createRequestKeyHolder(mint: () => string = newRequestKey): RequestKeyHolder {
  let key: string | null = null
  return {
    current() {
      if (key === null) key = mint()
      return key
    },
    retire() {
      key = null
    },
    held() {
      return key !== null
    },
  }
}
