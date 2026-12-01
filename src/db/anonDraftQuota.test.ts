import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { anonDraftLimit, hashIp, utcWindowDay, DEFAULT_ANON_DRAFT_LIMIT, SECRET_ENV, LIMIT_ENV } from './anonDraftQuota'

// M1a slice A2 (addendum 12.42, ruling 5). Configuration and a missing secret
// must not be able to SILENTLY DISABLE the limit, and no raw address may be
// stored.

const secret = { [SECRET_ENV]: 'x'.repeat(32) }

describe('the per-IP anonymous draft limit', () => {
  test('the approved default is 30 per IP per UTC day', () => {
    assert.equal(DEFAULT_ANON_DRAFT_LIMIT, 30)
    assert.equal(anonDraftLimit({}), 30)
  })

  test('a configured value is used', () => {
    assert.equal(anonDraftLimit({ [LIMIT_ENV]: '5' }), 5)
  })

  test('A MISCONFIGURED VALUE FALLS BACK TO THE DEFAULT, never to unlimited', () => {
    for (const bad of ['', 'none', '0', '-1', 'Infinity', '10;drop', ' 10']) {
      assert.equal(anonDraftLimit({ [LIMIT_ENV]: bad }), DEFAULT_ANON_DRAFT_LIMIT, bad)
    }
  })

  test('a missing or short secret THROWS: the limit cannot be turned off by omission', () => {
    assert.throws(() => hashIp('203.0.113.7', {}), new RegExp(SECRET_ENV))
    assert.throws(() => hashIp('203.0.113.7', { [SECRET_ENV]: 'short' }))
  })

  test('the stored form is a keyed hash, and never the address', () => {
    const h = hashIp('203.0.113.7', secret)
    assert.match(h, /^[0-9a-f]{64}$/)
    assert.ok(!h.includes('203'))
    assert.equal(h, hashIp('203.0.113.7', secret))
    assert.notEqual(h, hashIp('203.0.113.8', secret))
    // A different secret gives a different hash: the salt is the secret.
    assert.notEqual(h, hashIp('203.0.113.7', { [SECRET_ENV]: 'y'.repeat(32) }))
  })

  test('the window is a UTC day, so a local evening does not reset it', () => {
    assert.equal(utcWindowDay(new Date('2026-11-30T23:59:59Z')), '2026-11-30')
    assert.equal(utcWindowDay(new Date('2026-12-01T00:00:01Z')), '2026-12-01')
  })
})
