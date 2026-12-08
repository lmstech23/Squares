/**
 * Tickets from a flyer - §12.124 T2 ("Daali must not assume an event is free,
 * paid or requires registration").
 *
 * THE RULE, in her words: "If the flyer explicitly mentions tickets, free
 * admission or RSVP, automatically add the Tickets task. If admission is not
 * mentioned, do not automatically add Tickets."
 *
 * WHAT COUNTS AS A MENTION, read from what the reading already returns - the
 * title, the Additional Info lines and `tickets` (the admission prices as
 * printed). NO CHANGE TO THE EXTRACTION INSTRUCTIONS OR SCHEMA.
 *
 *   - the words ticket(s), admission, RSVP, register / registration, entry
 *     fee, cover charge, or "free entry", on any of those lines;
 *   - a line in `tickets` that prints a price and is not a section or VIP
 *     line (those are Sections & VIP's, §12.118-§12.120).
 *
 * FREE IS ONLY EVER WHAT THE FLYER SAYS: "free admission", "free entry",
 * "free event", "free to attend", "free and open to the public", "admission:
 * free", "free RSVP", or a ticket line that is just "Free". Anything else -
 * "RSVP", "Tickets at the door", a price - leaves "This is a free event"
 * unticked. No price and no quantity is ever filled in.
 *
 * PURE. No Prisma, no Next, no network.
 */

export type DetectedAdmission = {
  /** Add the Tickets step. */
  on: boolean
  /** The flyer explicitly says admission is free. Only with `on`. */
  free: boolean
}

export const NO_ADMISSION: DetectedAdmission = { on: false, free: false }

/** The reading fields this looks at. All optional, all as returned. */
export type ReadingForAdmission = {
  title?: string
  additionalInfo?: string[]
  tickets?: string[]
}

const MENTIONS = new RegExp(
  [
    '\\btickets?\\b',
    '\\badmission\\b',
    '\\brsvp\\b',
    '\\bregist(?:er|ration)\\b',
    '\\bentry\\s+fee\\b',
    '\\bcover\\s+charge\\b',
    '\\bfree\\s+entry\\b',
  ].join('|'),
  'i',
)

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

  const worded = lines.some((l) => MENTIONS.test(l) || SAYS_FREE.test(l))
  const priced = tickets.some((t) => PRICE.test(t) && !SECTION_OR_VIP.test(t))
  const free = lines.some((l) => SAYS_FREE.test(l)) || tickets.some((t) => JUST_FREE.test(t))

  const on = worded || priced || free
  return { on, free: on && free }
}

/** The shape the browser sends back with "Overwrite existing details?", checked. */
export function detectedAdmissionFrom(raw: unknown): DetectedAdmission | null {
  if (raw === undefined || raw === null) return NO_ADMISSION
  if (typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  for (const key of Object.keys(r)) if (key !== 'on' && key !== 'free') return null
  if (typeof r.on !== 'boolean' || typeof r.free !== 'boolean') return null
  return { on: r.on, free: r.on && r.free }
}
