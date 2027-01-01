import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { addOptions, dateConflict, isUpcoming, overRoomMessage, slotRefusal, upcomingCount, type ScheduleState } from './afterPublish'
import { INITIAL_SCHEDULING_SETTINGS } from './settings'

// A published schedule (§12.262): the pure checks behind move, add and restore.

const NY = 'America/New_York'
const at = (iso: string) => new Date(iso)
const d = (id: string, start: string, end: string | null, status: 'PUBLISHED' | 'CANCELLED' = 'PUBLISHED', slot?: string) => ({
  id, status, startsAt: at(start), endsAt: end ? at(end) : null, seriesRuleId: 'r1', slotDate: slot ?? start.slice(0, 10), slotStartTime: '19:00',
})

describe('after publishing', () => {
  test('upcoming: not cancelled, end (or start) still ahead', () => {
    const now = at('2027-03-02T12:00:00Z')
    const dates = [d('a', '2027-03-01T00:00:00Z', '2027-03-01T02:00:00Z'), d('b', '2027-03-03T00:00:00Z', null), d('c', '2027-03-04T00:00:00Z', null, 'CANCELLED')]
    assert.equal(upcomingCount(dates, now), 1)
    assert.equal(isUpcoming(dates[1], now), true)
  })
  test('a move onto another date\'s local day or onto its times is refused; cancelled dates and the date itself are ignored', () => {
    const others = [d('a', '2027-03-02T00:00:00Z', '2027-03-02T02:00:00Z'), d('x', '2027-03-05T00:00:00Z', null, 'CANCELLED')]
    // a is 7 PM on Mar 1 in New York; 8 PM the same evening (Mar 2 01:00Z) is the same local day.
    assert.equal(dateConflict(others, { startsAt: at('2027-03-02T01:00:00Z'), endsAt: null }, NY)?.kind, 'SAME_DAY')
    assert.equal(dateConflict(others, { startsAt: at('2027-03-05T00:00:00Z'), endsAt: null }, NY), null, 'a cancelled date holds nothing')
    assert.equal(dateConflict(others, { startsAt: at('2027-03-02T00:30:00Z'), endsAt: null }, NY, 'a'), null, 'the moved date itself')
  })
  test('"Add more dates" continues the rule past its end, to 12 months; a taken slot is never offered; a skip is listed as skipped', () => {
    const state: ScheduleState = {
      timezone: NY,
      rules: [{ id: 'r1', kind: 'WEEKLY', weekdays: [2], monthWeek: null, anchorDate: '2027-03-02', startTime: '19:00', endTime: '21:00', endsBefore: null }],
      exceptions: [{ kind: 'SKIP', ruleId: 'r1', date: '2027-03-16' }],
      dates: [d('a', '2027-03-03T00:00:00Z', '2027-03-03T02:00:00Z', 'PUBLISHED', '2027-03-02'), d('b', '2027-03-10T00:00:00Z', '2027-03-10T02:00:00Z', 'CANCELLED', '2027-03-09')],
    }
    const o = addOptions(state, at('2027-03-01T12:00:00Z'), INITIAL_SCHEDULING_SETTINGS)
    assert.equal(o.horizonEnd, '2028-02-29')
    assert.ok(!o.offer.some((s) => s.slotDate === '2027-03-02' || s.slotDate === '2027-03-09'), 'taken slots, cancelled included')
    assert.deepEqual(o.skipped.map((s) => s.slotDate), ['2027-03-16'])
    assert.equal(o.offer[0].slotDate, '2027-03-23')
    assert.equal(o.offer[o.offer.length - 1].slotDate, '2028-02-29', 'to the horizon')
    assert.equal(o.room, 59)
    assert.equal(slotRefusal(o.offer[0], o.offer[0].slotDate, NY), null)
    assert.equal(slotRefusal(undefined, '2028-06-06', NY), 'Tue, Jun 6 can’t be added any more.')
  })
  test('the approved words over the room left', () => {
    assert.equal(overRoomMessage(3, 5), 'You can add 3 more dates. You picked 5. Uncheck 2 and try again.')
    assert.equal(overRoomMessage(1, 2), 'You can add 1 more date. You picked 2. Uncheck 1 and try again.')
  })
})
