import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatReadDate, formatReadTime, summariseFound } from './flyerSummary'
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
