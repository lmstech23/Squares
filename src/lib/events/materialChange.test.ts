import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changeLines, isMaterialChange, materialSnapshot, snapshotsFrom } from './materialChange.ts'

// T1 (acceptance tests C6, C7): what counts as a material change, and how the
// change email says it.

const base = materialSnapshot({
  startsAt: new Date('2026-12-20T00:00:00Z'), // 7:00 PM ET, Saturday Dec 19
  endsAt: new Date('2026-12-20T04:00:00Z'),
  timezone: 'America/New_York',
  venueName: 'The Loft at Castleberry Hill',
  venueAddress: '310 Peters St SW, Atlanta, GA',
})

test('date, time, zone, venue and address are material; nothing else is in the snapshot at all', () => {
  assert.equal(isMaterialChange(base, { ...base }), false)
  assert.equal(isMaterialChange(base, { ...base, startsAt: '2026-12-20T01:00:00.000Z' }), true)
  assert.equal(isMaterialChange(base, { ...base, endsAt: null }), true)
  assert.equal(isMaterialChange(base, { ...base, timezone: 'America/Chicago' }), true)
  assert.equal(isMaterialChange(base, { ...base, venueName: 'Monday Night Garage' }), true)
  assert.equal(isMaterialChange(base, { ...base, venueAddress: '933 Lee St SW, Atlanta, GA' }), true)
  assert.deepEqual(Object.keys(base).sort(), ['endsAt', 'startsAt', 'timezone', 'venueAddress', 'venueName'])
})

test('blank and spaces are the same as no value', () => {
  const a = materialSnapshot({ startsAt: new Date(base.startsAt), endsAt: null, timezone: base.timezone, venueName: '  ', venueAddress: null })
  const b = materialSnapshot({ startsAt: new Date(base.startsAt), endsAt: null, timezone: base.timezone, venueName: null, venueAddress: '' })
  assert.equal(isMaterialChange(a, b), false)
})

test('the email lines: "Date and time" and "Place", in the event\'s own zone', () => {
  const after = { ...base, startsAt: '2026-12-20T01:00:00.000Z', endsAt: '2026-12-20T05:00:00.000Z', venueName: 'Monday Night Garage', venueAddress: '933 Lee St SW, Atlanta, GA' }
  const lines = changeLines(base, after)
  assert.deepEqual(lines.map((l) => l.label), ['Date and time', 'Place'])
  assert.match(lines[0].was, /Saturday, December 19, 2026 · 7:00 PM – 11:00 PM/)
  assert.match(lines[0].now, /8:00 PM – Sun, Dec 20, 12:00 AM ET/, 'past midnight reads as the next day')
  assert.equal(lines[1].was, 'The Loft at Castleberry Hill, 310 Peters St SW, Atlanta, GA')
  assert.equal(lines[1].now, 'Monday Night Garage, 933 Lee St SW, Atlanta, GA')
  assert.deepEqual(changeLines(base, { ...base, venueName: 'X' }).map((l) => l.label), ['Place'])
})

test('a stored payload is read back, and a broken one is refused', () => {
  assert.deepEqual(snapshotsFrom({ before: base, after: base }), { before: base, after: base })
  assert.equal(snapshotsFrom({ before: base }), null)
  assert.equal(snapshotsFrom(null), null)
})
