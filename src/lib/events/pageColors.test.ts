import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  BUTTON_MIN, COLOR_MESSAGES, OWN_DEFAULTS, TEXT_MIN, colorProblems, derivedEdge, derivedMuted, ownColors, pageColorProblems,
} from './pageColors'
import { DARK_BG, contrast, darkTheme, guestPageView, guestTheme, inkOn } from './guestPage'
import { EMPTY_FIELDS, ownColorFields, type EditorFields } from './editorFields'

/**
 * R2: the host's own four page colours (SCHEDULING-R2-SCOPE.md 4.1, 5.2, 5.3,
 * with SCHEDULING-R2-SCOPE-appendix-12.252.md; §12.250, §12.252).
 */

/** A grid of colours: greys and every 30° of hue at three strengths. */
function grid(): string[] {
  const out = ['#000000', '#333333', '#777777', '#BBBBBB', '#FFFFFF']
  for (let h = 0; h < 360; h += 30) {
    for (const [s, l] of [[0.9, 0.25], [0.8, 0.5], [0.6, 0.85]]) {
      const k = (n: number) => (n + h / 30) % 12
      const a = s * Math.min(l, 1 - l)
      const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
      out.push('#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''))
    }
  }
  return out
}

describe('the five checks (scope 5.3 and its appendix)', () => {
  test('each pair at its threshold, in order, with the message under its field', () => {
    assert.equal(TEXT_MIN, 4.5)
    assert.equal(BUTTON_MIN, 3)
    const ok = { background: '#F4D9E4', box: '#FFF4F8', text: '#4A1230', button: '#A3134F' }
    assert.deepEqual(colorProblems(ok), [], 'R2-8\'s example reads')
    assert.deepEqual(colorProblems({ ...ok, text: '#E0B0C0' }).map((p) => [p.field, p.message]), [
      ['pageTextColor', COLOR_MESSAGES.textOnBackground],
      ['pageTextColor', COLOR_MESSAGES.textOnBox],
    ])
    assert.deepEqual(colorProblems({ ...ok, button: '#777777' }).map((p) => p.message), [COLOR_MESSAGES.buttonLabel])
    assert.deepEqual(colorProblems({ ...ok, box: '#C2185B', text: '#FFFFFF', background: '#FFFFFF' }).map((p) => p.field).includes('pageCustomColor'), true)
  })

  test('the appendix: a Button that passes against Box but fails against Background is reported; one that passes both is accepted', () => {
    const c = { background: '#B0154F', box: '#FFFFFF', text: '#1A0A10', button: '#A3134F' }
    assert.ok(contrast(c.button, c.box) >= 3, 'passes against Box')
    assert.ok(contrast(c.button, c.background) < 3, 'fails against Background')
    assert.deepEqual(colorProblems(c).filter((p) => p.field === 'pageCustomColor').map((p) => p.message), [COLOR_MESSAGES.buttonOnBackground])
    assert.equal(COLOR_MESSAGES.buttonOnBackground, 'Button is hard to see on Background.')
    const fine = { ...c, background: '#F4D9E4' }
    assert.ok(contrast(fine.text, fine.background) >= 4.5)
    assert.deepEqual(colorProblems(fine), [])
  })

  test('over a grid of colours: a problem is reported exactly when a pair is under its threshold', () => {
    const g = grid()
    let checked = 0
    for (const background of g) {
      for (const text of g) {
        for (const button of [g[0], g[4], g[11], g[20]]) {
          const c = { background, box: background, text, button }
          const p = colorProblems(c).map((x) => x.message)
          assert.equal(p.includes(COLOR_MESSAGES.textOnBackground), contrast(text, background) < 4.5)
          assert.equal(p.includes(COLOR_MESSAGES.buttonOnBackground), contrast(button, background) < 3)
          assert.equal(p.includes(COLOR_MESSAGES.buttonLabel), contrast(inkOn(button), button) < 4.5)
          checked++
        }
      }
    }
    assert.ok(checked > 5000)
  })

  test('the softer text and the edge are derived; whenever the checks pass, the softer text keeps 4.5:1 on Background and Box', () => {
    const g = grid()
    let passing = 0
    for (const background of g) {
      for (const box of [background, '#FFFFFF', '#000000']) {
        for (const text of g) {
          const c = { background, box, text, button: '#1D4ED8' }
          if (colorProblems(c).some((p) => p.field === 'pageTextColor')) continue
          passing++
          const m = derivedMuted(c)
          assert.ok(contrast(m, background) >= 4.5 && contrast(m, box) >= 4.5, `${text} on ${background}/${box} → ${m}`)
          assert.match(derivedEdge(c), /^#[0-9a-f]{6}$/i)
        }
      }
    }
    assert.ok(passing > 500)
  })

  test('an unreadable choice is reported and never changed', () => {
    const f = { pageTheme: 'CUSTOM', pageCustomColor: '#FFFF00', pageBackgroundColor: '#FFFFFF', pageBoxColor: null, pageTextColor: '#EEEEEE' }
    assert.ok(pageColorProblems(f).length > 0)
    const view = guestPageView({ ...EMPTY_FIELDS, ...(f as unknown as Partial<EditorFields>), pageBoxColor: '' } as EditorFields, { cover: null, additionalOn: false })
    assert.equal(view.theme.ink, '#EEEEEE', 'drawn as the host chose it')
    assert.equal(view.theme.primary, '#FFFF00')
  })

  test('the three sets are Daali\'s own: never checked, and their values are exactly today\'s', () => {
    for (const theme of ['NAVY_GOLD', 'DAALI_BLUE', 'BLACK_WHITE'] as const) {
      assert.deepEqual(pageColorProblems({ pageTheme: theme, pageCustomColor: null }), [])
    }
    assert.deepEqual(guestTheme('DAALI_BLUE', ''), { bg: '#F3F2EE', ink: '#0F1419', muted: '#3B4450', card: '#FFFFFF', edge: '#E2E0DA', primary: '#1D4ED8', primaryInk: '#FFFFFF' })
    assert.deepEqual(guestTheme('NAVY_GOLD', ''), { bg: '#FBF7EE', ink: '#13202C', muted: '#3B4450', card: '#FFFFFF', edge: '#E9C37B', primary: '#13202C', primaryInk: '#FFFFFF' })
    assert.deepEqual(guestTheme('BLACK_WHITE', ''), { bg: '#FFFFFF', ink: '#0F1419', muted: '#3B4450', card: '#FFFFFF', edge: '#0F1419', primary: '#0F1419', primaryInk: '#FFFFFF' })
    for (const theme of ['NAVY_GOLD', 'DAALI_BLUE', 'BLACK_WHITE'] as const) {
      const f: EditorFields = { ...EMPTY_FIELDS, pageTheme: theme }
      assert.equal(guestPageView(f, { cover: null, additionalOn: false, look: 'DARK' }).theme.bg, DARK_BG, `${theme}: Light / Dark still applies`)
      assert.deepEqual(guestPageView(f, { cover: null, additionalOn: false, look: 'DARK' }).theme.primary, darkTheme(guestTheme(theme, ''), theme).primary)
    }
  })

  test('a one-colour "Choose your own" renders exactly as today', () => {
    assert.deepEqual(guestTheme('CUSTOM', '#E11D48'), { bg: '#FFFFFF', ink: '#0F1419', muted: '#3B4450', card: '#FFFFFF', edge: '#E2E0DA', primary: '#E11D48', primaryInk: '#FFFFFF' })
    assert.deepEqual(guestTheme('CUSTOM', '#E11D48', { pageBackgroundColor: null, pageBoxColor: '', pageTextColor: undefined }), guestTheme('CUSTOM', '#E11D48'))
    assert.deepEqual(ownColors({ pageCustomColor: '#E11D48' }), { ...OWN_DEFAULTS, button: '#E11D48' })
  })

  test('four colours are drawn as given, and Light / Dark has no effect with "Choose your own" (scope 5.2)', () => {
    const f: EditorFields = {
      ...EMPTY_FIELDS, pageTheme: 'CUSTOM', pageCustomColor: '#E8C66A',
      pageBackgroundColor: '#10231C', pageBoxColor: '#183229', pageTextColor: '#F3EFE4',
    }
    const light = guestPageView(f, { cover: null, additionalOn: false, look: 'LIGHT' })
    const dark = guestPageView(f, { cover: null, additionalOn: false, look: 'DARK' })
    assert.deepEqual(light.theme, dark.theme)
    assert.equal(light.theme.bg, '#10231C')
    assert.equal(light.theme.card, '#183229')
    assert.equal(light.theme.ink, '#F3EFE4')
    assert.equal(light.theme.primary, '#E8C66A')
    assert.equal(light.theme.look, 'DARK', 'a dark Background draws the dark variants (wordmark, steppers)')
    assert.equal(light.theme.glow, 'none')
  })

  test('the save carries the three colours only with "Choose your own", an empty one as null', () => {
    assert.deepEqual(ownColorFields({ pageTheme: 'CUSTOM', pageBackgroundColor: '#F4D9E4', pageBoxColor: '', pageTextColor: '#4A1230' }),
      { pageBackgroundColor: '#F4D9E4', pageBoxColor: null, pageTextColor: '#4A1230' })
    assert.deepEqual(ownColorFields({ pageTheme: 'DAALI_BLUE', pageBackgroundColor: '#F4D9E4', pageBoxColor: '#FFFFFF', pageTextColor: '#4A1230' }),
      { pageBackgroundColor: null, pageBoxColor: null, pageTextColor: null })
  })
})
