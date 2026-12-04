import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { hasSavedWork, needsReplacementConfirmation, REPLACE_CONFIRM } from './startNewEvent.ts'

// M1a slice B (12.52, ruling 5). The confirmation before an anonymous draft
// with saved work is replaced. The decision logic, which is the level the
// ruling asks to see tested.

describe('hasSavedWork', () => {
  test('nothing at all', () => {
    assert.equal(hasSavedWork(null), false)
    assert.equal(hasSavedWork(undefined), false)
    assert.equal(hasSavedWork({ lastSavedAt: null }), false)
  })

  test('a save is work, whatever it saved', () => {
    assert.equal(hasSavedWork({ lastSavedAt: new Date() }), true)
    assert.equal(hasSavedWork({ lastSavedAt: '2026-12-01T10:00:00Z' }), true)
  })

  test('typed content counts even before a save lands', () => {
    assert.equal(hasSavedWork({ lastSavedAt: null, title: 'Skyline' }), true)
    assert.equal(hasSavedWork({ lastSavedAt: null, venueName: 'The Rooftop' }), true)
    assert.equal(hasSavedWork({ lastSavedAt: null, venueAddress: 'Atlanta, GA' }), true)
    assert.equal(hasSavedWork({ lastSavedAt: null, description: 'Come through' }), true)
    assert.equal(hasSavedWork({ lastSavedAt: null, additionalInfo: 'All-white attire' }), true)
    assert.equal(hasSavedWork({ lastSavedAt: null, startsAt: new Date() }), true)
    assert.equal(hasSavedWork({ lastSavedAt: null, capacity: 120 }), true)
  })

  test('whitespace is not content', () => {
    assert.equal(hasSavedWork({ lastSavedAt: null, title: '   ' }), false)
    assert.equal(hasSavedWork({ lastSavedAt: null, title: '', venueName: '' }), false)
  })

  test('a section is content; an empty list is not', () => {
    assert.equal(hasSavedWork({ lastSavedAt: null, details: { sections: [{ guestCount: 8 }] } }), true)
    assert.equal(hasSavedWork({ lastSavedAt: null, details: { sections: [] } }), false)
    assert.equal(hasSavedWork({ lastSavedAt: null, details: null }), false)
    assert.equal(hasSavedWork({ lastSavedAt: null, details: 'nonsense' }), false)
  })
})

describe('needsReplacementConfirmation', () => {
  test('an anonymous draft with work is confirmed first', () => {
    assert.equal(
      needsReplacementConfirmation({ signedIn: false, draft: { lastSavedAt: new Date() } }),
      true,
    )
  })

  test('an anonymous draft with nothing in it is replaced without a question', () => {
    assert.equal(needsReplacementConfirmation({ signedIn: false, draft: { lastSavedAt: null } }), false)
  })

  test('no draft at all: nothing to replace', () => {
    assert.equal(needsReplacementConfirmation({ signedIn: false, draft: null }), false)
  })

  test('a signed-in organizer is never asked, because nothing is replaced', () => {
    assert.equal(
      needsReplacementConfirmation({ signedIn: true, draft: { lastSavedAt: new Date(), title: 'Mine' } }),
      false,
    )
  })
})

describe('the approved wording', () => {
  test('is exactly as ruled, in one place', () => {
    assert.equal(REPLACE_CONFIRM.title, 'Start a new event?')
    assert.equal(
      REPLACE_CONFIRM.body,
      'You have an unfinished event. Starting a new one will replace your current draft.',
    )
    assert.equal(REPLACE_CONFIRM.keep, 'Continue my draft')
    assert.equal(REPLACE_CONFIRM.replace, 'Start new event')
  })
})
