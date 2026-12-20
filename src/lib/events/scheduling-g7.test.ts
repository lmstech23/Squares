import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  answerTime, canContinue, carryIn, firstSessionFields, repeatBody, repeatPlan, repeatStateFrom, scheduleSummary, toggleDate,
  withDifferentTimes, type RepeatState,
} from './repeatState.ts'
import { editorSteps } from './editorSteps.ts'
import { EMPTY_FIELDS } from './editorFields.ts'

// G7, the Scheduling screens (SCHEDULING-INTERFACE.md; the approved mockup of
// December 19). The step's pure state: what it saves, what it restores, when
// "Save and continue" may go on, and what a change to the event's date, time
// or zone does. The editor wiring is exercised in a browser by the G7
// acceptance run; these are its rules.

const ny = { date: '2027-01-05', start: '18:00', end: '19:00', timezone: 'America/New_York' }
const weekly8: RepeatState = { ...carryIn(ny), frequency: 'WEEKLY', weekdays: [2, 4], ending: 'AFTER_COUNT', count: '8' }

describe('G7: the Scheduling step joins the editor only when it is added', () => {
  test('a one-time event never sees the step; added, it comes right after Verify Details', () => {
    const fields = { ...EMPTY_FIELDS, ticketsOn: true }
    const without = editorSteps(fields, { hasCover: false, additionalOn: false }).map((s) => s.id)
    const withIt = editorSteps(fields, { hasCover: false, additionalOn: false, schedulingOn: true }).map((s) => s.id)
    assert.deepEqual(without, ['details', 'tickets'])
    assert.deepEqual(withIt, ['details', 'scheduling', 'tickets'])
  })
})

describe('G7 AC6 and AC8: what is saved is what comes back', () => {
  const cases: [string, RepeatState][] = [
    ['weekly, with a skipped date', { ...weekly8, skipped: [{ rule: 'r1', date: '2027-01-14' }] }],
    ['different times for other days, every 2 weeks', {
      ...carryIn(ny), frequency: 'EVERY_TWO_WEEKS', weekdays: [2, 6], differentTimes: true,
      dayTimes: { 2: { start: '18:00', end: '19:00' }, 6: { start: '10:00', end: '11:00' } },
      ending: 'ON_DATE', until: '2027-03-27', skipped: [{ rule: 'd6', date: '2027-01-23' }],
    }],
    ['monthly on the start date', { ...carryIn({ ...ny, date: '2027-01-09' }), frequency: 'MONTHLY', weekdays: [], monthly: 'BY_DATE', ending: 'AFTER_COUNT', count: '12' }],
    ['daily', { ...carryIn(ny), frequency: 'DAILY', weekdays: [], ending: 'AFTER_COUNT', count: '5' }],
    ['custom dates', {
      ...carryIn(ny), frequency: 'CUSTOM', startsOn: '', start: '', end: '', weekdays: [],
      custom: [{ date: '2027-01-09', start: '10:00', end: '11:00' }, { date: '2027-01-24', start: '14:00', end: '16:00' }],
    }],
    ['a clock-change answer', {
      ...carryIn({ ...ny, date: '2027-03-06', start: '23:00', end: '02:30' }), frequency: 'WEEKLY', weekdays: [6], ending: 'AFTER_COUNT', count: '3',
      times: [{ rule: 'r1', date: '2027-03-13', end: { time: '03:00' } }],
    }],
  ]
  for (const [label, s] of cases) {
    test(`restored exactly: ${label}`, () => {
      const saved = repeatBody(s, ny)
      assert.ok(saved, 'a complete schedule saves')
      const back = repeatStateFrom(saved)
      assert.deepEqual(repeatBody(back, ny), saved, 'saving the restored state saves the same schedule')
      assert.deepEqual(repeatPlan(back, ny)!.created.map((r) => r.slotDate), repeatPlan(s, ny)!.created.map((r) => r.slotDate))
      assert.deepEqual(back.skipped, s.skipped)
      assert.deepEqual(back.times, s.times)
    })
  }
  test('the event\'s own date and times become the first session\'s (item 17)', () => {
    const s: RepeatState = { ...weekly8, startsOn: '2027-01-04' }
    assert.deepEqual(firstSessionFields(s, repeatPlan(s, ny)), { date: '2027-01-05', start: '18:00', end: '19:00' })
  })
})

describe('G7 AC7: the choices already made are kept', () => {
  test('switching "+ Different times for other days" on and off keeps the unticked date and the clock-change answer on the same dates', () => {
    const s = answerTime(toggleDate(weekly8, { rule: 'r1', date: '2027-01-14' }, { rule: 'r1', date: '2027-01-05' }), { rule: 'r1', date: '2027-01-19' }, 'start', { time: '18:30' })
    const on = withDifferentTimes(s, true)
    assert.deepEqual(on.skipped, [{ rule: 'd4', date: '2027-01-14' }])
    assert.deepEqual(on.times, [{ rule: 'd2', date: '2027-01-19', start: { time: '18:30' } }])
    assert.equal(repeatPlan(on, ny)!.skippedCount, 1)
    assert.deepEqual(on.dayTimes, { 2: { start: '18:00', end: '19:00' }, 4: { start: '18:00', end: '19:00' } })
    const off = withDifferentTimes(on, false)
    assert.deepEqual([off.skipped, off.times], [s.skipped, s.times])
  })
})

describe('G7 AC9: the summary Verify Details and the Publish card show', () => {
  test('V4EditorVerify: "Every Tuesday & Thursday · 6:00 PM – 7:00 PM", "8 sessions, January 5–28, 2027"', () => {
    assert.deepEqual(scheduleSummary(weekly8, repeatPlan(weekly8, ny)), {
      rule: 'Every Tuesday & Thursday', time: '6:00 PM – 7:00 PM', range: 'January 5–28, 2027', count: 8,
    })
  })
})

describe('G7 AC10: an unresolved clock change keeps the step from continuing', () => {
  const night = { ...ny, date: '2027-03-06', start: '23:00', end: '02:30' }
  const s: RepeatState = { ...carryIn(night), frequency: 'WEEKLY', weekdays: [6], ending: 'AFTER_COUNT', count: '3' }
  test('clocks go forward: blocked until answered or skipped', () => {
    const plan = repeatPlan(s, night)!
    assert.equal(plan.unresolved, 1)
    assert.equal(canContinue(s, plan), false)
    const answered = answerTime(s, { rule: 'r1', date: '2027-03-13' }, 'end', { time: '03:00' })
    assert.equal(canContinue(answered, repeatPlan(answered, night)), true)
    const skipped = toggleDate(s, { rule: 'r1', date: '2027-03-13' }, { rule: 'r1', date: '2027-03-06' })
    assert.equal(canContinue(skipped, repeatPlan(skipped, night)), true)
  })
  test('clocks go back: blocked until the first or the second is chosen', () => {
    const back = { ...ny, date: '2027-10-30', start: '23:00', end: '01:30' }
    const b: RepeatState = { ...carryIn(back), frequency: 'WEEKLY', weekdays: [6], ending: 'AFTER_COUNT', count: '3' }
    assert.equal(canContinue(b, repeatPlan(b, back)), false)
    const chosen = answerTime(b, { rule: 'r1', date: '2027-11-06' }, 'end', { which: 'LATER' })
    assert.equal(canContinue(chosen, repeatPlan(chosen, back)), true)
  })
  test('a refused ending and an unfinished schedule do not continue either', () => {
    const over = { ...weekly8, count: '61' }
    assert.equal(canContinue(over, repeatPlan(over, ny)), false)
    const noDays = { ...weekly8, weekdays: [] }
    assert.equal(canContinue(noDays, repeatPlan(noDays, ny)), false)
    assert.equal(canContinue({ ...weekly8, frequency: 'ONE_TIME' }, null), true, 'a one-time event is not held')
  })
})

describe('G7 AC11: a change to the start date, session time or time zone', () => {
  test('the monthly choice follows the start date (R1\'s rule, unchanged)', () => {
    const jan9 = { ...ny, date: '2027-01-09' }
    const s: RepeatState = { ...carryIn(jan9), frequency: 'MONTHLY', weekdays: [], monthly: 'MONTHLY_BY_WEEKDAY:SECOND', ending: 'AFTER_COUNT', count: '3' }
    const moved = { ...s, startsOn: '2027-01-16' }
    assert.equal(repeatBody(moved, jan9)!.rules[0].monthWeek, 'THIRD')
    assert.deepEqual(repeatPlan(moved, jan9)!.created.map((r) => r.slotDate), ['2027-01-16', '2027-02-20', '2027-03-20'])
  })
  test('the dates and times are planned again from the rule', () => {
    const later = { ...weekly8, start: '19:30', end: '20:30' }
    const first = repeatPlan(later, ny)!.created[0]
    assert.equal(first.startsAt!.toISOString(), '2027-01-06T00:30:00.000Z')
  })
  test('a time zone change that brings a clock-change night asks for an answer again', () => {
    const night = { ...ny, date: '2027-03-06', start: '23:00', end: '02:30' }
    const s: RepeatState = { ...carryIn(night), frequency: 'WEEKLY', weekdays: [6], ending: 'AFTER_COUNT', count: '3' }
    assert.equal(canContinue(s, repeatPlan(s, { ...night, timezone: 'America/Phoenix' })), true)
    assert.equal(canContinue(s, repeatPlan(s, night)), false)
  })

  // NOT RULED (reported to Daaliyah, G7): what happens to an unticked date or
  // a clock-change answer when the start date, time or zone changes after it
  // was given. These record what the code does today; they are not a rule.
  test('NOT RULED, today: an unticked date stays in the choices after the start date moves, and counts again only if that slot returns', () => {
    const s = toggleDate(weekly8, { rule: 'r1', date: '2027-01-14' }, { rule: 'r1', date: '2027-01-05' })
    const moved = { ...s, startsOn: '2027-01-15' }
    assert.deepEqual(moved.skipped, [{ rule: 'r1', date: '2027-01-14' }])
    assert.equal(repeatPlan(moved, ny)!.skippedCount, 0)
    assert.deepEqual(repeatBody(moved, ny)!.skipped, [{ rule: 'r1', date: '2027-01-14' }])
  })
  test('NOT RULED, today: a clock-change answer is kept by slot when the session time changes, and still answers that slot', () => {
    const night = { ...ny, date: '2027-03-06', start: '23:00', end: '02:30' }
    const s = answerTime({ ...carryIn(night), frequency: 'WEEKLY', weekdays: [6], ending: 'AFTER_COUNT', count: '3' }, { rule: 'r1', date: '2027-03-13' }, 'end', { time: '03:00' })
    const changed = { ...s, end: '02:15' }
    assert.equal(repeatPlan(changed, night)!.unresolved, 0)
    assert.deepEqual(changed.times, [{ rule: 'r1', date: '2027-03-13', end: { time: '03:00' } }])
  })
})
