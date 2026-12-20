import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  afterZoneChange, answerTime, canContinue, carryIn, firstSessionFields, keepValidAnswers, repeatBody, repeatPlan, repeatStateFrom,
  scheduleSummary, toggleDate, withDifferentTimes, type RepeatState,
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

})

// AC11, RULED (§12.248): an answer given for one clock time never settles a
// different one; unticked dates stay with their calendar dates. 2027 in New
// York: the clocks go forward at 2:00 AM on Sunday March 14.
describe('§12.248 AC11: clock-change answers after a change to the start date, session time or time zone', () => {
  const night = { ...ny, date: '2027-03-06', start: '23:00', end: '02:30' }
  const sat: RepeatState = { ...carryIn(night), frequency: 'WEEKLY', weekdays: [6], ending: 'ON_DATE', until: '2027-03-31' }
  const first = { rule: 'r1', date: '2027-03-06' }
  // Saturday Mar 13 ends at 02:30, which does not exist that night; Mar 20 is unticked.
  const answered = toggleDate(answerTime(sat, { rule: 'r1', date: '2027-03-13' }, 'end', { time: '03:00' }), { rule: 'r1', date: '2027-03-20' }, first)
  const change = (patch: Partial<RepeatState>, f = night) => keepValidAnswers(answered, { ...answered, ...patch }, f)

  test('the answer settles the night it was given for', () => {
    assert.equal(repeatPlan(sat, night)!.unresolved, 1)
    assert.equal(repeatPlan(answered, night)!.unresolved, 0)
  })

  describe('item 1: a change that affects an answer clears it, and the question is asked again', () => {
    test('the session time changes: the answer is cleared and the night is asked about again', () => {
      const s = change({ end: '02:15' })
      assert.deepEqual(s.times, [])
      assert.equal(repeatPlan(s, night)!.unresolved, 1, 'asked again, for 2:15')
      assert.equal(canContinue(s, repeatPlan(s, night)), false)
      assert.deepEqual(repeatBody(s, night)!.times, [], 'the old answer is not saved')
    })
    test('the start time changes: the same', () => {
      assert.deepEqual(change({ start: '22:30' }).times, [])
    })
    test('the time zone changes: every answer is cleared, and the night is asked about again', () => {
      const s = afterZoneChange(answered)
      assert.deepEqual(s.times, [])
      assert.equal(repeatPlan(s, night)!.unresolved, 1)
      const chicago = { ...night, timezone: 'America/Chicago' }
      assert.equal(repeatPlan(s, chicago)!.unresolved, 1, 'Chicago\'s clocks change that night too: asked again, for Chicago')
    })
    test('the start date moves past the answered date: cleared, so if the date comes back it is asked again', () => {
      const s = change({ startsOn: '2027-03-14' })
      assert.deepEqual(s.times, [])
      const back = keepValidAnswers(s, { ...s, startsOn: '2027-03-06' }, night)
      assert.equal(repeatPlan(back, night)!.unresolved, 1)
    })
    test('the start date moves but the answered night is still in the schedule at the same time: the answer is still valid and kept', () => {
      assert.deepEqual(change({ startsOn: '2027-03-01' }).times, answered.times)
    })
    test('changes that do not touch the session time, date or zone keep the answer', () => {
      assert.deepEqual(change({ until: '2027-04-30' }).times, answered.times)
      assert.deepEqual(keepValidAnswers(answered, answerTime(answered, { rule: 'r1', date: '2027-03-13' }, 'end', { time: '03:30' }), night).times,
        [{ rule: 'r1', date: '2027-03-13', end: { time: '03:30' } }], 'a new answer is the host\'s own, and kept')
    })
  })

  describe('item 2: changing one day\'s session time clears only the answers that change affects', () => {
    // Saturdays 23:00-02:30 (ends in the gap on Mar 14) and Sundays 02:30-04:00 (starts in it).
    const two: RepeatState = {
      ...carryIn(night), frequency: 'WEEKLY', weekdays: [0, 6], differentTimes: true, ending: 'ON_DATE', until: '2027-03-31',
      dayTimes: { 0: { start: '02:30', end: '04:00' }, 6: { start: '23:00', end: '02:30' } },
    }
    const both = answerTime(answerTime(two, { rule: 'd6', date: '2027-03-13' }, 'end', { time: '03:00' }), { rule: 'd0', date: '2027-03-14' }, 'start', { time: '03:00' })
    test('both nights answered', () => {
      assert.equal(repeatPlan(two, night)!.unresolved, 2)
      assert.equal(repeatPlan(both, night)!.unresolved, 0)
    })
    test('Sunday\'s time changes: only Sunday\'s answer is cleared; Saturday\'s stays', () => {
      const s = keepValidAnswers(both, { ...both, dayTimes: { ...both.dayTimes, 0: { start: '02:15', end: '04:00' } } }, night)
      assert.deepEqual(s.times, [{ rule: 'd6', date: '2027-03-13', end: { time: '03:00' } }])
      assert.equal(repeatPlan(s, night)!.unresolved, 1)
    })
    test('Saturday\'s time changes: only Saturday\'s answer is cleared; Sunday\'s stays', () => {
      const s = keepValidAnswers(both, { ...both, dayTimes: { ...both.dayTimes, 6: { start: '23:00', end: '02:15' } } }, night)
      assert.deepEqual(s.times, [{ rule: 'd0', date: '2027-03-14', start: { time: '03:00' } }])
    })
  })

  describe('item 3: switching on "Different times for other days" keeps unticked dates and the answers still valid', () => {
    test('every day starts at the one session time, so the answer is still valid: kept, and the unticked date too', () => {
      const on = withDifferentTimes(answered, true)
      assert.deepEqual(on.times, [{ rule: 'd6', date: '2027-03-13', end: { time: '03:00' } }])
      assert.deepEqual(on.skipped, [{ rule: 'd6', date: '2027-03-20' }])
      assert.equal(repeatPlan(on, night)!.unresolved, 0)
      assert.equal(keepValidAnswers(answered, on, night), on, 'the editor\'s check keeps it as well')
    })
    test('a day that comes back with a different time it had before: its answer is no longer valid and is cleared; the unticked date stays', () => {
      const stale = { ...answered, dayTimes: { 6: { start: '23:00', end: '01:00' } } }
      const on = withDifferentTimes(stale, true)
      assert.deepEqual(on.times, [])
      assert.deepEqual(on.skipped, [{ rule: 'd6', date: '2027-03-20' }])
    })
    test('switching off: a day whose time differs from the one session time loses its answer; the others keep theirs', () => {
      const two: RepeatState = {
        ...answered, weekdays: [0, 6], differentTimes: true, times: [],
        dayTimes: { 0: { start: '02:30', end: '04:00' }, 6: { start: '23:00', end: '02:30' } },
        skipped: [{ rule: 'd6', date: '2027-03-20' }],
      }
      const both = answerTime(answerTime(two, { rule: 'd6', date: '2027-03-13' }, 'end', { time: '03:00' }), { rule: 'd0', date: '2027-03-14' }, 'start', { time: '03:00' })
      const off = withDifferentTimes(both, false)
      assert.deepEqual(off.times, [{ rule: 'r1', date: '2027-03-13', end: { time: '03:00' } }], 'Saturday had the one session time; Sunday did not')
      assert.deepEqual(off.skipped, [{ rule: 'r1', date: '2027-03-20' }])
    })
  })

  describe('item 4: unticked dates stay with their original calendar dates through all of the above', () => {
    const only = (s: RepeatState) => s.skipped.map((x) => x.date)
    test('the start date, the session time and the time zone', () => {
      assert.deepEqual(only(change({ startsOn: '2027-03-01' })), ['2027-03-20'])
      assert.deepEqual(only(change({ end: '02:15' })), ['2027-03-20'])
      assert.deepEqual(only(afterZoneChange(answered)), ['2027-03-20'])
      const chicago = { ...night, timezone: 'America/Chicago' }
      assert.equal(repeatPlan(afterZoneChange(answered), chicago)!.rows.find((r) => r.slotDate === '2027-03-20')!.included, false, 'still unticked in the new zone')
    })
    test('a start date that moves past it and back: the date is unticked again', () => {
      const away = change({ startsOn: '2027-03-21' })
      assert.deepEqual(only(away), ['2027-03-20'])
      const back = keepValidAnswers(away, { ...away, startsOn: '2027-03-06' }, night)
      assert.equal(repeatPlan(back, night)!.rows.find((r) => r.slotDate === '2027-03-20')!.included, false)
      assert.deepEqual(repeatBody(back, night)!.skipped, [{ rule: 'r1', date: '2027-03-20' }])
    })
    test('one day\'s session time, and "Different times" on and off', () => {
      const on = withDifferentTimes(answered, true)
      const retimed = keepValidAnswers(on, { ...on, dayTimes: { 6: { start: '22:00', end: '01:00' } } }, night)
      assert.deepEqual(retimed.skipped, [{ rule: 'd6', date: '2027-03-20' }])
      assert.deepEqual(withDifferentTimes(retimed, false).skipped, [{ rule: 'r1', date: '2027-03-20' }])
    })
  })
})
