import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { DRAFT_COOKIE, draftCookieOptions, clearedDraftCookieOptions, draftTokenFrom, trustedIpHash } from './draftSession'
import { hashIp, SECRET_ENV } from '@/db/anonDraftQuota'

// M1a slice A2. The cookie's attributes and THE TRUSTED ADDRESS SOURCE
// (addendum 12.42, ruling 5): a client-supplied forwarding header must not
// decide which bucket a caller counts against.

const withSecret = <T>(fn: () => T): T => {
  const had = process.env[SECRET_ENV]
  process.env[SECRET_ENV] = 'z'.repeat(32)
  try {
    return fn()
  } finally {
    if (had === undefined) delete process.env[SECRET_ENV]
    else process.env[SECRET_ENV] = had
  }
}

const req = (headers: Record<string, string>) => new Request('https://daali.app/api/events/drafts', { headers })

describe('the draft cookie', () => {
  test('HttpOnly, Lax, site-wide, with the seven-day lifetime', () => {
    const o = draftCookieOptions()
    assert.equal(o.httpOnly, true)
    assert.equal(o.sameSite, 'lax')
    assert.equal(o.path, '/')
    assert.equal(o.maxAge, 604800)
  })

  test('clearing it is Max-Age 0, not a deletion the browser may ignore', () => {
    assert.equal(clearedDraftCookieOptions().maxAge, 0)
  })

  test('the token is read from the cookie header, and nothing else is', () => {
    assert.equal(draftTokenFrom(req({ cookie: `${DRAFT_COOKIE}=abc123` })), 'abc123')
    assert.equal(draftTokenFrom(req({ cookie: `sb-access-token=zzz; ${DRAFT_COOKIE}=abc123; other=1` })), 'abc123')
    assert.equal(draftTokenFrom(req({ cookie: 'sb-access-token=zzz' })), null)
    assert.equal(draftTokenFrom(req({})), null)
  })
})

describe('the trusted address source', () => {
  // THE ORDER IS VERCEL'S DOCUMENTED ONE. `x-forwarded-for` is the only address
  // header their docs say the platform overwrites, explicitly to prevent IP
  // spoofing; the other two are documented only as identical to it, with no
  // statement that a client-sent value is stripped.
  test('the header Vercel documents as overwritten is preferred', () => {
    withSecret(() => {
      assert.equal(trustedIpHash(req({ 'x-forwarded-for': '203.0.113.7' })), hashIp('203.0.113.7'))
    })
  })

  test('it wins over the two headers with no documented protection', () => {
    withSecret(() => {
      const h = trustedIpHash(req({
        'x-forwarded-for': '203.0.113.7',
        'x-vercel-forwarded-for': '198.51.100.1',
        'x-real-ip': '198.51.100.2',
      }))
      assert.equal(h, hashIp('203.0.113.7'))
    })
  })

  test('the other two are fallbacks, in order, for off-platform runs', () => {
    withSecret(() => {
      assert.equal(
        trustedIpHash(req({ 'x-vercel-forwarded-for': '203.0.113.8', 'x-real-ip': '198.51.100.3' })),
        hashIp('203.0.113.8'),
      )
      assert.equal(trustedIpHash(req({ 'x-real-ip': '203.0.113.9' })), hashIp('203.0.113.9'))
    })
  })

  test('a chain is reduced to its first entry, which is the client', () => {
    withSecret(() => {
      assert.equal(trustedIpHash(req({ 'x-forwarded-for': '203.0.113.7, 70.41.3.18' })), hashIp('203.0.113.7'))
    })
  })

  test('one machine counts against ONE bucket when the platform sets the header', () => {
    withSecret(() => {
      const a = trustedIpHash(req({ 'x-forwarded-for': '203.0.113.7' }))
      const b = trustedIpHash(req({ 'x-forwarded-for': '203.0.113.7' }))
      assert.equal(a, b)
      assert.notEqual(a, trustedIpHash(req({ 'x-forwarded-for': '203.0.113.8' })))
    })
  })

  test('NO ADDRESS MEANS ONE SHARED, STRICTER BUCKET - never an exemption', () => {
    withSecret(() => {
      assert.equal(trustedIpHash(req({})), hashIp('unidentified'))
    })
  })

  test('a missing hashing secret throws rather than disabling the limit', () => {
    const had = process.env[SECRET_ENV]
    delete process.env[SECRET_ENV]
    try {
      assert.throws(() => trustedIpHash(req({ 'x-real-ip': '203.0.113.9' })), new RegExp(SECRET_ENV))
    } finally {
      if (had !== undefined) process.env[SECRET_ENV] = had
    }
  })
})
