import { sectionIsComplete, ticketTypeIsComplete, vipPackageIsComplete } from '@/domain/draftDetails'
import { zoneShortLabel } from '@/domain/timezoneChoices'
import {
  isOvernight, nextCalendarDate, sectionsFromFields, startsAtFrom, ticketTypesFromFields, vipPackagesFromFields,
  type EditorFields, type PageTheme, type TitleFont,
} from './editorFields'
import { derivedEdge, derivedMuted, hasOwnColors, ownColors } from './pageColors'

/**
 * The guest page, as data - M1a Milestone 1 (§12.114 items 1-3 and 6; §12.116;
 * §12.120). ONE source for the editor's live preview, the phone preview and,
 * later, the Publish step and the published page (handoff §6: one renderer).
 *
 * WHAT IT SHOWS is the approved guest page (§4; desktop and phone layout
 * §12.67): the flyer, the title in the host's font, the date and time with the
 * time zone, venue and address, the RSVP row when Tickets is on and free, one
 * row per complete ticket type when it is on and not free (3.2, 4; §12.127:
 * the name or "Ticket", the price, early bird as "$10 through Dec 1, then
 * $15"), no row when Tickets is off (§12.124 T2), SECTIONS rows ("Reserve
 * 8-person section" and the price - section 4; the internal name and the
 * host's "How many?" stay unseen, 3.3), VIP PACKAGES rows (name, price,
 * description), each with its quantity control as designed (§12.127 item 2,
 * which retires "Online reservations unavailable."), "About this event" (the
 * Description, §12.113 D2) and Additional Info. Nothing is sold in M1a: the
 * controls are drawn, not wired, until E2 and the payments decision.
 *
 * NOTHING INCOMPLETE IS SHOWN (§4). A section without its guest count or
 * price, a VIP package without its name or price, and Additional Info whose
 * step is off (G-45) are left off the page. A heading shows only when it has
 * rows. Nothing is filled in that the organizer did not give.
 *
 * PURE: no React, no clock, no network.
 */

export type PageLook = 'LIGHT' | 'DARK'

export type GuestTheme = {
  /**
   * Light or dark (§12.134). With "Choose your own" it is not a choice (R2,
   * scope 5.2): it follows the host's Background, so the parts drawn in a
   * light or dark variant (the wordmark, the steppers) read on it.
   */
  look: PageLook
  /**
   * No background glow on any page (R2, §12.252; scope 5.6): always 'none'.
   * Kept as a field so the renderers' background stays one rule.
   */
  glow: string
  /** Page background. */
  bg: string
  /** Main text. */
  ink: string
  /** Secondary text. */
  muted: string
  /** The RSVP and sections box. */
  card: string
  edge: string
  /** The main button. */
  primary: string
  primaryInk: string
}

/** A theme before the look and the glow are applied. */
export type LightTheme = Omit<GuestTheme, 'look' | 'glow'>

export type GuestPageView = {
  cover: { url: string; width: number | null; height: number | null } | null
  /** The host's display name, when there is one. */
  hostName: string | null
  title: string | null
  /** "Saturday, June 12, 2027" (§12.133). */
  dateLine: string | null
  /** "7:00 PM – 11:00 PM EDT" beneath it. */
  timeLine: string | null
  /** "Get directions": the guest's own maps app, with the venue and address. */
  directionsUrl: string | null
  /** The fixed button: "RSVP — Free", "Get tickets" or "RSVP". */
  rsvpLabel: string
  titleFont: { family: string; weight: number }
  when: string | null
  venueName: string | null
  venueAddress: string | null
  /** The Tickets step (§12.124 T2): free RSVP, on and not free, or off. */
  tickets: 'FREE' | 'NOT_FREE' | null
  /** Complete ticket types, when Tickets is on and not free (3.2, 4). */
  ticketTypes: { name: string; price: string }[]
  sections: { label: string; price: string }[]
  vipPackages: { name: string; price: string; description: string | null }[]
  about: string | null
  additionalInfo: string | null
  theme: GuestTheme
}

/** The three title fonts, as the editor's picker defines them (§12.60 r4). */
export const TITLE_FONTS: Record<TitleFont, { family: string; weight: number }> = {
  SERIF: { family: "var(--font-playfair), 'Playfair Display', Georgia, serif", weight: 800 },
  CLEAN: { family: "var(--font-inter-tight), 'Inter Tight', Inter, system-ui, sans-serif", weight: 800 },
  CONDENSED: { family: "var(--font-oswald), Oswald, 'Arial Narrow', sans-serif", weight: 700 },
}

const MUTED = '#3B4450'

/**
 * Page colors (§12.17-§12.18; the mockup's theme tokens). Daali blue is the
 * approved guest page as drawn (§12.67): the warm grey page, white box, blue
 * "Continue". The other sets use the mockup's own values.
 *
 * "CHOOSE YOUR OWN" (R2, §12.250; scope 4.1): the host's Background, Box, Text
 * and Button (`custom`). With none of the first three chosen it is today's
 * one-colour page exactly; once any is chosen, the softer text and the edge
 * are derived from them (pageColors.ts).
 */
export function guestTheme(
  theme: PageTheme,
  custom: string,
  own?: { pageBackgroundColor?: string | null; pageBoxColor?: string | null; pageTextColor?: string | null },
): LightTheme {
  switch (theme) {
    case 'NAVY_GOLD':
      return { bg: '#FBF7EE', ink: '#13202C', muted: MUTED, card: '#FFFFFF', edge: '#E9C37B', primary: '#13202C', primaryInk: '#FFFFFF' }
    case 'BLACK_WHITE':
      return { bg: '#FFFFFF', ink: '#0F1419', muted: MUTED, card: '#FFFFFF', edge: '#0F1419', primary: '#0F1419', primaryInk: '#FFFFFF' }
    case 'CUSTOM': {
      const c = /^#[0-9a-f]{6}$/i.test(custom) ? custom : '#1D4ED8'
      if (!own || !hasOwnColors(own)) {
        return { bg: '#FFFFFF', ink: '#0F1419', muted: MUTED, card: '#FFFFFF', edge: '#E2E0DA', primary: c, primaryInk: inkOn(c) }
      }
      const o = ownColors({ ...own, pageCustomColor: c })
      return { bg: o.background, ink: o.text, muted: derivedMuted(o), card: o.box, edge: derivedEdge(o), primary: c, primaryInk: inkOn(c) }
    }
    case 'DAALI_BLUE':
    default:
      return { bg: '#F3F2EE', ink: '#0F1419', muted: MUTED, card: '#FFFFFF', edge: '#E2E0DA', primary: '#1D4ED8', primaryInk: '#FFFFFF' }
  }
}

// ---------------------------------------------------------------------------
// LIGHT AND DARK, AND THE GLOW (§12.133, §12.134)
// ---------------------------------------------------------------------------

/** Text on the dark look: near-white, and a soft grey that still reads on the glow. */
export const DARK_INK = '#F5F5F7'
export const DARK_MUTED = '#C9CAD2'
export const DARK_BG = '#0B0B0E'

/**
 * The dark look of her pictures, keeping the host's page colours for the
 * button. A button colour that would vanish on black (black, navy) gives way
 * to the theme's own accent, or white.
 */
export function darkTheme(light: LightTheme, pageTheme: PageTheme): LightTheme {
  // Daali blue is the brighter blue of her pictures on the dark page.
  let primary = pageTheme === 'DAALI_BLUE' ? '#2563EB' : light.primary
  if (contrast(primary, DARK_BG) < 3) primary = pageTheme === 'NAVY_GOLD' ? '#E9C37B' : '#FFFFFF'
  return {
    bg: DARK_BG,
    ink: DARK_INK,
    muted: DARK_MUTED,
    card: 'rgba(255,255,255,0.05)',
    edge: 'rgba(255,255,255,0.14)',
    primary,
    primaryInk: inkOn(primary),
  }
}

/** Relative luminance (WCAG) of "#rrggbb". */
export function luminance(hex: string): number {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) return 0
  const lin = (h: string) => {
    const c = parseInt(h, 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(m[1]) + 0.7152 * lin(m[2]) + 0.0722 * lin(m[3])
}

/** WCAG contrast ratio of two "#rrggbb" colours. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

function rgbOf(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 0, 0]
}

function hexOf(rgb: number[]): string {
  return '#' + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
}

/** `a` laid over `b` at `alpha`. */
export function over(a: string, b: string, alpha: number): string {
  const [x, y] = [rgbOf(a), rgbOf(b)]
  return hexOf(x.map((v, i) => v * alpha + y[i] * (1 - alpha)))
}

/**
 * The look in force (R2, §12.250, §12.252; scope 5.1): the host's own choice,
 * else Light. The flyer no longer sets it.
 */
export function effectiveLook(choice: PageLook | null): PageLook {
  return choice ?? 'LIGHT'
}

/** The look a "Choose your own" page is drawn as: from its Background. */
export function lookOfBackground(bg: string): PageLook {
  return luminance(bg) < 0.18 ? 'DARK' : 'LIGHT'
}

/** Black or white text on a colour, whichever reads (the mockup's `inkOn`). */
export function inkOn(hex: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) return '#FFFFFF'
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => parseInt(h, 16) / 255)
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return lum > 0.6 ? '#0F1419' : '#FFFFFF'
}

/** "$400", "$12.50". */
export function priceText(cents: number): string {
  const dollars = cents / 100
  return Number.isInteger(dollars)
    ? `$${dollars.toLocaleString('en-US')}`
    : `$${dollars.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Dec 1" for "YYYY-MM-DD", the mockup's early bird date. */
function shortDay(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd)
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}` : ymd
}

/** "$15", or with early bird "$10 through Dec 1, then $15" (3.2). */
export function ticketPriceText(t: {
  priceCents: number
  earlyBird: boolean
  earlyBirdPriceCents: number | null
  earlyBirdEndsOn: string | null
}): string {
  if (t.earlyBird && t.earlyBirdPriceCents !== null && t.earlyBirdEndsOn) {
    return `${priceText(t.earlyBirdPriceCents)} through ${shortDay(t.earlyBirdEndsOn)}, then ${priceText(t.priceCents)}`
  }
  return priceText(t.priceCents)
}

const DAY = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })

/** "Sat, Dec 12" for "YYYY-MM-DD". A calendar day; no zone arithmetic. */
function dayText(ymd: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim())
  if (!m) return null
  const at = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(at) ? null : DAY.format(new Date(at))
}

/** "2:00 PM" for "14:00". */
function timeText(hhmm: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = m[2]
  if (h > 23 || Number(min) > 59) return null
  const suffix = h < 12 ? 'AM' : 'PM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${min} ${suffix}`
}

/**
 * The date and time line, as the approved page writes it - "Sat, Dec 12 ·
 * 2:00 PM to 7:00 PM ET" - with the time zone (§4: "date with time zone").
 * An overnight end names its own day. A date with no start time shows the
 * date alone; no time is invented.
 */
export function whenText(f: Pick<EditorFields, 'date' | 'start' | 'end' | 'timezone'>): string | null {
  const day = dayText(f.date)
  if (!day) return null
  const start = timeText(f.start)
  if (!start) return day
  const zone = f.timezone ? zoneShortLabel(f.timezone, startsAtFrom(f as EditorFields) ?? new Date(0)) : null
  const end = timeText(f.end)
  let line = `${day} · ${start}`
  if (end) {
    const nextDay = isOvernight(f as EditorFields) ? dayText(nextCalendarDate(f.date) ?? '') : null
    line += nextDay ? ` to ${nextDay} · ${end}` : ` to ${end}`
  }
  return zone ? `${line} ${zone}` : line
}

const clean = (v: string) => (v.trim() === '' ? null : v.trim())

const LONG_DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/** "Saturday, June 12, 2027" for "YYYY-MM-DD". */
export function dateLineText(ymd: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim())
  if (!m) return null
  const at = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(at) ? null : LONG_DAY.format(new Date(at))
}

/**
 * "7:00 PM – 11:00 PM EDT" (§12.133). An overnight end names its day; a start
 * alone stands alone; with no start there is no line.
 */
export function timeLineText(f: Pick<EditorFields, 'date' | 'start' | 'end' | 'timezone'>): string | null {
  const start = timeText(f.start)
  if (!start) return null
  const instant = f.date ? startsAtFrom(f as EditorFields) : null
  const zone = f.timezone && instant ? zoneShortLabel(f.timezone, instant) : null
  const end = timeText(f.end)
  let line = start
  if (end) {
    const nextDay = f.date && isOvernight(f as EditorFields) ? dayText(nextCalendarDate(f.date) ?? '') : null
    line += nextDay ? ` – ${nextDay}, ${end}` : ` – ${end}`
  }
  return zone ? `${line} ${zone}` : line
}

/**
 * "ABOUT THIS EVENT": the whole Description, together, in the order entered
 * (§12.139). Nothing from it is shown under the venue - the first paragraph
 * used to be lifted out as a summary there, which split one box's text in two.
 * Only the blank space around it is trimmed; its own line breaks stay.
 */
export function aboutText(description: string): string | null {
  return description.trim() || null
}

/**
 * The guest's own maps app, searching for the venue and address.
 *
 * ONLY WITH AN ADDRESS (§12.150 item 2). A venue name alone - "Multiple
 * Venues" - is not somewhere a maps app can take a guest, so with no address
 * there is no link. The host can also switch it off for the event (`on`).
 */
export function directionsUrl(venueName: string | null, venueAddress: string | null, on = true): string | null {
  if (!on || !venueAddress) return null
  const q = [venueName, venueAddress].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}

/** What admission a page offers: free RSVP, tickets, or neither. */
export function ticketsMode(f: { ticketsOn: boolean; ticketsFree: boolean }): GuestPageView['tickets'] {
  return !f.ticketsOn ? null : f.ticketsFree ? 'FREE' : 'NOT_FREE'
}

/**
 * The words on a page's RSVP button, from what admission it offers. The one
 * rule: a date's own page and its row on the series page both use it (§12.256).
 * The row takes the SHORT form, which says only "RSVP" for a free date
 * (§12.258, R2-1 and R2-3); a date's own page keeps "RSVP — Free".
 */
export function rsvpLabelFor(tickets: GuestPageView['tickets'], form: 'FULL' | 'SHORT' = 'FULL'): string {
  if (tickets === 'NOT_FREE') return 'Get tickets'
  return tickets === 'FREE' && form === 'FULL' ? 'RSVP — Free' : 'RSVP'
}

export function guestPageView(
  f: EditorFields,
  opts: {
    cover: { url: string; width: number | null; height: number | null } | null
    additionalOn: boolean
    /** The look in force (`effectiveLook`). Light when not given. */
    look?: PageLook
    /**
     * Accepted and ignored: the flyer no longer colours any page (§12.250).
     * Kept so a caller that still passes it changes nothing.
     */
    flyerColors?: string[] | null
    hostName?: string | null
  },
): GuestPageView {
  const sections = sectionsFromFields(f)
    .filter(sectionIsComplete)
    .map((s) => ({ label: `Reserve ${s.guestCount}-person section`, price: priceText(s.priceCents as number) }))
  const vipPackages = vipPackagesFromFields(f)
    .filter(vipPackageIsComplete)
    .map((v) => ({ name: v.name as string, price: priceText(v.priceCents as number), description: v.description }))
  const tickets = ticketsMode(f)
  const ticketTypes =
    tickets === 'NOT_FREE'
      ? ticketTypesFromFields(f)
          .filter(ticketTypeIsComplete)
          .map((t) => ({ name: t.name ?? 'Ticket', price: ticketPriceText({ ...t, priceCents: t.priceCents as number }) }))
      : []
  // LIGHT / DARK APPLIES TO THE THREE SETS ONLY (R2, scope 5.2): with
  // "Choose your own" the host's four colours are drawn as given.
  const light = guestTheme(f.pageTheme, f.pageCustomColor, f)
  const own = f.pageTheme === 'CUSTOM'
  const look: PageLook = own ? lookOfBackground(light.bg) : opts.look ?? 'LIGHT'
  const base = !own && look === 'DARK' ? darkTheme(light, f.pageTheme) : light
  // NO GLOW ON ANY PAGE (§12.252; scope 5.6): flat, in the host's colours.
  const glow = 'none'
  const rsvpLabel = rsvpLabelFor(tickets)
  return {
    cover: opts.cover,
    hostName: opts.hostName?.trim() || null,
    dateLine: dateLineText(f.date),
    timeLine: timeLineText(f),
    directionsUrl: directionsUrl(clean(f.venueName), clean(f.venueAddress), f.directionsOn),
    rsvpLabel,
    title: clean(f.title),
    titleFont: TITLE_FONTS[f.titleFont] ?? TITLE_FONTS.CLEAN,
    when: whenText(f),
    venueName: clean(f.venueName),
    venueAddress: clean(f.venueAddress),
    tickets,
    ticketTypes,
    sections,
    vipPackages,
    about: aboutText(f.description),
    // G-45: Additional Info whose step is off is not shown.
    additionalInfo: opts.additionalOn ? clean(f.additionalInfo) : null,
    theme: { ...base, look, glow },
  }
}

/**
 * THE GUEST PAGE'S TYPE SCALE, matched to the approved pictures (§12.59, §12.67;
 * `guest-page-desktop-1440-approved.png`, `guest-page-phone-390-approved.png`)
 * by measuring them: line widths of identical strings and line pitch, in CSS
 * pixels (§12.121, §12.122). One place, so the renderer cannot drift from it.
 */
export const GUEST_TYPE = {
  desktop: {
    padTop: 64,
    title: { size: 52, lineHeight: 1.06 },
    titleToDate: 28,
    date: 21,
    dateToVenue: 20,
    venue: 21,
    address: 17,
    venueToAddress: 4,
    aboutHeading: 20,
    about: { size: 17, lineHeight: '27.5px' },
  },
  phone: {
    padTop: 16,
    title: { size: 34, lineHeight: 1.06 },
    titleToDate: 20,
    date: 18,
    dateToVenue: 14,
    venue: 18,
    address: 17,
    venueToAddress: 4,
    aboutHeading: 19,
    about: { size: 16, lineHeight: 1.65 },
  },
} as const
