import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyFlyerValue, splitWallClock } from './flyerToEditor'
import type { EditorFields } from './editorFields'

/** Merged flyer values into the editor's fields - M1a slice D1. */

function blank(): EditorFields {
  return {
    title: '',
    date: '',
    start: '',
    end: '',
    timezone: 'America/New_York',
    timezoneSource: 'AUTO',
    venueName: '',
    venueAddress: '',
    description: '',
    additionalInfo: '',
    capacity: '',
    titleFont: 'CLEAN',
    pageTheme: 'DAALI_BLUE',
    pageCustomColor: '',
    sectionsOn: false,
    sections: [],
    vipPackages: [],
    ticketsOn: false,
    ticketsFree: false,
  ticketTypes: [], pageLook: null, directionsOn: true, guestChangesAllowed: true,
  }
}

test('a wall-clock start fills the date and the time', () => {
  const f = blank()
  applyFlyerValue(f, 'startsAt', '2026-12-12T14:00')
  assert.equal(f.date, '2026-12-12')
  assert.equal(f.start, '14:00')
})

test('a date with no time fills the date and leaves the time empty', () => {
  const f = blank()
  applyFlyerValue(f, 'startsAt', '2026-09-07T00:00')
  assert.equal(f.date, '2026-09-07')
  assert.equal(f.start, '00:00')

  const g = blank()
  applyFlyerValue(g, 'startsAt', '2026-09-07')
  assert.equal(g.date, '2026-09-07')
  assert.equal(g.start, '')
})

test('CLEARING A DATE CLEARS THE TIME WITH IT', () => {
  // A start time with no date has nothing to attach to, and leaving one would
  // show a time for an event with no day.
  const f = blank()
  f.date = '2026-12-12'
  f.start = '14:00'
  applyFlyerValue(f, 'startsAt', null)
  assert.equal(f.date, '')
  assert.equal(f.start, '')
})

test('an end value sets the time only, never a second date', () => {
  const f = blank()
  f.date = '2026-12-12'
  applyFlyerValue(f, 'endsAt', '2026-12-13T02:00')
  assert.equal(f.end, '02:00')
  assert.equal(f.date, '2026-12-12', 'the one date the editor has is untouched')
})

test('the plain text fields map across, and clear to empty', () => {
  const f = blank()
  applyFlyerValue(f, 'title', 'Skyline')
  applyFlyerValue(f, 'venueName', 'Essence')
  applyFlyerValue(f, 'venueAddress', '5439 Riverdale Rd')
  applyFlyerValue(f, 'additionalInfo', 'Also advertised: 6:30 PM.')
  assert.equal(f.title, 'Skyline')
  assert.equal(f.venueName, 'Essence')
  assert.equal(f.venueAddress, '5439 Riverdale Rd')
  assert.equal(f.additionalInfo, 'Also advertised: 6:30 PM.')

  applyFlyerValue(f, 'venueName', null)
  assert.equal(f.venueName, '', 'a cleared field is empty, not null')
})

test('an unknown field name writes nothing anywhere', () => {
  // The plan arrives through the address bar, so a name this does not know
  // must do nothing rather than land somewhere.
  const f = blank()
  const before = JSON.stringify(f)
  applyFlyerValue(f, 'organizerUserId', 'someone-else')
  applyFlyerValue(f, 'pageTheme', 'CUSTOM')
  applyFlyerValue(f, '__proto__', 'x')
  assert.equal(JSON.stringify(f), before)
})

test('an unparseable date value is ignored rather than half-applied', () => {
  const f = blank()
  f.date = '2026-12-12'
  f.start = '14:00'
  applyFlyerValue(f, 'startsAt', 'next Saturday')
  assert.equal(f.date, '2026-12-12')
  assert.equal(f.start, '14:00')
})

test('wall clock is split as text, never parsed as an instant', () => {
  // Parsing with new Date() would read this as UTC and move the time, which is
  // the mistake zoned-time.ts exists to prevent elsewhere.
  assert.deepEqual(splitWallClock('2026-12-12T14:00'), { date: '2026-12-12', time: '14:00' })
  assert.deepEqual(splitWallClock('2026-12-12 14:00'), { date: '2026-12-12', time: '14:00' })
  assert.deepEqual(splitWallClock('2026-12-12'), { date: '2026-12-12', time: '' })
  assert.equal(splitWallClock('12/12/2026'), null)
  assert.equal(splitWallClock(''), null)
})

test('a reading\'s extra text fills the Description, not Additional Info (§12.136)', () => {
  const f = blank()
  applyFlyerValue(f, 'description', 'Grab your festive sweater and let\'s celebrate!\nRSVP info to follow')
  assert.equal(f.description, 'Grab your festive sweater and let\'s celebrate!\nRSVP info to follow')
  assert.equal(f.additionalInfo, '', 'Additional Info is left for the host')
})
