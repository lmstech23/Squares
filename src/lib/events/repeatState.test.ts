import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { NO_REPEAT, repeatBody, repeatPlan, repeatStateFrom, choiceForDate, repeatChoices, toggleDate, answerTime, repeats } from './repeatState.ts'

// R1: the editor's "Does this event repeat?" state (R1-SCOPE 2.1).

const f = { date: '2026-12-11', start: '23:00', end: '06:00', timezone: 'America/Los_Angeles' }

describe('repeat state', () => {
  test('"Does not repeat" is the default and saves as nothing', () => {
    assert.equal(repeats(NO_REPEAT), false)
    assert.equal(repeatBody(NO_REPEAT, f), null)
    assert.equal(repeatChoices(f.date)[0].label, 'Does not repeat')
  })
  test('the first date and times come from the event\'s own fields', () => {
    const b = repeatBody({ ...NO_REPEAT, choice: 'WEEKLY', ending: 'AFTER_COUNT', count: '6' }, f)
    assert.deepEqual(b, { frequency: 'WEEKLY', firstDate: '2026-12-11', startTime: '23:00', endTime: '06:00', ending: 'AFTER_COUNT', count: 6, skipped: [] })
  })
  test('an unfinished ending is not saved, so a half-typed box never fails the save; the preview still shows the error', () => {
    const s = { ...NO_REPEAT, choice: 'WEEKLY', ending: 'AFTER_COUNT' as const, count: '13' }
    assert.equal(repeatBody(s, f)!.ending, undefined)
    assert.match(repeatPlan(s, f)!.errors[0].message, /2 to 12 dates/)
  })
  test('nothing is saved while there is no date or start time', () => {
    assert.equal(repeatBody({ ...NO_REPEAT, choice: 'WEEKLY' }, { ...f, start: '' }), null)
  })
  test('a monthly-by-weekday choice follows the date to its own week', () => {
    assert.equal(choiceForDate('MONTHLY_BY_WEEKDAY:SECOND', '2026-12-18'), 'MONTHLY_BY_WEEKDAY:THIRD')
    assert.equal(choiceForDate('WEEKLY', '2026-12-18'), 'WEEKLY')
  })
  test('round trip from what is stored', () => {
    const s = { ...NO_REPEAT, choice: 'MONTHLY_BY_WEEKDAY:SECOND', ending: 'ON_DATE' as const, until: '2027-06-01', skipped: ['2027-01-08'] }
    assert.deepEqual(repeatStateFrom(repeatBody(s, f)), { ...s, count: '', times: {} })
  })
  test('the original date cannot be unticked; another toggles', () => {
    const s = { ...NO_REPEAT, choice: 'WEEKLY' }
    assert.deepEqual(toggleDate(s, '2026-12-11', '2026-12-11').skipped, [])
    assert.deepEqual(toggleDate(s, '2026-12-25', '2026-12-11').skipped, ['2026-12-25'])
    assert.deepEqual(toggleDate(toggleDate(s, '2026-12-25', '2026-12-11'), '2026-12-25', '2026-12-11').skipped, [])
  })
  test('a clock-change answer is recorded and cleared', () => {
    const s = answerTime(NO_REPEAT, '2027-03-14', 'start', { time: '03:30' })
    assert.deepEqual(s.times, { '2027-03-14': { start: { time: '03:30' } } })
    assert.deepEqual(answerTime(s, '2027-03-14', 'start', null).times, {})
  })
})
