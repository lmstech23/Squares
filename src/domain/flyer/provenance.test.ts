import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyPlan,
  applyReading,
  markEdited,
  parseFieldOrigins,
  planReplacement,
  editedFields,
} from './provenance'

/**
 * "Scan different flyer" - M1a slice D1 (12.72, approved in 12.81).
 *
 * The rule under test, in Daaliyah's words: values the organizer entered or
 * edited are kept; values read from the old flyer are replaced by the new
 * reading; a value from the old flyer that the new one lacks is not carried
 * forward silently.
 */

test('a first reading fills blanks and marks them as the flyer', () => {
  const { values, origins } = applyReading({}, { title: 'Skyline', venueName: 'Essence' })
  assert.deepEqual(values, { title: 'Skyline', venueName: 'Essence' })
  assert.deepEqual(origins, { title: 'FLYER', venueName: 'FLYER' })
})

test('a reading never records an origin for a field it did not fill', () => {
  const { origins } = applyReading({}, { title: 'Skyline', venueName: '' })
  assert.deepEqual(origins, { title: 'FLYER' })
})

test('editing a field makes it the organizer’s', () => {
  const after = markEdited({ title: 'FLYER' }, ['title'])
  assert.deepEqual(after, { title: 'ORGANIZER' })
})

test('CLEARING a field also makes it the organizer’s', () => {
  // A host who deletes a venue the flyer printed has made a decision. The next
  // reading must not put it back.
  const after = markEdited({ venueName: 'FLYER' }, ['venueName'])
  assert.equal(after.venueName, 'ORGANIZER')

  const plan = planReplacement(after, { venueName: null }, { venueName: 'Essence' })
  assert.deepEqual(plan.replace, {})
  assert.deepEqual(plan.keep, ['venueName'])
})

test('a field the organizer owns is kept, whether or not the new flyer has it', () => {
  const origins = { title: 'ORGANIZER' as const }
  const withValue = planReplacement(origins, { title: 'My own title' }, { title: 'From flyer' })
  assert.deepEqual(withValue.keep, ['title'])
  assert.deepEqual(withValue.replace, {})

  const without = planReplacement(origins, { title: 'My own title' }, {})
  assert.deepEqual(without.keep, ['title'])
  assert.deepEqual(without.clear, [])
})

test('a field the old flyer gave is replaced by the new reading', () => {
  const plan = planReplacement(
    { title: 'FLYER', venueName: 'FLYER' },
    { title: 'Old', venueName: 'Old Room' },
    { title: 'New', venueName: 'New Room' },
  )
  assert.deepEqual(plan.replace, { title: 'New', venueName: 'New Room' })
  assert.deepEqual(plan.clear, [])
})

test('a value the OLD flyer gave and the new one lacks is cleared and named', () => {
  // The case 12.72 singled out. Carrying it forward would leave a venue on the
  // page that neither flyer printed and the organizer never chose.
  const plan = planReplacement(
    { title: 'FLYER', venueName: 'FLYER' },
    { title: 'Old', venueName: 'Old Room' },
    { title: 'New' },
  )
  assert.deepEqual(plan.replace, { title: 'New' })
  assert.deepEqual(plan.clear, ['venueName'])
  assert.equal(plan.origins.venueName, undefined, 'a cleared field has no origin again')

  // And applying it writes the clear explicitly, rather than leaving the old
  // value in place by omission.
  assert.deepEqual(applyPlan(plan), { title: 'New', venueName: null })
})

test('a value with NO recorded origin is treated as the organizer’s', () => {
  // The conservative reading of "Daali does not know who typed this".
  const plan = planReplacement({}, { venueName: 'Somewhere' }, { venueName: 'Elsewhere' })
  assert.deepEqual(plan.keep, ['venueName'])
  assert.deepEqual(plan.replace, {})
})

test('an empty field with no recorded origin is filled', () => {
  const plan = planReplacement({}, {}, { venueName: 'Essence' })
  assert.deepEqual(plan.replace, { venueName: 'Essence' })
  assert.equal(plan.origins.venueName, 'FLYER')
})

test('a mixed draft resolves field by field', () => {
  const plan = planReplacement(
    { title: 'ORGANIZER', venueName: 'FLYER', venueAddress: 'FLYER' },
    { title: 'Mine', venueName: 'Old Room', venueAddress: '1 Old St' },
    { title: 'Theirs', venueName: 'New Room' },
  )
  assert.deepEqual(plan.keep, ['title'])
  assert.deepEqual(plan.replace, { venueName: 'New Room' })
  assert.deepEqual(plan.clear, ['venueAddress'])
})

test('answering No writes nothing at all', () => {
  // There is no "apply on No" path: the caller does not call applyPlan. This
  // records that the plan itself is inert until applied.
  const plan = planReplacement({ title: 'FLYER' }, { title: 'Old' }, { title: 'New' })
  assert.deepEqual(plan.replace, { title: 'New' })
  // Nothing was mutated on the way to producing it.
  assert.deepEqual(plan.origins, { title: 'FLYER' })
})

// --- reading the column back ------------------------------------------------

test('an unknown field or origin is discarded, not trusted', () => {
  const parsed = parseFieldOrigins({
    title: 'FLYER',
    venueName: 'SOMETHING_ELSE',
    notAField: 'FLYER',
  })
  assert.deepEqual(parsed, { title: 'FLYER' })
})

test('a malformed column reads as no origins rather than throwing', () => {
  assert.deepEqual(parseFieldOrigins(null), {})
  assert.deepEqual(parseFieldOrigins('FLYER'), {})
  assert.deepEqual(parseFieldOrigins([{ title: 'FLYER' }]), {})
  assert.deepEqual(parseFieldOrigins(7), {})
})

test('an unreadable origin makes a field behave as the organizer’s, not the flyer’s', () => {
  // The direction of the failure is the point: unknown must mean "do not
  // overwrite", because overwriting a host's own typing is the worse mistake.
  const origins = parseFieldOrigins({ venueName: 'GARBAGE' })
  const plan = planReplacement(origins, { venueName: 'Typed by hand' }, { venueName: 'From flyer' })
  assert.deepEqual(plan.keep, ['venueName'])
  assert.deepEqual(plan.clear, [])
})

// --- which fields a save actually changed (§12.88 item 1) ------------------

test('a retyped field is an edit', () => {
  const changed = editedFields({ title: 'From the flyer' }, { title: 'My own title' })
  assert.deepEqual(changed, ['title'])
})

test('CLEARING A FIELD IS AN EDIT', () => {
  // Emptying a venue the flyer printed is a decision, and the next reading
  // must not put it back.
  assert.deepEqual(editedFields({ venueName: 'Essence' }, { venueName: '' }), ['venueName'])
  assert.deepEqual(editedFields({ venueName: 'Essence' }, { venueName: null }), ['venueName'])
})

test('SAVING AN UNTOUCHED FORM CHANGES NOTHING', () => {
  // The editor posts the WHOLE form on every save, so "the patch mentions
  // this field" means nothing. Only a different value is an edit - otherwise
  // the first save after a reading would mark everything as the organizer's
  // and 12.72 item 4 would be broken the other way round.
  const stored = { title: 'Skyline', venueName: 'Essence', venueAddress: null }
  assert.deepEqual(editedFields(stored, { ...stored }), [])
})

test('empty, null and undefined are one state', () => {
  // The editor sends '' where the database holds null. Treating them apart
  // would mark every blank field as edited on the first save.
  assert.deepEqual(editedFields({ venueName: null }, { venueName: '' }), [])
  assert.deepEqual(editedFields({ venueName: undefined }, { venueName: '' }), [])
  assert.deepEqual(editedFields({ venueName: '' }, { venueName: null }), [])
})

test('filling a field that was empty is an edit', () => {
  assert.deepEqual(editedFields({ venueName: null }, { venueName: 'Essence' }), ['venueName'])
})

test('a field the save did not mention is not touched', () => {
  assert.deepEqual(editedFields({ title: 'A', venueName: 'B' }, { title: 'A' }), [])
})

test('several edits in one save are all marked', () => {
  const changed = editedFields(
    { title: 'A', venueName: 'B', venueAddress: 'C' },
    { title: 'A2', venueName: '', venueAddress: 'C' },
  )
  assert.deepEqual(changed, ['venueName', 'title'].sort(), 'order follows READABLE_FIELDS')
})

test('AN EDIT SURVIVES THE NEXT FLYER - the whole point of 12.72 item 4', () => {
  // The cycle end to end, in the domain: a reading fills a field, the
  // organizer changes it, and a later reading leaves it alone.
  const afterReading = applyReading({}, { title: 'From the flyer', venueName: 'Flyer Room' })
  assert.equal(afterReading.origins.title, 'FLYER')

  const changed = editedFields(
    { title: 'From the flyer', venueName: 'Flyer Room' },
    { title: 'My own title', venueName: '' },
  )
  const origins = markEdited(afterReading.origins, changed)
  assert.equal(origins.title, 'ORGANIZER')
  assert.equal(origins.venueName, 'ORGANIZER')

  const plan = planReplacement(
    origins,
    { title: 'My own title', venueName: '' },
    { title: 'A different flyer', venueName: 'A different room' },
  )
  assert.deepEqual(plan.replace, {}, 'the new flyer changes neither')
  assert.deepEqual(plan.keep.sort(), ['title', 'venueName'])
  assert.deepEqual(plan.clear, [])
})
