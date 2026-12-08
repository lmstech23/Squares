import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { afterReading, overlayShown, READ_DWELL_MS, type Phase } from './uploadPhases.ts'
import { EMPTY_FIELDS, fieldsAfterReplacement, type EditorFields } from './editorFields.ts'
import { hasUnsavedEdits } from './leaveEditor.ts'

// §12.108: H-019 (the reading overlay) and the editor's side of "Upload new
// flyer". No browser, no network.

function run(found: number, stays: boolean) {
  const phases: Phase[] = []
  let delivered = 0
  let pending: { fn: () => void; ms: number } | null = null
  afterReading({
    found,
    stays,
    deliver: () => { delivered++ },
    setPhase: (p) => phases.push(p),
    schedule: (fn, ms) => { pending = { fn, ms } },
  })
  return {
    phases, get delivered() { return delivered }, pending: () => pending,
    current: () => phases[phases.length - 1],
  }
}

describe('H-019 - the reading overlay completes and clears', () => {
  test('Upload new flyer: details shown, then the overlay is CLEARED as the result is handed over', () => {
    const r = run(3, true)
    assert.equal(r.current(), 'read')
    assert.ok(overlayShown(r.current()), 'the ticked details are on screen')
    assert.equal(r.delivered, 0, 'held for the dwell')
    assert.equal(r.pending()!.ms, READ_DWELL_MS)

    r.pending()!.fn()
    assert.equal(r.delivered, 1)
    assert.equal(r.current(), 'idle')
    assert.equal(overlayShown(r.current()), false, 'THE CONFIRMATION IS REACHABLE')
  })

  test('Upload new flyer with nothing to show: cleared at once', () => {
    const r = run(0, true)
    assert.equal(r.delivered, 1)
    assert.equal(r.current(), 'idle')
    assert.equal(r.pending(), null)
  })

  test('a first upload that navigates away keeps the overlay until the editor replaces it', () => {
    const r = run(3, false)
    r.pending()!.fn()
    assert.equal(r.delivered, 1)
    assert.equal(r.current(), 'read', 'no flash of the landing page')
  })

  test('the overlay is shown only while uploading or reading', () => {
    assert.deepEqual(
      (['idle', 'uploading', 'reading', 'read', 'refused'] as Phase[]).map(overlayShown),
      [false, true, true, true, false],
    )
  })
})

const saved: EditorFields = {
  ...EMPTY_FIELDS,
  title: 'FAMILY FUN DAY', date: '2027-04-17', start: '11:00', end: '15:00',
  timezone: 'America/New_York', venueName: 'OAKWOOD COMMUNITY PARK',
}

describe('the form after an answer to "Overwrite existing details?" (§12.125)', () => {
  const server: EditorFields = {
    ...EMPTY_FIELDS,
    title: '25th Church Anniversary Celebration', date: '2027-05-16', start: '10:30',
    timezone: 'America/New_York', venueName: 'New Hope Worship Center',
  }
  const onScreen: EditorFields = { ...saved, capacity: '80', titleFont: 'CONDENSED' }

  test('Yes: the clean slate, unsaved typing discarded, page style kept', () => {
    const after = fieldsAfterReplacement('REPLACE', server, onScreen, saved)
    assert.equal(after.fields.title, '25th Church Anniversary Celebration')
    assert.equal(after.fields.capacity, '')
    assert.equal(after.fields.end, '', 'nothing carried over from the old flyer')
    assert.equal(after.fields.titleFont, 'CONDENSED', 'page style untouched')
    assert.equal(
      hasUnsavedEdits({ ...after.fields, titleFont: after.saved.titleFont }, after.saved),
      false,
      'no unsaved details left - only the page style on screen, which neither answer touches',
    )
  })

  test('No: only the picture changed - the form is exactly as it was, unsaved typing included', () => {
    const after = fieldsAfterReplacement('KEEP', server, onScreen, saved)
    assert.deepEqual(after.fields, onScreen)
    assert.deepEqual(after.saved, saved)
    assert.equal(after.fields.title, 'FAMILY FUN DAY', "the new flyer's details are not applied")
  })
})
