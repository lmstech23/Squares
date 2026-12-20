import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { NO_REPEAT, carryIn, repeatBody, repeatPlan, repeatStateFrom, choiceForDate, repeatChoices, toggleDate, answerTime, repeats } from './repeatState.ts'

// The editor's scheduling state: R1's "Does this event repeat?" state, moved to
// the Scheduling step at G7 (SCHEDULING-INTERFACE.md; the assertion ledger,
// scripts/scheduling-assertion-ledger.mjs, lists every change to these tests).

const f = { date: '2026-12-11', start: '23:00', end: '06:00', timezone: 'America/Los_Angeles' }

describe('repeat state', () => {
  test('"Does not repeat" is the default and saves as nothing', () => {
    assert.equal(repeats(NO_REPEAT), false)
    assert.equal(repeatBody(NO_REPEAT, f), null)
    assert.equal(repeatChoices(f.date)[0].label, 'One time')
    assert.equal(repeatBody({ ...carryIn(f), frequency: 'ONE_TIME' }, f), null)
  })
  test('the first date and times come from the event\'s own fields', () => {
    const b = repeatBody({ ...carryIn(f), frequency: 'WEEKLY', ending: 'AFTER_COUNT', count: '6' }, f)
    assert.deepEqual(b, {
      rules: [{ key: 'r1', kind: 'WEEKLY', weekdays: [5], anchorDate: '2026-12-11', startTime: '23:00', endTime: '06:00' }],
      ending: { kind: 'AFTER_COUNT', count: 6 }, skipped: [], times: [],
    })
  })
  test('an unfinished ending is not saved, so a half-typed box never fails the save; the preview still shows the error', () => {
    const s = { ...carryIn(f), frequency: 'WEEKLY' as const, ending: 'AFTER_COUNT' as const, count: '61' }
    assert.equal(repeatBody(s, f)!.ending, null)
    assert.match(repeatPlan(s, f)!.errors[0].message, /up to 60 upcoming sessions/)
  })
  test('nothing is saved while there is no date or start time', () => {
    assert.equal(repeatBody({ ...carryIn({ ...f, start: '' }), frequency: 'WEEKLY' }, { ...f, start: '' }), null)
  })
  test('a monthly-by-weekday choice follows the date to its own week', () => {
    assert.equal(choiceForDate('MONTHLY_BY_WEEKDAY:SECOND', '2026-12-18'), 'MONTHLY_BY_WEEKDAY:THIRD')
    assert.equal(choiceForDate('WEEKLY', '2026-12-18'), 'WEEKLY')
  })
  test('round trip from what is stored', () => {
    const s = { ...carryIn(f), frequency: 'MONTHLY' as const, monthly: 'MONTHLY_BY_WEEKDAY:SECOND', ending: 'ON_DATE' as const, until: '2027-06-01', skipped: [{ rule: 'r1', date: '2027-01-08' }] }
    assert.deepEqual(repeatStateFrom(repeatBody(s, f)), { ...s, weekdays: [], count: '', times: [] })
  })
  test('the original date cannot be unticked; another toggles', () => {
    const s = { ...carryIn(f), frequency: 'WEEKLY' as const }
    const first = { rule: 'r1', date: '2026-12-11' }, later = { rule: 'r1', date: '2026-12-25' }
    assert.deepEqual(toggleDate(s, first, first).skipped, [])
    assert.deepEqual(toggleDate(s, later, first).skipped, [later])
    assert.deepEqual(toggleDate(toggleDate(s, later, first), later, first).skipped, [])
  })
  test('a clock-change answer is recorded and cleared', () => {
    const slot = { rule: 'r1', date: '2027-03-14' }
    const s = answerTime(NO_REPEAT, slot, 'start', { time: '03:30' })
    assert.deepEqual(s.times, [{ rule: 'r1', date: '2027-03-14', start: { time: '03:30' } }])
    assert.deepEqual(answerTime(s, slot, 'start', null).times, [])
  })
})
