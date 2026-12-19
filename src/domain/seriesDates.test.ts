import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  planSeries, repeatOptions, monthWeekChoices, wallClock, rowLine, datesSummary, flagSentence, zoneOn,
  SERIES_MAX, type RepeatRule,
} from './seriesDates.ts'

// R1 (§12.153-§12.155, §12.187): the dates a repeat rule makes. Pure; no
// database. 2027's US clock changes: forward Sun Mar 14, back Sun Nov 7.

const rule = (over: Partial<RepeatRule>): RepeatRule => ({
  frequency: 'WEEKLY', monthWeek: null, firstDate: '2026-12-11', startTime: '23:00', endTime: '06:00',
  timezone: 'America/Los_Angeles', ending: 'AFTER_COUNT', count: 6, until: null, skipped: [], times: {},
  ...over,
})
const dates = (r: RepeatRule) => planSeries(r).created.map((c) => c.date)

describe('frequencies', () => {
  test('every week, 6 dates including the original', () => {
    assert.deepEqual(dates(rule({})), ['2026-12-11', '2026-12-18', '2026-12-25', '2027-01-01', '2027-01-08', '2027-01-15'])
  })
  test('every day', () => {
    assert.deepEqual(dates(rule({ frequency: 'DAILY', count: 3 })), ['2026-12-11', '2026-12-12', '2026-12-13'])
  })
  test('every two weeks', () => {
    assert.deepEqual(dates(rule({ frequency: 'EVERY_TWO_WEEKS', count: 3 })), ['2026-12-11', '2026-12-25', '2027-01-08'])
  })
  test('monthly on the second Friday', () => {
    assert.deepEqual(dates(rule({ frequency: 'MONTHLY_BY_WEEKDAY', monthWeek: 'SECOND', count: 3 })), ['2026-12-11', '2027-01-08', '2027-02-12'])
  })
  test('monthly by date on the 31st skips months without one, never moves it, and says so', () => {
    const p = planSeries(rule({ frequency: 'MONTHLY_BY_DATE', firstDate: '2027-01-31', count: 4 }))
    assert.deepEqual(p.created.map((c) => c.date), ['2027-01-31', '2027-03-31', '2027-05-31', '2027-07-31'])
    assert.deepEqual(p.notes, ['February is skipped: it has no 31st.', 'April is skipped: it has no 31st.', 'June is skipped: it has no 31st.'])
  })
  test('a series spanning two years names the year of each skipped month', () => {
    const p = planSeries(rule({ frequency: 'MONTHLY_BY_DATE', firstDate: '2027-01-31', ending: 'ON_DATE', count: null, until: '2030-12-31' }))
    assert.ok(p.notes.includes('February 2027 is skipped: it has no 31st.'))
    assert.ok(p.notes.includes('February 2028 is skipped: it has no 31st.'))
  })
  test('monthly by date on the 30th skips February', () => {
    const p = planSeries(rule({ frequency: 'MONTHLY_BY_DATE', firstDate: '2027-01-30', count: 3 }))
    assert.deepEqual(p.created.map((c) => c.date), ['2027-01-30', '2027-03-30', '2027-04-30'])
    assert.deepEqual(p.notes, ['February is skipped: it has no 30th.'])
  })
  test('a 5th weekday offers "last" and "fifth" (§12.154 c); other dates offer their own week only', () => {
    assert.deepEqual(monthWeekChoices('2027-01-29'), ['LAST', 'FIFTH'])
    assert.deepEqual(monthWeekChoices('2026-12-11'), ['SECOND'])
    const labels = repeatOptions('2027-01-29').map((o) => o.label)
    assert.ok(labels.includes('Monthly on the last Friday'))
    assert.ok(labels.includes('Monthly on the fifth Friday'))
  })
  test('the fifth Friday skips months without one; the last Friday never skips', () => {
    const fifth = planSeries(rule({ frequency: 'MONTHLY_BY_WEEKDAY', monthWeek: 'FIFTH', firstDate: '2027-01-29', count: 3 }))
    assert.deepEqual(fifth.created.map((c) => c.date), ['2027-01-29', '2027-04-30', '2027-07-30'])
    assert.ok(fifth.notes.includes('February is skipped: it has no fifth Friday.'))
    assert.deepEqual(dates(rule({ frequency: 'MONTHLY_BY_WEEKDAY', monthWeek: 'LAST', firstDate: '2027-01-29', count: 3 })), ['2027-01-29', '2027-02-26', '2027-03-26'])
  })
  test('the options are worded from the date (R1-SCOPE 2.1)', () => {
    assert.deepEqual(repeatOptions('2026-12-11').map((o) => o.label), [
      'Every day', 'Every week on Friday', 'Every two weeks on Friday', 'Monthly on the second Friday', 'Monthly on the 11th',
    ])
  })
})

describe('the date limit (SERIES_MAX, the upcoming limit of 60, includes the original date)', () => {
  test('"after N dates": 12 is accepted and makes 12 dates', () => {
    assert.equal(dates(rule({ count: 12 })).length, 12)
  })
  test('"after N dates": 61 is refused, and so is 1', () => {
    assert.match(planSeries(rule({ count: 61 })).errors[0].message, /2 to 60 dates/)
    assert.match(planSeries(rule({ count: 1 })).errors[0].message, /2 to 60 dates/)
  })
  test('"ends on a date": a far end date stops at the upcoming limit (60) and says so', () => {
    const p = planSeries(rule({ ending: 'ON_DATE', count: null, until: '2029-12-31' }))
    assert.equal(p.created.length, SERIES_MAX)
    assert.equal(p.created[59].date, '2028-01-28')
    assert.ok(p.notes.includes('60 dates is the most for now. Your last date is Fri, Jan 28.'))
    assert.deepEqual(p.errors, [])
  })
  test('"ends on a date" within 12: every date to that day, no note', () => {
    const p = planSeries(rule({ ending: 'ON_DATE', count: null, until: '2027-01-01' }))
    assert.deepEqual(p.created.map((c) => c.date), ['2026-12-11', '2026-12-18', '2026-12-25', '2027-01-01'])
    assert.deepEqual(p.notes, [])
  })
  test('"ends on a date" before the first date is refused; so is a date giving only one', () => {
    assert.match(planSeries(rule({ ending: 'ON_DATE', count: null, until: '2026-12-01' })).errors[0].message, /can’t be before/)
    assert.match(planSeries(rule({ ending: 'ON_DATE', count: null, until: '2026-12-12' })).errors[0].message, /at least 2 dates/)
  })
  test('no ending chosen yet: nothing is created and the host is asked', () => {
    const p = planSeries(rule({ ending: null, count: null }))
    assert.equal(p.created.length, 0)
    assert.match(p.errors[0].message, /how this event ends/)
  })
})

describe('unticked dates (§12.187 answer 3: N counts the dates actually created)', () => {
  test('"after 6 dates" with Dec 25 unticked: 6 are still created, the next is marked as added for it', () => {
    const p = planSeries(rule({ skipped: ['2026-12-25'] }))
    assert.deepEqual(p.created.map((c) => c.date), ['2026-12-11', '2026-12-18', '2027-01-01', '2027-01-08', '2027-01-15', '2027-01-22'])
    const unticked = p.rows.find((r) => r.date === '2026-12-25')!
    assert.equal(unticked.included, false)
    assert.equal(p.rows.find((r) => r.date === '2027-01-22')!.addedFor, '2026-12-25')
    assert.equal(p.created.filter((c) => c.addedFor).length, 1)
  })
  test('"ends on a date", capped at the upcoming limit (60): an unticked date lets the next one in, marked', () => {
    const p = planSeries(rule({ ending: 'ON_DATE', count: null, until: '2029-12-31', skipped: ['2027-01-01'] }))
    assert.equal(p.created.length, 60)
    assert.equal(p.created[59].date, '2028-02-04')
    assert.equal(p.created[59].addedFor, '2027-01-01')
  })
  test('"ends on a date", not capped: unticking makes one fewer, adds nothing', () => {
    const p = planSeries(rule({ ending: 'ON_DATE', count: null, until: '2027-01-01', skipped: ['2026-12-25'] }))
    assert.deepEqual(p.created.map((c) => c.date), ['2026-12-11', '2026-12-18', '2027-01-01'])
    assert.equal(p.created.filter((c) => c.addedFor).length, 0)
  })
  test('the original date cannot be unticked', () => {
    assert.match(planSeries(rule({ skipped: ['2026-12-11'] })).errors[0].message, /first date can’t be unticked/)
  })
})

describe('daylight saving: flagged, never adjusted (§12.155 item 3)', () => {
  test('11 PM stays 11 PM local across the change, with PST then PDT', () => {
    const p = planSeries(rule({ firstDate: '2027-03-05', count: 3 }))
    assert.deepEqual(p.created.map((c) => c.startsAt!.toISOString()), ['2027-03-06T07:00:00.000Z', '2027-03-13T07:00:00.000Z', '2027-03-20T06:00:00.000Z'])
    assert.deepEqual(p.created.map((c) => zoneOn(c, 'America/Los_Angeles')), ['PST', 'PST', 'PDT'])
    assert.equal(p.unresolved, 0)
  })
  test('a start that does not exist that night is flagged and left unset, not moved', () => {
    const p = planSeries(rule({ timezone: 'America/New_York', firstDate: '2027-03-07', startTime: '02:30', endTime: null, count: 2 }))
    const night = p.created[1]
    assert.equal(night.date, '2027-03-14')
    assert.equal(night.startsAt, null)
    assert.deepEqual(night.flags.map((f) => [f.which, f.kind, f.resolved]), [['start', 'GAP', false]])
    assert.equal(p.unresolved, 1)
    assert.equal(flagSentence(night.flags[0]), 'Clocks go forward that night, so 2:30 AM doesn’t exist. Choose a start time for this date, or untick it.'.replace('’', "'"))
  })
  test('the host\'s valid time resolves it; a time inside the gap does not', () => {
    const base = { timezone: 'America/New_York', firstDate: '2027-03-07', startTime: '02:30', endTime: null, count: 2 }
    const ok = planSeries(rule({ ...base, times: { '2027-03-14': { start: { time: '03:30' } } } }))
    assert.equal(ok.created[1].startsAt!.toISOString(), '2027-03-14T07:30:00.000Z')
    assert.equal(ok.unresolved, 0)
    const still = planSeries(rule({ ...base, times: { '2027-03-14': { start: { time: '02:15' } } } }))
    assert.equal(still.unresolved, 1)
    assert.match(still.created[1].flags[0].answerProblem!, /doesn't exist that night either/)
  })
  test('a start that happens twice is flagged; the host picks which', () => {
    const base = { timezone: 'America/New_York', firstDate: '2027-10-31', startTime: '01:30', endTime: null, count: 2 }
    const p = planSeries(rule(base))
    assert.deepEqual(p.created[1].flags.map((f) => [f.kind, f.resolved]), [['TWICE', false]])
    assert.equal(planSeries(rule({ ...base, times: { '2027-11-07': { start: { which: 'EARLIER' } } } })).created[1].startsAt!.toISOString(), '2027-11-07T05:30:00.000Z')
    assert.equal(planSeries(rule({ ...base, times: { '2027-11-07': { start: { which: 'LATER' } } } })).created[1].startsAt!.toISOString(), '2027-11-07T06:30:00.000Z')
  })
  test('an END time on the clock-change night is flagged as the end', () => {
    const p = planSeries(rule({ timezone: 'America/New_York', firstDate: '2027-03-06', startTime: '22:00', endTime: '02:30', count: 2 }))
    assert.deepEqual(p.created[1].flags.map((f) => [f.which, f.kind, f.day]), [['end', 'GAP', '2027-03-14']])
  })
  test('wallClock reports the three cases', () => {
    assert.equal(wallClock('2027-03-14', '02:30', 'America/New_York')!.kind, 'gap')
    assert.equal(wallClock('2027-11-07', '01:30', 'America/New_York')!.kind, 'twice')
    assert.equal(wallClock('2027-11-07', '03:30', 'America/New_York')!.kind, 'ok')
  })
})

describe('past midnight, equal times, overlap', () => {
  test('11 PM to 6 AM ends the next day and belongs to the day it starts', () => {
    const d = planSeries(rule({})).created[0]
    assert.equal(d.date, '2026-12-11')
    assert.equal(d.startsAt!.toISOString(), '2026-12-12T07:00:00.000Z')
    assert.equal(d.endsAt!.toISOString(), '2026-12-12T14:00:00.000Z')
  })
  test('equal start and end is refused, never stored as 24 hours (§12.53 ruling 3)', () => {
    assert.match(planSeries(rule({ endTime: '23:00' })).errors[0].message, /same as the start time/)
  })
  test('every day, 8 PM to 7 PM the next day, does not overlap', () => {
    assert.deepEqual(planSeries(rule({ frequency: 'DAILY', startTime: '20:00', endTime: '19:00', count: 5 })).errors, [])
  })
})

describe('what the host reads', () => {
  test('a row reads like a date card in her picture', () => {
    const p = planSeries(rule({}))
    assert.equal(rowLine(p.created[0], rule({})), 'Fri, Dec 11 · 11:00 PM–6:00 AM · PST')
  })
  test('the Publish step summary', () => {
    assert.equal(datesSummary(planSeries(rule({}))), '6 dates, Dec 11 to Jan 15')
  })
})
