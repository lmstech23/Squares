import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { validateDraftDetails, repeatFrom, withRepeat, ruleFromRepeat, DRAFT_DETAILS_VERSION } from './draftDetails.ts'

// R1: the `repeat` key of the draft details document (R1-SCOPE 3.1). Every
// existing document must validate exactly as before; unknown keys are still
// refused; a malformed repeat is refused, never half-stored.

const V = DRAFT_DETAILS_VERSION
/** The validated repeat of a document that must be valid. */
function storedRepeat(value: unknown) {
  const c = validateDraftDetails(DRAFT_DETAILS_VERSION, { sections: [], repeat: value })
  assert.ok(c.ok && c.details?.repeat, JSON.stringify(c))
  return c.details.repeat
}
const good = { frequency: 'WEEKLY', firstDate: '2026-12-11', startTime: '23:00', endTime: '06:00', ending: 'AFTER_COUNT', count: 6, skipped: [] }

describe('existing documents are unchanged by R1', () => {
  const docs: unknown[] = [
    null,
    { sections: [] },
    { sections: [{ name: 'Booth', guestCount: 6, priceCents: 30000, quantity: 4, sortOrder: 0 }], sectionsOn: true },
    { sections: [], ticketsOn: true, ticketsFree: true, directionsOff: true, guestChangesOff: true },
    { sections: [], startDate: '2027-01-08', startTime: '21:00' },
  ]
  for (const d of docs) {
    test(`validates exactly as before: ${JSON.stringify(d)}`, () => {
      const r = validateDraftDetails(V, d)
      assert.ok(r.ok)
      assert.deepEqual(r.details, d === null ? null : d)
      assert.equal(repeatFrom(d), null)
    })
  }
  test('an unknown key is still refused', () => {
    assert.ok(!validateDraftDetails(V, { sections: [], repeats: good }).ok)
  })
})

describe('the repeat choice', () => {
  test('a complete choice is kept, sorted and normalised', () => {
    const r = validateDraftDetails(V, { sections: [], repeat: { ...good, skipped: ['2027-01-01', '2026-12-25'] } })
    assert.ok(r.ok)
    assert.deepEqual(r.details!.repeat, { ...good, skipped: ['2026-12-25', '2027-01-01'] })
  })
  test('a choice with no ending yet is kept (no ending is pre-selected)', () => {
    const { ending: _e, count: _c, ...rest } = good
    const r = validateDraftDetails(V, { sections: [], repeat: rest })
    assert.ok(r.ok)
    assert.equal(r.details!.repeat!.ending, undefined)
  })
  const refused: [string, unknown][] = [
    ['401 dates', { ...good, count: 401 }],
    ['1 date', { ...good, count: 1 }],
    ['"after" with no number', { ...good, count: undefined }],
    ['a count with "on a date"', { ...good, ending: 'ON_DATE', until: '2027-03-01' }],
    ['"on a date" with no date', { ...good, ending: 'ON_DATE', count: undefined }],
    ['a week of the month on a weekly repeat', { ...good, monthWeek: 'SECOND' }],
    ['monthly by weekday with no week', { ...good, frequency: 'MONTHLY_BY_WEEKDAY' }],
    ['an unknown frequency', { ...good, frequency: 'YEARLY' }],
    ['the original date unticked', { ...good, skipped: ['2026-12-11'] }],
    ['a date unticked twice', { ...good, skipped: ['2026-12-25', '2026-12-25'] }],
    ['a bad start time', { ...good, startTime: '25:00' }],
    ['an unknown field', { ...good, colour: 'red' }],
    ['a clock-change answer with both a time and a pick', { ...good, times: { '2027-03-14': { start: { time: '03:30', which: 'EARLIER' } } } }],
    ['a clock-change answer that is not a date', { ...good, times: { soon: { start: { time: '03:30' } } } }],
  ]
  for (const [label, repeat] of refused) {
    test(`refused: ${label}`, () => {
      const r = validateDraftDetails(V, { sections: [], repeat })
      assert.ok(!r.ok, label)
      assert.ok(r.errors.every((e) => e.field.startsWith('details.repeat')), JSON.stringify(r.errors))
    })
  }
  test('withRepeat sets and removes the choice and keeps every other key exactly', () => {
    const doc = { sections: [], ticketsOn: true as const, directionsOff: true as const }
    const set = withRepeat(doc, storedRepeat(good))!
    assert.deepEqual({ ...set, repeat: undefined }, { ...doc, repeat: undefined })
    assert.equal(repeatFrom(set)!.count, 6)
    assert.deepEqual(withRepeat(set, null), doc)
    assert.equal(withRepeat(null, null), null)
  })
  test('ruleFromRepeat gives planSeries the event\'s time zone', () => {
    const rule = ruleFromRepeat(storedRepeat(good), 'America/Los_Angeles')
    assert.equal(rule.timezone, 'America/Los_Angeles')
    assert.equal(rule.count, 6)
    assert.deepEqual(rule.times, {})
  })
})
