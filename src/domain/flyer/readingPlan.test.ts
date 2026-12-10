import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyDoors, comingYear, planEditorValues, populateDate, to24Hour, todayIn, weekdayIndex } from './readingPlan'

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

test('a date with no year is captured as its coming occurrence (§12.130)', () => {
  // Replaces the no-year rule of 12.75 item 7 / 12.79. Tuesday Nov 10 is 2026.
  const r = populateDate([{ month: 11, day: 10, weekday: 'Tuesday' }], '2026-06-01')
  assert.deepEqual(r, {
    populate: true,
    date: { month: 11, day: 10, weekday: 'Tuesday', year: 2026 },
    yearWorkedOut: true,
  })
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

test('a holiday name does not become a date, but its printed time is kept (§12.130)', () => {
  const { values, date } = planEditorValues({
    title: 'The Blacklist 2026 (New Years Eve)',
    dates: [],
    times: [{ text: '9 PM', label: null }],
  })
  assert.equal(date.populate, false)
  assert.equal(values.startsAt, 'T21:00', 'a time with no day - never a date')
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
  // §12.129 item 1, §12.136: the flyer's extra text goes to the Description.
  assert.equal(values.description, 'grown & sexy vibes\nShow starts at 9:00 PM.')
  assert.equal(Object.hasOwn(values, 'additionalInfo'), false, 'a reading never writes Additional Info')
})

test('the preserved time line goes after what the flyer said, in order', () => {
  const { values } = planEditorValues({
    dates: [{ month: 7, day: 26, year: 2026 }],
    times: [{ text: '8:00 PM', label: 'Doors' }, { text: '10:00 PM', label: 'Music' }],
    additionalInfo: ['first', 'second'],
  })
  assert.equal(values.description, 'first\nsecond\nMusic starts at 10:00 PM.')
  assert.equal(values.additionalInfo, undefined)
})

test('a time is kept when the date stays empty (§12.130)', () => {
  // Two dates leave Date empty (12.75 item 8); the printed times still reach
  // Starts and Ends.
  const { values, date } = planEditorValues({
    dates: [{ month: 2, day: 6, year: 2027 }, { month: 2, day: 7, year: 2027 }],
    times: [{ text: '7:00 PM - 9:00 PM', label: null }],
  })
  assert.equal(date.populate, false)
  assert.equal(values.startsAt, 'T19:00')
  assert.equal(values.endsAt, 'T21:00')
})

test('a time is kept when a printed weekday contradicts the date (§12.130)', () => {
  // Dec 11 is a Friday in 2026 and a Saturday in 2027 - never a Monday nearby.
  const { values, date } = planEditorValues(
    {
      dates: [{ month: 12, day: 11, weekday: 'Monday' }],
      times: [{ text: '7:00 PM', label: null }],
      endTime: { text: '9:00 PM', label: null },
    },
    { today: '2026-12-09' },
  )
  assert.deepEqual(date, { populate: false, reason: 'WEEKDAY_MISMATCH' })
  assert.equal(values.startsAt, 'T19:00')
  assert.equal(values.endsAt, 'T21:00')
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

// --- §12.130: a date printed with no year -----------------------------------

test('DRAWBAR (§12.130): "FRIDAY, DEC 11TH", "7:00 PM – 9:00 PM", uploaded Dec 9 2026', () => {
  // The reading exactly as the model returned it for Daaliyah's flyer.
  const { values, date } = planEditorValues(
    {
      title: 'HAMPTON YOUNG ALUMNI & FRIENDS SLEIGH SWEATER PARTY',
      dates: [{ month: 12, day: 11, weekday: 'FRIDAY' }],
      times: [{ text: '7:00 PM - 9:00 PM', label: null }],
      endTime: { text: '9:00 PM', label: null },
      venueName: 'DRAWBAR (AT THE BELLYARD HOTEL, ATLANTA)',
      city: 'ATLANTA',
    },
    { today: '2026-12-09' },
  )
  assert.equal(date.populate, true)
  assert.equal(values.startsAt, '2026-12-11T19:00', 'Friday, December 11, 2026 at 7:00 PM')
  assert.equal(values.endsAt, '2026-12-11T21:00', '9:00 PM')
})

test('the coming occurrence: today counts, yesterday is next year - never the past', () => {
  assert.equal(comingYear({ month: 12, day: 11 }, '2026-12-11'), 2026)
  assert.equal(comingYear({ month: 12, day: 11 }, '2026-12-12'), 2027)
  assert.equal(comingYear({ month: 1, day: 5 }, '2026-12-09'), 2027)
  assert.equal(comingYear({ month: 12, day: 31 }, '2026-01-01'), 2026)
})

test('a printed weekday picks the coming occurrence it matches', () => {
  // Dec 10 2026 is a Thursday; Dec 10 2027 is a Friday.
  assert.equal(comingYear({ month: 12, day: 10, weekday: 'Friday' }, '2026-12-09'), 2027)
  assert.equal(comingYear({ month: 12, day: 10, weekday: 'Thursday' }, '2026-12-09'), 2026)
  // Uploaded the day after a Friday Dec 11: 2027's Dec 11 is a Saturday,
  // 2028's a Monday - no match, so no date rather than a wrong one.
  assert.equal(comingYear({ month: 12, day: 11, weekday: 'Friday' }, '2026-12-12'), null)
})

test('an unreadable weekday is ignored, not treated as a mismatch', () => {
  assert.equal(comingYear({ month: 12, day: 11, weekday: 'Funday' }, '2026-12-09'), 2026)
})

test('February 29 goes to the next year that has one', () => {
  assert.equal(comingYear({ month: 2, day: 29 }, '2026-12-09'), 2028)
})

test('weekdays are read in full, abbreviated, or in capitals', () => {
  assert.equal(weekdayIndex('FRIDAY'), 5)
  assert.equal(weekdayIndex('Fri.'), 5)
  assert.equal(weekdayIndex('Thurs'), 4)
  assert.equal(weekdayIndex('Tues'), 2)
  assert.equal(weekdayIndex('Fr'), null)
  assert.equal(weekdayIndex('Funday'), null)
  assert.equal(weekdayIndex(undefined), null)
})

test('the upload day is taken in the event zone', () => {
  // 10 PM in Atlanta on Dec 9 is already Dec 10 in UTC.
  const now = new Date('2026-12-10T03:00:00Z')
  assert.equal(todayIn('America/New_York', now), '2026-12-09')
  assert.equal(todayIn(null, now), '2026-12-10')
  assert.equal(todayIn('Not/AZone', now), '2026-12-10')
})

test('a printed year is used as printed, even if it is in the past', () => {
  const r = populateDate([{ month: 3, day: 1, year: 2025 }], '2026-12-09')
  assert.deepEqual(r, { populate: true, date: { month: 3, day: 1, year: 2025 } })
})

// §12.138, §12.144: the Bar Fest flyer's 24 participating venues came back as
// the venue name - 362 characters, over the 200 a save allows.
test('a value too long for its field leaves the field empty and goes to the Description', () => {
  const venues = Array.from({ length: 24 }, (_, i) => `PARTICIPATING VENUE ${i + 1}`).join(' • ').padEnd(400, 'X').slice(0, 362)
  const { values } = planEditorValues({
    title: 'WEST VILLAGE Winter Bar Fest',
    dates: [{ month: 12, day: 12, year: 2026 }],
    times: [{ text: '12:00 PM', label: null }],
    venueName: venues,
    additionalInfo: ['EACH TICKET INCLUDES ENTRY TO ALL BARS', 'TICKETS ON SALE AT MADCITYBARFEST.COM'],
  })
  assert.equal(values.title, 'WEST VILLAGE Winter Bar Fest')
  assert.equal(Object.hasOwn(values, 'venueName'), false, 'the over-long venue is not put in Venue name')
  assert.equal(values.description, `EACH TICKET INCLUDES ENTRY TO ALL BARS\nTICKETS ON SALE AT MADCITYBARFEST.COM\n\n${venues}`)
})

test('the limits are the save\'s own: a value exactly at the limit stays; title and address too', () => {
  const at200 = 'V'.repeat(200)
  assert.equal(planEditorValues({ dates: [], times: [], venueName: at200 }).values.venueName, at200)
  const { values } = planEditorValues({ dates: [], times: [], title: 'T'.repeat(141), venueAddress: 'A'.repeat(301) })
  assert.equal(values.title, undefined)
  assert.equal(values.venueAddress, undefined)
  assert.equal(values.description, `${'T'.repeat(141)}\n\n${'A'.repeat(301)}`)
})
