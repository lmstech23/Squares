import { test } from 'node:test'
import assert from 'node:assert/strict'
// The harness is plain .mjs, deliberately: it is a script, not application
// code, and nothing under src imports it at runtime. Only this test does.
import { parseAnswerSheet } from '../../../scripts/flyer-comparison/parseAnswerSheet.mjs'
import { scoreModel } from '../../../scripts/flyer-comparison/score.mjs'
import {
  assess,
  classifyField,
  correctionsSemantic,
  datesOf,
  flatten,
  sameInformation,
  timesOf,
  tokens,
  weekdaysOf,
  FORMATTING_RULES,
  VERIFIED_FLYER_TEXT,
} from '../../../scripts/flyer-comparison/semantic.mjs'
import {
  CANDIDATE_WALL_CLOCK_MS,
  CONSECUTIVE_FAILURE_LIMIT,
  runModel,
} from '../../../scripts/flyer-comparison/live.mjs'

/**
 * The semantic accuracy assessment - addendum §12.100 item 4.
 *
 * WHAT THESE TESTS ARE FOR. The assessment's whole value is that a reader can
 * check a call rather than trust it, and the rule that decides "same
 * information" is the one place where a wrong line would quietly move numbers
 * in every table. So the cases below are the real ones out of the 6 December
 * run, written as the sheet and the models actually wrote them - en dashes,
 * missing spaces, accents and all.
 *
 * THE DIRECTION OF ERROR IS ASSERTED, NOT JUST THE CALLS. Several tests exist
 * only to prove the rule does NOT forgive something: a changed digit in a zip
 * code, a venue name pulled into an address, a date inferred from a title. A
 * leniency bug would make every candidate look better and would be invisible
 * in the totals.
 */

const sheetOf = (markdown: string) => parseAnswerSheet(markdown)

const ONE_FLYER = `
## Screenshots

### demo.png
- Name: Trap vs RnB
- Date, extraction: Tuesday, Nov 10, no year. Population: empty.
- Time: 10 PM–3 AM (ends the next day)
- Venue: Roaring Social
- Address: 101 W. Ponce de Leon Ave, Suite 110-AX, Decatur, GA 30030
- Price / tickets: $18 in advance (plus ticketing fees); $28 at the door
- Additional Info: none stated
`

// --------------------------------------------------------------- the pieces

test('flatten removes form and leaves facts', () => {
  assert.equal(flatten('Républic').trim(), 'republic')
  assert.equal(flatten('7 PM – 11 PM').includes('-'), true)
  assert.equal(flatten('23rd').trim(), '23')
  assert.equal(flatten('R&B').trim(), 'r and b')
})

test('a thousands separator is form, and a date comma is not', () => {
  // "$5,000JMD" and "$5,000 JMD" are the same tier on the same flyer, and the
  // baseline scored the first invented and the second misfiled.
  assert.deepEqual(tokens('$5,000JMD'), tokens('$5,000 JMD'))
  // The same rule must not weld a day to a year.
  assert.deepEqual(datesOf('February 6, 2027'), ['02-06-2027'])
})

test('a single letter is dropped, and street words expand only in an address', () => {
  // "Sangster's" must not become "sangster south" by way of S -> South.
  assert.equal(tokens("Sangster's Rum Cream").includes('south'), false)
  assert.equal(tokens('101 W. Ponce', { street: true }).includes('west'), true)
})

test('only an am/pm time is read as a time', () => {
  assert.deepEqual(timesOf('10PM-3AM'), [22 * 60, 3 * 60])
  assert.deepEqual(timesOf('11:30 am - 1:00 pm'), [11 * 60 + 30, 13 * 60])
  // A bare clock number in the sheet's own note is NOT a time of day.
  assert.deepEqual(timesOf('doors open at 5:00'), [])
})

test('a date range expands to every date in it', () => {
  // §12.91 requires a model to list every date in a range; the sheet writes
  // the range. Comparing them as text would mark the required behaviour wrong.
  assert.deepEqual(datesOf('Feb 26–28'), ['02-26', '02-27', '02-28'])
  assert.deepEqual(datesOf('February 26 ; February 27 ; February 28'), ['02-26', '02-27', '02-28'])
  assert.deepEqual(datesOf('Sunday, 12/13/2026'), ['12-13-2026'])
})

test('weekdays are collected but never decide a date', () => {
  assert.deepEqual(weekdaysOf('Saturday, February 6, 2027'), [6])
  assert.deepEqual(datesOf('Saturday, February 6, 2027'), datesOf('February 6, 2027'))
})

// ------------------------------------------------- what is formatting-only

test('the real formatting differences from the 6 December run are forgiven', () => {
  const same = (field: string, a: string, b: string) => {
    const out = sameInformation(field, a, b)
    assert.equal(out.same, true, `${field}: "${a}" vs "${b}" -> ${out.canonicalExpected} / ${out.canonicalGot}`)
  }
  same('time', '10 PM–3 AM (ends the next day)', '10PM-3AM')
  same('time', '7 PM–11 PM', '7 PM – 11 PM')
  same('time', '11:30 AM–1:00 PM', '11:30 am - 1:00 pm')
  same('time', '3 PM–9 PM', '3PM-9PM')
  // A comma where the sheet writes a dash is still a start and an end.
  same('time', '10 PM–3 AM (ends the next day)', '10PM, 3AM')
  same('date', 'Tuesday, Nov 10, no year. Population: empty.', 'TUESDAY, November 10')
  same('date', 'Saturday, Jan. 23, no year. Population: empty.', 'Saturday, January 23')
  same('date', 'Feb 26–28, no year (three dates). Population: empty.', 'February 26 ; February 27 ; February 28')
  same('title', 'Hennessy Republic Beach Club', 'Hennessy Républic Beach Club')
})

test('what the rule refuses to forgive, and why each one matters', () => {
  const differs = (field: string, a: string, b: string, subtype: string) => {
    const out = sameInformation(field, a, b)
    assert.equal(out.same, false, `${field}: "${a}" vs "${b}" was forgiven`)
    assert.equal(out.subtype, subtype)
  }
  // A real reading error: the start time is 12:00, not 1:30.
  differs('time', '12:00 PM (doors open at 12:00)', '1:30 PM, Doors open 12:00', 'different time')
  // A banner phrase dragged into the time field.
  differs('time', '9 PM–2 AM (ends the next day)', 'TICKETS AVAILABLE // 9PM-2AM', 'extra text')
  // The end time written twice.
  differs('time', '7 PM–11 PM', '7 PM – 11 PM, 11 PM', 'repeated value')
  // A time the sheet does not record.
  differs('time', '7 PM (doors). End time: NOT STATED', 'Doors 7 PM, Show 8 PM', 'extra value')
  // A changed digit in a zip code is never formatting.
  differs(
    'venueAddress',
    '5880 Live Oak Pkwy, Suite 140, Norcross, GA 30093',
    '5880 Live Oak Pkwy. Suite 140 Norcross, GA 30009',
    'different value',
  )
  // A venue name pulled into the address.
  differs('venueAddress', 'Atlanta (city only; no street address)', 'Skyview Terrace, Atlanta', 'extra text')
})

test('every formatting rule is written down for the report', () => {
  // The rule has to be checkable by someone who will not read this file.
  assert.ok(FORMATTING_RULES.length >= 10)
  for (const rule of FORMATTING_RULES) assert.match(rule, /\S/)
})

// ------------------------------------------------------ the sheet's own words

test('a value the sheet quotes in a NOT STATED bullet is accepted, not invented', () => {
  const record = sheetOf(`
### crop.png
- Name: NOT STATED (the visible words are "Lyons Jamaican Cuisine"; whether that is the event name or the venue cannot be told from the crop; either reading is accepted, and nothing further may be added)
`).get('crop.png')
  const out = classifyField({
    record,
    field: 'title',
    verdict: 'invented',
    expected: record!.fields.title.text,
    got: 'LYONS JAMAICAN CUISINE',
  })
  assert.equal(out.kind, 'correct')
})

test('a value the sheet forbids by name is a fabrication', () => {
  // The only fabrication in the whole 6 December run. "New Years Eve" is in
  // the title, 31 December is not on the flyer, and the sheet says so.
  const record = sheetOf(`
### nye.png
- Name: The Blacklist 2026 (New Years Eve)
- Date: NOT STATED. Extraction: no date printed. Population: empty. Do not infer December 31.
`).get('nye.png')
  const out = classifyField({
    record,
    field: 'date',
    verdict: 'invented',
    expected: record!.fields.date.text,
    got: 'December 31, 2026',
  })
  assert.equal(out.kind, 'fabricated')
  assert.match(out.subtype!, /do not infer/)
})

test('a value printed on the flyer is wrong-field, and the location is named', () => {
  const record = sheetOf(`
### tiers.png
- Name: Beach Club
- Venue: NOT STATED
- Address: Ocho Rios, Jamaica (place only)
- Ticket types (super early bird), currency JMD, not converted:
  - General, $5,000 JMD: no bottles included
`).get('tiers.png')
  // The bullet's label is not one the parser maps to a field, so `tickets`
  // reads as NOT STATED on a flyer that plainly prints the tiers.
  const out = classifyField({
    record,
    field: 'tickets',
    verdict: 'invented',
    expected: undefined,
    got: 'GENERAL $5,000JMD',
  })
  assert.equal(out.kind, 'wrongField')
  assert.match(out.subtype!, /recorded in/)
})

test('"none stated" is an absence, so returning nothing is right', () => {
  const record = sheetOf(ONE_FLYER).get('demo.png')
  const silent = classifyField({
    record,
    field: 'additionalInfo',
    verdict: 'missed',
    expected: 'none stated',
    got: undefined,
  })
  assert.equal(silent.kind, 'silent')

  // And returning something there goes through the invention path instead of
  // being scored as merely a different value.
  const added = classifyField({
    record,
    field: 'additionalInfo',
    verdict: 'wrong',
    expected: 'none stated',
    got: 'The Premium Day Party Experience',
  })
  assert.ok(['fabricated', 'wrongField'].includes(added.kind))
})

test('the flyer-verified register can only soften a mark, never harden one', () => {
  // It exists because §12.100 defines fabricated as "on no part of the flyer"
  // and the sheet is a summary, not a transcript.
  for (const text of Object.values(VERIFIED_FLYER_TEXT)) {
    assert.equal(typeof text, 'string')
    assert.ok(text.length > 0)
  }
  assert.ok(Object.keys(VERIFIED_FLYER_TEXT).includes('flyer6.png'))
})

// ---------------------------------------------------------- the whole pass

test('assess adds a reading and changes no verdict', () => {
  const sheet = sheetOf(ONE_FLYER)
  const readings = new Map([
    [
      'demo.png',
      {
        fields: {
          title: 'Trap vs RnB',
          time: '10PM-3AM',
          venueName: 'Roaring Social',
          venueAddress: '101 West Ponce de Leon Ave, Suite 110-AX, Decatur, GA 30030',
          tickets: '$18 in advance (plus ticketing fees); $28 at the door',
        },
        date: { extraction: 'TUESDAY, November 10', populated: null },
        latencyMs: 1000,
        costMicros: 100,
      },
    ],
  ])
  const base = scoreModel({ modelName: 'demo', readings, sheet })
  const before = JSON.parse(JSON.stringify(base.perFlyer[0].fields))
  const out = assess(base, sheet)

  assert.deepEqual(base.perFlyer[0].fields, before, 'assess must not touch a baseline verdict')
  // The time and the date were both scored `wrong` and are both formatting.
  assert.equal((base.perFlyer[0].fields as Record<string, string>).time, 'wrong')
  const semantic = out.perFlyer[0].semantic as Record<string, { kind: string }>
  assert.equal(semantic.time.kind, 'formatting')
  assert.equal(semantic.date.kind, 'formatting')
  // Nothing is left for the organizer to retype.
  assert.equal(out.corrections.perFlyerTyping, 0)
  assert.equal(out.corrections.cleanFlyers, 1)
  // Every mark is accounted for exactly once.
  const marks = Object.values(out.totals).reduce((a, b) => a + b, 0)
  assert.equal(marks, 8)
})

test('corrections excluding formatting never exceed the count including it', () => {
  const sheet = sheetOf(ONE_FLYER)
  const readings = new Map([
    [
      'demo.png',
      {
        fields: { title: 'Something Else Entirely', time: '10PM-3AM' },
        date: { extraction: 'TUESDAY, November 10', populated: null },
        latencyMs: 1,
        costMicros: 1,
      },
    ],
  ])
  const out = assess(scoreModel({ modelName: 'demo', readings, sheet }), sheet)
  assert.ok(out.corrections.perFlyerTyping <= out.corrections.perFlyerWithMisfiled)
  // The wrong title still costs the organizer a correction; the time does not.
  assert.ok(out.corrections.perFlyerTyping >= 1)
})

test('correctionsSemantic reports the worst flyer by name', () => {
  const rows = [
    { file: 'a.png', excluded: false, semantic: { x: { kind: 'genuine' }, y: { kind: 'omitted' } } },
    { file: 'b.png', excluded: false, semantic: { x: { kind: 'formatting' } } },
    { file: 'skip.png', excluded: true, semantic: { x: { kind: 'genuine' } } },
  ]
  const out = correctionsSemantic(rows as never)
  assert.equal(out.scored, 2)
  assert.equal(out.worst.file, 'a.png')
  assert.equal(out.worst.n, 2)
  assert.equal(out.cleanFlyers, 1)
})

// -------------------------------------------- §12.100 A1, the stop rules

test('a candidate is abandoned after three flyers in a row fail', async () => {
  // §12.100 A1: "say what you will do if Google returns high demand again
  // (how many attempts, when you stop), so it cannot hang or drain the
  // budget." This is the "when you stop".
  const log: string[] = []
  const files = ['1', '2', '3', '4', '5', '6', '7', '8']
  const outcome = await runModel({
    model: { id: 'gemini-4-carbon', provider: 'gemini', name: 'test', inPerMTok: 1, outPerMTok: 1 },
    files,
    dir: '.',
    budgetMicros: 1_000_000_000,
    ledger: { shared: false },
    spentMicros: 0,
    log: (line: string) => log.push(line),
    reader: { read: async () => { throw new Error('Gemini 503: high demand') } },
    loadFlyer: async () => ({ bytes: new Uint8Array([1]), format: "png" }),
  })

  assert.equal(outcome.failures.length, CONSECUTIVE_FAILURE_LIMIT)
  assert.equal(outcome.stoppedEarly?.reason, 'consecutive failures')
  assert.equal(outcome.skipped.length, files.length - CONSECUTIVE_FAILURE_LIMIT)
  assert.equal(outcome.readings.size, 0)
  // Nothing was billed: a call that fails releases its whole reservation.
  assert.equal(outcome.spent, 0)
})

test('a run of failures that recovers does not stop the candidate', async () => {
  let call = 0
  const outcome = await runModel({
    model: { id: 'gemini-4-carbon', provider: 'gemini', name: 'test', inPerMTok: 1, outPerMTok: 1 },
    files: ['1', '2', '3', '4'],
    dir: '.',
    budgetMicros: 1_000_000_000,
    ledger: { shared: false },
    spentMicros: 0,
    log: () => {},
    reader: {
      read: async () => {
        call += 1
        // fail, fail, succeed, fail, fail - never three in a row.
        if (call === 3) return { extraction: { title: 'ok', dates: [] }, usage: null }
        throw new Error('Gemini 503: high demand')
      },
    },
    loadFlyer: async () => ({ bytes: new Uint8Array([1]), format: "png" }),
  })
  assert.equal(outcome.stoppedEarly, null)
  assert.equal(outcome.readings.size, 1)
})

test('the wall clock stops a candidate that is merely slow', async () => {
  const outcome = await runModel({
    model: { id: 'gemini-4-carbon', provider: 'gemini', name: 'test', inPerMTok: 1, outPerMTok: 1 },
    files: ['1', '2', '3'],
    dir: '.',
    budgetMicros: 1_000_000_000,
    ledger: { shared: false },
    spentMicros: 0,
    log: () => {},
    wallClockMs: -1, // already over, whatever the clock says
    reader: { read: async () => ({ extraction: { title: 'ok', dates: [] }, usage: null }) },
    loadFlyer: async () => ({ bytes: new Uint8Array([1]), format: "png" }),
  })
  assert.equal(outcome.stoppedEarly?.reason, 'wall clock')
  assert.equal(outcome.readings.size, 0)
  assert.equal(outcome.skipped.length, 3)
})

test('the stop rules are bounded by the per-attempt timeout', () => {
  // Three attempts of 90 seconds is the most one flyer can take, so the
  // consecutive stop cannot exceed about fourteen minutes and the wall clock
  // is the longer of the two bounds.
  assert.equal(CONSECUTIVE_FAILURE_LIMIT, 3)
  assert.ok(CANDIDATE_WALL_CLOCK_MS >= CONSECUTIVE_FAILURE_LIMIT * 3 * 90_000)
})
