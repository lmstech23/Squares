import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  FIRST_SHOWN, NEARLY_FULL, NO_UPCOMING, rangeText, scheduleLine, schedulePattern, seriesPageData, seriesRow, venueLine,
  type SeriesDateFact, type SeriesRuleFact,
} from './seriesPage'

/** R2, the series page as data (SCHEDULING-R2-SCOPE.md part 1; §12.250, §12.252). */

const NY = 'America/New_York'
const rule = (over: Partial<SeriesRuleFact> = {}): SeriesRuleFact => ({ kind: 'WEEKLY', weekdays: [2], monthWeek: null, anchorDate: '2027-01-05', ...over })
/** A date at 6 PM New York (23:00Z in winter), one hour long. */
const date = (ymd: string, over: Partial<SeriesDateFact> = {}): SeriesDateFact => ({
  eventId: `ev-${ymd}`, slug: `s-${ymd}`, status: 'PUBLISHED',
  startsAt: new Date(`${ymd}T23:00:00.000Z`), endsAt: new Date(`${ymd}T23:59:00.000Z`),
  timezone: NY, capacity: null, going: 0, tickets: 'FREE', ...over,
})
const NOW = new Date('2027-01-01T12:00:00.000Z')

describe('the schedule line (scope 1.3)', () => {
  test('one test per row of the table', () => {
    assert.equal(schedulePattern([rule()]), 'Tuesdays')
    assert.equal(schedulePattern([rule({ weekdays: [2, 6] })]), 'Tuesdays and Saturdays')
    assert.equal(schedulePattern([rule({ weekdays: [1, 3, 5] })]), 'Mondays, Wednesdays and Fridays')
    assert.equal(schedulePattern([rule({ weekdays: [2] }), rule({ weekdays: [6] })]), 'Tuesdays and Saturdays', '"Different times for other days" reads as one list')
    assert.equal(schedulePattern([rule({ kind: 'EVERY_TWO_WEEKS' })]), 'Every other Tuesday')
    assert.equal(schedulePattern([rule({ kind: 'EVERY_TWO_WEEKS', weekdays: [2, 6] })]), 'Every other Tuesday and Saturday')
    assert.equal(schedulePattern([rule({ kind: 'DAILY', weekdays: [] })]), 'Every day')
    assert.equal(schedulePattern([rule({ kind: 'MONTHLY_BY_WEEKDAY', weekdays: [], monthWeek: 'FIRST' })]), 'First Tuesday of each month')
    assert.equal(schedulePattern([rule({ kind: 'MONTHLY_BY_WEEKDAY', weekdays: [], monthWeek: 'LAST' })]), 'Last Tuesday of each month')
    assert.equal(schedulePattern([rule({ kind: 'MONTHLY_BY_DATE', weekdays: [] })]), 'Monthly on the 5th')
    assert.equal(schedulePattern([rule({ kind: 'MONTHLY_BY_DATE', weekdays: [], anchorDate: '2027-01-22' })]), 'Monthly on the 22nd')
    assert.equal(schedulePattern([rule({ kind: 'ONE_DATE', weekdays: [] }), rule({ kind: 'ONE_DATE', weekdays: [], anchorDate: '2027-02-09' })]), 'Selected dates')
    assert.equal(schedulePattern([rule(), rule({ kind: 'ONE_DATE', weekdays: [] })]), 'Selected dates', 'a mix of kinds')
  })

  test('the range: the year once in one year, on both ends across years, one day alone', () => {
    assert.equal(rangeText('2027-01-05', '2027-03-27'), 'Jan 5 – Mar 27, 2027')
    assert.equal(rangeText('2026-11-03', '2027-02-02'), 'Nov 3, 2026 – Feb 2, 2027')
    assert.equal(rangeText('2027-01-05', '2027-01-05'), 'Jan 5, 2027')
  })

  test('as drawn: "Tuesdays and Saturdays · Jan 5 – Mar 27, 2027", from published, closed and cancelled dates only', () => {
    const dates = [date('2027-01-05'), date('2027-03-27', { status: 'CANCELLED' }), date('2027-02-10', { status: 'CLOSED' }), date('2027-04-01', { status: 'DRAFT' })]
    assert.equal(scheduleLine([rule({ weekdays: [2, 6] })], dates), 'Tuesdays and Saturdays · Jan 5 – Mar 27, 2027')
    assert.equal(scheduleLine([rule()], []), null)
  })
})

describe('the rows (§12.250 small calls, accepted §12.252)', () => {
  test('a row: the tile, the weekday and date, the time with its zone, its own page', () => {
    const r = seriesRow(date('2027-01-05'))
    assert.equal(r.tileMonth, 'JAN')
    assert.equal(r.tileDay, '5')
    assert.equal(r.dayLine, 'Tuesday, Jan 5')
    assert.equal(r.timeLine, '6:00 PM – 6:59 PM ET')
    assert.equal(r.href, '/e/s-2027-01-05')
    assert.equal(r.guestsHref, '/e/s-2027-01-05/guests')
  })

  test('"N spots left" at 5 and not at 6; "Full"; "Closed"; no capacity never says either', () => {
    assert.equal(NEARLY_FULL, 5)
    assert.equal(seriesRow(date('2027-01-05', { capacity: 20, going: 15 })).spotsLeft, '5 spots left')
    assert.equal(seriesRow(date('2027-01-05', { capacity: 20, going: 19 })).spotsLeft, '1 spot left')
    assert.equal(seriesRow(date('2027-01-05', { capacity: 20, going: 14 })).spotsLeft, null)
    const full = seriesRow(date('2027-01-05', { capacity: 20, going: 20 }))
    assert.equal(full.state, 'FULL')
    assert.equal(full.spotsLeft, null)
    assert.equal(seriesRow(date('2027-01-05', { status: 'CLOSED', capacity: 20, going: 3 })).state, 'CLOSED')
    const open = seriesRow(date('2027-01-05', { capacity: null, going: 400 }))
    assert.equal(open.state, 'OPEN')
    assert.equal(open.spotsLeft, null)
  })

  test('"N going" is the date\'s confirmed guests', () => {
    assert.equal(seriesRow(date('2027-01-05', { going: 14 })).going, '14 going')
  })
})

describe('the page', () => {
  const dates = Array.from({ length: 9 }, (_, i) => date(`2027-01-${String(5 + i * 2).padStart(2, '0')}`))
  const base = { rules: [rule()], venueName: 'Riverside Park, Pavilion 2', venueAddress: '450 River Rd, Atlanta, GA 30318', now: NOW }

  test('upcoming dates only, by start: past and cancelled dates are not listed', () => {
    const d = seriesPageData({
      ...base,
      isOwner: false,
      dates: [date('2026-12-29'), date('2027-01-12'), date('2027-01-05'), date('2027-01-19', { status: 'CANCELLED' }), date('2027-01-26', { status: 'CLOSED' })],
    })
    assert.deepEqual(d.rows.map((r) => r.dayLine), ['Tuesday, Jan 5', 'Tuesday, Jan 12', 'Tuesday, Jan 26'])
  })

  test('the next six, then "Show all N dates" with N every upcoming date', () => {
    assert.equal(FIRST_SHOWN, 6)
    const d = seriesPageData({ ...base, isOwner: false, dates })
    assert.equal(d.rows.length, 9)
    assert.equal(d.firstShown, 6)
    assert.equal(d.showAll, 'Show all 9 dates')
    assert.equal(seriesPageData({ ...base, isOwner: false, dates: dates.slice(0, 6) }).showAll, null)
  })

  test('"No upcoming dates" when none is left', () => {
    const d = seriesPageData({ ...base, isOwner: false, dates: [date('2026-12-29')] })
    assert.deepEqual(d.rows, [])
    assert.equal(NO_UPCOMING, 'No upcoming dates')
  })

  test('the header: guest "Share"; host "‹ My events" and "Share"; never "Edit event"', () => {
    assert.deepEqual(seriesPageData({ ...base, isOwner: false, dates }).buttons, ['SHARE'])
    assert.deepEqual(seriesPageData({ ...base, isOwner: true, dates }).buttons, ['MY_EVENTS', 'SHARE'])
  })

  test('the venue line: name · address, either alone, or none', () => {
    assert.equal(venueLine('Riverside Park, Pavilion 2', '450 River Rd'), 'Riverside Park, Pavilion 2 · 450 River Rd')
    assert.equal(venueLine(null, '450 River Rd'), '450 River Rd')
    assert.equal(venueLine('  ', null), null)
  })
})

describe('the row button names admission by the date page\'s rule, in its short form (§12.256, §12.258)', () => {
  test('a free date says "RSVP" and a ticketed date "Get tickets"; the date\'s own page keeps "RSVP — Free"', async () => {
    const { guestPageView, rsvpLabelFor } = await import('./guestPage')
    const { EMPTY_FIELDS } = await import('./editorFields')
    const free = seriesRow(date('2027-01-05', { tickets: 'FREE' }))
    const paid = seriesRow(date('2027-01-12', { tickets: 'NOT_FREE' }))
    const none = seriesRow(date('2027-01-19', { tickets: null }))
    assert.equal(paid.rsvpLabel, 'Get tickets')
    assert.equal(free.rsvpLabel, 'RSVP')
    assert.equal(free.rsvpLabel, rsvpLabelFor('FREE', 'SHORT'))
    assert.equal(none.rsvpLabel, rsvpLabelFor(null, 'SHORT'))
    const own = (ticketsOn: boolean, ticketsFree: boolean) =>
      guestPageView({ ...EMPTY_FIELDS, ticketsOn, ticketsFree }, { cover: null, additionalOn: false }).rsvpLabel
    assert.equal(own(true, true), 'RSVP — Free', 'free: the date\'s page keeps the full form')
    assert.equal(own(true, true), rsvpLabelFor('FREE'))
    assert.equal(paid.rsvpLabel, own(true, false), 'ticketed: as the date\'s page')
    assert.equal(none.rsvpLabel, own(false, false), 'no tickets step: as the date\'s page')
  })
  test('read from its source: the row draws the row\'s label, never its own word', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync(new URL('../../app/events/_components/series-page.tsx', import.meta.url), 'utf8')
    assert.ok(src.includes('{row.rsvpLabel}</a>'))
    assert.ok(!src.includes('>RSVP</a>'))
  })
})

describe('the component draws no flyer picture and no fixed RSVP button (§12.250)', () => {
  test('read from its source: the series page never reads the cover and has nothing fixed at the bottom', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync(new URL('../../app/events/_components/series-page.tsx', import.meta.url), 'utf8')
    assert.ok(!src.includes('view.cover'), 'no flyer picture')
    assert.ok(!src.includes("position: 'sticky'") && !src.includes("position: 'fixed'"), 'no fixed RSVP button')
    assert.ok(!src.includes("'Edit event'") && !src.includes('>Edit event<') && !src.includes('>\n                  Edit event'), 'no "Edit event" label until R5')
  })
})
