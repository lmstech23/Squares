import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  REQUIRED_TO_PUBLISH, backAction, backIsEnabled, missingToPublish, readingFilledSomething,
} from './editorActions'
import { NAME_TOO_SHORT, validateForPublish } from '../../domain/eventValidation'
import type { EditorFields } from './editorFields'

/**
 * The editor's two decisions - M1a slice D1, after §12.87.
 *
 * THESE ARE THE TESTS THAT WERE MISSING. Both faults Daaliyah found by hand
 * were decisions taken inside JSX, where nothing could reach them without a
 * UI test harness this repository does not have. Pulled out into functions,
 * they are ordinary cases.
 */

function blank(): EditorFields {
  return {
    title: '', date: '', start: '', end: '',
    timezone: 'America/New_York', timezoneSource: 'AUTO',
    venueName: '', venueAddress: '', description: '', additionalInfo: '',
    capacity: '', titleFont: 'CLEAN', pageTheme: 'DAALI_BLUE', pageCustomColor: '',
    sectionsOn: false, sections: [], vipPackages: [],
    ticketsOn: false, ticketsFree: false, ticketTypes: [], pageLook: null, directionsOn: true, guestChangesAllowed: true,
  }
}

// --- finding 3: "Back" did nothing ------------------------------------------

test('BACK ON THE FIRST STEP LEAVES - it used to do nothing at all', () => {
  // It stepped backwards through the steps, and on the first there is nowhere
  // to step to, so it was disabled and a click did nothing.
  assert.equal(backAction(0), 'leave-and-save')
})

test('back on any later step steps back', () => {
  assert.equal(backAction(1), 'previous-step')
  assert.equal(backAction(2), 'previous-step')
})

test('NO CONTROL MAY DO NOTHING: back is never disabled', () => {
  assert.equal(backIsEnabled(), true)
})

test('a negative index is treated as the first step, not as a step back', () => {
  // `indexOf` returns -1 for a step that is not in the list. Stepping "back"
  // from that would index out of the array; leaving is the safe reading.
  assert.equal(backAction(-1), 'leave-and-save')
})

// --- §12.116 ruling 7: no step-1 gate; required to PUBLISH -----------------

test('an empty first step no longer stops "Save and continue": nothing is gated by step', () => {
  // The gate is gone (§12.116 ruling 7). What remains is a publish-time list.
  assert.deepEqual(REQUIRED_TO_PUBLISH, ['title', 'date', 'start'])
})

test('publishing needs a name, a date and a start time', () => {
  assert.deepEqual(missingToPublish(blank()), ['title', 'date', 'start'])
})

test('venue and address stay optional to publish', () => {
  const f = blank()
  f.title = 'Skyline'
  f.date = '2026-12-12'
  f.start = '14:00'
  assert.deepEqual(missingToPublish(f), [], 'no venue, no address, still fine')
})

test('a 1-2 character name, or whitespace, is not enough to publish', () => {
  const f = blank()
  f.date = '2026-12-12'
  f.start = '14:00'
  for (const t of ['ab', 'X', '   ']) {
    f.title = t
    assert.deepEqual(missingToPublish(f), ['title'], JSON.stringify(t))
  }
})

test('THE APPROVED NAME MESSAGE at publish (§12.117, §12.120)', () => {
  assert.equal(NAME_TOO_SHORT, 'Use at least 3 characters for the event name.')
  const errors = validateForPublish({ title: 'ab', startsAt: new Date('2027-01-01T15:00:00Z'), timezone: 'America/New_York' })
  assert.ok(errors.some((e) => e.field === 'title' && e.message === NAME_TOO_SHORT))
})

// --- finding 2: the heading claimed a reading that never happened -----------

test('a reading that filled something is recognised', () => {
  assert.equal(readingFilledSomething({ title: 'FLYER', venueName: 'FLYER' }), true)
  assert.equal(readingFilledSomething({ title: 'FLYER' }), true)
})

test('AN UNREADABLE FLYER DID NOT FILL ANYTHING', () => {
  // The case Daaliyah hit: a flyer uploaded, a cover set, nothing read - and
  // the editor still said "Review your event page." over an empty form.
  assert.equal(readingFilledSomething(null), false)
  assert.equal(readingFilledSomething({}), false)
})

test('a field the organizer typed is not a reading', () => {
  assert.equal(readingFilledSomething({ title: 'ORGANIZER' }), false)
})

test('a malformed column reads as "nothing was read" rather than throwing', () => {
  assert.equal(readingFilledSomething('FLYER'), false)
  assert.equal(readingFilledSomething(['FLYER']), false)
  assert.equal(readingFilledSomething(7), false)
  assert.equal(readingFilledSomething(undefined), false)
})
