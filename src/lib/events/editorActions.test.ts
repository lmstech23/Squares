import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  REQUIRED_ON_DETAILS, backAction, backIsEnabled, firstMissingField,
  missingRequired, readingFilledSomething,
} from './editorActions'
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
    sectionsOn: false, sections: [],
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

// --- finding 4: "Save and continue" went through empty ----------------------

test('an empty first step names all three required fields', () => {
  const missing = missingRequired(blank(), 'details')
  assert.deepEqual(missing, [
    { field: 'title', message: 'Add an event name.' },
    { field: 'date', message: 'Add a date.' },
    { field: 'start', message: 'Add a start time.' },
  ])
})

test('venue and address stay optional', () => {
  const f = blank()
  f.title = 'Skyline'
  f.date = '2026-12-12'
  f.start = '14:00'
  assert.deepEqual(missingRequired(f, 'details'), [], 'no venue, no address, still fine')
})

test('whitespace is not an answer', () => {
  const f = blank()
  f.title = '   '
  f.date = '2026-12-12'
  f.start = '14:00'
  assert.deepEqual(missingRequired(f, 'details').map((e) => e.field), ['title'])
})

test('only the first step is gated', () => {
  // The later steps have their own rules, and nothing here should block an
  // organizer who has already passed this one.
  for (const step of ['tickets', 'additional', 'sections']) {
    assert.deepEqual(missingRequired(blank(), step), [], step)
  }
})

test('focus goes to the FIRST missing field, in the order they appear', () => {
  const f = blank()
  f.title = 'Skyline'
  const missing = missingRequired(f, 'details')
  assert.equal(firstMissingField(missing), 'date')

  f.date = '2026-12-12'
  assert.equal(firstMissingField(missingRequired(f, 'details')), 'start')
})

test('nothing missing means nothing to focus', () => {
  assert.equal(firstMissingField([]), null)
})

test('the required set is one list, in one place', () => {
  // 12.87 records this set as the design session's PROPOSAL, not a ruling.
  // Changing it should be changing this array and nothing else.
  assert.deepEqual(REQUIRED_ON_DETAILS.map((r) => r.field), ['title', 'date', 'start'])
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
