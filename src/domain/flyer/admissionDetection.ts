/**
 * Tickets from a flyer - §12.124 T2, NARROWED BY §12.162 TO §12.165.
 *
 * THE RULE NOW, in her words: "A flyer adds the Tickets step only when it
 * mentions tickets, RSVP, registration or a printed admission price. 'Free'
 * on its own does not add it." RSVP for a free event is the host's choice
 * (§12.162): a flyer can be information only, and the host adds Tickets from
 * "Add to your page" when they want RSVP or tickets. This replaces the old
 * rule, under which "free admission" and a ticket line reading just "Free"
 * also added Tickets (§12.123, §12.124).
 *
 * WHAT COUNTS, read from what the reading already returns - the title, the
 * Additional Info lines and `tickets` (the admission prices as printed). NO
 * CHANGE TO THE EXTRACTION INSTRUCTIONS OR SCHEMA. New flyer readings only:
 * nothing here touches a draft that was already read.
 *
 *   - the words ticket(s), RSVP, register / registration, on any of those
 *     lines;
 *   - a PRINTED ADMISSION PRICE: a line in `tickets` that prints a price and
 *     is not a section or VIP line (those are Sections & VIP's, §12.118 to
 *     §12.120), or any line that prints a price beside admission, entry,
 *     cover or door ("$10 at the door", "Admission $25").
 *
 * NOT ON ITS OWN: "free", "free admission", "free entry", "free and open to
 * the public", a ticket line that is just "Free", and the words admission,
 * entry fee or cover charge without a price.
 *
 * FREE, ONCE TICKETS IS ON, IS ONLY EVER WHAT THE FLYER SAYS: "free
 * admission", "free entry", "free event", "free to attend", "free and open to
 * the public", "admission: free", "free RSVP", or a ticket line that is just
 * "Free" - so "RSVP · Free admission" is a free RSVP. Anything else - "RSVP",
 * "Tickets at the door", a price - leaves "This is a free event" unticked.
 * No quantity is ever filled in.
 *
 * PRINTED TICKET PRICES FILL IN (§12.127 item 1): "A flyer's printed ticket
 * prices fill in; nothing else does." Each priced admission line - not a
 * section or VIP line - becomes a ticket type with that price, named with the
 * words printed beside it ("General Admission $25" is named "General
 * Admission"), or with no name when the only word is "Tickets" or "Admission" (guests then
 * see "Ticket", 3.2). No quantity, early bird price or date is ever filled.
 *
 * PURE. No Prisma, no Next, no network.
 */

/** A ticket price as printed: the words beside it, and the amount. */
export type DetectedTicketType = { name: string | null; priceCents: number }

export type DetectedAdmission = {
  /** Add the Tickets step. */
  on: boolean
  /** The flyer explicitly says admission is free. Only with `on`. */
  free: boolean
  /** Printed ticket prices (§12.127). Absent or empty when none. */
  ticketTypes?: DetectedTicketType[]
}

export const NO_ADMISSION: DetectedAdmission = { on: false, free: false }

/** The most ticket types a reading may fill, the editor's own limit. */
const DETECTED_TYPES_MAX = 20
const NAME_MAX = 80
const PRICE_MAX_CENTS = 100000000

/** A printed amount: "$25", "$ 12.50", "$1,000". */
const AMOUNT = /\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/

/** Words that only say "this is a ticket", which is no name at all. */
const GENERIC_NAME = /^(?:tickets?|admission|entry|price|cost|cover|tix)$/i

/**
 * Words that only say how the price is counted, which is no name either
 * (§12.260): "$35 per person" leaves "Name (optional)" blank. The price is
 * not changed.
 */
const COUNTING = /(?:^|\s)(?:per\s+(?:person|ticket|guest|couple|adult|child)|each|pp|p\.p\.|a\s+person|\/\s*person)\.?$/i

/** No name: nothing, only "Tickets"-like words, only counting words, or the two together ("Tickets per person"). */
function isNoName(words: string): boolean {
  if (words === '' || GENERIC_NAME.test(words)) return true
  const rest = words.replace(COUNTING, '').trim()
  return rest !== words && (rest === '' || GENERIC_NAME.test(rest))
}

/**
 * The printed ticket prices on these lines, in order, at most one per
 * name and price. Section and VIP lines are not tickets.
 */
export function detectTicketTypes(lines: readonly string[]): DetectedTicketType[] {
  const out: DetectedTicketType[] = []
  const seen = new Set<string>()
  for (const line of lines) {
    if (!PRICE.test(line) || SECTION_OR_VIP.test(line)) continue
    for (const part of line.split(/\s*(?:\/|\||;|,(?=[^,]*\$)|or)\s*/i)) {
      const m = AMOUNT.exec(part)
      if (!m) continue
      const cents = Number(m[1].replace(/,/g, '')) * 100 + (m[2] ? Number(m[2].padEnd(2, '0')) : 0)
      if (!Number.isInteger(cents) || cents > PRICE_MAX_CENTS) continue
      const words = part
        .replace(AMOUNT, ' ')
        .replace(/[\s:·•\-–—@()]+/g, ' ')
        .trim()
      const name = isNoName(words) ? null : words.slice(0, NAME_MAX)
      const key = `${(name ?? '').toLowerCase()}|${cents}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ name, priceCents: cents })
      if (out.length >= DETECTED_TYPES_MAX) return out
    }
  }
  return out
}

/** Detected ticket types as the editor's rows: price and name only. */
export function admissionTicketTypes(a: DetectedAdmission): {
  name: string | null
  priceCents: number | null
  earlyBird: boolean
  earlyBirdPriceCents: number | null
  earlyBirdEndsOn: string | null
  quantity: number | null
  sortOrder: number
}[] {
  if (!a.on || a.free) return []
  return (a.ticketTypes ?? []).map((t, i) => ({
    name: t.name,
    priceCents: t.priceCents,
    earlyBird: false,
    earlyBirdPriceCents: null,
    earlyBirdEndsOn: null,
    quantity: null,
    sortOrder: i,
  }))
}

/** The reading fields this looks at. All optional, all as returned. */
export type ReadingForAdmission = {
  title?: string
  additionalInfo?: string[]
  tickets?: string[]
}

/** Tickets, RSVP or registration: each adds the Tickets step (§12.165 part A). */
const MENTIONS = /\btickets?\b|\brsvp\b|\bregist(?:er|ration)\b/i

/** Words that make a printed price an admission price. */
const ADMISSION_WORD = /\b(?:admission|entry|cover|door)\b/i

const SAYS_FREE = new RegExp(
  [
    '\\bfree\\s+(?:admission|entry|event|to\\s+attend|rsvp)\\b',
    '\\bfree\\s+(?:and\\s+)?open\\s+to\\s+(?:the\\s+)?public\\b',
    '\\badmission\\s*(?:is\\s*)?[:\\-–]?\\s*free\\b',
    '\\brsvp\\s*(?:is\\s*)?[:\\-–]?\\s*free\\b',
  ].join('|'),
  'i',
)

/** A ticket line that is only the word "Free". */
const JUST_FREE = /^\s*free\s*!?\s*$/i

/** A printed price. */
const PRICE = /\$\s?\d/

/** Section or VIP wording - those lines belong to Sections & VIP. */
const SECTION_OR_VIP = /\b(?:vip|sections?|booths?|cabanas?|tables?|bottles?|packages?)\b/i

export function detectAdmission(reading: ReadingForAdmission): DetectedAdmission {
  const tickets = (reading.tickets ?? []).map((t) => t.trim()).filter(Boolean)
  const lines = [reading.title ?? '', ...(reading.additionalInfo ?? []), ...tickets]
    .map((l) => l.trim())
    .filter(Boolean)

  const worded = lines.some((l) => MENTIONS.test(l))
  // A PRINTED ADMISSION PRICE: a priced ticket line, or a price printed beside
  // admission, entry, cover or door - never a section or VIP line.
  const priced =
    tickets.some((t) => PRICE.test(t) && !SECTION_OR_VIP.test(t)) ||
    lines.some((l) => PRICE.test(l) && ADMISSION_WORD.test(l) && !SECTION_OR_VIP.test(l))
  // "Free" decides FREE vs PAID once Tickets is on; it never turns it on.
  const free = lines.some((l) => SAYS_FREE.test(l)) || tickets.some((t) => JUST_FREE.test(t))

  const on = worded || priced
  const isFree = on && free
  const ticketTypes = on && !isFree ? detectTicketTypes(tickets) : []
  return ticketTypes.length ? { on, free: isFree, ticketTypes } : { on, free: isFree }
}

/** The shape the browser sends back with "Overwrite existing details?", checked. */
export function detectedAdmissionFrom(raw: unknown): DetectedAdmission | null {
  if (raw === undefined || raw === null) return NO_ADMISSION
  if (typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  for (const key of Object.keys(r)) if (key !== 'on' && key !== 'free' && key !== 'ticketTypes') return null
  if (typeof r.on !== 'boolean' || typeof r.free !== 'boolean') return null
  const out: DetectedAdmission = { on: r.on, free: r.on && r.free }
  if (r.ticketTypes === undefined || r.ticketTypes === null) return out
  if (!Array.isArray(r.ticketTypes) || r.ticketTypes.length > DETECTED_TYPES_MAX) return null
  const types: DetectedTicketType[] = []
  for (const t of r.ticketTypes) {
    if (typeof t !== 'object' || t === null || Array.isArray(t)) return null
    const tt = t as Record<string, unknown>
    for (const key of Object.keys(tt)) if (key !== 'name' && key !== 'priceCents') return null
    const name = tt.name
    if (name !== null && (typeof name !== 'string' || name.trim() === '' || name.length > NAME_MAX)) return null
    const cents = tt.priceCents
    if (typeof cents !== 'number' || !Number.isInteger(cents) || cents < 0 || cents > PRICE_MAX_CENTS) return null
    types.push({ name: name === null ? null : name.trim(), priceCents: cents })
  }
  if (types.length) out.ticketTypes = types
  return out
}
