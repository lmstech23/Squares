import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { validateDraftSchedule, scheduleFromDraft, SCHEDULE_SKIPPED_MAX, SCHEDULE_TIMES_MAX } from './schedule.ts'
import { validateDraftDetails, DRAFT_DETAILS_VERSION } from '../draftDetails.ts'

// N12 (SCHEDULING-SCOPE.md §5.4, ruling 20): the draft's new schedule shape is
// checked strictly; R1's flat `repeat` stays valid. Wiring the new shape into
// the details validator is G6; this checks the pure validator and that R1's
// shape is untouched.

const good = {
  rules: [
    { key: 'tue', kind: 'WEEKLY', weekdays: [2], anchorDate: '2027-01-05', startTime: '18:00', endTime: '19:00' },
    { key: 'sat', kind: 'WEEKLY', weekdays: [6], anchorDate: '2027-01-05', startTime: '10:00', endTime: '11:00' },
    { key: 'd1', kind: 'ONE_DATE', anchorDate: '2027-02-19', startTime: '18:30' },
  ],
  ending: { kind: 'AFTER_COUNT', count: 8 },
  skipped: [{ rule: 'sat', date: '2027-01-23' }],
  times: [{ rule: 'tue', date: '2027-03-16', start: { time: '18:30' } }],
}

describe('N12: the draft schedule', () => {
  test('the new shape is accepted and reads as a schedule', () => {
    const v = validateDraftSchedule(good)
    assert.ok(v.ok, JSON.stringify(!v.ok && v.errors))
    const s = scheduleFromDraft(v.ok ? v.schedule : (null as never), 'America/New_York')
    assert.deepEqual(s.rules.map((r) => [r.key, r.kind, r.weekdays, r.endTime]), [['tue', 'WEEKLY', [2], '19:00'], ['sat', 'WEEKLY', [6], '11:00'], ['d1', 'ONE_DATE', null, null]])
    assert.deepEqual(s.exceptions.map((x) => [x.kind, x.ruleKey, x.date]), [['SKIP', 'sat', '2027-01-23'], ['CLOCK_CHOICE', 'tue', '2027-03-16']])
  })
  test('an empty ending is a valid shape (hand-picked dates; the planner decides whether it is allowed)', () => {
    assert.ok(validateDraftSchedule({ ...good, ending: null }).ok)
  })
  const refused: [string, unknown][] = [
    ['an unknown top-level field', { ...good, colour: 'red' }],
    ['no rules', { ...good, rules: [] }],
    ['two rules with one key', { ...good, rules: [good.rules[0], { ...good.rules[1], key: 'tue' }] }],
    ['weekly with no days', { ...good, rules: [{ ...good.rules[0], weekdays: [] }] }],
    ['a day out of range', { ...good, rules: [{ ...good.rules[0], weekdays: [7] }] }],
    ['days on a monthly rule', { ...good, rules: [{ key: 'm', kind: 'MONTHLY_BY_DATE', weekdays: [1], anchorDate: '2027-01-09', startTime: '10:00' }], skipped: [], times: [] }],
    ['monthly by weekday with no week', { ...good, rules: [{ key: 'm', kind: 'MONTHLY_BY_WEEKDAY', anchorDate: '2027-01-09', startTime: '10:00' }], skipped: [], times: [] }],
    ['an unknown frequency', { ...good, rules: [{ ...good.rules[0], kind: 'YEARLY' }] }],
    ['a bad start time', { ...good, rules: [{ ...good.rules[0], startTime: '25:00' }] }],
    ['an end equal to the start', { ...good, rules: [{ ...good.rules[0], endTime: '18:00' }] }],
    ['an unknown rule field', { ...good, rules: [{ ...good.rules[0], label: 'x' }] }],
    ['a count with "on a date"', { ...good, ending: { kind: 'ON_DATE', until: '2027-03-01', count: 3 } }],
    ['an unticked date of no rule', { ...good, skipped: [{ rule: 'nope', date: '2027-01-23' }] }],
    ['a date unticked twice', { ...good, skipped: [good.skipped[0], good.skipped[0]] }],
    ['an answer with a time and a pick', { ...good, times: [{ rule: 'tue', date: '2027-03-16', start: { time: '18:30', which: 'EARLIER' } }] }],
    ['an answer with neither start nor end', { ...good, times: [{ rule: 'tue', date: '2027-03-16' }] }],
    ['too many unticked dates', { ...good, skipped: Array.from({ length: SCHEDULE_SKIPPED_MAX + 1 }, (_, i) => ({ rule: 'tue', date: new Date(Date.UTC(2027, 0, 5 + i)).toISOString().slice(0, 10) })) }],
    ['too many answers', { ...good, times: Array.from({ length: SCHEDULE_TIMES_MAX + 1 }, (_, i) => ({ rule: 'tue', date: new Date(Date.UTC(2027, 0, 5 + i)).toISOString().slice(0, 10), start: { time: '18:00' } })) }],
  ]
  for (const [label, value] of refused) {
    test(`refused: ${label}`, () => {
      const v = validateDraftSchedule(value)
      assert.ok(!v.ok, label)
      assert.ok(!v.ok && v.errors.every((e) => e.field.startsWith('details.schedule')), JSON.stringify(!v.ok && v.errors))
    })
  }
  test('R1\'s flat repeat is still valid in a draft (ruling 20), exactly as before', () => {
    const repeat = { frequency: 'WEEKLY', firstDate: '2026-12-11', startTime: '23:00', endTime: '06:00', ending: 'AFTER_COUNT', count: 6, skipped: [] }
    const v = validateDraftDetails(DRAFT_DETAILS_VERSION, { sections: [], repeat })
    assert.ok(v.ok, JSON.stringify(!v.ok && v.errors))
  })
})
