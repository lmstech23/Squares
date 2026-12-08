import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { detectAdmission, detectedAdmissionFrom, NO_ADMISSION } from './admissionDetection.ts'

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
      { tickets: ['$20 advance', '$25 at the door'] },
      { additionalInfo: ['Admission $15'] },
      { additionalInfo: ['Register at example.org'] },
      { additionalInfo: ['$10 cover charge'] },
    ]) {
      assert.deepEqual(detectAdmission(reading), { on: true, free: false }, JSON.stringify(reading))
    }
  })
  test('RSVP alone: on, and NOT assumed free', () => {
    assert.deepEqual(detectAdmission({ additionalInfo: ['RSVP by Dec 1'] }), { on: true, free: false })
  })
  test('free admission, free entry, free event, free RSVP, "Admission: Free", a ticket line "Free": on and free', () => {
    for (const reading of [
      { additionalInfo: ['Free admission'] },
      { additionalInfo: ['FREE ENTRY before 11'] },
      { title: 'A free event for the community' },
      { additionalInfo: ['Free RSVP required'] },
      { additionalInfo: ['Admission: Free'] },
      { additionalInfo: ['Free and open to the public'] },
      { tickets: ['FREE'] },
    ]) {
      assert.deepEqual(detectAdmission(reading), { on: true, free: true }, JSON.stringify(reading))
    }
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
