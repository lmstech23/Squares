import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  chooseUnfinished, continueHref, continueLabel, UNTITLED_EVENT, type UnfinishedWork,
} from './unfinishedWork.ts'

// M1a slice B (12.49 ruling 1, 12.52 ruling 2; review sheet Board 1).
//
// THE SELECTION RULE HAS TO BE TOTAL. 12.52 ruling 2 asks for "deterministic
// selection when a signed-in organizer has multiple unfinished events", and the
// failure it prevents is a landing page that offers a different draft on every
// reload - which is what happens when two rows tie and the order comes from the
// database.

const at = (iso: string) => new Date(iso)

const work = (over: Partial<UnfinishedWork> = {}): UnfinishedWork => ({
  draftId: 'd1',
  eventId: null,
  title: 'A party',
  touchedAt: at('2026-12-01T10:00:00Z'),
  createdAt: at('2026-12-01T09:00:00Z'),
  ...over,
})

describe('chooseUnfinished', () => {
  test('nothing to continue', () => {
    assert.equal(chooseUnfinished([]), null)
  })

  test('one piece of work is the answer', () => {
    const w = work()
    assert.equal(chooseUnfinished([w]), w)
  })

  test('rule 1: the most recently touched wins', () => {
    const older = work({ draftId: 'a', touchedAt: at('2026-12-01T10:00:00Z') })
    const newer = work({ draftId: 'b', touchedAt: at('2026-12-01T11:00:00Z') })
    assert.equal(chooseUnfinished([older, newer])?.draftId, 'b')
    assert.equal(chooseUnfinished([newer, older])?.draftId, 'b')
  })

  test('rule 2: tied on touch, the newer piece of work wins', () => {
    const t = at('2026-12-01T10:00:00Z')
    const a = work({ draftId: 'a', touchedAt: t, createdAt: at('2026-11-30T00:00:00Z') })
    const b = work({ draftId: 'b', touchedAt: t, createdAt: at('2026-12-01T00:00:00Z') })
    assert.equal(chooseUnfinished([a, b])?.draftId, 'b')
    assert.equal(chooseUnfinished([b, a])?.draftId, 'b')
  })

  test('rule 3: tied on both, the higher id wins - never a coin toss', () => {
    const t = at('2026-12-01T10:00:00Z')
    const c = at('2026-12-01T09:00:00Z')
    const a = work({ draftId: 'aaa', touchedAt: t, createdAt: c })
    const b = work({ draftId: 'bbb', touchedAt: t, createdAt: c })
    assert.equal(chooseUnfinished([a, b])?.draftId, 'bbb')
    assert.equal(chooseUnfinished([b, a])?.draftId, 'bbb', 'input order must not matter')
  })

  test('the same set in any order gives the same answer', () => {
    const t = at('2026-12-01T10:00:00Z')
    const items = [
      work({ draftId: 'a', touchedAt: t }),
      work({ draftId: 'b', touchedAt: t }),
      work({ draftId: 'c', touchedAt: at('2026-12-01T09:00:00Z') }),
      work({ draftId: 'd', eventId: 'e1', touchedAt: t }),
    ]
    const first = chooseUnfinished(items)?.draftId
    assert.equal(chooseUnfinished([...items].reverse())?.draftId, first)
    assert.equal(chooseUnfinished([items[2], items[0], items[3], items[1]])?.draftId, first)
  })

  test('a converted event competes on equal terms with an unconverted draft', () => {
    const draft = work({ draftId: 'd', touchedAt: at('2026-12-01T10:00:00Z') })
    const converted = work({ draftId: 'e', eventId: 'ev1', touchedAt: at('2026-12-01T12:00:00Z') })
    assert.equal(chooseUnfinished([draft, converted])?.eventId, 'ev1')
  })

  test('an unusable timestamp does not win by accident', () => {
    const good = work({ draftId: 'good', touchedAt: at('2026-12-01T10:00:00Z') })
    const broken = work({ draftId: 'zzz', touchedAt: new Date('not a date') })
    assert.equal(chooseUnfinished([broken, good])?.draftId, 'good')
  })
})

describe('Board 1 copy and link', () => {
  test('the name, when it has one', () => {
    assert.equal(continueLabel(work({ title: 'Skyline All-White Day Party' })), 'Skyline All-White Day Party')
    assert.equal(continueLabel(work({ title: '  Trimmed  ' })), 'Trimmed')
  })

  test('"Untitled event" when it has none', () => {
    assert.equal(continueLabel(work({ title: null })), UNTITLED_EVENT)
    assert.equal(continueLabel(work({ title: '' })), UNTITLED_EVENT)
    assert.equal(continueLabel(work({ title: '   ' })), UNTITLED_EVENT)
  })

  test('the link is the draft URL, converted or not', () => {
    assert.equal(continueHref(work({ draftId: 'abc' })), '/events/drafts/abc')
    assert.equal(continueHref(work({ draftId: 'abc', eventId: 'ev1' })), '/events/drafts/abc')
  })
})
