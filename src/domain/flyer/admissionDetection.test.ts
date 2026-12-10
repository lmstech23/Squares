import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { admissionTicketTypes, detectAdmission, detectedAdmissionFrom, detectTicketTypes, NO_ADMISSION } from './admissionDetection.ts'

// §12.124 T2 - Tickets from what the reading already returns. Generated
// strings only; no flyer of Daaliyah's, no reader, no network.

describe('admission not mentioned: Tickets is NOT added', () => {
  test('a save-the-date with a date, a time and "More details forthcoming!"', () => {
    assert.deepEqual(
      detectAdmission({ title: 'Family Jingle Mingle', additionalInfo: ['Save the date', 'More details forthcoming!'] }),
      NO_ADMISSION,
    )
  })
  test('VIP booths and a bottle offer are Sections & VIP, not admission', () => {
    assert.deepEqual(
      detectAdmission({
        title: 'Players Ball',
        additionalInfo: ['VIP Booths Available', 'Tables come with a bottle of choice', 'Book now 555-0100'],
        sections: ['VIP Booths Available'],
      } as never),
      NO_ADMISSION,
    )
  })
  test('a price that is a section or VIP line in `tickets` is not admission', () => {
    assert.deepEqual(detectAdmission({ tickets: ['VIP table $400', 'Booth for 8 $600'] }), NO_ADMISSION)
  })
  test('"free" on its own is not free admission', () => {
    assert.deepEqual(detectAdmission({ title: 'Free Family Fun Day', additionalInfo: ['Kids eat free', 'Free parking'] }), NO_ADMISSION)
  })
  test('nothing read at all', () => {
    assert.deepEqual(detectAdmission({}), NO_ADMISSION)
  })
})

describe('admission explicitly mentioned: Tickets is added, free only when stated', () => {
  test('tickets, a price, admission, registration: on, not free', () => {
    for (const reading of [
      { additionalInfo: ['Tickets available at the door'] },
      { additionalInfo: ['Admission $15'] },
      { additionalInfo: ['Register at example.org'] },
      { additionalInfo: ['$10 cover charge'] },
    ]) {
      assert.deepEqual(detectAdmission(reading), { on: true, free: false }, JSON.stringify(reading))
    }
  })
  test('printed ticket prices fill in, with the words printed beside them (§12.127)', () => {
    assert.deepEqual(detectAdmission({ tickets: ['$20 advance', '$25 at the door'] }), {
      on: true,
      free: false,
      ticketTypes: [
        { name: 'advance', priceCents: 2000 },
        { name: 'at the door', priceCents: 2500 },
      ],
    })
  })
  test('RSVP alone: on, and NOT assumed free', () => {
    assert.deepEqual(detectAdmission({ additionalInfo: ['RSVP by Dec 1'] }), { on: true, free: false })
  })
  // §12.162 TO §12.165 (part A): "free" on its own does NOT add Tickets - RSVP
  // for a free event is the host's choice. With tickets or RSVP also on the
  // flyer, "free" still makes it a free RSVP.
  test('free admission, free entry, free event, "Admission: Free", a ticket line "Free", on their own: NOT added', () => {
    for (const reading of [
      { additionalInfo: ['Free admission'] },
      { additionalInfo: ['FREE ENTRY before 11'] },
      { title: 'A free event for the community' },
      { additionalInfo: ['Admission: Free'] },
      { additionalInfo: ['Free and open to the public'] },
      { tickets: ['FREE'] },
      { additionalInfo: ['Admission at the door', 'Entry fee', 'Cover charge'] },
    ]) {
      assert.deepEqual(detectAdmission(reading), { on: false, free: false }, JSON.stringify(reading))
    }
  })
  test('free together with RSVP, registration or tickets: on and free', () => {
    for (const reading of [
      { additionalInfo: ['Free RSVP required'] },
      { additionalInfo: ['Free admission', 'RSVP by Dec 1'] },
      { additionalInfo: ['Free and open to the public', 'Register at example.org'] },
      { additionalInfo: ['Tickets: free'], tickets: ['FREE'] },
    ]) {
      assert.deepEqual(detectAdmission(reading), { on: true, free: true }, JSON.stringify(reading))
    }
  })
  test('a printed admission price anywhere adds Tickets, not free', () => {
    for (const reading of [
      { additionalInfo: ['$10 at the door'] },
      { title: 'Admission $25' },
      { tickets: ['$15'] },
    ]) {
      assert.equal(detectAdmission(reading).on, true, JSON.stringify(reading))
      assert.equal(detectAdmission(reading).free, false, JSON.stringify(reading))
    }
    assert.equal(detectAdmission({ additionalInfo: ['VIP tables $500'] }).on, false, 'a section or VIP price is not admission')
  })
})

describe('the shape sent back with "Overwrite existing details?"', () => {
  test('absent is nothing detected; two booleans pass; anything else is refused', () => {
    assert.deepEqual(detectedAdmissionFrom(undefined), NO_ADMISSION)
    assert.deepEqual(detectedAdmissionFrom(null), NO_ADMISSION)
    assert.deepEqual(detectedAdmissionFrom({ on: true, free: true }), { on: true, free: true })
    assert.deepEqual(detectedAdmissionFrom({ on: false, free: true }), { on: false, free: false }, 'free only with on')
    assert.equal(detectedAdmissionFrom({ on: 'yes', free: false }), null)
    assert.equal(detectedAdmissionFrom({ on: true, free: false, price: 20 }), null)
    assert.equal(detectedAdmissionFrom([]), null)
  })
})

describe('printed ticket prices (§12.127 item 1: "A flyer\'s printed ticket prices fill in; nothing else does")', () => {
  test('a bare "Tickets" or "Admission" is no name: guests see "Ticket"', () => {
    assert.deepEqual(detectTicketTypes(['Tickets $25', 'Admission: $15.50']), [
      { name: null, priceCents: 2500 },
      { name: null, priceCents: 1550 },
    ])
  })
  test('several prices on one line become several types; repeats are dropped', () => {
    assert.deepEqual(detectTicketTypes(['Early Bird $15 / General $20', 'General $20']), [
      { name: 'Early Bird', priceCents: 1500 },
      { name: 'General', priceCents: 2000 },
    ])
  })
  test('section and VIP lines are not tickets', () => {
    assert.deepEqual(detectTicketTypes(['VIP table $500', 'Booths $300']), [])
  })
  test('a free event fills no ticket types, and nothing has a quantity', () => {
    assert.deepEqual(detectAdmission({ tickets: ['Free'], additionalInfo: ['RSVP'] }), { on: true, free: true })
    const rows = admissionTicketTypes({ on: true, free: false, ticketTypes: [{ name: 'GA', priceCents: 2500 }] })
    assert.deepEqual(rows, [{ name: 'GA', priceCents: 2500, earlyBird: false, earlyBirdPriceCents: null, earlyBirdEndsOn: null, quantity: null, sortOrder: 0 }])
    assert.deepEqual(admissionTicketTypes({ on: true, free: true, ticketTypes: [{ name: 'GA', priceCents: 2500 }] }), [])
  })
  test('the shape sent back with "Overwrite existing details?" is checked', () => {
    assert.deepEqual(detectedAdmissionFrom({ on: true, free: false, ticketTypes: [{ name: null, priceCents: 900 }] }), {
      on: true, free: false, ticketTypes: [{ name: null, priceCents: 900 }],
    })
    assert.equal(detectedAdmissionFrom({ on: true, free: false, ticketTypes: [{ name: null, priceCents: -1 }] }), null)
    assert.equal(detectedAdmissionFrom({ on: true, free: false, ticketTypes: [{ name: 'x', priceCents: 1, quantity: 5 }] }), null)
  })
})
