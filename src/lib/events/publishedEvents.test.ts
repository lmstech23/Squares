import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eventDay, publishedEventCards, type PublishedEventRow } from './publishedEvents.ts'

const row = (over: Partial<PublishedEventRow> = {}): PublishedEventRow => ({
  eventId: 'e1',
  title: 'WEST VILLAGE Winter Bar Fest',
  // 12:00 PM in New York on Saturday, December 12, 2026.
  startsAt: new Date('2026-12-12T17:00:00Z'),
  timezone: 'America/New_York',
  coverImageUrl: '/f/abc',
  publishedAt: new Date('2026-12-10T16:00:00Z'),
  displayPath: 'Winter-Bar-Fest',
  ...over,
})

test('a published event: flyer, name and date, opening its own page at its address', () => {
  assert.deepEqual(publishedEventCards([row()]), [
    {
      eventId: 'e1',
      href: '/Winter-Bar-Fest',
      name: 'WEST VILLAGE Winter Bar Fest',
      dateLine: 'Saturday, December 12, 2026',
      flyerUrl: '/f/abc',
    },
  ])
})

test('the date is the day where the event happens, not in UTC', () => {
  // 11 PM Friday in Los Angeles is already Saturday in UTC.
  assert.equal(eventDay(new Date('2026-12-12T07:00:00Z'), 'America/Los_Angeles'), '2026-12-11')
  assert.equal(eventDay(new Date('2026-12-12T07:00:00Z'), 'Not/AZone'), null)
})

test('newest publication first; no address, no card; no name reads "Untitled event"', () => {
  const cards = publishedEventCards([
    row({ eventId: 'old', publishedAt: new Date('2026-11-01T00:00:00Z') }),
    row({ eventId: 'none', displayPath: null }),
    row({ eventId: 'new', title: '  ', coverImageUrl: null }),
  ])
  assert.deepEqual(cards.map((c) => c.eventId), ['new', 'old'])
  assert.equal(cards[0].name, 'Untitled event')
  assert.equal(cards[0].flyerUrl, null)
})
