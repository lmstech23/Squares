import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  formatReadDate,
  formatReadTime,
  readingHighlights,
  summariseFound,
  summaryIsEmpty,
} from './flyerSummary'
import { foundLine } from '@/domain/flyer/messages'

/**
 * The "We found …" line - M1a slice D1, corrected by §12.83.
 *
 * The approved design prints THE VALUES, not the field names:
 *
 *     We found Sat, Jan 16, 2027 · 8 PM · The Velvet Room.
 *
 * The build said "Found on this flyer: Event name, Additional info.", which
 * names the boxes rather than what is going into them.
 */

test('the approved example is produced exactly', () => {
  assert.equal(
    summariseFound({ startsAt: '2027-01-16T20:00', venueName: 'The Velvet Room' }),
    'We found Sat, Jan 16, 2027 · 8 PM · The Velvet Room.',
  )
})

test('it names values, never field names', () => {
  const line = summariseFound({ startsAt: '2027-01-16T20:00', venueName: 'The Velvet Room' })
  assert.ok(!/Event name|Venue name|Additional info/i.test(line), line)
})

// --- the date half ----------------------------------------------------------

test('a date is abbreviated as the design prints it', () => {
  assert.equal(formatReadDate('2027-01-16'), 'Sat, Jan 16, 2027')
  assert.equal(formatReadDate('2026-12-12'), 'Sat, Dec 12, 2026')
  assert.equal(formatReadDate('2026-09-07'), 'Mon, Sep 7, 2026', 'no leading zero on the day')
})

test('the weekday is computed from the date as written, not from an instant', () => {
  // Parsing as a local instant can land on the previous day in a western zone,
  // which would print a weekday the flyer never said.
  assert.equal(formatReadDate('2027-01-01'), 'Fri, Jan 1, 2027')
  assert.equal(formatReadDate('2026-12-31'), 'Thu, Dec 31, 2026')
})

test('a malformed date contributes nothing rather than a guess', () => {
  assert.equal(formatReadDate('not a date'), '')
  assert.equal(formatReadDate('2027-1-6'), '')
})

// --- the time half ----------------------------------------------------------

test('a whole hour drops its minutes, as the design does', () => {
  assert.equal(formatReadTime('20:00'), '8 PM')
  assert.equal(formatReadTime('14:00'), '2 PM')
})

test('minutes are kept when there are any', () => {
  assert.equal(formatReadTime('18:30'), '6:30 PM')
  assert.equal(formatReadTime('09:15'), '9:15 AM')
})

test('midnight and noon are right', () => {
  assert.equal(formatReadTime('00:00'), '12 AM')
  assert.equal(formatReadTime('12:00'), '12 PM')
  assert.equal(formatReadTime('00:30'), '12:30 AM')
})

// --- assembling -------------------------------------------------------------

test('the parts are joined in the design’s order and separator', () => {
  assert.equal(
    foundLine({ date: 'Sat, Jan 16, 2027', time: '8 PM', venueName: 'The Velvet Room', title: 'Comedy Night' }),
    'We found Sat, Jan 16, 2027 · 8 PM · The Velvet Room · Comedy Night.',
  )
})

test('absent parts are left out, not printed as blanks', () => {
  assert.equal(summariseFound({ title: 'Skyline' }), 'We found Skyline.')
  assert.equal(
    summariseFound({ startsAt: '2026-12-12T14:00' }),
    'We found Sat, Dec 12, 2026 · 2 PM.',
  )
  assert.equal(
    summariseFound({ venueName: 'Essence', title: 'Reggae Meets Soca' }),
    'We found Essence · Reggae Meets Soca.',
  )
})

test('a date with no time contributes the date alone', () => {
  assert.equal(summariseFound({ startsAt: '2026-09-07' }), 'We found Mon, Sep 7, 2026.')
})

test('a reading that filled nothing says so plainly', () => {
  // "We found" followed by nothing would be worse than saying it outright.
  assert.equal(summariseFound({}), 'Daali found no details it can fill in from this flyer.')
  assert.ok(!summariseFound({}).startsWith('We found'))
})

// --- the ticked reading list (§12.59, required by §12.84) -------------------

test('the board’s three rows, in the board’s order', () => {
  const rows = readingHighlights({
    title: 'Skyline All-White Day Party',
    startsAt: '2026-12-12T14:00',
    endsAt: '2026-12-12T20:00',
    venueName: 'Atlanta, GA',
  })
  assert.deepEqual(rows, [
    { label: 'Event name', value: 'Skyline All-White Day Party' },
    { label: 'Date and time', value: 'Sat, Dec 12, 2026 · 2 to 8 PM' },
    { label: 'Location', value: 'Atlanta, GA' },
  ])
})

test('A DETAIL THAT WAS NOT READ IS NOT LISTED', () => {
  // §12.84. A row with nothing in it would claim Daali found something.
  const rows = readingHighlights({ title: 'Cropped Flyer' })
  assert.deepEqual(rows, [{ label: 'Event name', value: 'Cropped Flyer' }])

  const none = readingHighlights({})
  assert.deepEqual(none, [], 'nothing read means nothing listed')
})

test('an empty string is not a detail', () => {
  assert.deepEqual(readingHighlights({ title: '', venueName: null }), [])
})

test('the end time appears only when the flyer printed one', () => {
  const rows = readingHighlights({ startsAt: '2027-01-16T20:00' })
  assert.deepEqual(rows, [{ label: 'Date and time', value: 'Sat, Jan 16, 2027 · 8 PM' }])
})

test('a shared half-day is written once, as the board does', () => {
  // "2 to 8 PM", not "2 PM to 8 PM".
  const same = readingHighlights({ startsAt: '2026-12-12T14:00', endsAt: '2026-12-12T20:00' })
  assert.equal(same[0].value, 'Sat, Dec 12, 2026 · 2 to 8 PM')

  // Crossing noon keeps both, because "11 to 2 PM" would be ambiguous.
  const crossing = readingHighlights({ startsAt: '2026-12-12T11:00', endsAt: '2026-12-12T14:00' })
  assert.equal(crossing[0].value, 'Sat, Dec 12, 2026 · 11 AM to 2 PM')
})

test('a date with no time is listed as the date alone', () => {
  const rows = readingHighlights({ startsAt: '2026-09-07' })
  assert.deepEqual(rows, [{ label: 'Date and time', value: 'Mon, Sep 7, 2026' }])
})

test('a date that did not reach the field is not listed', () => {
  // A yearless date and a multi-date flyer both leave startsAt unset, so the
  // row simply does not appear - which is the same answer 12.79 gives on
  // screen: nothing is said.
  assert.deepEqual(readingHighlights({ title: 'Network to Net Worth' }), [
    { label: 'Event name', value: 'Network to Net Worth' },
  ])
})

test('the address stands in for the venue when only it was read', () => {
  const rows = readingHighlights({ venueAddress: '5439 Riverdale Rd, Atlanta, GA 30349' })
  assert.deepEqual(rows, [
    { label: 'Location', value: '5439 Riverdale Rd, Atlanta, GA 30349' },
  ])
})

// --- §12.89 item a: the sentence must summarise EVERYTHING it will apply -----

test('ADDITIONAL INFO IS SUMMARISED, not silently dropped', () => {
  // The defect §12.89 names: this plan writes a note, and the box said nothing
  // was found.
  const plan = { additionalInfo: 'Stand-in reading: no date printed. None is inferred.' }
  const line = summariseFound(plan)
  assert.ok(line.startsWith('We found'), line)
  assert.ok(line.includes('Stand-in reading'), line)
  assert.notEqual(line, 'Daali found no details it can fill in from this flyer.')
})

test('an address with no venue name is summarised', () => {
  assert.equal(
    summariseFound({ venueAddress: '1 Peachtree St NE, Atlanta, GA 30303' }),
    'We found 1 Peachtree St NE, Atlanta, GA 30303.',
  )
})

test('a venue and its address read as ONE place, not two', () => {
  assert.equal(
    summariseFound({ venueName: 'The Velvet Room', venueAddress: '12 Main St' }),
    'We found The Velvet Room, 12 Main St.',
  )
})

test('an end time joins the start, exactly as the reading screen prints it', () => {
  assert.equal(
    summariseFound({ startsAt: '2026-12-12T14:00', endsAt: '2026-12-12T20:00' }),
    'We found Sat, Dec 12, 2026 · 2 to 8 PM.',
  )
  assert.equal(
    summariseFound({ startsAt: '2026-12-12T11:00', endsAt: '2026-12-12T14:00' }),
    'We found Sat, Dec 12, 2026 · 11 AM to 2 PM.',
  )
})

test('the box and the reading screen never disagree about the same two times', () => {
  // They share `clockRange`; this is the assertion that keeps it that way.
  const applied = { startsAt: '2026-12-12T14:00', endsAt: '2026-12-12T20:00' }
  const row = readingHighlights(applied).find((r) => r.label === 'Date and time')
  assert.ok(row)
  assert.ok(summariseFound(applied).includes('2 to 8 PM'))
  assert.ok(row.value.includes('2 to 8 PM'))
})

test('a long note is shortened, not printed whole', () => {
  const long =
    'Dress code is all white, no exceptions, and the rooftop closes at midnight sharp'
  const line = summariseFound({ additionalInfo: long })
  assert.ok(line.length < `We found ${long}.`.length, line)
  assert.ok(line.includes('…'), line)
  assert.ok(line.includes('Dress code is all white'), line)
  assert.ok(!line.includes('midnight'), 'the tail is cut, not printed')
})

test('only the first line of a multi-line note is quoted', () => {
  const line = summariseFound({ additionalInfo: 'Doors at 7\n21+\nShow starts at 9:00 PM.' })
  assert.ok(line.includes('Doors at 7'), line)
  assert.ok(!line.includes('21+'), line)
})

test('THE SENTENCE CANNOT SAY NOTHING WAS FOUND WHEN A FIELD WILL BE WRITTEN', () => {
  // The guarantee, field by field, over every field a reading can write. This
  // is the test that would have caught the defect: the old summary looked at
  // four of the six and said "no details" for the other two.
  const samples: Record<string, string> = {
    title: 'Skyline',
    startsAt: '2027-01-16T20:00',
    endsAt: '2027-01-16T23:00',
    venueName: 'The Velvet Room',
    venueAddress: '12 Main St',
    additionalInfo: 'Doors at 7.',
  }
  for (const [field, value] of Object.entries(samples)) {
    const plan = { [field]: value }
    const line = summariseFound(plan)
    assert.equal(summaryIsEmpty(plan), false, `${field} reads as empty`)
    assert.ok(line.startsWith('We found'), `${field}: ${line}`)
    assert.ok(
      !line.includes('found no details'),
      `${field} would be applied, and the box said nothing was found: ${line}`,
    )
  }
})

test('an end time alone, with no date, still counts as something found', () => {
  // `endsAt` without `startsAt` cannot happen through `planEditorValues`, but
  // the sentence must not claim emptiness for a plan that is not empty.
  assert.equal(summaryIsEmpty({ endsAt: '2027-01-16T23:00' }), false)
})

test('the empty sentence survives blank and whitespace-only values', () => {
  assert.ok(summaryIsEmpty({}))
  assert.ok(summaryIsEmpty({ title: '', venueName: null, additionalInfo: undefined }))
  assert.ok(summaryIsEmpty({ title: '   ', additionalInfo: '\n  \n' }))
  assert.equal(summariseFound({ title: '  ' }), 'Daali found no details it can fill in from this flyer.')
})

test('a quoted note that ends in a full stop does not get a second one', () => {
  const line = summariseFound({ additionalInfo: 'Stand-in reading: no date printed. None is inferred.' })
  assert.equal(line, 'We found “Stand-in reading: no date printed. None is inferred.”')
  assert.ok(!line.endsWith('”.'), line)
})

test('a note with no punctuation of its own still ends the sentence', () => {
  assert.equal(summariseFound({ additionalInfo: 'All white attire' }), 'We found “All white attire”.')
})

test('the ordinary sentence still ends in a full stop', () => {
  assert.equal(
    summariseFound({ startsAt: '2027-01-16T20:00', venueName: 'The Velvet Room' }),
    'We found Sat, Jan 16, 2027 · 8 PM · The Velvet Room.',
  )
})
