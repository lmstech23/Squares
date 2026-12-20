import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  NO_REPEAT, UNTIL_MISSING, canContinue, carryIn, repeatBody, repeatPlan, repeatStateFrom, scheduleProblem,
  type RepeatState,
} from '@/lib/events/repeatState'
import { validateDraftSchedule } from '@/domain/scheduling/schedule'
import { INITIAL_SCHEDULING_SETTINGS } from '@/domain/scheduling/settings'

// §12.223-§12.228, ON THE BUILT SCHEDULING STEP.
//
//   item 5   "Never end" ticked: the date is set aside and the line says how far
//            Daali creates sessions; "Your dates" shows the count and last date
//   item 6   "Never end" creates what the existing limits allow (12 months,
//            60 upcoming, 60 per publish); nothing is generated later
//   item 8   the tick and the date come back from what is saved
//   item 11  every refused "Save and continue" has a plain-words reason and the
//            field it belongs beside
//
// PURE: no database. The publish of a "Never end" schedule against the test
// database is in src/db/scheduling-g7.integration.test.ts.

const TODAY = '2026-12-19'
const F = { date: '2027-01-05', start: '18:00', end: '19:00', timezone: 'America/New_York' }
const weekly = (patch: Partial<RepeatState> = {}): RepeatState => ({ ...carryIn(F), frequency: 'WEEKLY', weekdays: [2], ...patch })
const STEP = readFileSync(new URL('../../app/events/_components/scheduling-step.tsx', import.meta.url), 'utf8')

describe('§12.223-§12.225 item 5: "Never end" on the screen', () => {
  test('the line under the tick box is her approved wording, from the existing limits', () => {
    assert.equal(INITIAL_SCHEDULING_SETTINGS.horizonMonths, 12)
    assert.equal(INITIAL_SCHEDULING_SETTINGS.upcomingMax, 60)
    assert.ok(STEP.includes('Daali creates your sessions for the next {INITIAL_SCHEDULING_SETTINGS.horizonMonths} months, up to {INITIAL_SCHEDULING_SETTINGS.upcomingMax}. You can add more as they pass.'))
  })
  test('"Repeat until" is a date field, greyed out and not required when "Never end" is ticked; "Never end" is its own tick box', () => {
    assert.match(STEP, /<Field label="Repeat until">\s*<input type="date" data-field="schedule-until" disabled=\{never\}/)
    assert.match(STEP, /type="checkbox" data-field="schedule-never-end" checked=\{never\}/)
    assert.ok(STEP.includes('background: PAGE, color: MUTED'), 'greyed with the app\'s own page and muted colours')
    assert.equal(scheduleProblem(weekly({ ending: 'NEVER', until: '' }), repeatPlan(weekly({ ending: 'NEVER' }), F, TODAY)), null, 'no date needed')
  })
  test('the old control is gone: no "Ends", no "Choose when it ends", no "After a number of sessions", no removed lines', () => {
    for (const gone of ['>Ends<', 'Choose when it ends', 'After a number of sessions', 'Both choices come from your start date', 'Pick at least 2 dates. One session a day for now.']) {
      assert.ok(!STEP.includes(gone), gone)
    }
  })
  test('"Your dates" header names the count and the last date with "Never end"', () => {
    assert.ok(STEP.includes("horizonCut || never ? `last date ${longDay(created[created.length - 1].slotDate)}`"))
  })
})

describe('§12.223-§12.225 item 6: "Never end" creates what the limits allow, nothing more', () => {
  test('every Tuesday from Jan 5, 2027: the 12-month horizon stops it at Dec 14, 2027 - 50 sessions (V5UntilNever)', () => {
    const p = repeatPlan(weekly({ ending: 'NEVER' }), F, TODAY)!
    assert.deepEqual(p.errors, [])
    assert.equal(p.created.length, 50)
    assert.equal(p.created[0].slotDate, '2027-01-05')
    assert.equal(p.created[p.created.length - 1].slotDate, '2027-12-14')
  })
  test('daily from Jan 5, 2027: the 60 upcoming limit stops it at Mar 5, 2027', () => {
    const p = repeatPlan({ ...carryIn(F), frequency: 'DAILY', ending: 'NEVER' }, F, TODAY)!
    assert.deepEqual(p.errors, [])
    assert.equal(p.created.length, 60)
    assert.equal(p.created[59].slotDate, '2027-03-05')
  })
  test('the same dates as a "Repeat until" date at the horizon: nothing extra is invented', () => {
    const never = repeatPlan(weekly({ ending: 'NEVER' }), F, TODAY)!.created.map((r) => r.slotDate)
    const dated = repeatPlan(weekly({ ending: 'ON_DATE', until: '2027-12-19' }), F, TODAY)!.created.map((r) => r.slotDate)
    assert.deepEqual(never, dated)
  })
  test('saved as { kind: "NEVER" }, which the server\'s strict reader accepts; anything else on it is refused', () => {
    const body = repeatBody(weekly({ ending: 'NEVER' }), F)!
    assert.deepEqual(body.ending, { kind: 'NEVER' })
    assert.ok(validateDraftSchedule(body).ok)
    assert.ok(!validateDraftSchedule({ ...body, ending: { kind: 'NEVER', count: 5 } }).ok)
  })
  test('N4 unchanged: no ending at all is still "not chosen", and refused with a repeating rule', () => {
    const p = repeatPlan(weekly({ ending: null }), F, TODAY)!
    assert.deepEqual(p.errors.map((e) => e.message), ['Choose how this event ends.'])
  })
})

describe('§12.223-§12.225 item 8: the tick and the date come back', () => {
  test('"Never end" ticked: saved, read back, ticked again; saving it again saves the same', () => {
    const s = weekly({ ending: 'NEVER' })
    const back = repeatStateFrom(repeatBody(s, F))
    assert.equal(back.ending, 'NEVER')
    assert.deepEqual(repeatBody(back, F), repeatBody(s, F))
  })
  test('a date chosen: the date comes back and "Never end" stays unticked', () => {
    const back = repeatStateFrom(repeatBody(weekly({ ending: 'ON_DATE', until: '2027-01-26' }), F))
    assert.deepEqual([back.ending, back.until], ['ON_DATE', '2027-01-26'])
  })
})

describe('§12.228 item 11: a refused "Save and continue" always says why, beside its field', () => {
  const at = (s: RepeatState, f = F) => scheduleProblem(s, repeatPlan(s, f, TODAY))
  test('THE DEFECT: Custom dates with one date - refused with the planner\'s own message, beside the dates', () => {
    const s: RepeatState = { ...carryIn(F), frequency: 'CUSTOM', custom: [{ date: '2027-01-05', start: '18:00', end: '19:00' }] }
    assert.equal(canContinue(s, repeatPlan(s, F, TODAY)), false)
    assert.deepEqual(at(s), { at: 'dates', message: 'A repeating event needs at least 2 dates.' })
  })
  test('no "Repeat until" date and "Never end" unticked: her words, beside "Repeat until"', () => {
    assert.deepEqual(at(weekly({ ending: null, until: '' })), { at: 'until', message: UNTIL_MISSING })
    assert.equal(UNTIL_MISSING, 'Choose a date, or tick Never end.')
  })
  test('an unanswered clock-change night: beside the date marked', () => {
    // Every Sunday at 2:30 AM from Mar 7, 2027: Mar 14 has no 2:30 AM in New York.
    const f = { date: '2027-03-07', start: '02:30', end: '03:30', timezone: 'America/New_York' }
    const s: RepeatState = { ...carryIn(f), frequency: 'WEEKLY', weekdays: [0], ending: 'ON_DATE', until: '2027-03-28' }
    const p = at(s, f)!
    assert.equal(p.at, 'clock')
    assert.match(p.message, /^Choose a time for the date marked below, or skip it\.$/)
  })
  test('no weekday chosen: beside "Repeat on"', () => {
    assert.deepEqual(at(weekly({ weekdays: [], ending: 'NEVER' })), { at: 'weekdays', message: 'Choose at least one day to repeat on.' })
  })
  test('no schedule yet (nothing Daali can plan): "Choose a schedule first."', () => {
    const s = weekly({ ending: 'NEVER' })
    assert.deepEqual(scheduleProblem(s, null), { at: 'yourDates', message: 'Choose a schedule first.' })
    assert.deepEqual(at({ ...s, startsOn: '' }), { at: 'startsOn', message: 'Choose a start date.' })
  })
  test('NEVER SILENT: across many states, a refusal (canContinue false) always has a message, and no message where canContinue allows', () => {
    const states: RepeatState[] = []
    for (const frequency of ['DAILY', 'WEEKLY', 'EVERY_TWO_WEEKS', 'MONTHLY', 'CUSTOM'] as const) {
      for (const ending of [null, 'ON_DATE', 'NEVER'] as const) {
        for (const until of ['', '2027-01-01', '2027-02-20']) {
          for (const weekdays of [[], [2], [2, 4]]) {
            for (const custom of [[], [{ date: '2027-01-05', start: '18:00', end: '19:00' }], [{ date: '2027-01-05', start: '18:00', end: '19:00' }, { date: '2027-01-09', start: '', end: '' }], [{ date: '2027-01-05', start: '18:00', end: '19:00' }, { date: '2027-01-09', start: '10:00', end: '11:00' }]]) {
              for (const start of ['18:00', '']) {
                states.push({ ...NO_REPEAT, ...carryIn(F), frequency, ending, until, weekdays, custom, start, monthly: frequency === 'MONTHLY' ? 'BY_DATE' : '' })
              }
            }
          }
        }
      }
    }
    let refused = 0
    for (const s of states) {
      const plan = repeatPlan(s, F, TODAY)
      const problem = scheduleProblem(s, plan)
      if (!canContinue(s, plan)) {
        refused++
        assert.ok(problem && problem.message.trim().length > 0, `silent refusal: ${JSON.stringify(s)}`)
      } else {
        assert.equal(problem, null, `refused where the step may continue: ${JSON.stringify(s)} -> ${JSON.stringify(problem)}`)
      }
    }
    assert.ok(refused > 100, `the sweep reaches refusals (${refused} of ${states.length})`)
  })
  test('the one addition: an "After N sessions" ending from before §12.223 asks for a date or "Never end" instead of continuing hidden', () => {
    assert.deepEqual(at(weekly({ ending: 'AFTER_COUNT', count: '8' })), { at: 'until', message: UNTIL_MISSING })
  })
  test('every place a refusal points is drawn on the step, as an alert the editor scrolls to', () => {
    for (const where of ['weekdays', 'startsOn', 'time', 'dates', 'until', 'clock', 'yourDates']) assert.ok(STEP.includes(`refusalAt('${where}')`), where)
    assert.ok(STEP.includes('role="alert" data-refusal'))
    const editor = readFileSync(new URL('../../app/events/drafts/[draftId]/editor.tsx', import.meta.url), 'utf8')
    assert.ok(editor.includes("document.querySelector('.dr-main [data-refusal]')"))
    assert.ok(editor.includes('stepRefusal(repeat, seriesPlan) !== null'))
  })
})
