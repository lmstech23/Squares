import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { draftReadiness } from './draftReadiness'

// M1a slice A2. "Complete" is the three columns daali_events requires, and
// nothing more: a complete draft still converts to a DRAFT event (12.42, r.2).

const full = {
  title: 'HU Homecoming Tailgate',
  startsAt: new Date('2026-12-12T19:00:00Z'),
  timezone: 'America/New_York',
}

describe('draft readiness', () => {
  test('title, start and time zone is complete', () => {
    assert.deepEqual(draftReadiness(full), { complete: true })
  })

  test('each missing required field is named', () => {
    const missing = (d: Parameters<typeof draftReadiness>[0]) => {
      const r = draftReadiness(d)
      return r.complete ? [] : r.missing.map((e) => e.field)
    }
    assert.deepEqual(missing({ ...full, title: null }), ['title'])
    assert.deepEqual(missing({ ...full, startsAt: null }), ['startsAt'])
    assert.deepEqual(missing({ ...full, timezone: null }), ['timezone'])
    assert.deepEqual(missing({ title: '   ', startsAt: null, timezone: '' }).sort(),
      ['startsAt', 'timezone', 'title'])
  })

  test('a draft that the EVENT would reject is not complete either', () => {
    // Two characters passes a draft save and is not an event name.
    const r = draftReadiness({ ...full, title: 'Ho' })
    assert.equal(r.complete, false)
    if (!r.complete) assert.equal(r.missing[0].field, 'title')
  })

  test('an end before the start is not complete', () => {
    const r = draftReadiness({ ...full, endsAt: new Date('2026-12-12T18:00:00Z') })
    assert.equal(r.complete, false)
  })
})
