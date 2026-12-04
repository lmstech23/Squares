import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { classifySave, classifyCreate } from './saveOutcome.ts'

// M1a slice B. Every branch the editor can take, including the three that are
// the slice's guarantees: a conversion is adopted, a 409 DRAFT_CONVERTED is
// replayed against the event, and a 404 is Board 4 rather than "check your
// connection".

describe('classifySave', () => {
  test('a plain save', () => {
    assert.deepEqual(classifySave(200, { draftId: 'd1', eventId: null, converted: false }), {
      kind: 'SAVED', eventId: null, converted: false,
    })
  })

  test('a save that converted the draft carries the event id', () => {
    assert.deepEqual(classifySave(200, { draftId: 'd1', eventId: 'ev1', converted: true }), {
      kind: 'SAVED', eventId: 'ev1', converted: true,
    })
  })

  test('201 is a success too', () => {
    assert.equal(classifySave(201, { eventId: null }).kind, 'SAVED')
  })

  test('409 DRAFT_CONVERTED is a retarget, with the id from details', () => {
    assert.deepEqual(
      classifySave(409, { error: 'DRAFT_CONVERTED', message: 'x', details: { eventId: 'ev9' } }),
      { kind: 'RETARGET', eventId: 'ev9' },
    )
  })

  test('a DRAFT_CONVERTED with no id is not something to act on', () => {
    assert.deepEqual(classifySave(409, { error: 'DRAFT_CONVERTED', details: null }), { kind: 'FAILED' })
  })

  test('another 409 is not a retarget', () => {
    assert.deepEqual(classifySave(409, { error: 'CONFLICT', details: null }), { kind: 'FAILED' })
  })

  test('422 keeps the field errors, and only well-formed ones', () => {
    const out = classifySave(422, {
      error: 'VALIDATION_FAILED',
      details: [
        { field: 'title', message: 'Give the event a name of at least 3 characters.' },
        { nonsense: true },
      ],
    })
    assert.equal(out.kind, 'FIELD_ERRORS')
    if (out.kind === 'FIELD_ERRORS') {
      assert.equal(out.errors.length, 1)
      assert.equal(out.errors[0].field, 'title')
    }
  })

  test('422 with a details object rather than a list yields no errors, not a crash', () => {
    const out = classifySave(422, { error: 'VALIDATION_FAILED', details: { field: 'x' } })
    assert.deepEqual(out, { kind: 'FIELD_ERRORS', errors: [] })
  })

  test('404 is Board 4', () => {
    assert.deepEqual(classifySave(404, { error: 'NOT_FOUND' }), { kind: 'GONE' })
  })

  test('401 asks for sign-in; 429 is the limit', () => {
    assert.deepEqual(classifySave(401, { error: 'UNAUTHENTICATED' }), { kind: 'SIGN_IN' })
    assert.deepEqual(classifySave(429, { error: 'RATE_LIMITED' }), { kind: 'LIMIT' })
  })

  test('a malformed body, a too-large body and a server error are all "not saved"', () => {
    for (const status of [400, 413, 500, 502, 0]) {
      assert.deepEqual(classifySave(status, { error: 'MALFORMED_BODY' }), { kind: 'FAILED' }, String(status))
    }
  })

  test('no body at all', () => {
    assert.deepEqual(classifySave(500, null), { kind: 'FAILED' })
    assert.equal(classifySave(200, null).kind, 'SAVED')
  })
})

describe('classifyCreate', () => {
  test('201 with a draft id', () => {
    assert.deepEqual(classifyCreate(201, { draftId: 'd1' }), { kind: 'CREATED', draftId: 'd1' })
  })

  test('a success with no draft id is a failure, not a navigation', () => {
    assert.deepEqual(classifyCreate(201, {}), { kind: 'FAILED' })
    assert.deepEqual(classifyCreate(201, { draftId: '' }), { kind: 'FAILED' })
  })

  test('429 is the draft creation limit - Board 2', () => {
    assert.deepEqual(classifyCreate(429, { error: 'RATE_LIMITED' }), { kind: 'LIMIT' })
  })

  test('422 carries the field errors, including a refused Idempotency-Key', () => {
    const out = classifyCreate(422, {
      error: 'VALIDATION_FAILED',
      details: [{ field: 'Idempotency-Key', message: 'Send a securely generated UUIDv4…' }],
    })
    assert.equal(out.kind, 'FIELD_ERRORS')
    if (out.kind === 'FIELD_ERRORS') assert.equal(out.errors[0].field, 'Idempotency-Key')
  })

  test('everything else failed', () => {
    for (const status of [400, 401, 403, 413, 500]) {
      assert.deepEqual(classifyCreate(status, null), { kind: 'FAILED' }, String(status))
    }
  })
})
