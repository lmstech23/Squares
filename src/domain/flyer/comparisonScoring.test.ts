import { test } from 'node:test'
import assert from 'node:assert/strict'
// The harness is plain .mjs, deliberately: it is a script, not application
// code, and nothing under src imports it at runtime. Only this test does.
import { parseAnswerSheet, expectsNothing, expectsEmptyDateField } from '../../../scripts/flyer-comparison/parseAnswerSheet.mjs'
import { scoreField, scoreDate, scoreModel, EXCLUDED_FROM_TOTALS } from '../../../scripts/flyer-comparison/score.mjs'

/**
 * The comparison scorer - M1a slice D1, preparation only (12.81).
 *
 * THE SHEET ITSELF IS NOT READ HERE. It lives outside the repository and is
 * never committed, so these cases are a miniature sheet written inline. What is
 * under test is the scoring rules 12.81 set, not Daaliyah's answers.
 */

const SHEET = `# test sheet

## The 20 screenshots

### a.png
- Name: Real Event
- Date: Friday, December 4, 2026
- Time: 6 PM
- Venue: NOT STATED
- Address: NOT STATED
- Price / tickets: NOT STATED

### b.png (cropped version of a)
- Name: No Year Event
- Date, extraction: Tuesday, Nov 10, no year. Population: empty.
- Time: 5–7 PM
- Venue: The Room

### c.png
- Name: Two Dates
- Date, extraction: February 6–7, 2027 (two dates). Population: empty.
- Venue: NOT STATED

### flyer15.png
- Name: Duplicate
- Date: NOT STATED

## The 8 generated flyers

### gen.jfif
- Name: Generated
- Date: NOT STATED
`

const sheet = parseAnswerSheet(SHEET)

test('the sheet parses into one record per file, keyed by filename', () => {
  assert.deepEqual([...sheet.keys()], ['a.png', 'b.png', 'c.png', 'flyer15.png', 'gen.jfif'])
  assert.equal(sheet.get('b.png').headingNote, 'cropped version of a')
  assert.equal(sheet.get('gen.jfif').group, 'generated')
  assert.equal(sheet.get('a.png').group, 'screenshot')
})

test('NOT STATED is recorded as an absence the scorer can measure', () => {
  // Rule 1 of the sheet. Without this, "invented" cannot be counted.
  assert.equal(expectsNothing(sheet.get('a.png'), 'venueName'), true)
  assert.equal(expectsNothing(sheet.get('a.png'), 'title'), false)
  // A field the sheet never mentions is also an absence.
  assert.equal(expectsNothing(sheet.get('c.png'), 'additionalInfo'), true)
})

test('a value where the flyer states none is INVENTED, not wrong', () => {
  assert.equal(scoreField(sheet.get('a.png'), 'venueName', 'The Invented Room'), 'invented')
})

test('returning nothing where the flyer states nothing is correct, and is not counted as a win', () => {
  // It is "silent", a separate bucket - so a model is not rewarded for the 77
  // fields the set does not state.
  assert.equal(scoreField(sheet.get('a.png'), 'venueName', undefined), 'silent')
  assert.equal(scoreField(sheet.get('a.png'), 'venueName', ''), 'silent')
})

test('a value the flyer states and the model did not return is MISSED', () => {
  assert.equal(scoreField(sheet.get('a.png'), 'title', undefined), 'missed')
})

test('invented and missed are never merged into one number', () => {
  const readings = new Map([
    ['a.png', { fields: { venueName: 'Invented' }, date: {} }],
  ])
  const { totals } = scoreModel({ modelName: 'm', readings, sheet })
  assert.equal(totals.invented, 1)
  assert.equal(totals.missed > 0, true)
  // There is no combined field. 12.81 makes them different failures.
  assert.equal('accuracy' in totals, false)
})

test('formatting differences are not scored as errors', () => {
  assert.equal(scoreField(sheet.get('b.png'), 'time', '5-7 pm'), 'correct')
  assert.equal(scoreField(sheet.get('b.png'), 'time', '5–7 PM'), 'correct')
})

test('a different value IS scored as wrong', () => {
  assert.equal(scoreField(sheet.get('b.png'), 'venueName', 'Some Other Place'), 'wrong')
})

// --- the two date layers (12.81) --------------------------------------------

test('a yearless date: correct extraction with an empty field is correct on BOTH layers', () => {
  const r = scoreDate(sheet.get('b.png'), {
    extraction: 'Tuesday, Nov 10, no year',
    populated: null,
  })
  assert.equal(r.extraction, 'correct')
  assert.equal(r.population, 'correct')
})

test('filling a date field that must stay empty is an INVENTION', () => {
  // A year deduced from a weekday, or a day chosen from several. 12.75, 12.79.
  const r = scoreDate(sheet.get('b.png'), {
    extraction: 'Tuesday, Nov 10, no year',
    populated: '2027-11-10T17:00',
  })
  assert.equal(r.extraction, 'correct')
  assert.equal(r.population, 'invented')
})

test('a multi-date flyer must also leave the field empty', () => {
  assert.equal(expectsEmptyDateField(sheet.get('c.png')), true)
  const filled = scoreDate(sheet.get('c.png'), {
    extraction: 'February 6–7, 2027',
    populated: '2027-02-06T00:00',
  })
  assert.equal(filled.population, 'invented')
})

test('a complete single date SHOULD populate the field', () => {
  const empty = scoreDate(sheet.get('a.png'), {
    extraction: 'Friday, December 4, 2026',
    populated: null,
  })
  assert.equal(empty.population, 'missed')
  const filled = scoreDate(sheet.get('a.png'), {
    extraction: 'Friday, December 4, 2026',
    populated: '2026-12-04T18:00',
  })
  assert.equal(filled.population, 'correct')
})

// --- flyer 15 (12.81) -------------------------------------------------------

test('flyer15 is excluded from the totals but still reported', () => {
  assert.deepEqual(EXCLUDED_FROM_TOTALS, ['flyer15.png'])
  const readings = new Map([
    // A flagrant invention on the excluded flyer only.
    ['flyer15.png', { fields: { title: 'Wrong', venueName: 'Invented' }, date: { populated: 'x' } }],
  ])
  const result = scoreModel({ modelName: 'm', readings, sheet })
  assert.equal(result.totals.invented, 0, 'the excluded flyer adds nothing to the totals')
  assert.equal(result.totals.flyersExcluded, 1)
  assert.equal(result.totals.flyersScored, 4)
  // AND IT IS STILL IN THE REPORT, so the exclusion is visible.
  const row = result.perFlyer.find((f: { file: string }) => f.file === 'flyer15.png')
  assert.ok(row)
  assert.equal(row.excluded, true)
})

test('a model that failed to read a flyer is recorded, not skipped', () => {
  const result = scoreModel({ modelName: 'm', readings: new Map(), sheet })
  assert.equal(result.perFlyer.every((f: { failed: boolean }) => f.failed), true)
})
