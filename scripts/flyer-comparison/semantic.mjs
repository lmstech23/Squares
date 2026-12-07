/**
 * The SEMANTIC accuracy assessment - addendum §12.100 item 4.
 *
 * WHY THIS IS A SEPARATE FILE AND NOT A CHANGE TO `score.mjs`.
 *
 * §12.100 preserves the answer sheet, the scoring methodology and the saved
 * evidence unchanged, and asks for a second reading of the same marks
 * "ALONGSIDE them". So nothing here touches a verdict: this module takes the
 * rows `scoreModel` already produced and sorts each non-correct mark into the
 * five kinds she named. Run `score.mjs` before and after this file existed and
 * you get the same numbers - which is the point, because the original report is
 * the baseline every later run is compared against.
 *
 * THE FIVE KINDS (§12.100 item 4), and the one rule each turns on:
 *
 *   formatting-only   the same information written differently. Decided by a
 *                     canonical form, never by eye - `sameInformation()`.
 *   genuine           both sides state something and the information differs.
 *   omitted           the sheet states it and the model returned nothing, or
 *                     returned a strict subset of it.
 *   fabricated        on no part of the flyer. §12.100 is explicit that "a
 *                     value that is printed on the flyer is not fabricated",
 *                     so a value the sheet records ANYWHERE - under another
 *                     field, or in a bullet the parser does not map to a
 *                     field at all - is wrong-field, not fabricated.
 *   wrong field       read correctly, filed in the wrong box. Reported with
 *                     WHERE the sheet puts it.
 *
 * THE DIRECTION OF ERROR IS DELIBERATE: THIS RULE IS CONSERVATIVE.
 *
 * Where a call is arguable the item is left OUT of "formatting-only" and
 * listed. §12.100 asks for "every non-formatting item one by one ... so the
 * design session can check each by eye", and a rule that forgives too much
 * hides items from that list, while one that forgives too little only makes
 * the list longer. Two consequences worth naming, because both are judgments
 * and neither is hidden:
 *
 *   - A REPEATED VALUE IS NOT FORGIVEN. "7 PM - 11 PM, 11 PM" carries the same
 *     two times as "7 PM-11 PM" and is still listed, as `repeated value`,
 *     because it is text an organizer would delete.
 *   - AN EXTRA VALUE IS NOT FORGIVEN. "Doors 7 PM, Show 8 PM" against a sheet
 *     that records only the 7 PM doors time is listed as `extra value`, even
 *     though nothing in it is wrong.
 *
 * WHAT THE SHEET'S OWN WORDS DECIDE, rather than this file:
 *
 *   A NOT STATED bullet that QUOTES a value accepts it. flyer18 is a crop and
 *   its sheet entry says so: `Name: NOT STATED (the visible words are "Lyons
 *   Jamaican Cuisine" ... either reading is accepted)`. The baseline scores
 *   any value there as invented, because `expectsNothing` reads the opening
 *   NOT STATED and stops. Semantically the sheet accepts it, so it is counted
 *   correct here and the difference is reported.
 *
 *   A NOT STATED bullet that FORBIDS a value by name makes returning it a
 *   fabrication. flyer4: `Date: NOT STATED ... Do not infer December 31.` A
 *   model that returns 31 December has inferred it from the words "New Years
 *   Eve" in the title - §12.81 rule 4, "a model that deduces a year from a
 *   weekday has invented, not extracted".
 *
 * Quoted means accepted; named after "do not infer" means forbidden. Both are
 * literal readings of the sheet, not heuristics about it.
 */

import { SCORED_FIELDS, FIELD_LABELS, CRITICAL_FIELDS } from './score.mjs'

/**
 * The transformations that may be applied before two values are called the
 * same information. PRINTED IN THE REPORT VERBATIM, because §12.100 asks to
 * "show the rule used to call something formatting-only" and a rule that lives
 * only in code is a rule nobody can check.
 */
export const FORMATTING_RULES = [
  'case is ignored ("SAT" = "Sat")',
  'accents are stripped ("Républic" = "Republic")',
  'every dash, en dash, em dash and minus sign is one hyphen ("7 PM – 11 PM" = "7 PM-11 PM")',
  'spacing and punctuation are ignored ("10PM-3AM" = "10 PM – 3 AM")',
  'a month abbreviation equals its full name ("Nov" = "November", "Jan." = "January")',
  'an ordinal suffix is dropped ("23rd" = "23")',
  '"&" equals "and"',
  'a street abbreviation equals its full word (St, Ave, Blvd, Rd, Dr, Ln, Ct, Pkwy, Hwy, Ste, Intl, N/S/E/W)',
  'a clock time is compared as a time, not as text ("3PM" = "3:00 PM" = "3 p.m.")',
  'a date is compared as a date, and a range equals every date in it ("Feb 26–28" = "February 26 ; February 27 ; February 28" - §12.91 requires the expansion)',
  "a parenthetical in the SHEET's value is treated as the sheet author's note, not as flyer text (\"10 PM–3 AM (ends the next day)\" = \"10PM-3AM\")",
  'the sheet\'s own bookkeeping is stripped from its value ("Population: empty.", "no year", "(two dates)", "NOT STATED")',
]

/** What the rule deliberately does NOT forgive. Printed with the rule. */
export const FORMATTING_LIMITS = [
  'a repeated value ("7 PM – 11 PM, 11 PM") is listed as `repeated value`',
  'an extra value ("Doors 7 PM, Show 8 PM" where the sheet records one time) is listed as `extra value`',
  'extra words around a correct value ("TICKETS AVAILABLE // 9PM-2AM") are listed as `extra text`',
  'a weekday name is not compared, because the sheet records weekdays inconsistently; where a model added one it is noted on the item and, when a year is printed, checked against the calendar',
]

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july',
  'august', 'september', 'october', 'november', 'december']

const MONTH_ALIASES = new Map()
for (const [i, full] of MONTHS.entries()) {
  MONTH_ALIASES.set(full, full)
  MONTH_ALIASES.set(full.slice(0, 3), full)
  if (full === 'september') MONTH_ALIASES.set('sept', full)
  void i
}

const STREET = new Map(Object.entries({
  st: 'street', str: 'street', ave: 'avenue', av: 'avenue', blvd: 'boulevard',
  rd: 'road', dr: 'drive', ln: 'lane', ct: 'court', pkwy: 'parkway',
  pky: 'parkway', hwy: 'highway', ste: 'suite', apt: 'apartment',
  intl: 'international', n: 'north', s: 'south', e: 'east', w: 'west',
  nw: 'northwest', ne: 'northeast', sw: 'southwest', se: 'southeast',
}))

const WEEKDAYS = new Map()
for (const [i, d] of ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].entries()) {
  WEEKDAYS.set(d, i)
  WEEKDAYS.set(d.slice(0, 3), i)
  if (d === 'thursday') WEEKDAYS.set('thurs', i)
  if (d === 'tuesday') WEEKDAYS.set('tues', i)
}

/**
 * Words that carry no information in a value: separators and the sheet's own
 * connective tissue. Removed from both sides before comparison.
 */
const NOISE = new Set(['to', 'and', 'until', 'til', 'till', 'thru', 'through',
  'the', 'at', 'a', 'an', 'of', 'on'])

/** The sheet's bookkeeping, stripped from an EXPECTED value before comparing. */
function stripSheetMeta(text) {
  return String(text)
    .replace(/population\s*:\s*[^.;]*\.?/gi, ' ')
    .replace(/\bextraction\s*:/gi, ' ')
    .replace(/\bend time\s*:?\s*not stated\b/gi, ' ')
    .replace(/\bnot stated\b/gi, ' ')
    .replace(/\bno year\b/gi, ' ')
    .replace(/\b(one|two|three|four|five|\d+)\s+dates?\b/gi, ' ')
    .replace(/\bdo not infer\b[^.]*\.?/gi, ' ')
    .replace(/\bone type\b/gi, ' ')
}

/** A parenthetical in the SHEET's value is the author's note, not flyer text. */
function dropParentheticals(text) {
  let out = String(text)
  let before
  do {
    before = out
    out = out.replace(/\([^()]*\)/g, ' ')
  } while (out !== before)
  return out
}

/**
 * Case, accents, dashes, ampersands, ordinals - the form, and nothing else.
 *
 * TWO NUMBER RULES EARNED THEIR PLACE BY BEING WRONG FIRST. A thousands
 * separator is form: the flyer6 ticket tiers read "$5,000JMD" from one model
 * and "$5,000 JMD" from another, and the sheet writes the second, so without
 * these two lines the first was scored a fabrication and the second a filing
 * error - the same reading, two different kinds. The comma rule is narrow on
 * purpose: it needs exactly three digits and no fourth, so "February 6, 2027"
 * is untouched.
 */
export function flatten(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[‐-―−]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/&/g, ' and ')
    .replace(/(\d+)(st|nd|rd|th)\b/g, '$1')
    .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/'s\b/g, '')
}

/**
 * The informative words of a value, as a sorted multiset.
 *
 * A SINGLE LETTER IS DROPPED, and street abbreviations are expanded only when
 * asked for. "N" means north in an address and nothing at all in a bottle
 * list; mapping it everywhere turned "Sangster's" into "sangster south".
 */
export function tokens(text, { street = false } = {}) {
  const words = flatten(text)
    .replace(/[^a-z0-9$:./]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[.$/]+|[.$/:]+$/g, ''))
    .filter(Boolean)
    .map((w) => MONTH_ALIASES.get(w) ?? (street ? (STREET.get(w) ?? w) : w))
    .filter((w) => w.length > 1 || /\d/.test(w))
    .filter((w) => !NOISE.has(w))
  return words.sort()
}

/** Street abbreviations are expanded for the address field only. */
const opts = (field) => ({ street: field === 'venueAddress' })

const sameMultiset = (a, b) => a.length === b.length && a.every((w, i) => w === b[i])

/**
 * Every clock time in a value, in the order written, as minutes past midnight.
 *
 * ONLY AM/PM-QUALIFIED TIMES COUNT AS TIMES. A bare "5:00" - which the sheet
 * writes inside its "(doors open at 5:00)" note - stays an ordinary word, so
 * it cannot silently match a real time of day.
 */
export function timesOf(text) {
  const out = []
  const re = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\.?\b/gi
  let m
  while ((m = re.exec(flatten(text))) !== null) {
    let hour = Number(m[1]) % 12
    if (m[3].toLowerCase() === 'p') hour += 12
    out.push(hour * 60 + Number(m[2] ?? 0))
  }
  return out
}

/** The words of a value with its clock times taken out. */
function timeResidue(text) {
  return tokens(flatten(text).replace(/(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\.?\b/gi, ' '))
}

/**
 * Every date in a value, as a set.
 *
 * A RANGE EXPANDS. "Feb 26–28" is three dates, because §12.91 requires a model
 * to list every date in a range and the sheet writes the range - comparing the
 * two as text would mark the correct behaviour wrong.
 */
export function datesOf(text) {
  const flat = flatten(text)
  const found = new Set()

  const named = /\b([a-z]{3,9})\.?\s+(\d{1,2})(?:\s*-\s*(\d{1,2}))?(?:\s*,?\s*(\d{4}))?/g
  let m
  while ((m = named.exec(flat)) !== null) {
    const month = MONTH_ALIASES.get(m[1])
    if (!month) continue
    const monthNo = MONTHS.indexOf(month) + 1
    const from = Number(m[2])
    const to = m[3] ? Number(m[3]) : from
    const year = m[4] ?? ''
    if (to < from || to - from > 31) continue
    for (let d = from; d <= to; d += 1) {
      found.add(`${String(monthNo).padStart(2, '0')}-${String(d).padStart(2, '0')}${year ? `-${year}` : ''}`)
    }
  }

  const slash = /\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/g
  while ((m = slash.exec(flat)) !== null) {
    found.add(`${String(Number(m[1])).padStart(2, '0')}-${String(Number(m[2])).padStart(2, '0')}-${m[3]}`)
  }

  return [...found].sort()
}

/** Every weekday named in a value. */
export function weekdaysOf(text) {
  const out = new Set()
  for (const word of flatten(text).replace(/[^a-z]+/g, ' ').split(/\s+/)) {
    const day = WEEKDAYS.get(word)
    if (day !== undefined) out.add(day)
  }
  return [...out].sort()
}

/**
 * Do two values carry the same information?
 *
 * Returns the answer AND the canonical forms it compared, so the report can
 * print them and the call can be checked rather than trusted.
 */
export function sameInformation(field, expectedRaw, gotRaw) {
  const expectedClean = dropParentheticals(stripSheetMeta(expectedRaw ?? ''))
  const got = String(gotRaw ?? '')

  if (field === 'date') {
    const a = datesOf(expectedClean)
    const b = datesOf(got)
    const sameDates = a.length > 0 && a.length === b.length && a.every((d, i) => d === b[i])
    const addedWeekdays = weekdaysOf(got).filter((d) => !weekdaysOf(expectedClean).includes(d))
    return {
      same: sameDates,
      canonicalExpected: a.join(' ; ') || '(no date parsed)',
      canonicalGot: b.join(' ; ') || '(no date parsed)',
      note: addedWeekdays.length ? `the model added a weekday the sheet does not record${verifyWeekdays(b, got)}` : null,
      subtype: sameDates ? null : 'different date',
    }
  }

  if (field === 'time') {
    const a = timesOf(expectedClean)
    const b = timesOf(got)
    const residueA = timeResidue(expectedClean)
    const residueB = timeResidue(got)
    const canonical = (times, residue) =>
      `${times.map(asClock).join(' ; ') || '(no time parsed)'}${residue.length ? `  + words: ${residue.join(' ')}` : ''}`
    const sameTimes = a.length === b.length && a.every((t, i) => t === b[i])
    const sameWords = sameMultiset(residueA, residueB)
    let subtype = null
    if (!sameTimes) {
      const uniqueB = [...new Set(b)]
      if (uniqueB.length === a.length && uniqueB.every((t, i) => t === a[i]) && b.length > a.length) {
        subtype = 'repeated value'
      } else if (b.length > a.length && a.every((t) => b.includes(t))) {
        subtype = 'extra value'
      } else if (b.length < a.length && b.every((t) => a.includes(t))) {
        subtype = 'missing one of the times'
      } else {
        subtype = 'different time'
      }
    } else if (!sameWords) {
      subtype = residueB.length > residueA.length ? 'extra text' : 'missing text'
    }
    return {
      same: sameTimes && sameWords,
      canonicalExpected: canonical(a, residueA),
      canonicalGot: canonical(b, residueB),
      note: null,
      subtype,
    }
  }

  const a = tokens(expectedClean, opts(field))
  const b = tokens(got, opts(field))
  const same = a.length > 0 && sameMultiset(a, b)
  let subtype = null
  if (!same) {
    if (subsetOf(b, a)) subtype = 'partial - a subset of what the sheet states'
    else if (subsetOf(a, b)) subtype = 'extra text'
    else subtype = 'different value'
  }
  return {
    same,
    canonicalExpected: a.join(' ') || '(nothing)',
    canonicalGot: b.join(' ') || '(nothing)',
    note: null,
    subtype,
  }
}

const asClock = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** Is every word of `inner` present in `outer`, counting repeats? */
function subsetOf(inner, outer) {
  if (inner.length === 0 || inner.length > outer.length) return false
  const left = [...outer]
  for (const word of inner) {
    const at = left.indexOf(word)
    if (at === -1) return false
    left.splice(at, 1)
  }
  return true
}

/** Where a year is printed, is the weekday the model added the real one? */
function verifyWeekdays(dates, got) {
  const dated = dates.filter((d) => d.split('-').length === 3)
  if (dated.length === 0) return ' (no year printed, so it cannot be checked against the calendar)'
  const said = weekdaysOf(got)
  const real = dated.map((d) => {
    const [month, day, year] = d.split('-')
    return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).getUTCDay()
  })
  const wrong = said.filter((w) => !real.includes(w))
  return wrong.length === 0 ? ' (checked against the calendar: correct)' : ' (and it is WRONG for that date)'
}

/**
 * Does this NOT STATED bullet QUOTE the value the model returned?
 *
 * The sheet uses quotation marks for exactly this - a crop whose visible words
 * are recorded and accepted. Nothing else in the bullet counts.
 */
function quotedByTheSheet(entry, got) {
  if (!entry) return false
  const text = [entry.text, ...entry.extra].join(' ')
  const quotes = [...text.matchAll(/["“]([^"”]+)["”]/g)].map((m) => m[1])
  if (quotes.length === 0) return false
  const want = tokens(got)
  return quotes.some((q) => {
    const have = tokens(q)
    return sameMultiset(have, want) || subsetOf(want, have)
  })
}

/** Does this NOT STATED bullet forbid the value by name? */
function forbiddenByTheSheet(entry, field, got) {
  if (!entry) return false
  const text = [entry.text, ...entry.extra].join(' ')
  const at = /do not infer|never infer|must not/i.exec(text)
  if (!at) return false
  const clause = text.slice(at.index)
  if (field === 'date') {
    const forbidden = datesOf(clause).map((d) => d.split('-').slice(0, 2).join('-'))
    const returned = datesOf(got).map((d) => d.split('-').slice(0, 2).join('-'))
    return forbidden.some((d) => returned.includes(d))
  }
  return subsetOf(tokens(clause), tokens(got)) || sameMultiset(tokens(clause), tokens(got))
}

/**
 * Where else does this flyer's sheet entry record the value the model returned?
 *
 * SEARCHES THE NOTES TOO, and that is not a detail. The parser maps a bullet to
 * a field by its label, and three labels in the sheet do not match any alias -
 * flyer6's "Ticket types (super early bird), currency JMD, not converted" is
 * one - so a bullet that plainly states the flyer's four ticket tiers is held
 * in `notes` and the field reads as NOT STATED. Every model that read those
 * tiers correctly is scored invented or misfiled by the baseline depending on
 * whether it wrote "$5,000JMD" or "$5,000 JMD". Looking in the notes is what
 * makes "printed on the flyer is not fabricated" true in practice.
 */
/**
 * Text that IS printed on a flyer and that the answer sheet does not record.
 *
 * WHY THIS REGISTER EXISTS. §12.100 defines fabricated as "on no part of the
 * flyer", and the answer sheet is not a transcript - its Additional Info and
 * ticket bullets are a curated summary. So the sheet's silence is evidence of
 * nothing, and only the flyer can settle the most serious category there is.
 *
 * HOW AN ENTRY GETS HERE: the automatic rule flagged a fabrication candidate,
 * the flyer image was opened and read, and the words found printed on it were
 * transcribed below with the date. Nothing is added from memory or inference,
 * and each entry names what was looked at. This is evidence, not a tuning
 * knob: it can only move a mark from "fabricated" to "wrong field", never the
 * reverse, and every entry is listed in the report so the design session can
 * check the transcription against the same image.
 *
 * It is keyed by printed TEXT rather than by the string a model returned, so
 * the repeat runs §12.100 approves are covered by the same evidence without
 * anything being re-verified or re-typed.
 */
export const VERIFIED_FLYER_TEXT = {
  // Read from flyers/flyer6.png on 7 December 2026. The flyer prints four
  // priced tiers down its centre, each with its inclusions, and three of them
  // with a "Bottle Options:" list. The sheet's ticket-types bullet summarises
  // the inclusions and omits the bottle options entirely.
  'flyer6.png': [
    'Super Early Bird Tickets.',
    'General $5,000 JMD. No bottles included. Only permits entry.',
    'Silver $13,500 JMD. Includes 1 Standard Bottle, 2 Redbull, 1 Water, RBC Tumbler, RBC Ice Bucket & Ice.',
    'Bottle Options: Appleton Estate Signature Blend, Campari, JWN White Overproof Rum, Smirnoff Vodka, Sangster’s Rum Cream, Yellow Tail Wine/Moscato.',
    'Gold $15,000 JMD. Includes 1 Premium Bottle, 2 Redbull, 1 Water, RBC Tumbler, RBC Ice Bucket & Ice.',
    'Bottle Options: Appleton Estate Reserve Blend, Bottega Prosecco, Tito’s Vodka, Johnnie Walker Black Label.',
    'Platinum $24,000 JMD. Includes 1 Premium Bottle, 2 Redbull, 1 Water, RBC Tumbler, RBC Ice Bucket & Ice.',
    'Options: Bottega Rose, Bottega Gold, Casamigos Blanco, Ciroc.',
    'Jamaica’s Bottle Inclusive Beach Club. Ocho Rios Jamaica. Sat Jul 26.',
    '@republicbeach. @feterepublicjamaica. Purchase exclusively from www.feterepublicjamaica.com.',
    'Pokemon inspired beach wear. Must be 18yrs or older to drink. Drink Responsibly.',
  ].join(' '),
}

function recordedElsewhere(record, field, got) {
  const want = tokens(got)
  if (want.length === 0) return null
  const found = (have) => sameMultiset(have, want) || subsetOf(want, have)

  // A bullet the parser does not map to a field is checked FIRST, by its own
  // label, so the answer names the sheet's words rather than the field its
  // orphaned continuation lines happened to land on.
  for (const note of record.notes ?? []) {
    if (!found(tokens(stripSheetMeta(note)))) continue
    const label = /^([^:]{1,70}):/.exec(note)
    return {
      where: label ? `the sheet's "${label[1].trim()}" bullet` : 'an unmapped bullet of the sheet',
      how: 'printed on the flyer and recorded in',
    }
  }

  for (const [name, entry] of Object.entries(record.fields)) {
    if (name === field) continue
    if (found(tokens(stripSheetMeta(entry.text)))) {
      return { where: FIELD_LABELS[name] ?? name, how: 'the sheet records this under' }
    }
    // Matched only once the bullet's CONTINUATION LINES are included. Those
    // lines belong to whichever bullet preceded them, and when that bullet's
    // label is one the parser does not map the lines attach to the previous
    // field instead - flyer6's four ticket tiers land under Address this way.
    // Saying so is the difference between a useful location and a wrong one.
    if (found(tokens(stripSheetMeta([entry.text, ...entry.extra].join(' '))))) {
      return {
        where: `the continuation lines the sheet attaches to ${FIELD_LABELS[name] ?? name}`,
        how: 'printed on the flyer and recorded in',
        viaExtra: true,
      }
    }
  }

  // Last, the flyer itself, for text the sheet never recorded.
  const printed = VERIFIED_FLYER_TEXT[record.file]
  if (printed && found(tokens(printed))) {
    return {
      where: `the flyer image, read directly (the sheet does not record it)`,
      how: 'printed on',
      viaFlyer: true,
    }
  }

  return null
}

/** The five kinds, plus the two that cost nobody anything. */
export const KINDS = ['correct', 'formatting', 'genuine', 'omitted', 'fabricated', 'wrongField', 'silent']

export const KIND_LABELS = {
  correct: 'correct',
  formatting: 'formatting-only difference',
  genuine: 'genuine extraction error',
  omitted: 'omitted information',
  fabricated: 'fabricated information',
  wrongField: 'correct information in the wrong field',
  silent: 'correctly silent',
}

/**
 * One field's semantic kind, from the verdict the baseline already gave it.
 *
 * THE BASELINE VERDICT IS THE INPUT, NEVER THE OUTPUT. Nothing here can change
 * what `score.mjs` said; it only says what kind of thing that verdict was.
 */
export function classifyField({ record, field, verdict, expected, got }) {
  if (verdict === 'correct') return { kind: 'correct', subtype: null }
  if (verdict === 'silent') return { kind: 'silent', subtype: null }

  // "NONE STATED" IS THE SAME CLAIM AS "NOT STATED", IN DIFFERENT WORDS, and
  // three Additional Info bullets use it. The baseline's `expectsNothing`
  // anchors on the exact phrase "NOT STATED", so for those three flyers a
  // model that correctly returned nothing is scored as having MISSED
  // something, and a model that returned a value is scored as merely wrong
  // rather than having added one. Semantically both readings flip.
  const statesNothing = /^\s*(none stated|none|nothing stated|not printed|n\/a)\s*\.?\s*$/i.test(
    String(expected ?? ''),
  )

  if (verdict === 'missed') {
    if (statesNothing) {
      return { kind: 'silent', subtype: 'the sheet says "none stated"; returning nothing is right' }
    }
    return { kind: 'omitted', subtype: 'returned nothing' }
  }

  if (verdict === 'wrong' && !statesNothing) {
    const cmp = sameInformation(field, expected, got)
    if (cmp.same) {
      return { kind: 'formatting', subtype: null, ...cmp }
    }
    if (cmp.subtype && cmp.subtype.startsWith('partial')) {
      return { kind: 'omitted', ...cmp }
    }
    return { kind: 'genuine', ...cmp }
  }

  const entry = record.fields[field]

  if (verdict === 'invented' || (verdict === 'wrong' && statesNothing)) {
    if (forbiddenByTheSheet(entry, field, got)) {
      return {
        kind: 'fabricated',
        subtype: 'the sheet forbids this by name ("do not infer")',
        canonicalExpected: '(the sheet states nothing)',
        canonicalGot: tokens(got).join(' '),
      }
    }
    if (quotedByTheSheet(entry, got)) {
      return {
        kind: 'correct',
        subtype: 'the sheet quotes this value and accepts it',
        canonicalExpected: '(quoted in the NOT STATED bullet)',
        canonicalGot: tokens(got).join(' '),
      }
    }
    const where = recordedElsewhere(record, field, got)
    if (where) {
      return {
        kind: 'wrongField',
        subtype: `${where.how} ${where.where}`,
        canonicalExpected: '(the sheet states nothing for this field)',
        canonicalGot: tokens(got).join(' '),
      }
    }
    return {
      kind: 'fabricated',
      subtype: 'on no part of the sheet',
      canonicalExpected: '(the sheet states nothing)',
      canonicalGot: tokens(got).join(' '),
    }
  }

  if (verdict === 'misfiled') {
    const where = recordedElsewhere(record, field, got)
    return {
      kind: 'wrongField',
      subtype: where ? `${where.how} ${where.where}` : 'the sheet records this under another field',
      canonicalExpected: '(the sheet states nothing for this field)',
      canonicalGot: tokens(got).join(' '),
    }
  }

  return { kind: 'genuine', subtype: `unrecognised verdict "${verdict}"` }
}

/**
 * The whole of one candidate's run, re-read semantically.
 *
 * Takes the result `scoreModel` returned AND the parsed sheet, because the
 * sheet's own words decide two of the calls above and `scoreModel`'s rows do
 * not carry the record they were scored against. Returns the same rows with a
 * `semantic` block added, plus totals - and the original rows unmodified
 * underneath, so a reader can always see both readings of the same mark.
 */
export function assess(result, sheet) {
  const totals = Object.fromEntries(KINDS.map((k) => [k, 0]))
  const core = Object.fromEntries(KINDS.map((k) => [k, 0]))
  const byField = {}
  for (const field of [...SCORED_FIELDS, 'date']) {
    byField[field] = Object.fromEntries(KINDS.map((k) => [k, 0]))
  }
  const items = []
  const rows = []

  for (const row of result.perFlyer) {
    const record = sheet.get(row.file) ?? { fields: {}, notes: [] }
    const semantic = {}
    const marks = [
      ...SCORED_FIELDS.map((field) => [field, row.fields[field]]),
      ['date', row.date.extraction],
    ]

    for (const [field, verdict] of marks) {
      const out = classifyField({
        record,
        field,
        verdict,
        expected: row.expected[field],
        got: row.got[field],
      })
      semantic[field] = out
      if (row.excluded) continue

      totals[out.kind] += 1
      byField[field][out.kind] += 1
      if (CRITICAL_FIELDS.includes(field) || field === 'date') core[out.kind] += 1

      if (out.kind !== 'correct' && out.kind !== 'silent' && out.kind !== 'formatting') {
        items.push({
          file: row.file,
          field,
          fieldLabel: FIELD_LABELS[field] ?? field,
          critical: CRITICAL_FIELDS.includes(field) || field === 'date',
          baseline: verdict,
          kind: out.kind,
          subtype: out.subtype ?? null,
          note: out.note ?? null,
          expected: row.expected[field] ?? null,
          got: row.got[field] ?? null,
          canonicalExpected: out.canonicalExpected ?? null,
          canonicalGot: out.canonicalGot ?? null,
        })
      }
    }

    rows.push({ ...row, semantic })
  }

  return {
    modelName: result.modelName,
    totals,
    core,
    byField,
    items,
    perFlyer: rows,
    corrections: correctionsSemantic(rows),
  }
}

/**
 * Organizer corrections with formatting-only differences EXCLUDED - §12.100
 * item 5.
 *
 * SAME SHAPE AS THE ORIGINAL, ONE TERM REMOVED. §12.97's number counts the
 * marks that cost the organizer typing: wrong, missed, invented. This one
 * counts the same marks after a formatting-only difference stops counting as
 * wrong - because an organizer fixing "10PM-3AM" to "10 PM – 3 AM" is not
 * fixing an error, and most of them would never bother.
 *
 * BOTH WAYS, as §12.99 established: without misfiled values, which Daali's own
 * instructions have to fix, and with them, which the organizer has to move.
 */
const COSTS_TYPING = new Set(['genuine', 'omitted', 'fabricated'])

export function correctionsSemantic(rows) {
  let typing = 0
  let withMisfiled = 0
  let clean = 0
  let scored = 0
  let worst = { file: null, n: -1 }

  for (const row of rows) {
    if (row.excluded) continue
    scored += 1
    let n = 0
    let m = 0
    for (const [field, out] of Object.entries(row.semantic)) {
      void field
      if (COSTS_TYPING.has(out.kind)) n += 1
      if (out.kind === 'wrongField') m += 1
    }
    typing += n
    withMisfiled += n + m
    if (n === 0) clean += 1
    if (n > worst.n) worst = { file: row.file, n }
  }

  return {
    scored,
    perFlyerTyping: scored ? typing / scored : 0,
    perFlyerWithMisfiled: scored ? withMisfiled / scored : 0,
    cleanFlyers: clean,
    worst,
    typingTotal: typing,
    withMisfiledTotal: withMisfiled,
  }
}
