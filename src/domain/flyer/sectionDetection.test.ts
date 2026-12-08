import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectSectionsAndVip } from './sectionDetection.ts'

// §12.118, §12.119, §12.120. The examples are the saved GPT-6.2 Astra readings
// quoted in A-milestone1-plan.md Appendix 1 (the original test flyers, not
// Daaliyah's 20 new ones), plus plain wording cases. No model call.

test('no wording about sections or VIP: the step stays off', () => {
  const d = detectSectionsAndVip({ title: 'FAMILY FUN DAY', additionalInfo: ['Face painting'], tickets: ['FREE ADMISSION!'] })
  assert.deepEqual(d, { on: false, sections: [], vipPackages: [] })
})

test('"Table for 8 $600" is clearly a section: name, guest count and US price; How many? blank', () => {
  const d = detectSectionsAndVip({ sections: ['Table for 8 $600'], tickets: ['General $45', 'VIP $90', 'Table for 8 $600'] })
  assert.equal(d.on, true)
  assert.deepEqual(d.sections, [{ name: 'Table for 8', guestCount: 8, priceCents: 60000, quantity: null, sortOrder: 0 }])
  assert.deepEqual(d.vipPackages, [])
})

test('"VIP TABLE - $400 ..." says both VIP and table: UNCLEAR, so no entry - the step is just on', () => {
  const d = detectSectionsAndVip({
    sections: [
      'COCKTAIL TABLE - $250\nNO SEATING\n3 TICKETS\n1 PREMIUM BOTTLE\n1 CONFETTI POPPER',
      'VIP TABLE - $400\nWITH SEATING\n4 TICKETS\n1 PREMIUM BOTTLE\n1 CHAMPAGNE BOTTLE\n1 CONFETTI POPPER',
    ],
    tickets: ['$250', '$400'],
  })
  assert.equal(d.on, true)
  assert.deepEqual(d.vipPackages, [], 'not decided by Daali')
  // "COCKTAIL TABLE" has no party size ("3 TICKETS" is not a guest count): unclear too.
  assert.deepEqual(d.sections, [])
})

test('"SILVER: Includes 1 Standard Bottle" names neither VIP nor a place: unclear, no entry; prices only in JMD', () => {
  const d = detectSectionsAndVip({
    sections: ['SILVER: Includes 1 Standard Bottle, 2 Redbull, 1 Water, RBC Tumbler, RBC Ice Bucket & Ice'],
    tickets: ['GENERAL $5,000JMD', 'SILVER $13,500JMD'],
  })
  assert.deepEqual(d, { on: true, sections: [], vipPackages: [] })
})

test('"Sections available" switches the step on with no entry', () => {
  assert.deepEqual(detectSectionsAndVip({ sections: ['Sections available'], tickets: ['Free entry with RSVP'] }), {
    on: true, sections: [], vipPackages: [],
  })
})

test('a clear VIP package: name and price; description and How many? left blank', () => {
  const d = detectSectionsAndVip({ sections: ['VIP Package - $150'] })
  assert.deepEqual(d.vipPackages, [{ name: 'VIP Package', description: null, priceCents: 15000, quantity: null, sortOrder: 0 }])
})

test('wording alone switches the step on, wherever it appears', () => {
  assert.equal(detectSectionsAndVip({ additionalInfo: ['Booths available for vendors'] }).on, true)
  assert.equal(detectSectionsAndVip({ tickets: ['VIP $90'] }).on, true)
  assert.equal(detectSectionsAndVip({ title: 'Bottle Service Saturdays' }).on, true)
  assert.equal(detectSectionsAndVip({ additionalInfo: ['Reserved tables available'] }).on, true)
})

test('NOTHING INVENTED: two prices, another currency, or no price leave the price blank', () => {
  assert.equal(detectSectionsAndVip({ sections: ['Table for 6 $300 or $500 with bottle'] }).sections[0].priceCents, null)
  assert.equal(detectSectionsAndVip({ sections: ['Table for 6 $300JMD'] }).sections[0].priceCents, null)
  assert.equal(detectSectionsAndVip({ sections: ['Table for 6'] }).sections[0].priceCents, null)
  assert.equal(detectSectionsAndVip({ sections: ['Table for 6 $1,250.50'] }).sections[0].priceCents, 125050)
})

test('a name longer than the field is left blank, never shortened', () => {
  const long = 'A'.repeat(90) + ' table for 4'
  assert.equal(detectSectionsAndVip({ sections: [long] }).sections[0].name, null)
})
