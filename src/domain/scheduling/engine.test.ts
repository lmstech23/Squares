import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { planSeries, SERIES_MAX, type RepeatRule } from '../seriesDates.ts'
import { planSchedule, findOverlap, longDay, type Schedule, type ScheduleRule, type PlanLimits } from './engine.ts'
import { scheduleFromRule } from './schedule.ts'
import { INITIAL_SCHEDULING_SETTINGS, horizonEnd } from './settings.ts'

// G5 (SCHEDULING-SCOPE.md §5.4, appendix AC1): the scheduling engine, pure.
// 2027's US clock changes: forward Sun Mar 14, back Sun Nov 7.

const S = INITIAL_SCHEDULING_SETTINGS
const limits = (over: Partial<PlanLimits> = {}): PlanLimits => ({
  upcomingMax: S.upcomingMax, seriesMin: S.seriesMin, horizonEnd: horizonEnd('2026-12-19', S.horizonMonths),
  horizonMonths: S.horizonMonths, scanLimit: S.scanLimit, ...over,
})
const r = (over: Partial<ScheduleRule> & { key: string }): ScheduleRule => ({
  kind: 'WEEKLY', weekdays: [2], monthWeek: null, anchorDate: '2027-01-05', startTime: '18:00', endTime: '19:00', endsBefore: null, ...over,
})
const sched = (rules: ScheduleRule[], over: Partial<Schedule> = {}): Schedule => ({
  timezone: 'America/New_York', rules, ending: { kind: 'AFTER_COUNT', count: 8 }, exceptions: [], ...over,
})
const days = (s: Schedule, l = limits()) => planSchedule(s, l).created.map((c) => c.slotDate)
const errs = (s: Schedule, l = limits()) => planSchedule(s, l).errors.map((e) => e.message)

describe('N1: several weekdays', () => {
  test('weekly on Tue and Thu from Tue Jan 5, 2027: the mockup\'s 8 sessions', () => {
    assert.deepEqual(days(sched([r({ key: 'a', weekdays: [2, 4] })])),
      ['2027-01-05', '2027-01-07', '2027-01-12', '2027-01-14', '2027-01-19', '2027-01-21', '2027-01-26', '2027-01-28'])
  })
  test('every two weeks on Tue and Sat: the week holding the first day, then every other week', () => {
    assert.deepEqual(days(sched([r({ key: 'a', kind: 'EVERY_TWO_WEEKS', weekdays: [2, 6] })], { ending: { kind: 'AFTER_COUNT', count: 6 } })),
      ['2027-01-05', '2027-01-09', '2027-01-19', '2027-01-23', '2027-02-02', '2027-02-06'])
  })
  test('a start date that is not one of the days begins at the next chosen day', () => {
    assert.deepEqual(days(sched([r({ key: 'a', weekdays: [2, 4], anchorDate: '2027-01-06' })], { ending: { kind: 'AFTER_COUNT', count: 3 } })),
      ['2027-01-07', '2027-01-12', '2027-01-14'])
  })
})

describe('N2: times by weekday', () => {
  test('Tue 6 PM and Sat 10 AM, two rules, merge in date order with their own times', () => {
    const p = planSchedule(sched([r({ key: 'tue', weekdays: [2], startTime: '18:00', endTime: '19:00' }), r({ key: 'sat', weekdays: [6], startTime: '10:00', endTime: '11:00' })],
      { ending: { kind: 'AFTER_COUNT', count: 4 } }), limits())
    assert.deepEqual(p.created.map((c) => [c.slotDate, c.ruleKey, c.slotStartTime]),
      [['2027-01-05', 'tue', '18:00'], ['2027-01-09', 'sat', '10:00'], ['2027-01-12', 'tue', '18:00'], ['2027-01-16', 'sat', '10:00']])
    assert.equal(p.created[1].startsAt!.toISOString(), '2027-01-09T15:00:00.000Z')
    assert.deepEqual(p.errors, [])
  })
})

describe('N3: hand-picked dates', () => {
  test('one-date rules alone: the mockup\'s three custom dates, each with its own time', () => {
    const p = planSchedule(sched([
      r({ key: 'd1', kind: 'ONE_DATE', weekdays: null, anchorDate: '2027-01-09', startTime: '10:00', endTime: '11:00' }),
      r({ key: 'd2', kind: 'ONE_DATE', weekdays: null, anchorDate: '2027-01-24', startTime: '14:00', endTime: '16:00' }),
      r({ key: 'd3', kind: 'ONE_DATE', weekdays: null, anchorDate: '2027-02-19', startTime: '18:30', endTime: '20:00' }),
    ], { ending: null }), limits())
    assert.deepEqual(p.created.map((c) => [c.slotDate, c.slotStartTime]), [['2027-01-09', '10:00'], ['2027-01-24', '14:00'], ['2027-02-19', '18:30']])
    assert.deepEqual(p.errors, [])
  })
  test('one-date rules mixed with a repeating rule', () => {
    assert.deepEqual(days(sched([r({ key: 'w' }), r({ key: 'x', kind: 'ONE_DATE', weekdays: null, anchorDate: '2027-01-15', startTime: '12:00', endTime: '13:00' })],
      { ending: { kind: 'AFTER_COUNT', count: 4 } })), ['2027-01-05', '2027-01-12', '2027-01-15', '2027-01-19'])
  })
})

describe('N4: an empty ending', () => {
  test('accepted for hand-picked dates only', () => {
    assert.deepEqual(errs(sched([r({ key: 'a', kind: 'ONE_DATE', weekdays: null, anchorDate: '2027-01-09' }), r({ key: 'b', kind: 'ONE_DATE', weekdays: null, anchorDate: '2027-01-16' })], { ending: null })), [])
  })
  test('refused when any rule repeats', () => {
    assert.deepEqual(errs(sched([r({ key: 'a' }), r({ key: 'b', kind: 'ONE_DATE', weekdays: null, anchorDate: '2027-01-16' })], { ending: null })), ['Choose how this event ends.'])
  })
})

describe('N5-N8: one a day, duplicates, overlaps', () => {
  test('N5: two sessions on one local day from two rules are refused (first release)', () => {
    const e = errs(sched([r({ key: 'am', startTime: '10:00', endTime: '11:00' }), r({ key: 'pm', startTime: '18:00', endTime: '19:00' })]))
    assert.ok(e.includes('One session a day for now: Tue, Jan 5 has 2.'), e.join(' | '))
  })
  test('N6: the same start from two different rules is refused (the §12.202 example)', () => {
    const e = errs(sched([r({ key: 'tue' }), r({ key: 'jan6', kind: 'ONE_DATE', weekdays: null, anchorDate: '2027-01-05' })]))
    assert.ok(e.includes('The same session appears twice: Tue, Jan 5 at 6:00 PM.'), e.join(' | '))
  })
  test('N7: two equal starts with no end time overlap - R1\'s check missed this', () => {
    const at = new Date('2027-01-05T23:00:00Z')
    const pair = [{ id: 'a', startsAt: at, endsAt: null }, { id: 'b', startsAt: new Date(at), endsAt: null }]
    assert.deepEqual(findOverlap(pair)?.map((x) => x.id), ['a', 'b'])
    // R1's rule: a's end (its start, with no end) > b's start - false for equal starts.
    const r1Says = pair[0].startsAt.getTime() > pair[1].startsAt.getTime()
    assert.equal(r1Says, false)
    const e = errs(sched([r({ key: 'a', endTime: null }), r({ key: 'b', kind: 'ONE_DATE', weekdays: null, anchorDate: '2027-01-05', endTime: null })]))
    assert.ok(e.some((m) => /appears twice|overlap/.test(m)), e.join(' | '))
  })
  test('N8: an overlap across rules is refused (Tue 11 PM-6 AM and a one-date Wed 5 AM)', () => {
    const e = errs(sched([
      r({ key: 'night', startTime: '23:00', endTime: '06:00' }),
      r({ key: 'early', kind: 'ONE_DATE', weekdays: null, anchorDate: '2027-01-06', startTime: '05:00', endTime: '07:00' }),
    ], { ending: { kind: 'AFTER_COUNT', count: 3 } }))
    assert.ok(e.includes('Sessions may not overlap: Tue, Jan 5 runs into Wed, Jan 6.'), e.join(' | '))
  })
  test('no false alarm: the same day and time a week apart, and back-to-back sessions, are fine', () => {
    assert.equal(findOverlap([{ startsAt: new Date('2027-01-05T23:00:00Z'), endsAt: new Date('2027-01-06T00:00:00Z') }, { startsAt: new Date('2027-01-06T00:00:00Z'), endsAt: null }]), null)
  })
})

describe('N9: limits are parameters, never billing', () => {
  test('the initial settings are 60 upcoming, 12 months, at least 2; no per-publish value until G6', () => {
    assert.deepEqual({ ...S }, { upcomingMax: 60, horizonMonths: 12, seriesMin: 2, scanLimit: 800 })
    assert.ok(!('perPublishMax' in S))
  })
  test('different values passed give different caps', () => {
    const s = sched([r({ key: 'a', kind: 'DAILY', weekdays: null })], { ending: { kind: 'ON_DATE', until: '2027-12-31' } })
    assert.equal(days(s, limits({ upcomingMax: 60 })).length, 60)
    assert.equal(days(s, limits({ upcomingMax: 25 })).length, 25)
    assert.deepEqual(errs(sched([r({ key: 'a' })], { ending: { kind: 'AFTER_COUNT', count: 61 } })), ['A schedule can have up to 60 upcoming sessions. Choose 60 or fewer.'])
    assert.deepEqual(errs(sched([r({ key: 'a' })], { ending: { kind: 'AFTER_COUNT', count: 61 } }), limits({ upcomingMax: 80 })), [])
    assert.ok(errs(sched([r({ key: 'a', kind: 'DAILY', weekdays: null })], { ending: { kind: 'AFTER_COUNT', count: 30 } }), limits({ perPublishMax: 20 }))
      .includes('Up to 20 sessions can be published at once.'))
  })
  test('no scheduling file imports billing, subscription, entitlement, Stripe or credit code', () => {
    const here = fileURLToPath(new URL('.', import.meta.url))
    const files = [...readdirSync(here).filter((f) => f.endsWith('.ts')).map((f) => join(here, f)), fileURLToPath(new URL('../seriesDates.ts', import.meta.url))]
    for (const f of files) {
      const imports = readFileSync(f, 'utf8').split('\n').filter((l) => /^\s*import\b|from\s+['"]/.test(l)).join('\n')
      assert.doesNotMatch(imports, /billing|subscription|entitlement|stripe|credit|plan-tier/i, f)
    }
  })
})

describe('N10: the horizon and the scan bound are said, never silent', () => {
  test('dates stop at 12 months, with a note naming the last date (the mockup: Dec 14, 2027)', () => {
    const p = planSchedule(sched([r({ key: 'a' })], { ending: { kind: 'ON_DATE', until: '2028-06-30' } }), limits({ upcomingMax: 60 }))
    assert.equal(p.created.length, 50)
    assert.equal(p.created[p.created.length - 1].slotDate, '2027-12-14')
    assert.ok(p.notes.includes('Dates stop at Dec 14, 2027. Sessions can be offered up to 12 months ahead.'), p.notes.join(' | '))
    assert.deepEqual(p.errors, [])
    assert.equal(horizonEnd('2026-12-19', 12), '2027-12-18')
    assert.equal(longDay('2027-12-14'), 'Dec 14, 2027')
  })
  test('the scan bound, when reached, is an error that says so', () => {
    const p = planSchedule(sched([r({ key: 'a', kind: 'DAILY', weekdays: null })], { ending: { kind: 'AFTER_COUNT', count: 40 } }), limits({ scanLimit: 10 }))
    assert.ok(p.errors.some((e) => /looked through 10 possible dates and stopped/.test(e.message)))
  })
  test('the upcoming cap on "On a date" is said', () => {
    const p = planSchedule(sched([r({ key: 'a', kind: 'DAILY', weekdays: null })], { ending: { kind: 'ON_DATE', until: '2027-12-01' } }), limits())
    assert.ok(p.notes.includes('A schedule can have up to 60 upcoming sessions. Your last date is Fri, Mar 5.'), p.notes.join(' | '))
  })
})

describe('N11: R1\'s one rule plans exactly as R1 did', () => {
  // R1's own scenarios (seriesDates.test.ts), each planned both ways.
  const base = (over: Partial<RepeatRule>): RepeatRule => ({
    frequency: 'WEEKLY', monthWeek: null, firstDate: '2026-12-11', startTime: '23:00', endTime: '06:00',
    timezone: 'America/Los_Angeles', ending: 'AFTER_COUNT', count: 6, until: null, skipped: [], times: {}, ...over,
  })
  const r1Limits = limits({ upcomingMax: SERIES_MAX, horizonEnd: '9999-12-31' })
  const cases: [string, RepeatRule][] = [
    ['weekly 6', base({})],
    ['daily 3', base({ frequency: 'DAILY', count: 3 })],
    ['every two weeks 3', base({ frequency: 'EVERY_TWO_WEEKS', count: 3 })],
    ['monthly second Friday', base({ frequency: 'MONTHLY_BY_WEEKDAY', monthWeek: 'SECOND', count: 3 })],
    ['monthly on the 31st', base({ frequency: 'MONTHLY_BY_DATE', firstDate: '2027-01-31', count: 6 })],
    ['monthly on the 30th across two years', base({ frequency: 'MONTHLY_BY_DATE', firstDate: '2026-12-30', count: 4 })],
    ['fifth Friday', base({ frequency: 'MONTHLY_BY_WEEKDAY', monthWeek: 'FIFTH', firstDate: '2027-01-29', count: 4 })],
    ['last Friday', base({ frequency: 'MONTHLY_BY_WEEKDAY', monthWeek: 'LAST', firstDate: '2027-01-29', count: 4 })],
    ['after 6 with Dec 25 unticked', base({ skipped: ['2026-12-25'] })],
    ['ends on a date within 12', base({ ending: 'ON_DATE', count: null, until: '2027-01-15' })],
    ['ends on a date, capped, one unticked', base({ ending: 'ON_DATE', count: null, until: '2029-12-31', skipped: ['2027-01-01'] })],
    ['spring forward, start missing, unanswered', base({ timezone: 'America/New_York', firstDate: '2027-03-07', startTime: '02:30', endTime: null, count: 2 })],
    ['spring forward, answered', base({ timezone: 'America/New_York', firstDate: '2027-03-07', startTime: '02:30', endTime: null, count: 2, times: { '2027-03-14': { start: { time: '03:30' } } } })],
    ['fall back, picked later', base({ timezone: 'America/New_York', firstDate: '2027-10-31', startTime: '01:30', endTime: null, count: 2, times: { '2027-11-07': { start: { which: 'LATER' } } } })],
    ['end on the clock-change night', base({ timezone: 'America/New_York', firstDate: '2027-03-06', startTime: '22:00', endTime: '02:30', count: 2 })],
    ['every day 8 PM to 7 PM', base({ frequency: 'DAILY', startTime: '20:00', endTime: '19:00', count: 3 })],
  ]
  for (const [name, rule] of cases) {
    test(name, () => {
      const old = planSeries(rule)
      const now = planSchedule(scheduleFromRule(rule), r1Limits)
      assert.deepEqual(now.rows.map((x) => ({ date: x.slotDate, original: x.first, included: x.included, addedFor: x.addedFor?.date ?? null, s: x.startsAt?.toISOString() ?? null, e: x.endsAt?.toISOString() ?? null, flags: x.flags })),
        old.rows.map((x) => ({ date: x.date, original: x.original, included: x.included, addedFor: x.addedFor, s: x.startsAt?.toISOString() ?? null, e: x.endsAt?.toISOString() ?? null, flags: x.flags })))
      assert.equal(now.unresolved, old.unresolved)
      // Month notes are word for word R1's; R1's "N dates is the most for now" cap note is the only wording that differs.
      assert.deepEqual(now.notes.filter((n) => /skipped/.test(n)), old.notes.filter((n) => /skipped/.test(n)))
      assert.equal(now.notes.some((n) => n.includes(`up to ${SERIES_MAX} upcoming`)), old.notes.some((n) => n.includes(`${SERIES_MAX} dates is the most`)))
      assert.equal(now.errors.length, old.errors.length)
    })
  }
  test('R1\'s refusals refuse here too: the first date unticked, no ending, an end equal to the start', () => {
    for (const rule of [base({ skipped: ['2026-12-11'] }), base({ ending: null, count: null }), base({ startTime: '18:00', endTime: '18:00' })]) {
      assert.ok(planSeries(rule).errors.length > 0)
      assert.ok(planSchedule(scheduleFromRule(rule), r1Limits).errors.length > 0)
    }
  })
})

describe('N13: withdrawn exceptions are history and change nothing (AC1)', () => {
  test('a withdrawn skip does not hide its slot; a live one does', () => {
    const live = sched([r({ key: 'a' })], { ending: { kind: 'AFTER_COUNT', count: 3 }, exceptions: [{ kind: 'SKIP', ruleKey: 'a', date: '2027-01-12' }] })
    assert.deepEqual(days(live), ['2027-01-05', '2027-01-19', '2027-01-26'])
    const gone = sched([r({ key: 'a' })], { ending: { kind: 'AFTER_COUNT', count: 3 }, exceptions: [{ kind: 'SKIP', ruleKey: 'a', date: '2027-01-12', withdrawn: true }] })
    assert.deepEqual(days(gone), ['2027-01-05', '2027-01-12', '2027-01-19'])
  })
  test('a withdrawn clock-change answer does not resolve a flag; the live replacement does', () => {
    const rule = r({ key: 'a', weekdays: [0], anchorDate: '2027-03-07', startTime: '02:30', endTime: null })
    const withdrawnOnly = planSchedule(sched([rule], { ending: { kind: 'AFTER_COUNT', count: 2 }, exceptions: [{ kind: 'CLOCK_CHOICE', ruleKey: 'a', date: '2027-03-14', start: { time: '03:30' }, withdrawn: true }] }), limits())
    assert.equal(withdrawnOnly.unresolved, 1)
    const replaced = planSchedule(sched([rule], { ending: { kind: 'AFTER_COUNT', count: 2 }, exceptions: [
      { kind: 'CLOCK_CHOICE', ruleKey: 'a', date: '2027-03-14', start: { time: '03:30' }, withdrawn: true },
      { kind: 'CLOCK_CHOICE', ruleKey: 'a', date: '2027-03-14', start: { time: '04:00' } },
    ] }), limits())
    assert.equal(replaced.unresolved, 0)
    assert.equal(replaced.created[1].startsAt!.toISOString(), '2027-03-14T08:00:00.000Z')
  })
  test('two LIVE exceptions of one kind for one slot are refused (the database\'s A21, held here too)', () => {
    const e = errs(sched([r({ key: 'a' })], { exceptions: [{ kind: 'SKIP', ruleKey: 'a', date: '2027-01-12' }, { kind: 'SKIP', ruleKey: 'a', date: '2027-01-12' }] }))
    assert.deepEqual(e, ['Tue, Jan 12 is skipped twice.'])
  })
})

describe('the approved mockup\'s other screens', () => {
  test('After 8 with Thu Jan 14 skipped: 8 are still created and Tue Feb 2 is added for it (V3Replace)', () => {
    const p = planSchedule(sched([r({ key: 'a', weekdays: [2, 4] })], { exceptions: [{ kind: 'SKIP', ruleKey: 'a', date: '2027-01-14' }] }), limits())
    assert.equal(p.created.length, 8)
    assert.equal(p.skippedCount, 1)
    const last = p.created[p.created.length - 1]
    assert.deepEqual([last.slotDate, last.addedFor], ['2027-02-02', { ruleKey: 'a', date: '2027-01-14' }])
  })
  test('monthly on the second Saturday from Sat Jan 9, 2027 (V2Monthly, her ruling 1)', () => {
    assert.deepEqual(days(sched([r({ key: 'm', kind: 'MONTHLY_BY_WEEKDAY', weekdays: null, monthWeek: 'SECOND', anchorDate: '2027-01-09', startTime: '10:00', endTime: '11:00' })], { ending: { kind: 'AFTER_COUNT', count: 12 } })).slice(0, 8),
      ['2027-01-09', '2027-02-13', '2027-03-13', '2027-04-10', '2027-05-08', '2027-06-12', '2027-07-10', '2027-08-14'])
  })
  test('a monthly week the start date does not allow is refused (no free lists, §12.154 c)', () => {
    assert.deepEqual(errs(sched([r({ key: 'm', kind: 'MONTHLY_BY_WEEKDAY', weekdays: null, monthWeek: 'LAST', anchorDate: '2027-01-09' })])), ['Choose how this event repeats.'])
  })
  test('clocks go back: Sat Nov 6, 11 PM to 1:30 AM ends on a time that happens twice (V3ClockBack)', () => {
    const p = planSchedule(sched([r({ key: 'n', weekdays: [6], anchorDate: '2027-10-30', startTime: '23:00', endTime: '01:30' })], { ending: { kind: 'AFTER_COUNT', count: 3 } }), limits())
    assert.deepEqual(p.created[1].flags.map((f) => [f.which, f.kind, f.day]), [['end', 'TWICE', '2027-11-07']])
    assert.equal(p.unresolved, 1)
  })
})
