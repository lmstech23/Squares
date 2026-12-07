import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyDoors, planEditorValues, populateDate, to24Hour } from './readingPlan'

/**
 * Dates and times - M1a slice D1 (12.75, 12.79, 12.81).
 *
 * Two layers, scored separately (12.81): extraction is what the flyer prints,
 * population is what reaches the date field. Several tests below assert that a
 * correct extraction populates NOTHING, which 12.81 requires to count as
 * correct on both layers.
 */

// --- the date field ---------------------------------------------------------

test('one complete date populates the field', () => {
  const r = populateDate([{ month: 9, day: 7, year: 2026 }])
  assert.deepEqual(r, { populate: true, date: { month: 9, day: 7, year: 2026 } })
})

test('a date with no year leaves the field empty and invents nothing', () => {
  // flyer2/flyer3: "Tuesday, Nov 10", no year. 12.75 item 7.
  const r = populateDate([{ month: 11, day: 10, weekday: 'Tuesday' }])
  assert.equal(r.populate, false)
  assert.equal(r.populate === false && r.reason, 'NO_YEAR')
})

test('a weekday is never used to deduce a year', () => {
  // The temptation: only one nearby year puts Nov 10 on a Tuesday. 12.75 says
  // never. The weekday is carried for the record and changes nothing.
  const withWeekday = populateDate([{ month: 11, day: 10, weekday: 'Tuesday' }])
  const without = populateDate([{ month: 11, day: 10 }])
  assert.deepEqual(withWeekday, without)
})

test('more than one date leaves the field empty; nothing is auto-selected', () => {
  // flyer1: February 6-7, 2027. 12.75 item 8 - the organizer chooses.
  const r = populateDate([
    { month: 2, day: 6, year: 2027 },
    { month: 2, day: 7, year: 2027 },
  ])
  assert.equal(r.populate, false)
  assert.equal(r.populate === false && r.reason, 'MULTIPLE_DATES')
})

test('the first of several dates is NOT taken, which reverses the earlier plan', () => {
  const r = populateDate([
    { month: 2, day: 6, year: 2027 },
    { month: 2, day: 7, year: 2027 },
  ])
  assert.notEqual(r.populate, true)
})

test('no date at all leaves the field empty', () => {
  // flyer4: "New Years Eve" with no date printed. 12.81 clarification 1 -
  // do not infer December 31.
  assert.equal(populateDate([]).populate, false)
  assert.equal(populateDate(undefined).populate, false)
})

test('a holiday name does not become a date', () => {
  const { values, date } = planEditorValues({
    title: 'The Blacklist 2026 (New Years Eve)',
    dates: [],
    times: [{ text: '9 PM', label: null }],
  })
  assert.equal(values.startsAt, undefined)
  assert.equal(date.populate, false)
})

// --- doors (12.75 item 3, extended by 12.81) --------------------------------

test('doors and show: doors is the start, show is preserved', () => {
  const r = applyDoors([
    { text: '8:00 PM', label: 'Doors' },
    { text: '9:00 PM', label: 'Show' },
  ])
  assert.equal(r.startTime?.text, '8:00 PM')
  assert.deepEqual(r.preserved, ['Show starts at 9:00 PM.'])
})

test('the approved sentence is exactly the approved sentence', () => {
  // 12.78 approved: "Show starts at 9:00 PM."
  const r = applyDoors([
    { text: '8:00 PM', label: 'doors' },
    { text: '9:00 PM', label: 'show' },
  ])
  assert.equal(r.preserved[0], 'Show starts at 9:00 PM.')
})

test('the flyer’s own label is kept when it is not "show"', () => {
  const r = applyDoors([
    { text: '8:00 PM', label: 'Doors' },
    { text: '9:00 PM', label: 'Music' },
  ])
  assert.equal(r.preserved[0], 'Music starts at 9:00 PM.')
})

test('a doors time beside an UNLABELLED time still makes doors the start', () => {
  // 12.81 extended the rule to this case - flyer9's 6:30 PM.
  const r = applyDoors([
    { text: '6:00 PM', label: 'Doors' },
    { text: '6:30 PM', label: null },
  ])
  assert.equal(r.startTime?.text, '6:00 PM')
  assert.equal(r.preserved.length, 1)
})

test('the word "Show" is never invented for an unlabelled time', () => {
  // 12.81, and answer sheet rule 5. This is the assertion that stops the
  // pending wording being quietly replaced by "Show starts at ...".
  const r = applyDoors([
    { text: '6:00 PM', label: 'Doors' },
    { text: '6:30 PM', label: null },
  ])
  assert.ok(!/show/i.test(r.preserved[0]), r.preserved[0])
  assert.ok(r.preserved[0].includes('6:30 PM'))
})

test('the unlabelled line is the approved sentence (12.82)', () => {
  const r = applyDoors([
    { text: '6:00 PM', label: 'Doors' },
    { text: '6:30 PM', label: null },
  ])
  assert.equal(r.preserved[0], 'Also advertised: 6:30 PM.')
})

test('with no doors time, the first time is the start and nothing is preserved', () => {
  // Two bare times are not a doors/show pair, and Daali does not guess.
  const r = applyDoors([
    { text: '10:00 PM', label: null },
    { text: '3:00 AM', label: null },
  ])
  assert.equal(r.startTime?.text, '10:00 PM')
  assert.deepEqual(r.preserved, [])
})

test('a single labelled show time with no doors is simply the start', () => {
  const r = applyDoors([{ text: '9:00 PM', label: 'Show' }])
  assert.equal(r.startTime?.text, '9:00 PM')
  assert.deepEqual(r.preserved, [])
})

test('no time at all', () => {
  assert.deepEqual(applyDoors(undefined), { startTime: null, preserved: [] })
  assert.deepEqual(applyDoors([]), { startTime: null, preserved: [] })
})

// --- putting a reading together ---------------------------------------------

test('a complete reading fills the editor', () => {
  const { values } = planEditorValues({
    title: 'All White Rooftop Pool Party',
    dates: [{ month: 9, day: 7, year: 2026 }],
    times: [{ text: '8:00 PM', label: 'Doors' }, { text: '9:00 PM', label: 'Show' }],
    venueName: 'Moxy Hotels, Atlanta Midtown',
    venueAddress: '48 13th St. NE, Atlanta, Georgia',
    additionalInfo: ['grown & sexy vibes'],
  })
  assert.equal(values.title, 'All White Rooftop Pool Party')
  assert.equal(values.startsAt, '2026-09-07T20:00')
  assert.equal(values.venueName, 'Moxy Hotels, Atlanta Midtown')
  assert.equal(values.additionalInfo, 'grown & sexy vibes\nShow starts at 9:00 PM.')
})

test('the preserved time line goes after what the flyer said, in order', () => {
  const { values } = planEditorValues({
    dates: [{ month: 7, day: 26, year: 2026 }],
    times: [{ text: '8:00 PM', label: 'Doors' }, { text: '10:00 PM', label: 'Music' }],
    additionalInfo: ['first', 'second'],
  })
  assert.equal(values.additionalInfo, 'first\nsecond\nMusic starts at 10:00 PM.')
})

test('a time with no usable date writes no start at all', () => {
  // startsAt is one column: a time with nothing to attach to is not written.
  const { values } = planEditorValues({
    dates: [{ month: 5, day: 23 }],
    times: [{ text: '10:00 PM', label: null }],
  })
  assert.equal(values.startsAt, undefined)
})

test('a date with no printed time is still written - as the DATE ALONE, never midnight', () => {
  // flyer1 and flyer5 print no time. The absence of a time is not a reason to
  // drop a date the flyer did print (§12.106), and it is not midnight either
  // (§12.105 item 6): the date is kept and Starts stays blank.
  const { values } = planEditorValues({ dates: [{ month: 9, day: 7, year: 2026 }] })
  assert.equal(values.startsAt, '2026-09-07')
  assert.equal(values.endsAt, undefined)
})

// --- clock ------------------------------------------------------------------

test('twelve-hour times convert correctly, midnight and noon included', () => {
  assert.equal(to24Hour('9:00 PM'), '21:00')
  assert.equal(to24Hour('9 PM'), '21:00')
  assert.equal(to24Hour('12:00 AM'), '00:00')
  assert.equal(to24Hour('12:00 PM'), '12:00')
  assert.equal(to24Hour('12:30 AM'), '00:30')
  assert.equal(to24Hour('1:05 am'), '01:05')
  assert.equal(to24Hour('11:59 p.m.'), '23:59')
})

test('an unparseable time is NO time - never midnight (§12.105 item 6)', () => {
  assert.equal(to24Hour('late'), null)
  assert.equal(to24Hour('25:00 PM'), null)
  assert.equal(to24Hour(''), null)
  assert.equal(to24Hour('13 PM'), null)
  assert.equal(to24Hour('11 AM – 3 PM'), null, 'a range is not one clock time')
})
