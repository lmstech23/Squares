import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { FREE_EVENT_PROMPT, fieldsAfterFreeAnswer, shouldAskIsFree, stepAfterFreeAnswer } from './freeEventPrompt.ts'
import { EMPTY_FIELDS } from './editorFields.ts'

// §12.124 T2 - "Is this a free event?" at the end of editing. No browser.

const off = { ticketsOn: false }
const ask = (stepIds: string[], current: string, saved = true, fields = off) =>
  shouldAskIsFree({ stepIds, current, saved, fields })

describe('when the question is asked', () => {
  test('"Save and continue" on the LAST step, saved, with no Tickets step', () => {
    assert.equal(ask(['details'], 'details'), true)
    assert.equal(ask(['details', 'sections', 'additional'], 'additional'), true)
  })
  test('never between other steps', () => {
    assert.equal(ask(['details', 'sections'], 'details'), false)
    assert.equal(ask(['details', 'sections', 'additional'], 'sections'), false)
  })
  test('never when Tickets - the management capability - is configured, free or not', () => {
    assert.equal(ask(['details', 'tickets'], 'tickets', true, { ticketsOn: true }), false)
    assert.equal(ask(['details', 'tickets', 'sections'], 'sections', true, { ticketsOn: true }), false)
  })
  test('Sections & VIP is information only and does not count', () => {
    assert.equal(ask(['details', 'sections'], 'sections'), true)
  })
  test('never after a save that did not land', () => {
    assert.equal(ask(['details'], 'details', false), false)
  })
})

describe('the answer', () => {
  const before = { ...EMPTY_FIELDS, title: 'Skyline', capacity: '' }
  test('Yes: Tickets with the free-event RSVP configuration, "How many?" blank', () => {
    const f = fieldsAfterFreeAnswer(before, 'YES')
    assert.equal(f.ticketsOn, true)
    assert.equal(f.ticketsFree, true)
    assert.equal(f.capacity, '', 'no quantity is prepopulated')
    assert.equal(f.title, 'Skyline', 'nothing else changes')
  })
  test('No: Tickets to configure, "This is a free event" unticked, nothing prepopulated', () => {
    const f = fieldsAfterFreeAnswer(before, 'NO')
    assert.equal(f.ticketsOn, true)
    assert.equal(f.ticketsFree, false)
    assert.equal(f.capacity, '')
  })
  test('the wording, word for word: the question and Yes and No, nothing else', () => {
    assert.deepEqual(FREE_EVENT_PROMPT, { HEADING: 'Is this a free event?', YES: 'Yes', NO: 'No' })
  })
})

describe('where the host goes after answering (§12.126 navigation correction)', () => {
  test('Yes: free RSVP on, "How many?" blank, and NO forced navigation', () => {
    assert.equal(stepAfterFreeAnswer('YES'), null)
    const f = fieldsAfterFreeAnswer(EMPTY_FIELDS, 'YES')
    assert.equal(f.ticketsFree, true)
    assert.equal(f.capacity, '')
    assert.deepEqual(f.ticketTypes, [], 'no ticket type is added for a free event')
  })
  test('No: taken to the Tickets page, with one blank ticket type to complete', () => {
    assert.equal(stepAfterFreeAnswer('NO'), 'tickets')
    const f = fieldsAfterFreeAnswer(EMPTY_FIELDS, 'NO')
    assert.deepEqual(f.ticketTypes, [
      { name: '', price: '', earlyBird: false, earlyBirdPrice: '', earlyBirdEndsOn: '', quantity: '' },
    ], 'nothing is prepopulated - not even "How many tickets?"')
  })
})
