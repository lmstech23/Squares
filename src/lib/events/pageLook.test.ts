import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DARK_BG, DARK_INK, DARK_MUTED, contrast, darkTheme, dateLineText, directionsUrl, effectiveLook,
  aboutText, guestPageView, guestTheme, over, timeLineText,
} from './guestPage'
import { EMPTY_FIELDS, fieldsFrom, type EditorFields, type PageTheme } from './editorFields'
import { hasUnsavedEdits } from './leaveEditor'

/** §12.133 and §12.134: Light / Dark, the flyer's glow, and text that reads over it. */

/** A sweep of flyer colours: every hue at several strengths, plus greys. */
function sweep(): string[] {
  const out: string[] = []
  for (let h = 0; h < 360; h += 15) {
    for (const [s, l] of [[1, 0.5], [1, 0.75], [0.7, 0.35], [0.4, 0.6], [1, 0.9]]) {
      const k = (n: number) => (n + h / 30) % 12
      const a = s * Math.min(l, 1 - l)
      const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
      out.push('#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''))
    }
  }
  return [...out, '#ffffff', '#000000', '#808080', '#fffde0', '#ff6a00']
}
const THEMES: PageTheme[] = ['DAALI_BLUE', 'NAVY_GOLD', 'BLACK_WHITE', 'CUSTOM']

// R2 (§12.252, scope 5.6 and 7.2): no glow on any page. The two glow tests
// are replaced by the same 4.5:1 checks on the flat page.
test('DARK: text keeps 4.5:1 on the flat dark page, on the card too', () => {
  const card = over('#ffffff', DARK_BG, 0.05)
  for (const bg of [DARK_BG, card]) {
    assert.ok(contrast(DARK_MUTED, bg) >= 4.5, `muted on ${bg}: ${contrast(DARK_MUTED, bg).toFixed(2)}`)
    assert.ok(contrast(DARK_INK, bg) >= 7, `ink on ${bg}`)
  }
})

test('LIGHT: text keeps 4.5:1 on the flat page, on every page colour', () => {
  for (const theme of THEMES) {
    const t = guestTheme(theme, '#E11D48')
    for (const bg of [t.bg, t.card]) {
      assert.ok(contrast(t.muted, bg) >= 4.5, `${theme} muted on ${bg}`)
      assert.ok(contrast(t.ink, bg) >= 7, `${theme} ink on ${bg}`)
    }
  }
})

test('the button and its text read in both looks, whatever the page colours', () => {
  for (const theme of THEMES) {
    for (const custom of ['#1D4ED8', '#000000', '#FFFF00', '#13202C', '#E11D48']) {
      const light = guestTheme(theme, custom)
      for (const t of [light, darkTheme(light, theme)]) {
        assert.ok(contrast(t.primaryInk, t.primary) >= 4.5, `${theme}/${custom}: label ${contrast(t.primaryInk, t.primary).toFixed(2)}`)
      }
      const d = darkTheme(light, theme)
      assert.ok(contrast(d.primary, DARK_BG) >= 3, `${theme}/${custom}: button visible on dark`)
    }
  }
})

// R2 (§12.250, §12.252; scope 5.1 and 7.2): the flyer no longer sets the look.
test('the starting look: the host’s choice, else light', () => {
  assert.equal(effectiveLook(null), 'LIGHT', 'no choice starts light, whatever the flyer')
  assert.equal(effectiveLook('LIGHT'), 'LIGHT')
  assert.equal(effectiveLook('DARK'), 'DARK', 'a choice is kept')
})

// R2 (§12.250; scope 7.2): replaces "the glow is the flyer's colours".
test('no page reads the flyer’s colours', () => {
  const f: EditorFields = { ...EMPTY_FIELDS, title: 'Skyline', pageTheme: 'NAVY_GOLD' }
  const cover = { url: '/f/x', width: null, height: null }
  for (const look of ['LIGHT', 'DARK'] as const) {
    const a = guestPageView(f, { cover, additionalOn: false, look, flyerColors: ['#e8782a', '#4b1d6b'] })
    const b = guestPageView(f, { cover, additionalOn: false, look, flyerColors: ['#1e50dc'] })
    const none = guestPageView(f, { cover: null, additionalOn: false, look })
    assert.deepEqual(a.theme, b.theme, `${look}: two flyers, one theme`)
    assert.deepEqual(a.theme, none.theme, `${look}: a flyer or none, one theme`)
    assert.equal(a.theme.glow, 'none')
  }
})

test('the view carries the look, the glow and the new parts', () => {
  const f: EditorFields = {
    ...EMPTY_FIELDS, title: 'Skyline', date: '2027-06-12', start: '19:00', end: '23:00', timezone: 'America/New_York',
    venueName: 'The Ponce Rooftop Terrace', venueAddress: '675 Ponce De Leon Ave NE, Atlanta, GA',
    description: 'Join us for an evening.\n\nSet high above Midtown.', ticketsOn: true, ticketsFree: true,
  }
  const cover = { url: '/f/x', width: null, height: null }
  const dark = guestPageView(f, { cover, additionalOn: false, look: 'DARK', flyerColors: ['#e8782a'], hostName: 'Skyline Events' })
  assert.equal(dark.theme.look, 'DARK')
  assert.equal(dark.theme.bg, DARK_BG)
  assert.match(dark.theme.glow, /radial-gradient/)
  assert.equal(dark.hostName, 'Skyline Events')
  assert.equal(dark.dateLine, 'Saturday, June 12, 2027')
  assert.equal(dark.timeLine, '7:00 PM – 11:00 PM ET')
  // §12.139: the whole Description, together, under "About this event".
  assert.equal(dark.about, 'Join us for an evening.\n\nSet high above Midtown.')
  assert.equal(dark.rsvpLabel, 'RSVP — Free')
  const light = guestPageView(f, { cover, additionalOn: false, look: 'LIGHT', flyerColors: ['#e8782a'] })
  assert.equal(light.theme.look, 'LIGHT')
  assert.equal(light.theme.bg, '#F3F2EE')
  // Same parts in both looks.
  const parts = (v: typeof dark) => [v.title, v.dateLine, v.timeLine, v.venueName, v.about, v.rsvpLabel, v.directionsUrl]
  assert.deepEqual(parts({ ...light, hostName: dark.hostName }), parts(dark))
})

test('the button names what the guest does', () => {
  const base = { cover: null, additionalOn: false }
  assert.equal(guestPageView({ ...EMPTY_FIELDS, ticketsOn: true, ticketsFree: false }, base).rsvpLabel, 'Get tickets')
  assert.equal(guestPageView(EMPTY_FIELDS, base).rsvpLabel, 'RSVP')
})

test('date, time, about and directions', () => {
  assert.equal(dateLineText('2026-12-11'), 'Friday, December 11, 2026')
  assert.equal(dateLineText(''), null)
  assert.equal(timeLineText({ date: '', start: '19:00', end: '21:00', timezone: 'America/New_York' }), '7:00 PM – 9:00 PM')
  assert.equal(
    timeLineText({ date: '2027-07-10', start: '22:00', end: '02:00', timezone: 'America/New_York' }),
    '10:00 PM – Sun, Jul 11, 2:00 AM ET',
  )
  assert.equal(aboutText('One paragraph only.'), 'One paragraph only.')
  assert.equal(aboutText(''), null)
  // §12.139, her Bar Fest Description: both paragraphs, in order, nothing lifted out.
  const bar = 'EACH TICKET INCLUDES ENTRY TO ALL BARS\nTICKETS ON SALE AT MADCITYBARFEST.COM\n\nYESTERDAY’S • HOUSTON HALL'
  assert.equal(aboutText(`\n${bar}\n `), bar)
  assert.equal(directionsUrl('Drawbar', 'Atlanta'), 'https://www.google.com/maps/search/?api=1&query=Drawbar%2C%20Atlanta')
  assert.equal(directionsUrl(null, null), null)
})

test('a Light / Dark choice is an unsaved edit until saved, and loads back', () => {
  assert.equal(hasUnsavedEdits({ ...EMPTY_FIELDS, pageLook: 'DARK' }, EMPTY_FIELDS), true)
  assert.equal(hasUnsavedEdits({ ...EMPTY_FIELDS, pageLook: 'DARK' }, { ...EMPTY_FIELDS, pageLook: 'DARK' }), false)
  const loaded = fieldsFrom({
    title: null, startsAt: null, endsAt: null, timezone: null, timezoneSource: null, venueName: null,
    venueAddress: null, description: null, additionalInfo: null, capacity: null, titleFont: null, pageTheme: null,
    pageCustomColor: null, sections: [], pageLook: 'DARK',
  })
  assert.equal(loaded.pageLook, 'DARK')
})
