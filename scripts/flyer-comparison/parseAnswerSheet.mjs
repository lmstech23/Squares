/**
 * Reading the answer sheet - M1a slice D1, model-comparison preparation.
 *
 * THE SHEET IS OUTSIDE THE REPOSITORY AND IS NEVER COMMITTED. 12.81: it "is not
 * to be adjusted after results are seen. It is outside the repository and is
 * never committed." This parser READS it and never writes it, and the harness
 * checks its SHA256 before using it so an edited sheet cannot pass unnoticed.
 *
 * ITS DEFAULT LOCATION, which nothing in the repository depends on:
 *   C:\\Users\\dtate\\Downloads\\daali-desktop-designs-dec2\\flyers\\expected-readings.md
 *
 * "NOT STATED" IS A VALUE HERE, not an absence. It is the half of the sheet
 * that makes "invented" measurable at all: without a record that the flyer
 * prints no venue, a model returning one cannot be distinguished from a model
 * reading one correctly. Rule 1 of the sheet says so, and
 * `expectsNothing(field)` below is how it reaches the scorer.
 */

import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

/** 12.81 records this hash. The harness refuses a sheet that does not match. */
export const APPROVED_SHEET_SHA256 =
  '9966b1b514c16783b138d728b55bb473dabc50f06944ac82f4502f944cc0e92a'

/** Which bullet maps to which scored field. */
const FIELD_ALIASES = {
  name: 'title',
  date: 'date',
  'date, extraction': 'date',
  time: 'time',
  'start time': 'time',
  venue: 'venueName',
  address: 'venueAddress',
  'price / tickets': 'tickets',
  price: 'tickets',
  tickets: 'tickets',
  'ticket types': 'tickets',
  'ticket types (super early bird)': 'tickets',
  packages: 'tickets',
  sections: 'sections',
  'additional info': 'additionalInfo',
}

/**
 * "The flyer does not state this."
 *
 * ANCHORED AT THE START, and that anchoring is the whole rule. Three bullets
 * in the sheet read "Start time: 7 PM. End time: NOT STATED" - a bullet that
 * STATES a time and then says the END time is absent. An unanchored match saw
 * the words "NOT STATED" inside it and concluded the sheet expected nothing,
 * so every model that correctly read "Doors 7 PM, Show 8 PM" off the flyer was
 * scored as having INVENTED it - the most serious category there is.
 *
 * Checked against every other such bullet in the sheet: "NOT STATED (cut
 * off)", "NOT STATED. Extraction: no date printed...", "NOT STATED beyond
 * ..." and "NOT STATED (the visible words are ...)" all still read as nothing
 * expected, because every one of them BEGINS with it.
 */
const NOT_STATED = /^\s*NOT STATED\b/

/**
 * Parse the sheet into one record per file.
 *
 * DELIBERATELY TOLERANT about bullet wording and strict about "NOT STATED".
 * The sheet is prose written by a person, so a bullet may read "Price /
 * tickets" or "Packages" or "Ticket types"; what must never be misread is
 * whether the flyer states a thing at all.
 */
export function parseAnswerSheet(markdown) {
  const flyers = new Map()
  let current = null
  let section = null

  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trimEnd()

    const h2 = /^##\s+(.+)$/.exec(line)
    if (h2 && !line.startsWith('###')) {
      section = h2[1].trim()
      continue
    }

    const h3 = /^###\s+(.+)$/.exec(line)
    if (h3) {
      // A heading may carry a note - "flyer2.png (cropped version of flyer3)".
      // THE FILENAME IS THE KEY, so the 12.81 exclusion and the reading lookup
      // both match on exactly what is on disk, and the note is kept beside it.
      const heading = h3[1].trim()
      const split = /^(\S+?\.(?:png|jpe?g|jfif|webp))\s*(?:\((.*)\))?\s*$/i.exec(heading)
      current = {
        file: split ? split[1] : heading,
        heading,
        headingNote: split?.[2] ?? null,
        group: section && /generated/i.test(section) ? 'generated' : 'screenshot',
        fields: {},
        notes: [],
      }
      flyers.set(current.file, current)
      continue
    }

    if (!current) continue

    const bullet = /^-\s+\*{0,2}([^:*]+?)\*{0,2}\s*:\s*(.*)$/.exec(line)
    if (bullet) {
      const label = bullet[1].trim().toLowerCase()
      const value = bullet[2].trim()
      const field = FIELD_ALIASES[label] ?? null
      if (!field) {
        current.notes.push(line.replace(/^-\s+/, ''))
        continue
      }
      // A field already seen keeps the first bullet and records the rest, so
      // "Date, extraction" followed by "Population" does not overwrite itself.
      if (current.fields[field]) {
        current.fields[field].extra.push(value)
      } else {
        current.fields[field] = { text: value, extra: [] }
      }
      continue
    }

    // A continuation line - the nested package and ticket lists.
    if (/^\s+-\s+/.test(raw) && current) {
      const last = Object.keys(current.fields).pop()
      if (last) current.fields[last].extra.push(raw.trim().replace(/^-\s+/, ''))
    }
  }

  return flyers
}

/**
 * Does the sheet say this flyer prints nothing for this field?
 *
 * TRUE MEANS A VALUE IS AN INVENTION. This is the single most consequential
 * function in the harness, which is why it is one expression over the sheet's
 * own words rather than a heuristic.
 */
export function expectsNothing(record, field) {
  const entry = record.fields[field]
  if (!entry) return true
  return NOT_STATED.test(entry.text) && entry.extra.every((e) => !e || NOT_STATED.test(e))
}

/**
 * Does the sheet expect the DATE FIELD to be left empty?
 *
 * 12.81 requires extraction and population to be scored separately, and the
 * sheet writes population in its own words: "Population: empty." A date with
 * no year and a flyer with more than one date both land here (12.75, 12.79),
 * and a model that extracts correctly and populates nothing is correct on both
 * layers.
 */
export function expectsEmptyDateField(record) {
  const date = record.fields.date
  if (!date) return true
  const all = [date.text, ...date.extra].join(' ')
  if (/population:\s*empty/i.test(all)) return true
  if (NOT_STATED.test(date.text)) return true
  return false
}

/** Load, verify and parse. Refuses a sheet whose bytes are not the approved ones. */
export async function loadAnswerSheet(path, { requireApprovedHash = true } = {}) {
  const bytes = await readFile(path)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  if (requireApprovedHash && sha256 !== APPROVED_SHEET_SHA256) {
    throw new Error(
      `The answer sheet does not match the hash 12.81 records.\n` +
        `  expected ${APPROVED_SHEET_SHA256}\n  found    ${sha256}\n` +
        `12.81: it "is not to be adjusted after results are seen."`,
    )
  }
  return { sha256, flyers: parseAnswerSheet(bytes.toString('utf8')) }
}
