/**
 * THE HOST'S OWN FOUR PAGE COLOURS (R2; SCHEDULING-R2-SCOPE.md 4.1, 5.2, 5.3,
 * with SCHEDULING-R2-SCOPE-appendix-12.252.md; ruled §12.250, §12.252).
 *
 * "Choose your own" gives Background, Box, Text and Button. Button is the one
 * colour "Choose your own" always had (`pageCustomColor`); the other three are
 * new and may be empty, and an empty one is today's value - so a page made
 * with one colour looks exactly as it did.
 *
 * READABLE, NEVER CHANGED. Five checks, WCAG contrast (`contrast` in
 * guestPage.ts). A colour that fails is named under its field; the draft still
 * saves; Publish, and saving a published page's style, are refused until it
 * reads. Daali never changes the host's colour.
 *
 * The softer text and the box's edge are derived, never chosen: the secondary
 * text is the host's Text mixed toward the Background as far as it can go
 * while keeping 4.5:1 on both Background and Box; the edge is the Text at low
 * strength over the Box.
 *
 * PURE. No React, no clock, no network.
 */
import { contrast, inkOn, over } from './guestPage'

export const HEX = /^#[0-9a-f]{6}$/i

/** What an empty colour means: today's "Choose your own" page (guestPage.ts). */
export const OWN_DEFAULTS = {
  background: '#FFFFFF',
  box: '#FFFFFF',
  text: '#0F1419',
  /** Today's fallback for a missing or malformed custom colour. */
  button: '#1D4ED8',
} as const

export type OwnColors = { background: string; box: string; text: string; button: string }

/** The stored or typed colours, as they would be drawn. */
export function ownColors(f: {
  pageCustomColor?: string | null
  pageBackgroundColor?: string | null
  pageBoxColor?: string | null
  pageTextColor?: string | null
}): OwnColors {
  const pick = (v: string | null | undefined, d: string) => (v && HEX.test(v) ? v : d)
  return {
    background: pick(f.pageBackgroundColor, OWN_DEFAULTS.background),
    box: pick(f.pageBoxColor, OWN_DEFAULTS.box),
    text: pick(f.pageTextColor, OWN_DEFAULTS.text),
    button: pick(f.pageCustomColor, OWN_DEFAULTS.button),
  }
}

/** Have any of the three new colours been chosen? None: today's page exactly. */
export function hasOwnColors(f: { pageBackgroundColor?: string | null; pageBoxColor?: string | null; pageTextColor?: string | null }): boolean {
  return [f.pageBackgroundColor, f.pageBoxColor, f.pageTextColor].some((v) => Boolean(v && HEX.test(v)))
}

export const TEXT_MIN = 4.5
export const BUTTON_MIN = 3

/** The field each message sits under. Button is stored as `pageCustomColor`. */
export type ColorField = 'pageTextColor' | 'pageCustomColor'

export const COLOR_MESSAGES = {
  textOnBackground: 'Text is hard to read on Background.',
  textOnBox: 'Text is hard to read on Box.',
  buttonLabel: 'Button text is hard to read on Button.',
  buttonOnBox: 'Button is hard to see on Box.',
  buttonOnBackground: 'Button is hard to see on Background.',
} as const

/**
 * The five checks (scope 5.3 and its appendix), in this order. Empty when the
 * colours read.
 */
export function colorProblems(c: OwnColors): { field: ColorField; message: string }[] {
  const out: { field: ColorField; message: string }[] = []
  if (contrast(c.text, c.background) < TEXT_MIN) out.push({ field: 'pageTextColor', message: COLOR_MESSAGES.textOnBackground })
  if (contrast(c.text, c.box) < TEXT_MIN) out.push({ field: 'pageTextColor', message: COLOR_MESSAGES.textOnBox })
  if (contrast(inkOn(c.button), c.button) < TEXT_MIN) out.push({ field: 'pageCustomColor', message: COLOR_MESSAGES.buttonLabel })
  if (contrast(c.button, c.box) < BUTTON_MIN) out.push({ field: 'pageCustomColor', message: COLOR_MESSAGES.buttonOnBox })
  if (contrast(c.button, c.background) < BUTTON_MIN) out.push({ field: 'pageCustomColor', message: COLOR_MESSAGES.buttonOnBackground })
  return out
}

/**
 * The problems for a page as stored or typed: none unless the page uses
 * "Choose your own" (the three sets are Daali's own and always read).
 */
export function pageColorProblems(f: {
  pageTheme?: string | null
  pageCustomColor?: string | null
  pageBackgroundColor?: string | null
  pageBoxColor?: string | null
  pageTextColor?: string | null
}): { field: ColorField; message: string }[] {
  return f.pageTheme === 'CUSTOM' ? colorProblems(ownColors(f)) : []
}

/**
 * The secondary text: Text mixed toward Background, as far as it can go while
 * keeping 4.5:1 on Background and Box. With colours that pass the checks this
 * is at worst the Text itself, so it always reads.
 */
export function derivedMuted(c: Pick<OwnColors, 'background' | 'box' | 'text'>): string {
  let best = c.text
  for (let t = 0.02; t <= 0.6; t += 0.02) {
    const m = over(c.background, c.text, t)
    if (contrast(m, c.background) >= TEXT_MIN && contrast(m, c.box) >= TEXT_MIN) best = m
    else break
  }
  return best
}

/** The box's edge: the Text at low strength over the Box. */
export function derivedEdge(c: Pick<OwnColors, 'box' | 'text'>): string {
  return over(c.text, c.box, 0.18)
}
