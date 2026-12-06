/**
 * What every reader is asked, and how its answer is read back - M1a slice D2,
 * prepared under §12.89 item b.
 *
 * ONE REQUEST, SHARED BY THE PRODUCT AND THE COMPARISON. §12.72 requires the
 * comparison to send "the same 28 flyers, the same extraction requirements, the
 * same instructions - the only variable is the model". That is only verifiable
 * if the comparison and the product ask the SAME question, so the instructions
 * and the schema live here, once, and both import them. A prompt copied into a
 * script is a prompt that drifts from the one that ships.
 *
 * IT IMPORTS NOTHING AT RUNTIME. Only a type, which is stripped. That is
 * deliberate: the comparison harness is a plain script with no module alias
 * loader, and it has to be able to load this file directly.
 *
 * THE SCHEMA IS THE GUARANTEE, NOT THE PROMPT. Structured output means a
 * reading cannot come back as prose, or as JSON with a key spelled differently,
 * so "the model did not answer in the right shape" stops being a way for a
 * comparison to score a model badly for the wrong reason.
 *
 * ABSENT MEANS ABSENT, AT EVERY LAYER. No key has a default, no field has an
 * "unknown" value, and `parseExtraction` drops anything it does not recognise
 * rather than passing it through. §12.75 and §12.79 make invention the serious
 * failure; a parser that tolerated `"venueName": "unknown"` would turn a
 * model's honest silence into a venue on the organizer's page.
 */

import type { FlyerExtraction, ReadDate, ReadTime } from './readingPlan'

/**
 * The instructions, verbatim, for every model.
 *
 * IT FORBIDS INFERENCE EXPLICITLY AND REPEATEDLY, because every ruling in
 * §12.75 and §12.79 is a ruling against guessing: no year deduced from a
 * weekday, no date chosen when a flyer prints two, no holiday in a title
 * treated as a date, no address completed where it is cut off.
 *
 * IT ASKS FOR EVERY DATE AND EVERY TIME, not the best one. Which date reaches
 * the field is Daali's decision (`populateDate`), not the model's, and a model
 * that returns one date has destroyed the evidence that decision needs.
 */
export const EXTRACTION_INSTRUCTIONS = `Read this event flyer and return only what it prints.

Rules, and they matter more than completeness:
- NEVER infer. If the flyer prints no year, report the date without a year. If
  it prints no date at all, report no date - a holiday or a season in the title
  is not a date.
- Report EVERY date the flyer prints, in the order printed. Do not choose one.
  A RANGE OF DATES LISTS EVERY DATE IN IT: "Feb 26-28" is three dates.
- Report EVERY advertised time AS PRINTED, with the flyer's own word for it
  ("doors", "show", "music"). If a time is printed with no word, set its label
  to null rather than guessing one. A printed range stays one range: "5-9 PM"
  is one time, not two.
- THE TITLE IS THE EVENT'S OWN NAME, not a presenter, a sponsor, a host
  organisation or a tagline. "Acme Events presents SUMMER JAM" is SUMMER JAM.
  Do not merge a subtitle or a tagline into the name, and do not shorten the
  name the flyer gives.
- THE VENUE IS A PLACE THE FLYER NAMES AS THE VENUE. Never take it from
  background artwork, from a sign or logo visible in a photograph, or from the
  event's own title. If the flyer names no venue, report none.
- THE ADDRESS IS THE WHOLE ADDRESS AS PRINTED, including the city, state and
  ZIP even when they are on a second or third line. If the flyer prints a city
  BY ITSELF with no street address, return that city as the address.
- SECTIONS ARE ONLY TABLES, SECTIONS OR PACKAGES A GUEST CAN RESERVE - a
  bottle package, a cabana, an 8-person table. A diagram, a list of topics, an
  agenda or a set of headings is NOT sections. If the flyer offers nothing a
  guest can reserve, report no sections.
- Keep prices and currency exactly as printed. Do not convert or total them.
  Put a price in tickets, and DO NOT REPEAT IT in additionalInfo.
- Transcribe addresses as printed, including when partly cut off.
- If something is cut off or illegible, omit it. Do not complete it.
- Omit a field rather than returning a guess, an empty string, "unknown" or
  "N/A".`

/**
 * The JSON schema the reader is held to.
 *
 * `additionalProperties: false` everywhere, so a model cannot slip a field
 * nobody asked for into a reading, and every object names its required keys
 * explicitly - which for most of them is none.
 */
export const EXTRACTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    title: {
      type: 'string',
      description:
        "The event's OWN name as printed - not a presenter, sponsor, host organisation or tagline, and not shortened or merged with a subtitle.",
    },
    dates: {
      type: 'array',
      description:
        'Every date printed, in the order printed. A RANGE LISTS EVERY DATE: "Feb 26-28" is three. Omit if none.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['month', 'day'],
        properties: {
          // NO `minimum`/`maximum` HERE. Structured output rejects both on an
          // integer ("For 'integer' type, properties maximum, minimum are not
          // supported"), and nothing is lost: `parseExtraction` is what
          // actually bounds these, and it has to anyway - a schema the API
          // enforces still cannot stop a model reading "32" off a flyer.
          month: { type: 'integer', description: '1 to 12.' },
          day: { type: 'integer', description: '1 to 31.' },
          year: {
            type: 'integer',
            description: 'A four-digit year, ONLY if the flyer prints one. Never deduced.',
          },
          weekday: {
            type: 'string',
            description: 'The weekday as printed, for the record. Never used to deduce a year.',
          },
        },
      },
    },
    times: {
      type: 'array',
      description: 'Every advertised start-ish time printed, in the order printed.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'label'],
        properties: {
          text: { type: 'string', description: 'The time as printed, e.g. "9:00 PM".' },
          label: {
            type: ['string', 'null'],
            description: "The flyer's own word for it, or null if it printed none.",
          },
        },
      },
    },
    endTime: {
      type: 'object',
      additionalProperties: false,
      required: ['text', 'label'],
      description: 'Only when the flyer prints an end or close time.',
      properties: {
        text: { type: 'string' },
        label: { type: ['string', 'null'] },
      },
    },
    venueName: {
      type: 'string',
      description:
        'Only a place the flyer NAMES as the venue. Never from background artwork, a sign in a photograph, or the event title.',
    },
    venueAddress: {
      type: 'string',
      description:
        'The whole address as printed, including city, state and ZIP even on a second line. A city printed by itself, with no street, goes here.',
    },
    city: { type: 'string' },
    additionalInfo: {
      type: 'array',
      description:
        'Other printed details worth keeping: dress code, age limit, contact lines. One per entry, as printed. DO NOT repeat a price here - prices go in tickets.',
      items: { type: 'string' },
    },
    tickets: {
      type: 'array',
      description:
        'Ticket or admission prices exactly as printed. Scored by the comparison; not written to the editor in D2.',
      items: { type: 'string' },
    },
    sections: {
      type: 'array',
      description:
        'ONLY tables, sections or packages a guest can RESERVE - a bottle package, a cabana, an 8-person table. A diagram, a list of topics or an agenda is not sections. Omit when the flyer offers none.',
      items: { type: 'string' },
    },
  },
  required: [],
} as const

/** Everything a reading may report, including the keys only the comparison scores. */
export type RawExtraction = FlyerExtraction & {
  tickets?: string[]
  sections?: string[]
}

const str = (v: unknown): string | undefined => {
  if (typeof v !== 'string') return undefined
  const t = v.trim()
  // A MODEL'S HEDGE IS NOT A VALUE. These four spellings of "I don't know" are
  // the ones a schema cannot forbid, and letting one through would put the word
  // "unknown" in an organizer's venue field.
  if (t === '' || /^(unknown|n\/a|none|not stated|not specified)$/i.test(t)) return undefined
  return t
}

const strList = (v: unknown): string[] | undefined => {
  if (!Array.isArray(v)) return undefined
  const out = v.map(str).filter((s): s is string => s !== undefined)
  return out.length ? out : undefined
}

function readTime(v: unknown): ReadTime | undefined {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return undefined
  const row = v as Record<string, unknown>
  const text = str(row.text)
  if (text === undefined) return undefined
  // `label` is NULLABLE, not optional: "a time with no word on the flyer" is a
  // fact the reading reports, and `applyDoors` depends on being able to tell it
  // apart from a labelled one.
  return { text, label: str(row.label) ?? null }
}

function readDate(v: unknown): ReadDate | undefined {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return undefined
  const row = v as Record<string, unknown>
  const month = int(row.month, 1, 12)
  const day = int(row.day, 1, 31)
  if (month === undefined || day === undefined) return undefined
  const date: ReadDate = { month, day }
  const year = int(row.year, 2000, 2100)
  if (year !== undefined) date.year = year
  const weekday = str(row.weekday)
  if (weekday !== undefined) date.weekday = weekday
  return date
}

function int(v: unknown, min: number, max: number): number | undefined {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  if (!Number.isInteger(n) || n < min || n > max) return undefined
  return n
}

/**
 * Read a model's answer into an extraction, keeping only what is recognisable.
 *
 * NOTHING THROWS. A malformed answer reads as an EMPTY extraction, which takes
 * the same path as a flyer with nothing on it: the organizer gets their flyer
 * and an empty form, never an error page and never a half-parsed reading. The
 * caller decides whether an empty extraction should instead be reported as
 * unreadable.
 */
export function parseExtraction(raw: unknown): RawExtraction {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const row = raw as Record<string, unknown>
  const out: RawExtraction = {}

  const title = str(row.title)
  if (title !== undefined) out.title = title

  if (Array.isArray(row.dates)) {
    // THE KEY IS KEPT WHENEVER THE MODEL ANSWERED ABOUT DATES, even when every
    // entry was unusable. `populateDate` treats an empty list and an absent key
    // identically (`NO_DATE`), so nothing downstream changes - but the record
    // then says the model was asked and answered, which is what the comparison
    // needs in order to tell "printed no date" from "said nothing".
    out.dates = row.dates.map(readDate).filter((d): d is ReadDate => d !== undefined)
  }

  if (Array.isArray(row.times)) {
    const times = row.times.map(readTime).filter((t): t is ReadTime => t !== undefined)
    if (times.length) out.times = times
  }

  const endTime = readTime(row.endTime)
  if (endTime !== undefined) out.endTime = endTime

  for (const field of ['venueName', 'venueAddress', 'city'] as const) {
    const value = str(row[field])
    if (value !== undefined) out[field] = value
  }

  const info = strList(row.additionalInfo)
  if (info !== undefined) out.additionalInfo = info
  const tickets = strList(row.tickets)
  if (tickets !== undefined) out.tickets = tickets
  const sections = strList(row.sections)
  if (sections !== undefined) out.sections = sections

  return out
}

/** True when a reading reported nothing at all - the "Oops…" path (§12.74). */
export function extractionIsEmpty(e: RawExtraction): boolean {
  return (
    e.title === undefined &&
    (e.dates === undefined || e.dates.length === 0) &&
    (e.times === undefined || e.times.length === 0) &&
    e.endTime === undefined &&
    e.venueName === undefined &&
    e.venueAddress === undefined &&
    e.city === undefined &&
    (e.additionalInfo === undefined || e.additionalInfo.length === 0) &&
    (e.tickets === undefined || e.tickets.length === 0) &&
    (e.sections === undefined || e.sections.length === 0)
  )
}
