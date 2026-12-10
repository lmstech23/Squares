import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { PUBLISH_HEADLINE, PUBLISH_ROWS, nameTooShort, publishRows, type PublishFacts } from './publishReadiness.ts'

const ready: PublishFacts = {
  title: 'Ugly Sweater Party', hasDate: true, hasStartTime: true,
  ticketsOn: true, ticketsFree: true, completeTicketTypes: 0,
  sectionsOn: false, completeSectionEntries: 0, unfinishedSectionEntries: 0,
}

describe('the Publish checklist (§3.8, §1.5, §12.5 C-5)', () => {
  test('the approved wording', () => {
    assert.deepEqual(PUBLISH_ROWS.details, { title: 'Add event details', sub: 'Add the event name, date and start time.' })
    assert.deepEqual(PUBLISH_ROWS.tickets, { title: 'Set ticket prices', sub: 'Add pricing or mark as free RSVP.' })
    assert.deepEqual(PUBLISH_ROWS.sections, { title: 'Configure Sections & VIP', sub: 'Add capacity and guest pricing.' })
    assert.equal(PUBLISH_HEADLINE.unfinished, 'Almost there!')
    assert.equal(PUBLISH_HEADLINE.ready, 'Your event is ready')
  })

  test('a free RSVP event with a name, date and start time is ready', () => {
    assert.deepEqual(publishRows(ready), [])
  })

  test('name, date or start time missing: the details row', () => {
    assert.deepEqual(publishRows({ ...ready, title: '' }), ['details'])
    assert.deepEqual(publishRows({ ...ready, hasDate: false }), ['details'])
    assert.deepEqual(publishRows({ ...ready, hasStartTime: false }), ['details'])
  })

  test('a name of 1 or 2 characters keeps the row, and says why (G-44)', () => {
    assert.deepEqual(publishRows({ ...ready, title: 'Hi' }), ['details'])
    assert.equal(nameTooShort('Hi'), true)
    assert.equal(nameTooShort('   '), false)
    assert.equal(nameTooShort('Gala'), false)
  })

  test('paid with no complete ticket type: the tickets row', () => {
    assert.deepEqual(publishRows({ ...ready, ticketsFree: false }), ['tickets'])
    assert.deepEqual(publishRows({ ...ready, ticketsFree: false, completeTicketTypes: 1 }), [])
  })

  // §12.162 TO §12.165 (part A): §1.5's required event task is withdrawn. An
  // event with no RSVP and no tickets is an informational event and is ready.
  test('no Tickets step and no sections: an informational event, ready - never "Set ticket prices"', () => {
    assert.deepEqual(publishRows({ ...ready, ticketsOn: false, ticketsFree: false }), [])
  })

  test('complete sections alone are ready too', () => {
    assert.deepEqual(publishRows({ ...ready, ticketsOn: false, ticketsFree: false, sectionsOn: true, completeSectionEntries: 2 }), [])
  })

  test('a Sections step that is present must be completed or removed (C-5)', () => {
    assert.deepEqual(publishRows({ ...ready, sectionsOn: true }), ['sections'])
    assert.deepEqual(publishRows({ ...ready, sectionsOn: true, completeSectionEntries: 1, unfinishedSectionEntries: 1 }), ['sections'])
  })

  test('rows come in the mockup\'s order', () => {
    assert.deepEqual(publishRows({ ...ready, title: '', ticketsFree: false, sectionsOn: true }), ['details', 'tickets', 'sections'])
  })
})
