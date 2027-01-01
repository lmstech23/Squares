import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { editorRepeat, initialChoices } from './addToYourPage'

// Jan 1: a task the host added shows every time they edit.

const weekly = { frequency: 'WEEKLY', firstDate: '2027-05-06', startTime: '19:00', endTime: '21:00', ending: 'AFTER_COUNT', count: 4, skipped: [] }
const fields = { ticketsOn: true, sectionsOn: true, additionalInfo: 'Wear clothes you can paint in.' }

describe('"Add to your page" as the host left it', () => {
  test('published, repeating: Scheduling listed and selected; the rest as chosen', () => {
    const r = editorRepeat({ sections: [], repeat: weekly })
    assert.deepEqual(initialChoices(fields, r, true), { tickets: true, scheduling: true, schedulingListed: true, sections: true, additional: true })
  })
  test('a further date with no schedule of its own reads the series\' first date', () => {
    assert.deepEqual(editorRepeat({ sections: [] }, { sections: [], repeat: weekly }), weekly)
    assert.equal(editorRepeat({ sections: [] }, null), null)
  })
  test('published, one-time: Scheduling not offered (pending her ruling); a draft always offers it', () => {
    assert.equal(initialChoices(fields, null, true).schedulingListed, false)
    assert.equal(initialChoices(fields, null, false).schedulingListed, true)
  })
  test('read from the editor: the starting state and the Scheduling chip come from initialChoices; once published the schedule opens locked', () => {
    const src = readFileSync(new URL('../../app/events/drafts/[draftId]/editor.tsx', import.meta.url), 'utf8')
    assert.ok(src.includes('const startChoices = initialChoices(initialFields, initialRepeat, repeatLocked)'))
    assert.ok(src.includes('useState<boolean>(startChoices.scheduling)') && src.includes('useState(startChoices.additional)'))
    assert.ok(src.includes('{startChoices.schedulingListed ? <AddChip label="Scheduling"'))
    assert.ok(!src.includes('{repeatLocked ? null : <AddChip label="Scheduling"'), 'the old hiding is gone')
    assert.ok(src.includes('locked={repeatLocked}'))
    assert.ok(src.includes('plan={seriesPlan ?? lockedPlan}'), 'the locked schedule lists the dates it made, never "No sessions yet"')
    assert.ok(src.includes('const own = !repeatLocked &&'), 'a published date\'s own date is never replaced by the schedule\'s')
    const step = readFileSync(new URL('../../app/events/_components/scheduling-step.tsx', import.meta.url), 'utf8')
    assert.ok(step.includes('<fieldset disabled={locked}'))
    const page = readFileSync(new URL('../../app/events/drafts/[draftId]/page.tsx', import.meta.url), 'utf8')
    assert.ok(page.includes('initialRepeat={editorRepeat(draft.details, seriesDetails)}'))
  })
})
