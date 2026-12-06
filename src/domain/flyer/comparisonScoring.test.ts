import { test } from 'node:test'
import assert from 'node:assert/strict'
// The harness is plain .mjs, deliberately: it is a script, not application
// code, and nothing under src imports it at runtime. Only this test does.
import { parseAnswerSheet, expectsNothing, expectsEmptyDateField } from '../../../scripts/flyer-comparison/parseAnswerSheet.mjs'
import { scoreField, scoreDate, scoreModel, EXCLUDED_FROM_TOTALS } from '../../../scripts/flyer-comparison/score.mjs'
import {
  datesAsText,
  liveAllowed,
  projectCost,
  scoredFields,
  toScoredReading,
} from '../../../scripts/flyer-comparison/live.mjs'
import { CANDIDATE_MODELS } from './readerConfig'
import { DEVELOPMENT_DAILY_CEILING_MICROS } from './quota'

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

// --- the live run's own arithmetic (§12.89 item b) --------------------------

test('a full run is projected both ways, and the reserved figure is the larger', () => {
  const projected = projectCost(28)
  assert.ok(projected.reserved > projected.typical)
  // The budget is checked against the reserved figure. If a full run could not
  // fit under the day's ceiling at all, the comparison would be impossible to
  // run without Daaliyah raising it - which is worth knowing before she asks.
  assert.ok(
    projected.reserved < DEVELOPMENT_DAILY_CEILING_MICROS,
    `a full run reserves ${projected.reserved}, over the day's ceiling`,
  )
})

test('projecting fewer models costs proportionally less', () => {
  const all = projectCost(28)
  const one = projectCost(28, [CANDIDATE_MODELS[0]])
  assert.ok(one.reserved < all.reserved / 2)
})

test('THE LIVE RUN REFUSES WITHOUT DAALIYAH’S AUTHORIZATION', () => {
  // `live.mjs` is a script and takes the environment as a plain record; the
  // cast is only to satisfy the ambient ProcessEnv type.
  const gate = (env: Record<string, string>) =>
    liveAllowed(env as unknown as NodeJS.ProcessEnv) as { allowed: boolean; message: string }

  assert.equal(gate({}).allowed, false)
  assert.match(gate({}).message, /not authorized/)
  assert.match(gate({}).message, /12\.89/)

  const noKey = gate({ DAALI_REAL_API_CALLS_AUTHORIZED: 'yes' })
  assert.equal(noKey.allowed, false)
  assert.match(noKey.message, /ANTHROPIC_API_KEY/)

  assert.equal(gate({ DAALI_REAL_API_CALLS_AUTHORIZED: 'yes', ANTHROPIC_API_KEY: 'x' }).allowed, true)
})

test('an extraction becomes the strings the scorer compares', () => {
  const fields = scoredFields({
    title: 'Skyline',
    times: [
      { text: '2:00 PM', label: 'Doors' },
      { text: '3:00 PM', label: null },
    ],
    endTime: { text: '8:00 PM', label: null },
    venueName: 'The Rooftop',
    tickets: ['$25 advance', '$35 door'],
    additionalInfo: ['All white attire'],
  })
  assert.equal(fields.title, 'Skyline')
  assert.equal(fields.time, 'Doors 2:00 PM, 3:00 PM, 8:00 PM')
  assert.equal(fields.venueName, 'The Rooftop')
  assert.equal(fields.tickets, '$25 advance, $35 door')
  assert.equal(fields.venueAddress, undefined, 'absent stays absent, never an empty string')
  assert.equal(fields.sections, undefined)
})

test('AN ABSENT FIELD IS undefined, so "silent" is distinguishable from "invented"', () => {
  // `scoreField` treats an empty string as something returned. A harness that
  // sent '' for every absent field would score every NOT STATED as invented.
  const fields = scoredFields({})
  for (const [name, value] of Object.entries(fields)) {
    assert.equal(value, undefined, `${name} must be absent, not empty`)
  }
})

test('dates are written the way the sheet writes them, all of them', () => {
  assert.equal(
    datesAsText([{ month: 12, day: 12, year: 2026, weekday: 'Saturday' }]),
    'Saturday, December 12, 2026',
  )
  assert.equal(datesAsText([{ month: 11, day: 10 }]), 'November 10', 'no year invented')
  assert.equal(
    datesAsText([{ month: 2, day: 6, year: 2027 }, { month: 2, day: 7, year: 2027 }]),
    'February 6, 2027 ; February 7, 2027',
  )
  assert.equal(datesAsText([]), undefined)
  assert.equal(datesAsText(undefined), undefined)
})

test('THE POPULATION LAYER IS DAALI’S RULE, applied to the model’s extraction', () => {
  // §12.81 scores the two layers separately, so a model is never blamed for
  // Daali's rule nor credited for it.
  const clean = toScoredReading(
    { dates: [{ month: 12, day: 12, year: 2026 }], times: [{ text: '2:00 PM', label: null }] },
    1200,
    15_000,
  )
  assert.equal(clean.date.populated, '2026-12-12T14:00')

  const yearless = toScoredReading({ dates: [{ month: 11, day: 10 }] }, 900, 9_000)
  assert.equal(yearless.date.populated, null, 'a yearless date leaves the field empty')
  assert.equal(yearless.date.extraction, 'November 10', 'but the extraction is still scored')

  const two = toScoredReading(
    { dates: [{ month: 2, day: 6, year: 2027 }, { month: 2, day: 7, year: 2027 }] },
    900,
    9_000,
  )
  assert.equal(two.date.populated, null, 'two dates, and Daali chooses neither')
})

test('a reading carries its own latency and cost into the report', () => {
  const reading = toScoredReading({ title: 'Skyline' }, 1_234, 41_000)
  assert.equal(reading.latencyMs, 1_234)
  assert.equal(reading.costMicros, 41_000)
})
