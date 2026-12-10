import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_FIELDS, type EditorFields } from './editorFields.ts'
import { checklistFor } from './publishChecklist.ts'

const base: EditorFields = {
  ...EMPTY_FIELDS, title: 'Ugly Sweater Party', date: '2026-12-19', start: '19:00', timezone: 'America/New_York',
  ticketsOn: true, ticketsFree: true,
}

test('the editor\'s checklist reads the form as typed', () => {
  assert.deepEqual(checklistFor(base), [])
  assert.deepEqual(checklistFor({ ...base, start: '' }), ['details'])
  // Part A (§12.162 to §12.165): no Tickets step is an informational event - ready.
  assert.deepEqual(checklistFor({ ...base, ticketsOn: false, ticketsFree: false }), [])
})

test('a half-typed section keeps the Sections row; blank rows do not count', () => {
  const blank = { name: '', guests: '', price: '', quantity: '' }
  assert.deepEqual(checklistFor({ ...base, sectionsOn: true, sections: [blank] }), ['sections'])
  assert.deepEqual(checklistFor({ ...base, sectionsOn: true, sections: [{ ...blank, guests: '8' }] }), ['sections'])
  assert.deepEqual(
    checklistFor({ ...base, sectionsOn: true, sections: [{ ...blank, guests: '8', price: '400' }, blank] }),
    [],
  )
})

test('paid tickets need a complete ticket type', () => {
  const t = { name: 'General', price: '', earlyBird: false, earlyBirdPrice: '', earlyBirdEndsOn: '', quantity: '' }
  assert.deepEqual(checklistFor({ ...base, ticketsFree: false, ticketTypes: [t] }), ['tickets'])
  assert.deepEqual(checklistFor({ ...base, ticketsFree: false, ticketTypes: [{ ...t, price: '25' }] }), [])
})
