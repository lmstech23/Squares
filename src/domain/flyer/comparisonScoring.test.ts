import { test } from 'node:test'
import assert from 'node:assert/strict'
// The harness is plain .mjs, deliberately: it is a script, not application
// code, and nothing under src imports it at runtime. Only this test does.
import { parseAnswerSheet, expectsNothing, expectsEmptyDateField } from '../../../scripts/flyer-comparison/parseAnswerSheet.mjs'
import {
  scoreField,
  scoreDate,
  scoreModel,
  formatReport,
  correctionsFor,
  correctionsWithMisfiledFor,
  EXCLUDED_FROM_TOTALS,
} from '../../../scripts/flyer-comparison/score.mjs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  datesAsText,
  defaultOutDir,
  liveAllowed,
  loadSavedRuns,
  projectCost,
  saveReadings,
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
  // §12.130: a yearless date is filled with its coming occurrence.
  assert.match(String(yearless.date.populated), /^\d{4}-11-10$/, 'a yearless date is captured')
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

// --- the run's own record (§12.89, after the first live run) -----------------

test('EVERY READING IS SAVED, so a review never has to pay twice', async () => {
  // A run spends real money against a $5 day. A report that printed numbers
  // and threw the readings away would mean paying again to answer "what did
  // Haiku actually say about flyer12?" - the question a review of accuracy and
  // invented detail exists to ask.
  const dir = await mkdtemp(join(tmpdir(), 'daali-compare-'))
  const model = { name: 'Haiku 5.5', id: 'claude-haiku-5-5', inPerMTok: 0.1, outPerMTok: 0.5 }
  const readings = new Map([
    ['a.png', toScoredReading({ title: 'Real Event' }, 1_200, 480)],
  ])

  const file = await saveReadings(dir, model, readings, { ranAt: '2026-12-06T00:00:00.000Z' })
  assert.match(file, /readings-claude-haiku-5-5\.json$/)

  const back = loadSavedRuns(dir)
  assert.equal(back.length, 1)
  assert.equal(back[0].model.id, 'claude-haiku-5-5')
  assert.equal(back[0].readings.size, 1)
  assert.equal(back[0].readings.get('a.png').fields.title, 'Real Event')
  assert.equal(back[0].readings.get('a.png').costMicros, 480)
  assert.equal(back[0].meta.ranAt, '2026-12-06T00:00:00.000Z')

  await rm(dir, { recursive: true, force: true })
})

test('a run is saved outside the repository, dated', () => {
  const dir = defaultOutDir(new Date('2026-12-06T18:00:00Z'))
  assert.match(dir, /flyer-comparison-2026-12-06$/)
  assert.ok(!dir.includes('daali-m1a'), 'a reading is text off her flyers; §12.84 keeps those out')
})

test('the report states accuracy, invented, dates, and time and cost', () => {
  // The four things §12.89 asks the design session to review.
  const sheet = parseAnswerSheet(SHEET)
  const report = formatReport(
    [scoreModel({ modelName: 'Haiku 5.5', readings: new Map(), sheet })],
    { sheetSha256: 'abc' },
  )
  assert.match(report, /BY KIND/)
  assert.match(report, /correct /)
  assert.match(report, /INVENTED - on no part of the flyer/)
  assert.match(report, /DATES - two layers/)
  assert.match(report, /TIME AND COST/)
  assert.match(report, /No recommendation is made here/, 'the scorer never picks the model')
  // §12.96: an aggregate score alone is not sufficient.
  assert.match(report, /FIELD BY FIELD/)
  assert.match(report, /CRITICAL EXTRACTION ERRORS/)
  assert.match(report, /RELIABILITY/)
})

test('MEAN LATENCY AND COST DIVIDE BY THE READINGS MADE, not the flyers scored', () => {
  // A model that failed on most of the set must not show a flatteringly low
  // mean. It is the one place where a failure could look like an advantage.
  const sheet = parseAnswerSheet(SHEET)
  const oneOfThem = [...sheet.keys()][0]
  const readings = new Map([[oneOfThem, toScoredReading({ title: 'x' }, 4_000, 20_000)]])
  const report = formatReport(
    [scoreModel({ modelName: 'Haiku 5.5', readings, sheet })],
    { sheetSha256: 'abc' },
  )
  assert.match(report, /4\.00s mean/, 'one reading of 4s is a 4s mean, not 4s spread over the set')
  assert.match(report, /over 1 reading\(s\)/)
})

// --- the scoring bug the first live run exposed ----------------------------

test('A BULLET THAT STATES A START TIME IS NOT "NOT STATED"', () => {
  // Three sheet bullets read "Start time: 7 PM. End time: NOT STATED" - they
  // STATE a time and then say the END time is absent. An unanchored match saw
  // the words anywhere in the value and read the whole bullet as "the flyer
  // states no time", so every model that correctly read "Doors 7 PM · Show
  // 8 PM" off the flyer was scored as having INVENTED it - the most serious
  // category there is. Confirmed against the flyer itself before fixing.
  const sheet = parseAnswerSheet(`# t

## The 8 generated flyers

### g1.jfif
- Name: Laugh Lounge Comedy Night
- Date: Saturday, January 16, 2027
- Start time: 7 PM (doors). End time: NOT STATED
- Venue: The Velvet Room
`)
  const record = sheet.get('g1.jfif')
  assert.ok(record)
  assert.equal(expectsNothing(record, 'time'), false, 'the sheet states a time')
  assert.notEqual(
    scoreField(record, 'time', 'Doors 7 PM, Show 8 PM'),
    'invented',
    'reading the flyer correctly is not the serious failure',
  )
  // It scores 'wrong' rather than 'correct', because the sheet's own bullet
  // carries the words "End time:" into the comparison. That is as far as this
  // fix goes ON PURPOSE: moving it to 'correct' would mean loosening the
  // matcher AFTER seeing results, which §12.81 cautions against. It is written
  // up for the design session to rule on instead.
  assert.equal(scoreField(record, 'time', 'Doors 7 PM, Show 8 PM'), 'wrong')
  assert.equal(scoreField(record, 'time', undefined), 'missed', 'and silence is a miss, not silence')
})

test('every other NOT STATED spelling in the sheet still means nothing', () => {
  // The anchor must not quietly start expecting values where the sheet is
  // simply explaining WHY a thing is absent.
  const sheet = parseAnswerSheet(`# t

## The 20 screenshots

### a.png
- Price / tickets: NOT STATED (cut off)
- Venue: NOT STATED beyond "Lyons Jamaican Cuisine"
- Name: NOT STATED (the visible words cannot be told apart from the venue)
- Date: NOT STATED. Extraction: no date printed. Population: empty.
`)
  const record = sheet.get('a.png')
  assert.ok(record)
  for (const field of ['tickets', 'venueName', 'title']) {
    assert.equal(expectsNothing(record, field), true, field)
    assert.equal(scoreField(record, field, 'something'), 'invented', field)
    assert.equal(scoreField(record, field, undefined), 'silent', field)
  }
  assert.equal(expectsEmptyDateField(record), true)
})

// --- §12.91: the four kinds, counted apart ---------------------------------

test('A CORRECT VALUE IN A DIFFERENT FIELD IS NOT INVENTED', () => {
  // §12.91. Lumping the two together made invention unmeasurable: ten of each
  // model's "inventions" in the first run were values the sheet records under
  // another name. They are a different fault with a different fix - the
  // instructions, not the model.
  const sheet = parseAnswerSheet(`# t

## The 8 generated flyers

### g1.jfif
- Name: Paint & Sip Night
- Tickets: $35 per person
- Venue: Studio Nine
`)
  const record = sheet.get('g1.jfif')
  assert.ok(record)

  // The sheet has no Additional Info bullet, so it expects nothing there.
  assert.equal(expectsNothing(record, 'additionalInfo'), true)
  // The price put in Additional Info: read correctly, filed in the wrong box.
  assert.equal(scoreField(record, 'additionalInfo', '$35 per person'), 'misfiled')
  // A value on no part of the flyer is still the serious failure.
  assert.equal(scoreField(record, 'additionalInfo', 'Free parking behind the building'), 'invented')
  // And the right value in the right box is still correct.
  assert.equal(scoreField(record, 'tickets', '$35 per person'), 'correct')
})

test('the other three kinds keep their meaning', () => {
  const sheet = parseAnswerSheet(`# t

## The 20 screenshots

### a.png
- Name: Arthritis Nutrition Lunch & Learn
- Venue: NOT STATED
`)
  const record = sheet.get('a.png')
  assert.ok(record)
  assert.equal(scoreField(record, 'title', 'Arthritis Nutrition Lunch & Learn'), 'correct')
  assert.equal(scoreField(record, 'title', 'Supporting Individuals with Mobility Challenges'), 'wrong')
  assert.equal(scoreField(record, 'title', undefined), 'missed')
  assert.equal(scoreField(record, 'venueName', undefined), 'silent')
  assert.equal(scoreField(record, 'venueName', 'Mercedes-Benz Stadium'), 'invented')
})

test('misfiled is only claimed against a field the sheet actually states', () => {
  // A value matching ANOTHER field that is itself NOT STATED proves nothing,
  // and must not launder an invention into a filing mistake.
  const sheet = parseAnswerSheet(`# t

## The 20 screenshots

### a.png
- Name: Summer Jam
- Venue: NOT STATED
- Address: NOT STATED
`)
  const record = sheet.get('a.png')
  assert.ok(record)
  assert.equal(scoreField(record, 'venueName', 'Somewhere invented'), 'invented')
  // The title IS stated, so a title placed in the venue is a filing mistake.
  assert.equal(scoreField(record, 'venueName', 'Summer Jam'), 'misfiled')
})

test('the report counts and names all four kinds', () => {
  const sheet = parseAnswerSheet(SHEET)
  const report = formatReport(
    [scoreModel({ modelName: 'Sonnet 5.5', readings: new Map(), sheet })],
    { sheetSha256: 'abc' },
  )
  // §12.96 names the three kinds: incorrectly extracted, omitted, invented.
  assert.match(report, /BY KIND/)
  assert.match(report, /INVENTED/)
  assert.match(report, /incorrectly extracted/)
  assert.match(report, /omitted/)
  assert.match(report, /wrong field/)
})

// --- §12.97: how much work a reading leaves the organizer -------------------

test('ORGANIZER CORRECTIONS COUNT THE THREE FAULTS THAT COST TYPING', () => {
  // §12.97. Incorrect, omitted and invented all cost the organizer work:
  // retype it, type it, or notice it and delete it.
  const row = {
    excluded: false,
    fields: {
      title: 'wrong',
      time: 'missed',
      venueName: 'invented',
      venueAddress: 'correct',
      tickets: 'silent',
      sections: 'correct',
      additionalInfo: 'correct',
    },
    date: { extraction: 'correct', population: 'correct' },
  }
  assert.equal(correctionsFor(row), 3)
})

test('A VALUE IN THE WRONG BOX IS NOT AN ORGANIZER CORRECTION', () => {
  // It is a real fault, but it is Daali's instructions to fix - counting it
  // here would make the number say something other than what it claims.
  const row = {
    excluded: false,
    fields: { title: 'misfiled', time: 'misfiled', venueName: 'correct' },
    date: { extraction: 'correct', population: 'correct' },
  }
  assert.equal(correctionsFor(row), 0)
})

test('a perfect reading costs nothing, and silence on an absent field costs nothing', () => {
  const row = {
    excluded: false,
    fields: { title: 'correct', time: 'silent', venueName: 'correct' },
    date: { extraction: 'correct', population: 'correct' },
  }
  assert.equal(correctionsFor(row), 0)
})

test('THE DATE COSTS AT MOST ONE CORRECTION, on extraction only', () => {
  // The population layer is Daali's own rule - a yearless date leaves the
  // field empty on purpose - so charging the organizer for it would be
  // charging them for a decision Daali made.
  const wrongDate = {
    excluded: false,
    fields: { title: 'correct' },
    date: { extraction: 'wrong', population: 'invented' },
  }
  assert.equal(correctionsFor(wrongDate), 1)

  const daaliRule = {
    excluded: false,
    fields: { title: 'correct' },
    date: { extraction: 'correct', population: 'invented' },
  }
  assert.equal(correctionsFor(daaliRule), 0)
})

test('the metric is DERIVED, and changes no verdict', () => {
  // §12.97: "Do not modify the scoring baseline." Scoring the same readings
  // twice must give the same verdicts both times.
  const sheet = parseAnswerSheet(SHEET)
  const oneOfThem = [...sheet.keys()][0]
  const readings = new Map([[oneOfThem, toScoredReading({ title: 'Real Event' }, 1_000, 500)]])
  const before = scoreModel({ modelName: 'x', readings, sheet })
  const after = scoreModel({ modelName: 'x', readings, sheet })
  assert.deepEqual(before.totals, after.totals)
  for (const row of after.perFlyer) assert.ok(correctionsFor(row) >= 0)
})

test('the report states the average and the worst flyer', () => {
  const sheet = parseAnswerSheet(SHEET)
  const report = formatReport(
    [scoreModel({ modelName: 'Sonnet 5.5', readings: new Map(), sheet })],
    { sheetSha256: 'abc' },
  )
  assert.match(report, /ORGANIZER CORRECTIONS PER FLYER/)
  // §12.99: two ways, because they answer different questions.
  assert.match(report, /typing only/)
  assert.match(report, /incl\. misfiled/)
  assert.match(report, /per flyer/)
  assert.match(report, /clean/)
  assert.match(report, /worst:/)
})

test('THE SECOND WAY COUNTS A MISFILED VALUE, the first does not', () => {
  // §12.99. A value read correctly but put in the wrong box still has to be
  // MOVED by the organizer - less work than retyping, more than nothing - so
  // it is its own number rather than folded into the first.
  const row = {
    excluded: false,
    fields: { title: 'wrong', time: 'misfiled', venueName: 'misfiled', venueAddress: 'correct' },
    date: { extraction: 'correct', population: 'correct' },
  }
  assert.equal(correctionsFor(row), 1)
  assert.equal(correctionsWithMisfiledFor(row), 3)
})

test('with nothing misfiled the two counts agree', () => {
  const row = {
    excluded: false,
    fields: { title: 'wrong', time: 'missed', venueName: 'correct' },
    date: { extraction: 'correct', population: 'correct' },
  }
  assert.equal(correctionsFor(row), correctionsWithMisfiledFor(row))
})
