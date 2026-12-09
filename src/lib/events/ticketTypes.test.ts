import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  EMPTY_FIELDS, NEW_TICKET_ROW, draftPatchBody, fieldsFrom, sectionsBody, stepTickets, ticketRowsFor,
  ticketTypesFromFields, type EditorFields,
} from './editorFields.ts'
import { hasUnsavedEdits } from './leaveEditor.ts'
import { editorSteps } from './editorSteps.ts'
import { guestPageView, ticketPriceText } from './guestPage.ts'
import { validateDraftDetails, ticketTypesFrom, withTicketTypes, ticketTypeIsComplete } from '../../domain/draftDetails.ts'

// §12.127 item 1 - Tickets to the approved design (3.2; TicketDesign.png).
// Pure decisions only: no browser, no database.

const paid = (rows: Partial<typeof NEW_TICKET_ROW>[]): EditorFields => ({
  ...EMPTY_FIELDS,
  ticketsOn: true,
  ticketsFree: false,
  ticketTypes: rows.map((r) => ({ ...NEW_TICKET_ROW, ...r })),
})

describe('the ticket type rows', () => {
  test('"How many tickets?" starts BLANK and the stepper moves in 25s from there', () => {
    assert.equal(NEW_TICKET_ROW.quantity, '')
    assert.equal(stepTickets('', 1), '25')
    assert.equal(stepTickets('', -1), '')
    assert.equal(stepTickets('25', 1), '50')
  })
  test('Tickets on and not free always shows one ticket type to fill in', () => {
    assert.equal(ticketRowsFor(true, []).length, 1)
    assert.equal(ticketRowsFor(false, []).length, 0)
  })
  test('a blank row is never saved, and is not an unsaved edit', () => {
    const f = paid([{}])
    assert.deepEqual(ticketTypesFromFields(f), [])
    assert.equal(hasUnsavedEdits(f, { ...f, ticketTypes: [] }), false)
  })
  test('blank values are null, never invented; early bird values only while ticked', () => {
    const f = paid([
      { name: ' GA ', price: '25' },
      { price: '40', earlyBird: false, earlyBirdPrice: '30', earlyBirdEndsOn: '2026-12-01' },
      { price: '15', earlyBird: true, earlyBirdPrice: '10', earlyBirdEndsOn: '2026-12-01', quantity: '100' },
    ])
    assert.deepEqual(ticketTypesFromFields(f), [
      { name: 'GA', priceCents: 2500, earlyBird: false, earlyBirdPriceCents: null, earlyBirdEndsOn: null, quantity: null, sortOrder: 0 },
      { name: null, priceCents: 4000, earlyBird: false, earlyBirdPriceCents: null, earlyBirdEndsOn: null, quantity: null, sortOrder: 1 },
      { name: null, priceCents: 1500, earlyBird: true, earlyBirdPriceCents: 1000, earlyBirdEndsOn: '2026-12-01', quantity: 100, sortOrder: 2 },
    ])
  })
  test('Tickets off sends no ticket types', () => {
    assert.deepEqual(ticketTypesFromFields({ ...paid([{ price: '5' }]), ticketsOn: false }), [])
  })
  test('a ticket edit is an unsaved edit', () => {
    const saved = paid([{ price: '25' }])
    assert.equal(hasUnsavedEdits({ ...saved, ticketTypes: [{ ...NEW_TICKET_ROW, price: '30' }] }, saved), true)
  })
})

describe('the save bodies', () => {
  test('a draft carries them in its details document, which validates', () => {
    const body = draftPatchBody(paid([{ name: 'GA', price: '25' }])) as { details: unknown; detailsVersion: number }
    const checked = validateDraftDetails(body.detailsVersion, body.details)
    assert.equal(checked.ok, true)
    assert.equal(ticketTypesFrom(body.details).length, 1)
  })
  test('an event saves them with the step lists', () => {
    assert.equal((sectionsBody(paid([{ price: '25' }])).ticketTypes as unknown[]).length, 1)
  })
  test('round trip: what is saved loads back as typed', () => {
    const f = paid([{ name: 'VIP early', price: '15', earlyBird: true, earlyBirdPrice: '10', earlyBirdEndsOn: '2026-12-01', quantity: '50' }])
    const back = fieldsFrom({
      title: null, startsAt: null, endsAt: null, timezone: null, timezoneSource: null, venueName: null,
      venueAddress: null, description: null, additionalInfo: null, capacity: null, titleFont: null,
      pageTheme: null, pageCustomColor: null, sections: [], ticketsOn: true, ticketsFree: false,
      ticketTypes: ticketTypesFromFields(f),
    })
    assert.deepEqual(back.ticketTypes, f.ticketTypes)
  })
})

describe('the details document', () => {
  test('unknown keys and out-of-range values are refused', () => {
    const bad = validateDraftDetails(1, { sections: [], ticketTypes: [{ priceCents: -1 }, { quantity: 0 }, { colour: 'red' }] })
    assert.equal(bad.ok, false)
    if (!bad.ok) {
      const fields = bad.errors.map((e) => e.field)
      assert.ok(fields.includes('details.ticketTypes[0].priceCents'))
      assert.ok(fields.includes('details.ticketTypes[1].quantity'))
      assert.ok(fields.includes('details.ticketTypes[2].colour'))
    }
  })
  test('withTicketTypes keeps everything else and drops an empty list', () => {
    const d = withTicketTypes({ sections: [], ticketsOn: true }, [])
    assert.deepEqual(d, { sections: [], ticketsOn: true })
    assert.equal(withTicketTypes(null, []), null)
  })
  test('complete means a price, and with early bird its price and date too', () => {
    const t = { priceCents: 1500, earlyBird: true, earlyBirdPriceCents: 1000, earlyBirdEndsOn: null }
    assert.equal(ticketTypeIsComplete(t), false)
    assert.equal(ticketTypeIsComplete({ ...t, earlyBirdEndsOn: '2026-12-01' }), true)
    assert.equal(ticketTypeIsComplete({ ...t, priceCents: null, earlyBirdEndsOn: '2026-12-01' }), false)
  })
})

describe('the guest page (3.2, 4)', () => {
  test('one row per complete ticket type; a blank name reads "Ticket"', () => {
    const v = guestPageView(paid([{ name: 'General', price: '25' }, { price: '40' }, { name: 'No price' }]), { cover: null, additionalOn: false })
    assert.deepEqual(v.ticketTypes, [{ name: 'General', price: '$25' }, { name: 'Ticket', price: '$40' }])
  })
  test('early bird reads "$10 through Dec 1, then $15"', () => {
    assert.equal(ticketPriceText({ priceCents: 1500, earlyBird: true, earlyBirdPriceCents: 1000, earlyBirdEndsOn: '2026-12-01' }), '$10 through Dec 1, then $15')
  })
  test('free shows RSVP and no ticket types, even when types are kept underneath', () => {
    const v = guestPageView({ ...paid([{ price: '25' }]), ticketsFree: true }, { cover: null, additionalOn: false })
    assert.equal(v.tickets, 'FREE')
    assert.deepEqual(v.ticketTypes, [])
  })
})

describe('the step list', () => {
  test('the Tickets help line names the ticket type and price', () => {
    const steps = editorSteps(paid([{ name: 'GA', price: '25' }]), { hasCover: false, additionalOn: false })
    assert.equal(steps.find((s) => s.id === 'tickets')?.help, 'GA · $25')
  })
  test('"Added by you" is never said of the flyer\'s own text (H-005; §12.127 detail 4)', () => {
    const f = { ...EMPTY_FIELDS, additionalInfo: 'Doors at 7' }
    const mine = editorSteps(f, { hasCover: true, additionalOn: true })
    const flyers = editorSteps(f, { hasCover: true, additionalOn: true, additionalFromFlyer: true })
    assert.equal(mine.find((s) => s.id === 'additional')?.help, 'Added by you')
    assert.equal(flyers.find((s) => s.id === 'additional')?.help, '')
  })
})
