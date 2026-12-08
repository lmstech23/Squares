import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DELETE_DRAFT, canOfferDelete } from './deleteDraftOption.ts'

// §12.124 T3. The wording is PROPOSED; this pins what the captures show.

test('offered to a signed-in organizer on a draft that is not yet an event', () => {
  assert.equal(canOfferDelete({ signedIn: true, eventId: null }), true)
  assert.equal(canOfferDelete({ signedIn: false, eventId: null }), false, 'an anonymous draft expires on its own')
  assert.equal(canOfferDelete({ signedIn: true, eventId: 'evt_1' }), false, 'an event is not a draft')
})

test('the proposed wording, as captured', () => {
  assert.deepEqual(DELETE_DRAFT, {
    LINK: 'Delete draft',
    HEADING: 'Delete this draft?',
    LINE: 'This can’t be undone. The draft and its flyer will be removed.',
    CONFIRM: 'Delete draft',
    CANCEL: 'Keep it',
    FAILED: 'This draft couldn’t be deleted. Try again.',
  })
})
