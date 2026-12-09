import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DELETE_DRAFT, canOfferDelete } from './deleteDraftOption.ts'

// §12.124 T3, placed by §12.127 item 4; the wording kept by §12.127 detail 5.

test('offered to a signed-in organizer, whatever the record underneath (§12.127 detail 6)', () => {
  assert.equal(canOfferDelete({ signedIn: true }), true)
  assert.equal(canOfferDelete({ signedIn: false }), false, 'an anonymous draft expires on its own')
})

test('the wording, as captured', () => {
  assert.deepEqual(DELETE_DRAFT, {
    BUTTON: 'Delete',
    TRASH_LABEL: 'Delete this draft',
    HEADING: 'Delete this draft?',
    LINE: 'This can’t be undone. The draft and its flyer will be removed.',
    CONFIRM: 'Delete draft',
    CANCEL: 'Keep it',
    FAILED: 'This draft couldn’t be deleted. Try again.',
  })
})
