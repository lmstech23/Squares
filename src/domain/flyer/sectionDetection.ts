import type { DraftSection, DraftVipPackage } from '@/domain/draftDetails'
import { SECTION_NAME_MAX, VIP_NAME_MAX, SECTION_PRICE_MAX, SECTION_GUESTS_MAX } from '@/domain/draftLimits'

/**
 * Sections & VIP from a flyer - §12.118, §12.119, approved §12.120 ("kept
 * simple").
 *
 * THE RULE, in her words: "If VIP, sections, booths or any wording indicating,
 * then add the Section & VIP Package to the task." The step is switched on
 * whether or not prices or other details are given.
 *
 * WHAT IS POPULATED: only explicitly stated names, US-dollar prices and guest
 * counts, and only where the flyer is clear what they belong to. Everything
 * else is left blank for the host (§12.116 ruling 9: nothing is invented).
 *
 * THE UNCLEAR CASE IS NOT DECIDED HERE. When a printed line does not clearly
 * say whether it is a section or a VIP package, no entry is made for it: the
 * step is simply on, and the host chooses in the two cards (§12.118,
 * §12.119). No "From your flyer" rows, no buttons, no dialog, no new wording.
 *
 * NO CHANGE TO THE EXTRACTION. This reads what the reading already returns:
 * `sections` (free-text lines a guest can reserve), `tickets`, the title and
 * the Additional Info lines.
 */

export type DetectedSectionsAndVip = {
  /** Switch "Sections & VIP" on. */
  on: boolean
  sections: DraftSection[]
  vipPackages: DraftVipPackage[]
}

/** The reading fields this looks at. All optional, all as returned. */
export type ReadingForDetection = {
  title?: string
  additionalInfo?: string[]
  tickets?: string[]
  sections?: string[]
}

/**
 * Wording that indicates sections or VIP: VIP, sections, booths, cabanas,
 * bottle service or packages, a reserved or private table, a table for N, an
 * N-person table.
 */
const INDICATES = new RegExp(
  [
    '\\bvip\\b',
    '\\bsections?\\b',
    '\\bbooths?\\b',
    '\\bcabanas?\\b',
    '\\bbottle\\s+(?:service|packages?)\\b',
    '\\b(?:reserved?|private)\\s+tables?\\b',
    '\\btables?\\s+for\\s+\\d+',
    '\\b\\d+[-\\s]?(?:person|people|guest)s?\\s+tables?\\b',
  ].join('|'),
  'i',
)

/** An explicit party size: "Table for 8", "8-person", "8 person", "seats 8", "for 8 guests". */
const PARTY_SIZE = [
  /\b(?:tables?|booths?|sections?|cabanas?)\s+for\s+(\d{1,5})\b/i,
  /\b(\d{1,5})[-\s](?:person|people|guest)s?\b/i,
  /\bseats\s+(\d{1,5})\b/i,
  /\bfor\s+(\d{1,5})\s+(?:guests|people)\b/i,
]

/** Words that make a line a VIP package rather than a place. */
const VIP_WORD = /\b(?:vip|package)\b/i
/** Words that make a line a place (a section) rather than a package. */
const AREA_WORD = /\b(?:tables?|booths?|sections?|cabanas?)\b/i

/**
 * A US-dollar amount: "$600", "$1,250", "$45.50". An amount immediately
 * followed by letters ("$13,500JMD") is another currency and is not one.
 */
const USD = /\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))?(?![\d.,]*\s*[A-Za-z])/g

export function detectSectionsAndVip(reading: ReadingForDetection): DetectedSectionsAndVip {
  const lines = (reading.sections ?? []).map((s) => s.trim()).filter(Boolean)
  const wording = [reading.title ?? '', ...(reading.additionalInfo ?? []), ...(reading.tickets ?? []), ...lines]
  const on = lines.length > 0 || wording.some((t) => INDICATES.test(t))

  const sections: DraftSection[] = []
  const vipPackages: DraftVipPackage[] = []
  if (!on) return { on, sections, vipPackages }

  for (const line of lines) {
    const party = partySize(line)
    const vip = VIP_WORD.test(line)
    const area = AREA_WORD.test(line)
    const price = singleUsdPrice(line)

    if (party !== null && !vip) {
      // CLEARLY A SECTION: a place with a stated number of guests.
      sections.push({
        name: nameFrom(line, SECTION_NAME_MAX),
        guestCount: party,
        priceCents: price,
        quantity: null,
        sortOrder: sections.length,
      })
    } else if (vip && party === null && !area) {
      // CLEARLY A VIP PACKAGE: VIP or a package, and no place or party size.
      vipPackages.push({
        name: nameFrom(line, VIP_NAME_MAX),
        description: null,
        priceCents: price,
        quantity: null,
        sortOrder: vipPackages.length,
      })
    }
    // Otherwise unclear: no entry. The step is on; the host chooses.
  }

  return { on, sections, vipPackages }
}

function partySize(line: string): number | null {
  for (const re of PARTY_SIZE) {
    const m = re.exec(line)
    if (m) {
      const n = Number(m[1])
      if (Number.isInteger(n) && n >= 1 && n <= SECTION_GUESTS_MAX) return n
    }
  }
  return null
}

/** One US-dollar amount in the line, in cents; null for none or more than one. */
function singleUsdPrice(line: string): number | null {
  const found = [...line.matchAll(USD)]
  if (found.length !== 1) return null
  const dollars = Number(found[0][1].replace(/,/g, ''))
  const cents = found[0][2] ? Number(found[0][2]) : 0
  const total = dollars * 100 + cents
  return Number.isInteger(total) && total >= 0 && total <= SECTION_PRICE_MAX ? total : null
}

/**
 * The name as printed: the first line, up to a " - ", an en or em dash, a
 * colon or the price. Null when nothing is left or it is longer than the
 * field allows - it is never shortened into something the flyer did not say.
 */
function nameFrom(line: string, max: number): string | null {
  const first = line.split(/\r?\n/)[0]
  const cut = first.split(/\s[-–—]\s|:|\$/)[0].trim().replace(/[,;.\s]+$/, '')
  if (!cut || cut.length > max) return null
  return cut
}
