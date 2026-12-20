import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { UNTIL_MISSING, carryIn, repeatPlan, type RepeatState } from './repeatState.ts'
import { validateDraftSchedule } from '../../domain/scheduling/schedule.ts'

// §12.248: the publish wording (B), the "Never end" line (C), and the editor
// wiring of the clock-change rule (A; the rule itself is in scheduling-g7.test.ts).

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const STEP = read('../../app/events/_components/scheduling-step.tsx')
const EDITOR = read('../../app/events/drafts/[draftId]/editor.tsx')
const ENGINE = read('../../domain/scheduling/engine.ts')
const VALIDATE = read('../../domain/scheduling/schedule.ts')
const ny = { date: '2027-01-05', start: '18:00', end: '19:00', timezone: 'America/New_York' }

describe('B: "Choose a date, or tick Never end." wherever the old words were shown', () => {
  test('publishing a repeating schedule with no ending', () => {
    const s: RepeatState = { ...carryIn(ny), frequency: 'WEEKLY', weekdays: [2], ending: null }
    assert.deepEqual(repeatPlan(s, ny)!.errors.map((e) => e.message), ['Choose a date, or tick Never end.'])
    assert.equal(UNTIL_MISSING, 'Choose a date, or tick Never end.')
  })
  test('the schedule check refuses a broken ending in the same words', () => {
    for (const ending of ['soon', { kind: 'SOMETIME' }]) {
      const r = validateDraftSchedule({ rules: [{ key: 'r1', kind: 'WEEKLY', weekdays: [2], anchorDate: '2027-01-05', startTime: '18:00' }], ending, skipped: [], times: [] })
      assert.equal(r.ok, false)
      assert.ok(!r.ok && r.errors.some((e) => e.message === 'Choose a date, or tick Never end.'), JSON.stringify(r))
    }
  })
  test('the old words are gone from every screen and from the engine and check', () => {
    for (const [name, text] of [['scheduling step', STEP], ['editor', EDITOR], ['engine', ENGINE], ['schedule check', VALIDATE]] as const) {
      assert.ok(!text.includes('Choose how this event ends.'), name)
    }
  })
})

describe('C: the line under "Never end"', () => {
  test('reads exactly "Daali creates your sessions for the next 12 months, up to 60."', () => {
    const line = STEP.slice(STEP.indexOf('data-never-end-note>') + 'data-never-end-note>'.length, STEP.indexOf('</div>', STEP.indexOf('data-never-end-note>')))
    assert.equal(line.trim(), 'Daali creates your sessions for the next {INITIAL_SCHEDULING_SETTINGS.horizonMonths} months, up to {INITIAL_SCHEDULING_SETTINGS.upcomingMax}.')
    const rendered = line.trim().replace('{INITIAL_SCHEDULING_SETTINGS.horizonMonths}', '12').replace('{INITIAL_SCHEDULING_SETTINGS.upcomingMax}', '60')
    assert.equal(rendered, 'Daali creates your sessions for the next 12 months, up to 60.')
  })
  test('"You can add more as they pass." is removed', () => {
    assert.ok(!STEP.includes('You can add more'))
  })
})

describe('A: the editor applies the rule', () => {
  test('every change in the Scheduling step goes through keepValidAnswers', () => {
    assert.ok(EDITOR.includes('onChange={(next) => setRepeat((prev) => keepValidAnswers(prev, next, repeatFields, today))}'))
    assert.ok(!EDITOR.includes('onChange={setRepeat}'))
  })
  test('a changed time zone clears the answers (and only when it really changed from a zone)', () => {
    assert.ok(EDITOR.includes('if (zoneBefore.current && zoneBefore.current !== fields.timezone) setRepeat((r) => afterZoneChange(r))'))
  })
})
