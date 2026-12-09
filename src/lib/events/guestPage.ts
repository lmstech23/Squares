import { sectionIsComplete, ticketTypeIsComplete, vipPackageIsComplete } from '@/domain/draftDetails'
import { zoneShortLabel } from '@/domain/timezoneChoices'
import {
  isOvernight, nextCalendarDate, sectionsFromFields, startsAtFrom, ticketTypesFromFields, vipPackagesFromFields,
  type EditorFields, type PageTheme, type TitleFont,
} from './editorFields'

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

export type GuestTheme = {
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

export type GuestPageView = {
  cover: { url: string; width: number | null; height: number | null } | null
  title: string | null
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
 */
export function guestTheme(theme: PageTheme, custom: string): GuestTheme {
  switch (theme) {
    case 'NAVY_GOLD':
      return { bg: '#FBF7EE', ink: '#13202C', muted: MUTED, card: '#FFFFFF', edge: '#E9C37B', primary: '#13202C', primaryInk: '#FFFFFF' }
    case 'BLACK_WHITE':
      return { bg: '#FFFFFF', ink: '#0F1419', muted: MUTED, card: '#FFFFFF', edge: '#0F1419', primary: '#0F1419', primaryInk: '#FFFFFF' }
    case 'CUSTOM': {
      const c = /^#[0-9a-f]{6}$/i.test(custom) ? custom : '#1D4ED8'
      return { bg: '#FFFFFF', ink: '#0F1419', muted: MUTED, card: '#FFFFFF', edge: '#E2E0DA', primary: c, primaryInk: inkOn(c) }
    }
    case 'DAALI_BLUE':
    default:
      return { bg: '#F3F2EE', ink: '#0F1419', muted: MUTED, card: '#FFFFFF', edge: '#E2E0DA', primary: '#1D4ED8', primaryInk: '#FFFFFF' }
  }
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

export function guestPageView(
  f: EditorFields,
  opts: { cover: { url: string; width: number | null; height: number | null } | null; additionalOn: boolean },
): GuestPageView {
  const sections = sectionsFromFields(f)
    .filter(sectionIsComplete)
    .map((s) => ({ label: `Reserve ${s.guestCount}-person section`, price: priceText(s.priceCents as number) }))
  const vipPackages = vipPackagesFromFields(f)
    .filter(vipPackageIsComplete)
    .map((v) => ({ name: v.name as string, price: priceText(v.priceCents as number), description: v.description }))
  const tickets: GuestPageView['tickets'] = !f.ticketsOn ? null : f.ticketsFree ? 'FREE' : 'NOT_FREE'
  const ticketTypes =
    tickets === 'NOT_FREE'
      ? ticketTypesFromFields(f)
          .filter(ticketTypeIsComplete)
          .map((t) => ({ name: t.name ?? 'Ticket', price: ticketPriceText({ ...t, priceCents: t.priceCents as number }) }))
      : []
  return {
    cover: opts.cover,
    title: clean(f.title),
    titleFont: TITLE_FONTS[f.titleFont] ?? TITLE_FONTS.CLEAN,
    when: whenText(f),
    venueName: clean(f.venueName),
    venueAddress: clean(f.venueAddress),
    tickets,
    ticketTypes,
    sections,
    vipPackages,
    about: clean(f.description),
    // G-45: Additional Info whose step is off is not shown.
    additionalInfo: opts.additionalOn ? clean(f.additionalInfo) : null,
    theme: guestTheme(f.pageTheme, f.pageCustomColor),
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
