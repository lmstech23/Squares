import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes } from 'crypto'
import {
  deriveDraftToken, hashDraftToken, draftLifetime, DRAFT_TTL_SECONDS,
  requestKeyIsStrong, requestKeyDigest,
  DRAFT_IP_SECRET_ENV, DRAFT_TOKEN_SECRET_ENV, draftIpSecret, draftTokenSecret,
} from './draftToken'

// M1a slice A2. The anonymous draft's recovery credential (addendum 12.43
// ruling 3, 12.44 ruling 2) and the one expiry helper (12.42 ruling 1).

const env = (over: Record<string, string | undefined> = {}) => ({
  [DRAFT_IP_SECRET_ENV]: 'i'.repeat(32),
  [DRAFT_TOKEN_SECRET_ENV]: 't'.repeat(32),
  ...over,
})

describe('the two secrets', () => {
  test('each is required, at 32 characters, and fails closed', () => {
    assert.equal(draftIpSecret(env()), 'i'.repeat(32))
    assert.equal(draftTokenSecret(env()), 't'.repeat(32))
    assert.throws(() => draftTokenSecret(env({ [DRAFT_TOKEN_SECRET_ENV]: undefined })), new RegExp(DRAFT_TOKEN_SECRET_ENV))
    assert.throws(() => draftTokenSecret(env({ [DRAFT_TOKEN_SECRET_ENV]: 'short' })), new RegExp(DRAFT_TOKEN_SECRET_ENV))
    assert.throws(() => draftIpSecret(env({ [DRAFT_IP_SECRET_ENV]: undefined })), new RegExp(DRAFT_IP_SECRET_ENV))
  })

  test('they are SEPARATE: the token secret alone decides the token', () => {
    const key = randomUUID()
    const a = deriveDraftToken(key, env())
    // A different address secret changes nothing about the token.
    assert.equal(deriveDraftToken(key, env({ [DRAFT_IP_SECRET_ENV]: 'z'.repeat(32) })), a)
    // A different token secret changes everything about it.
    assert.notEqual(deriveDraftToken(key, env({ [DRAFT_TOKEN_SECRET_ENV]: 'z'.repeat(32) })), a)
  })
})

describe('the request key, as a recovery credential', () => {
  test('a UUIDv4 is strong enough', () => {
    for (let i = 0; i < 5; i++) assert.equal(requestKeyIsStrong(randomUUID()), true)
  })

  test('so is 32 or more URL-safe random characters', () => {
    for (let i = 0; i < 5; i++) {
      assert.equal(requestKeyIsStrong(randomBytes(24).toString('base64url')), true)
    }
  })

  test('MISSING, WEAK OR MALFORMED KEYS ARE REFUSED', () => {
    for (const weak of [
      undefined, null, '', '1', 'draft', 'draft-2', '00000000-0000-0000-0000-000000000000',
      randomUUID().slice(0, 20), 'A'.repeat(31), 'A'.repeat(201),
      // Long enough, and no entropy: a diversity floor catches it.
      'A'.repeat(32), 'abababababababababababababababab',
      'has spaces in it and is long enough xxxxx', '../../etc/passwd-and-padding-xxxxxxx',
      // A UUID of the wrong version is not a v4, so its entropy is unknown.
      '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
    ]) {
      assert.equal(requestKeyIsStrong(weak as string | null | undefined), false, String(weak))
    }
  })

  test('the digest is what the command runner may keep, and it is not the key', () => {
    const key = randomUUID()
    const digest = requestKeyDigest(key)
    assert.match(digest, /^[0-9a-f]{64}$/)
    assert.notEqual(digest, key)
    assert.ok(!digest.includes(key.slice(0, 8)))
    assert.equal(requestKeyDigest(key), digest)
    assert.notEqual(requestKeyDigest(randomUUID()), digest)
  })

  test('THE DIGEST DOES NOT YIELD THE TOKEN: that needs the secret too', () => {
    const key = randomUUID()
    const token = deriveDraftToken(key, env())
    const digest = requestKeyDigest(key)
    assert.notEqual(token, digest)
    assert.ok(!token.includes(digest))
    assert.ok(!digest.includes(token))
  })
})

describe('the derived token', () => {
  test('the same key gives the same token - which is what a retry needs', () => {
    const key = randomUUID()
    assert.equal(deriveDraftToken(key, env()), deriveDraftToken(key, env()))
  })

  test('different keys give different tokens', () => {
    assert.notEqual(deriveDraftToken(randomUUID(), env()), deriveDraftToken(randomUUID(), env()))
  })

  test('only the hash is storable, and it is not the token', () => {
    const t = deriveDraftToken(randomUUID(), env())
    assert.equal(hashDraftToken(t), hashDraftToken(t))
    assert.notEqual(hashDraftToken(t), t)
    assert.match(hashDraftToken(t), /^[0-9a-f]{64}$/)
    assert.match(t, /^[A-Za-z0-9_-]{43,}$/)
  })
})

describe('the one expiry helper', () => {
  test('seven days, in both halves, from the same instant', () => {
    const now = new Date('2026-11-30T12:00:00.000Z')
    const life = draftLifetime(now)
    assert.equal(life.maxAgeSeconds, DRAFT_TTL_SECONDS)
    assert.equal(life.expiresAt.toISOString(), '2026-12-07T12:00:00.000Z')
    assert.equal(life.expiresAt.getTime() - now.getTime(), life.maxAgeSeconds * 1000)
  })

  test('a later save slides it forward by the same seven days', () => {
    const first = draftLifetime(new Date('2026-11-30T12:00:00.000Z'))
    const later = draftLifetime(new Date('2026-12-04T12:00:00.000Z'))
    assert.ok(later.expiresAt > first.expiresAt)
    assert.equal(later.maxAgeSeconds, first.maxAgeSeconds)
  })
})
