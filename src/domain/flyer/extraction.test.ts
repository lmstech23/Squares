import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  EXTRACTION_INSTRUCTIONS,
  EXTRACTION_SCHEMA,
  extractionIsEmpty,
  parseExtraction,
} from './extraction'
import { applyDoors, planEditorValues, populateDate } from './readingPlan'

/**
 * What a reader is asked, and how its answer is read back - M1a slice D2,
 * prepared under §12.89 item b.
 *
 * THE RULE UNDER TEST THROUGHOUT: Daali never invents. A parser that tolerated
 * a hedge would turn a model's honest silence into a value on the organizer's
 * page, which is the failure §12.75 and §12.79 exist to prevent.
 */

// --- the request ------------------------------------------------------------

test('the instructions forbid inference, by name, for each ruling', () => {
  const text = EXTRACTION_INSTRUCTIONS
  assert.match(text, /NEVER infer/)
  assert.match(text, /no year/i, '§12.75 item 7')
  assert.match(text, /EVERY date/i, '§12.75 item 8 - Daali chooses, not the model')
  assert.match(text, /doors/i, '§12.75 item 3')
  assert.match(text, /holiday/i, 'a holiday in a title is not a date')
  assert.match(text, /cut off/i)
  assert.match(text, /unknown/i, 'and not "unknown" either')
})

test('the schema admits no field nobody asked for', () => {
  const walk = (node: Record<string, unknown>) => {
    if (node.type === 'object') {
      assert.equal(node.additionalProperties, false, 'every object closes itself')
      for (const child of Object.values((node.properties ?? {}) as Record<string, unknown>)) {
        walk(child as Record<string, unknown>)
      }
    }
    if (node.type === 'array' && node.items) walk(node.items as Record<string, unknown>)
  }
  walk(EXTRACTION_SCHEMA as unknown as Record<string, unknown>)
})

test('a year is optional in the schema, and a day is not', () => {
  const date = EXTRACTION_SCHEMA.properties.dates.items
  assert.deepEqual([...date.required], ['month', 'day'])
  assert.ok(!(date.required as readonly string[]).includes('year'), 'a yearless date is legal')
})

test('a time’s label is required but NULLABLE', () => {
  // "The flyer printed a time with no word for it" is a fact the reading
  // reports, and `applyDoors` depends on telling it apart from a labelled one.
  const time = EXTRACTION_SCHEMA.properties.times.items
  assert.ok((time.required as readonly string[]).includes('label'))
  assert.deepEqual([...time.properties.label.type], ['string', 'null'])
})

// --- reading an answer back -------------------------------------------------

test('a complete answer parses into an extraction', () => {
  const e = parseExtraction({
    title: 'Skyline All-White Day Party',
    dates: [{ month: 12, day: 12, year: 2026, weekday: 'Saturday' }],
    times: [
      { text: '2:00 PM', label: 'Doors' },
      { text: '3:00 PM', label: 'Show' },
    ],
    endTime: { text: '8:00 PM', label: null },
    venueName: 'The Rooftop',
    venueAddress: '1 Peachtree St NE',
    city: 'Atlanta',
    additionalInfo: ['All white attire', '21+'],
    tickets: ['$25 advance', '$35 door'],
  })
  assert.equal(e.title, 'Skyline All-White Day Party')
  assert.deepEqual(e.dates, [{ month: 12, day: 12, year: 2026, weekday: 'Saturday' }])
  assert.equal(e.times?.length, 2)
  assert.deepEqual(e.endTime, { text: '8:00 PM', label: null })
  assert.deepEqual(e.additionalInfo, ['All white attire', '21+'])
  assert.deepEqual(e.tickets, ['$25 advance', '$35 door'])
})

test('A HEDGE IS NOT A VALUE', () => {
  // The four spellings of "I don't know" a schema cannot forbid. Letting one
  // through would put the word "unknown" in an organizer's venue field.
  for (const hedge of ['unknown', 'Unknown', 'N/A', 'n/a', 'none', 'NOT STATED', 'not specified', '']) {
    const e = parseExtraction({ venueName: hedge, title: hedge })
    assert.equal(e.venueName, undefined, hedge)
    assert.equal(e.title, undefined, hedge)
  }
})

test('whitespace is trimmed, and a blank field is absent', () => {
  assert.equal(parseExtraction({ title: '  Skyline  ' }).title, 'Skyline')
  assert.equal(parseExtraction({ title: '   ' }).title, undefined)
})

test('a field of the wrong type is dropped, not coerced', () => {
  const e = parseExtraction({ title: 42, venueName: ['a'], additionalInfo: 'not a list' })
  assert.equal(e.title, undefined)
  assert.equal(e.venueName, undefined)
  assert.equal(e.additionalInfo, undefined)
})

test('an unknown key is discarded', () => {
  const e = parseExtraction({ title: 'Skyline', fontFamily: 'Impact', colors: ['#fff'] })
  assert.deepEqual(Object.keys(e), ['title'], 'nothing about fonts or colours, ever (§12.18)')
})

test('A YEARLESS DATE SURVIVES AS YEARLESS', () => {
  const e = parseExtraction({ dates: [{ month: 11, day: 10, weekday: 'Tuesday' }] })
  assert.deepEqual(e.dates, [{ month: 11, day: 10, weekday: 'Tuesday' }])
  // Daali, not the model, supplies the year (§12.130). Tuesday Nov 10 is 2026.
  assert.deepEqual(populateDate(e.dates, '2026-06-01'), {
    populate: true,
    date: { month: 11, day: 10, weekday: 'Tuesday', year: 2026 },
    yearWorkedOut: true,
  })
})

test('an impossible date is dropped rather than corrected', () => {
  assert.deepEqual(parseExtraction({ dates: [{ month: 13, day: 1 }] }).dates, [])
  assert.deepEqual(parseExtraction({ dates: [{ month: 2, day: 40 }] }).dates, [])
  assert.deepEqual(parseExtraction({ dates: [{ month: 6, day: 1, year: 1899 }] }).dates, [
    { month: 6, day: 1 },
  ], 'the date is kept; only the impossible year is dropped')
})

test('an empty date list is KEPT as an empty list', () => {
  // It records that the model was asked and answered "none printed", which is
  // the "no date at all" case, not a missing key.
  const e = parseExtraction({ dates: [] })
  assert.deepEqual(e.dates, [])
  assert.deepEqual(populateDate(e.dates), { populate: false, reason: 'NO_DATE' })
})

test('every date is kept, so DAALI chooses rather than the model', () => {
  const e = parseExtraction({ dates: [{ month: 2, day: 6, year: 2027 }, { month: 2, day: 7, year: 2027 }] })
  assert.equal(e.dates?.length, 2)
  assert.deepEqual(populateDate(e.dates), { populate: false, reason: 'MULTIPLE_DATES' })
})

test('a time with a missing label reads as unlabelled, not as absent', () => {
  const e = parseExtraction({ times: [{ text: '9:00 PM' }] })
  assert.deepEqual(e.times, [{ text: '9:00 PM', label: null }])
})

test('a time with no text at all is dropped', () => {
  assert.equal(parseExtraction({ times: [{ label: 'Doors' }] }).times, undefined)
})

test('the doors ruling still applies to a parsed answer', () => {
  const e = parseExtraction({
    times: [
      { text: '8:00 PM', label: 'Doors' },
      { text: '9:00 PM', label: null },
    ],
  })
  const doors = applyDoors(e.times)
  assert.equal(doors.startTime?.text, '8:00 PM')
  assert.deepEqual(doors.preserved, ['Also advertised: 9:00 PM.'])
})

test('a parsed answer reaches the editor through the same plan as the stand-in', () => {
  const planned = planEditorValues(
    parseExtraction({
      title: 'Skyline',
      dates: [{ month: 12, day: 12, year: 2026 }],
      times: [{ text: '2:00 PM', label: 'Doors' }],
      venueName: 'The Rooftop',
    }),
  )
  assert.equal(planned.values.title, 'Skyline')
  assert.equal(planned.values.startsAt, '2026-12-12T14:00')
  assert.equal(planned.values.venueName, 'The Rooftop')
})

// --- nothing at all --------------------------------------------------------

test('a malformed answer reads as an EMPTY extraction, and never throws', () => {
  for (const junk of [null, undefined, 'a sentence', 42, [], [{ title: 'x' }], true]) {
    const e = parseExtraction(junk)
    assert.ok(extractionIsEmpty(e), JSON.stringify(junk))
  }
})

test('emptiness is judged on every field, not just the obvious ones', () => {
  assert.equal(extractionIsEmpty({}), true)
  assert.equal(extractionIsEmpty({ dates: [] }), true, 'an empty list is still nothing')
  assert.equal(extractionIsEmpty({ additionalInfo: [] }), true)
  for (const some of [
    { title: 'x' },
    { dates: [{ month: 1, day: 1 }] },
    { times: [{ text: '9 PM', label: null }] },
    { endTime: { text: '11 PM', label: null } },
    { venueName: 'x' },
    { venueAddress: 'x' },
    { city: 'x' },
    { additionalInfo: ['x'] },
    { tickets: ['$10'] },
    { sections: ['VIP'] },
  ]) {
    assert.equal(extractionIsEmpty(some), false, JSON.stringify(some))
  }
})
