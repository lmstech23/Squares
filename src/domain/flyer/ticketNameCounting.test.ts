import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { detectTicketTypes } from './admissionDetection.ts'

// §12.260: "Name (optional)" is blank when the words beside the price only say
// how it is counted. The price is not changed. Generated strings only.

describe('a ticket name is blank when the words only say how the price is counted', () => {
  test('her flyer: "$35 per person" -> no name, $35', () => {
    assert.deepEqual(detectTicketTypes(['$35 per person']), [{ name: null, priceCents: 3500 }])
  })
  test('every counting phrase, either side of the price', () => {
    for (const w of ['per person', 'per ticket', 'per guest', 'per couple', 'per adult', 'per child', 'each', 'pp', 'a person', '/person', 'Per Person', 'per person.', 'p.p.']) {
      assert.deepEqual(detectTicketTypes([`$35 ${w}`]), [{ name: null, priceCents: 3500 }], `"$35 ${w}"`)
    }
    assert.deepEqual(detectTicketTypes(['Tickets $20 each']), [{ name: null, priceCents: 2000 }], '"Tickets" plus a counting word')
    assert.deepEqual(detectTicketTypes(['Admission: $15 per person']), [{ name: null, priceCents: 1500 }])
  })
  test('a real name stays as printed, counting words and all', () => {
    assert.deepEqual(detectTicketTypes(['General Admission $25']), [{ name: 'General Admission', priceCents: 2500 }])
    assert.deepEqual(detectTicketTypes(['Couples $60 per couple']), [{ name: 'Couples per couple', priceCents: 6000 }])
    assert.deepEqual(detectTicketTypes(['Early Bird $30']), [{ name: 'Early Bird', priceCents: 3000 }])
  })
  test('words that merely contain a counting word are a name', () => {
    assert.deepEqual(detectTicketTypes(['Peach Pass $40']), [{ name: 'Peach Pass', priceCents: 4000 }])
    assert.deepEqual(detectTicketTypes(['Happy Hour $10']), [{ name: 'Happy Hour', priceCents: 1000 }])
  })
})
