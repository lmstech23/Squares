import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cutoffText, googleCalendarUrl, icsFor, rsvpLine, seeYouThere } from './rsvpText.ts'

test('the cutoff is the start, in the event\'s own date, time and zone (§12.50 ruling 3)', () => {
  // 7 PM in New York on Dec 19 is midnight UTC on Dec 20.
  assert.equal(cutoffText(new Date('2026-12-20T00:00:00Z'), 'America/New_York'), 'Saturday, December 19, 2026 at 7:00 PM ET')
  assert.equal(cutoffText(new Date('2027-07-04T22:30:00Z'), 'America/Los_Angeles'), 'Sunday, July 4, 2027 at 3:30 PM PT')
})

test('approved lines', () => {
  assert.equal(rsvpLine(2), 'RSVP × 2 · Free')
  assert.equal(seeYouThere('Jordan Williams'), 'See you there, Jordan.')
  assert.equal(seeYouThere(''), 'See you there.')
})

test('the calendar file: UTC times, escaped text, CRLF, folded lines', () => {
  const ics = icsFor({
    id: 'ev1', title: 'Ugly Sweater Party; bring, a friend', startsAt: new Date('2026-12-20T00:00:00Z'),
    endsAt: new Date('2026-12-20T04:00:00Z'), where: 'The Loft, Atlanta', url: 'http://localhost:3010/e/ugly',
    now: new Date('2026-12-10T12:00:00Z'),
  })
  assert.ok(ics.includes('DTSTART:20261220T000000Z\r\n'))
  assert.ok(ics.includes('DTEND:20261220T040000Z\r\n'))
  assert.ok(ics.includes('SUMMARY:Ugly Sweater Party\\; bring\\, a friend\r\n'))
  assert.ok(ics.includes('LOCATION:The Loft\\, Atlanta'))
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'))
  for (const line of ics.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75, line)
  const long = icsFor({ id: 'x', title: 'A'.repeat(200), startsAt: new Date(0), endsAt: null, where: '', url: 'u' })
  assert.ok(!long.includes('DTEND'))
  assert.ok(long.includes('\r\n A'), 'folded with a leading space')
})

test('the Google Calendar link', () => {
  const u = new URL(googleCalendarUrl({ title: 'Party', startsAt: new Date('2026-12-20T00:00:00Z'), endsAt: null, where: 'Loft', url: 'x' }))
  assert.equal(u.searchParams.get('action'), 'TEMPLATE')
  assert.equal(u.searchParams.get('dates'), '20261220T000000Z/20261220T010000Z')
})
