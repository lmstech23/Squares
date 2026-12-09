import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { GUEST_TYPE, guestPageView, guestTheme, inkOn, priceText, whenText, TITLE_FONTS } from './guestPage.ts'
import { EMPTY_FIELDS, type EditorFields } from './editorFields.ts'

// The guest page renderer's decisions (§4, §12.5, §12.67, §12.113, §12.120).
// No React, no network.

const base: EditorFields = {
  ...EMPTY_FIELDS,
  title: 'Skyline All-White Day Party',
  date: '2026-12-12', start: '14:00', end: '19:00', timezone: 'America/New_York',
  venueName: 'Ponce City Market Rooftop', venueAddress: '675 Ponce De Leon Ave NE, Atlanta, GA 30308',
}

const view = (f: Partial<EditorFields>, additionalOn = false) =>
  guestPageView({ ...base, ...f }, { cover: null, additionalOn })

describe('date and time', () => {
  test('the approved line, with the time zone (§4, §12.67)', () => {
    assert.equal(whenText(base), 'Sat, Dec 12 · 2:00 PM to 7:00 PM ET')
  })
  test('an overnight end names its own day', () => {
    assert.equal(whenText({ ...base, start: '22:00', end: '02:00' }), 'Sat, Dec 12 · 10:00 PM to Sun, Dec 13 · 2:00 AM ET')
  })
  test('a date with no start time shows the date alone - no time invented', () => {
    assert.equal(whenText({ ...base, start: '', end: '' }), 'Sat, Dec 12')
  })
  test('no date, no line', () => {
    assert.equal(whenText({ ...base, date: '' }), null)
  })
})

describe('NOTHING INCOMPLETE IS SHOWN (§4)', () => {
  test('a section shows only with its guest count and price; How many? is not needed', () => {
    const v = view({
      sectionsOn: true,
      sections: [
        { name: 'Cabana', guests: '8', price: '400', quantity: '' },
        { name: 'Booth', guests: '', price: '300', quantity: '2' },
        { name: '', guests: '6', price: '', quantity: '' },
      ],
    })
    assert.deepEqual(v.sections, [{ label: 'Reserve 8-person section', price: '$400' }], 'the name is never shown to guests (section 4 wording, §12.127)')
  })

  test('a VIP package shows only with its name and price', () => {
    const v = view({
      sectionsOn: true,
      vipPackages: [
        { name: 'Gold', description: '1 premium bottle', price: '400', quantity: '' },
        { name: 'Silver', description: '', price: '', quantity: '' },
        { name: '', description: 'x', price: '200', quantity: '' },
      ],
    })
    assert.deepEqual(v.vipPackages, [{ name: 'Gold', price: '$400', description: '1 premium bottle' }])
  })

  test('the step switched off shows nothing, whatever its rows hold', () => {
    const v = view({ sectionsOn: false, sections: [{ name: '', guests: '8', price: '400', quantity: '' }] })
    assert.deepEqual(v.sections, [])
  })

  test('Additional Info shows only while its step is on (G-45)', () => {
    assert.equal(view({ additionalInfo: 'Bring a chair' }, false).additionalInfo, null)
    assert.equal(view({ additionalInfo: 'Bring a chair' }, true).additionalInfo, 'Bring a chair')
  })

  test('Description feeds "About this event"; blank shows nothing', () => {
    assert.equal(view({ description: 'An all-white rooftop day party.' }).about, 'An all-white rooftop day party.')
    assert.equal(view({ description: '   ' }).about, null)
  })

  test('an empty name shows no title rather than a placeholder', () => {
    assert.equal(view({ title: '' }).title, null)
  })
})

describe('Tickets on the guest page only when it is on (§12.124 T2)', () => {
  test('off: no RSVP row; on and free: the RSVP; on and not free: the unavailable line', () => {
    assert.equal(view({}).tickets, null)
    assert.equal(view({ ticketsOn: true, ticketsFree: true }).tickets, 'FREE')
    assert.equal(view({ ticketsOn: true, ticketsFree: false }).tickets, 'NOT_FREE')
  })
})

describe('page style shows on the page (§12.60 r6, §12.113)', () => {
  test('the title font is the host\'s', () => {
    assert.deepEqual(view({ titleFont: 'SERIF' }).titleFont, TITLE_FONTS.SERIF)
    assert.deepEqual(view({ titleFont: 'CONDENSED' }).titleFont, TITLE_FONTS.CONDENSED)
  })
  test('each color set, and the one custom colour', () => {
    assert.equal(guestTheme('DAALI_BLUE', '').primary, '#1D4ED8')
    assert.equal(guestTheme('NAVY_GOLD', '').primary, '#13202C')
    assert.equal(guestTheme('BLACK_WHITE', '').primary, '#0F1419')
    assert.equal(guestTheme('CUSTOM', '#F5C400').primary, '#F5C400')
    assert.equal(guestTheme('CUSTOM', '#F5C400').primaryInk, '#0F1419', 'dark text on a light colour')
    assert.equal(inkOn('#1D4ED8'), '#FFFFFF')
  })
})

test('prices read as the approved page writes them', () => {
  assert.equal(priceText(40000), '$400')
  assert.equal(priceText(1250), '$12.50')
  assert.equal(priceText(150000), '$1,500')
  assert.equal(priceText(0), '$0')
})

test('THE TYPE SCALE MATCHES THE APPROVED PICTURES (§12.121, §12.122), as measured', () => {
  // Desktop: date 21, venue 21, address 17, about heading 20, about 17 on a
  // 27.5px line; the title stays 52. Phone: date 18, venue 18, address 17;
  // the title stays 34.
  assert.deepEqual(
    [GUEST_TYPE.desktop.title.size, GUEST_TYPE.desktop.date, GUEST_TYPE.desktop.venue, GUEST_TYPE.desktop.address,
      GUEST_TYPE.desktop.aboutHeading, GUEST_TYPE.desktop.about.size, GUEST_TYPE.desktop.about.lineHeight],
    [52, 21, 21, 17, 20, 17, '27.5px'],
  )
  assert.deepEqual(
    [GUEST_TYPE.phone.title.size, GUEST_TYPE.phone.date, GUEST_TYPE.phone.venue, GUEST_TYPE.phone.address],
    [34, 18, 18, 17],
  )
  // The date and the venue are never smaller than the address.
  for (const l of ['desktop', 'phone'] as const) {
    assert.ok(GUEST_TYPE[l].date >= GUEST_TYPE[l].address)
    assert.ok(GUEST_TYPE[l].venue >= GUEST_TYPE[l].address)
  }
})
