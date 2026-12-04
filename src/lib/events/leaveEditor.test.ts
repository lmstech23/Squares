import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_FIELDS, type EditorFields, type EditorSection } from './editorFields.ts'
import {
  LEAVE_WARNING_LEAVE, LEAVE_WARNING_RETRY, LEAVE_WARNING_TITLE,
  hasUnsavedEdits, leaveAfterSave, planLeave, shouldPromptOnUnload, warningAfterRetry,
} from './leaveEditor.ts'

/**
 * LEAVING THE EDITOR FOR THE LANDING PAGE - 12.60 ruling 5.
 *
 * The ruling, and the three sentences that pin it down:
 *
 *   "save auto"                 leaving saves the current step by itself
 *   "warn if that step cannot   the warning comes BEFORE the organizer leaves
 *    be saved"
 *   "do not save on step-to-     moving through the rail changes nothing; the
 *    step movement"              edits stay in the editor as they did
 *
 * and the browser's own prompt for closing the tab, reloading and the back
 * button, shown only when something is unsaved.
 */

const fields = (over: Partial<EditorFields> = {}): EditorFields => ({ ...EMPTY_FIELDS, ...over })
const row = (over: Partial<EditorSection> = {}): EditorSection => ({
  name: '', guests: '', price: '', quantity: '1', ...over,
})

const SAVED = fields({
  title: 'Skyline All-White Day Party',
  date: '2026-12-12', start: '14:00', timezone: 'America/New_York',
  venueName: 'The Rooftop',
})

// ---------------------------------------------------------------------------
// What counts as unsaved. This is the question every other decision reads, so
// it is asked of the save payloads rather than of the form state: "unsaved"
// has to mean "the server does not hold this", not "a character was typed".
// ---------------------------------------------------------------------------

describe('hasUnsavedEdits', () => {
  test('a form that matches the event has nothing unsaved', () => {
    assert.equal(hasUnsavedEdits(SAVED, SAVED), false)
  })

  test('an edited field is unsaved', () => {
    assert.equal(hasUnsavedEdits({ ...SAVED, venueName: 'The Terrace' }, SAVED), true)
  })

  test('typing and undoing leaves nothing unsaved', () => {
    const typed = { ...SAVED, title: 'Skyline All-White Day Partyy' }
    assert.equal(hasUnsavedEdits(typed, SAVED), true)
    assert.equal(hasUnsavedEdits({ ...typed, title: SAVED.title }, SAVED), false)
  })

  test('a changed time is unsaved - and the comparison is of instants, not strings', () => {
    assert.equal(hasUnsavedEdits({ ...SAVED, start: '15:00' }, SAVED), true)
  })

  test('page style counts: it is saved with the details', () => {
    assert.equal(hasUnsavedEdits({ ...SAVED, titleFont: 'CONDENSED' }, SAVED), true)
    assert.equal(hasUnsavedEdits({ ...SAVED, pageTheme: 'NAVY_GOLD' }, SAVED), true)
  })

  test('adding the Sections step is unsaved even before a row is filled in', () => {
    const on = { ...SAVED, sectionsOn: true, sections: [row()] }
    assert.equal(hasUnsavedEdits(on, SAVED), true)
  })

  test('an edited section row is unsaved', () => {
    const before = { ...SAVED, sectionsOn: true, sections: [row({ name: 'VIP', guests: '4', price: '250' })] }
    const after = { ...before, sections: [row({ name: 'VIP', guests: '6', price: '250' })] }
    assert.equal(hasUnsavedEdits(after, before), true)
    assert.equal(hasUnsavedEdits(before, before), false)
  })

  test('removing the Sections step is unsaved - the rows have to come off the event', () => {
    const before = { ...SAVED, sectionsOn: true, sections: [row({ guests: '4', price: '250' })] }
    assert.equal(hasUnsavedEdits({ ...before, sectionsOn: false, sections: [] }, before), true)
  })
})

// ---------------------------------------------------------------------------
// "save auto", and only on the way out.
// ---------------------------------------------------------------------------

describe('leaving for the landing page (12.60, ruling 5)', () => {
  test('unsaved edits are saved first', () => {
    assert.equal(planLeave({ dirty: true }), 'SAVE_FIRST')
  })

  test('with nothing unsaved, no request is made', () => {
    assert.equal(planLeave({ dirty: false }), 'LEAVE')
  })

  test('a save that lands lets the organizer go', () => {
    assert.equal(leaveAfterSave({ details: 'saved', sections: 'saved' }), 'LEAVE')
  })

  test('a half with nothing to send is not a failure', () => {
    assert.equal(leaveAfterSave({ details: 'saved', sections: 'skipped' }), 'LEAVE')
    assert.equal(leaveAfterSave({ details: 'skipped', sections: 'saved' }), 'LEAVE')
    assert.equal(leaveAfterSave({ details: 'skipped', sections: 'skipped' }), 'LEAVE')
  })

  test('a step that cannot be saved warns instead', () => {
    assert.equal(leaveAfterSave({ details: 'failed', sections: 'skipped' }), 'WARN')
  })

  test('details that landed while the sections were refused still warns', () => {
    // Something IS still unsaved, so leaving would discard it - which is the
    // thing ruling 5 forbids doing silently.
    assert.equal(leaveAfterSave({ details: 'saved', sections: 'failed' }), 'WARN')
  })
})

// ---------------------------------------------------------------------------
// The browser's own prompt.
// ---------------------------------------------------------------------------

describe('closing the tab, reloading, the back button', () => {
  test('nothing unsaved, no prompt', () => {
    assert.equal(shouldPromptOnUnload({ dirty: false, leaving: false }), false)
  })

  test('unsaved edits arm the prompt', () => {
    assert.equal(shouldPromptOnUnload({ dirty: true, leaving: false }), true)
  })

  test('it does not ask again once the organizer has chosen to leave anyway', () => {
    assert.equal(shouldPromptOnUnload({ dirty: true, leaving: true }), false)
  })
})

// ---------------------------------------------------------------------------
// "Try again" - 12.61, item 2.
// ---------------------------------------------------------------------------

describe('trying the save again from the warning', () => {
  test('a retry that lands takes the line away', () => {
    assert.equal(warningAfterRetry({ details: 'saved', sections: 'saved' }), 'DISMISS')
  })

  test('a retry with nothing left to send also takes it away', () => {
    assert.equal(warningAfterRetry({ details: 'skipped', sections: 'skipped' }), 'DISMISS')
  })

  test('a retry that fails again leaves the line where it is', () => {
    assert.equal(warningAfterRetry({ details: 'failed', sections: 'skipped' }), 'KEEP')
  })

  test('and so does a retry that only half lands', () => {
    assert.equal(warningAfterRetry({ details: 'saved', sections: 'failed' }), 'KEEP')
  })
})

// ---------------------------------------------------------------------------
// The wording - 12.61, item 2: the message, and two links. Nothing else.
// ---------------------------------------------------------------------------

describe('the warning reads like the rest of the editor', () => {
  test('it uses the save failure sentence the editor already uses', () => {
    assert.equal(LEAVE_WARNING_TITLE, 'Your changes weren’t saved.')
  })

  test('the two links are the approved words', () => {
    assert.equal(LEAVE_WARNING_RETRY, 'Try again')
    assert.equal(LEAVE_WARNING_LEAVE, 'Leave without saving')
  })

  test('the explanatory second sentence is gone', async () => {
    const module = await import('./leaveEditor.ts')
    assert.equal('LEAVE_WARNING_BODY' in module, false)
    assert.equal('LEAVE_WARNING_STAY' in module, false)
  })

  test('nothing in it mentions a draft, a patch, a field or an error', () => {
    const all = [LEAVE_WARNING_TITLE, LEAVE_WARNING_RETRY, LEAVE_WARNING_LEAVE].join(' ')
    assert.doesNotMatch(all, /draft|patch|payload|validation|error|invalid|server/i)
  })
})
