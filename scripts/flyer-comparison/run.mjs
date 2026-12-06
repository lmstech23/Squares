#!/usr/bin/env node
/**
 * The model comparison - M1a slice D1, PREPARATION ONLY.
 *
 * 12.81 AUTHORIZES BUILDING THIS AND NOTHING ELSE: "Build the comparison
 * harness against it without making any API call." The run itself is listed
 * under what is NOT authorized - "the model comparison run" - along with real
 * API calls.
 *
 * SO THIS SCRIPT CANNOT CALL AN API. There is no Anthropic client in this
 * directory, no key is read, and `--live` refuses by name rather than doing
 * something. The refusal is the feature: a harness that merely needed a flag
 * flipped would be one accidental invocation away from spending money nobody
 * authorized.
 *
 * WHAT IT DOES DO NOW:
 *
 *   --dry-run   verify the answer sheet parses, print what WOULD be asked of
 *               each model, and score a deliberately flawed sample reading so
 *               the scorer's own arithmetic can be checked against 12.81
 *   --self-test exercise the scorer against hand-built cases
 *
 * Usage:
 *   node scripts/flyer-comparison/run.mjs --dry-run
 *   node scripts/flyer-comparison/run.mjs --dry-run --sheet <path>
 */

import { argv, exit } from 'node:process'
import { loadAnswerSheet, expectsEmptyDateField, expectsNothing } from './parseAnswerSheet.mjs'
import { EXCLUDED_FROM_TOTALS, SCORED_FIELDS, formatReport, scoreModel } from './score.mjs'

const DEFAULT_SHEET =
  'C:\\Users\\dtate\\Downloads\\daali-desktop-designs-dec2\\flyers\\expected-readings.md'

/** The three models 12.72 names. Ids only - nothing here constructs a client. */
export const MODELS = [
  { name: 'Haiku 5.5', id: 'claude-haiku-5-5', inPerMTok: 0.1, outPerMTok: 0.5 },
  { name: 'Sonnet 5.5', id: 'claude-sonnet-5-5', inPerMTok: 2, outPerMTok: 10 },
  { name: 'Opus 5.5', id: 'claude-opus-5-5', inPerMTok: 4, outPerMTok: 20 },
]

/**
 * What every model would be asked, identically.
 *
 * THE SAME INSTRUCTIONS FOR ALL THREE (12.72): "the same 28 flyers, the same
 * extraction requirements, the same instructions - the only variable is the
 * model." It lives here, as one string, so that is verifiable rather than
 * asserted.
 *
 * IT FORBIDS INFERENCE EXPLICITLY, because 12.81 makes invention the serious
 * failure and the answer sheet marks every absent field NOT STATED.
 */
export const EXTRACTION_INSTRUCTIONS = `Read this event flyer and return only what it prints.

Return JSON with these keys, omitting any key the flyer does not state:
  title, dates, times, endTime, venueName, venueAddress, city, tickets,
  sections, additionalInfo

Rules, and they matter more than completeness:
- NEVER infer. If the flyer prints no year, report the date without a year. If
  it prints no date at all, report no date - a holiday in the title is not a
  date.
- Report EVERY date the flyer prints, in the order printed.
- Report EVERY advertised time with the flyer's own label ("doors", "show",
  "music"). If a time has no label, say so rather than guessing one.
- Keep currency exactly as printed. Do not convert.
- Transcribe addresses as printed, including when partly cut off.
- If something is cut off or illegible, omit it. Do not complete it.
- Omit a key rather than returning a guess, an empty string or "unknown".`

function arg(name) {
  const at = argv.indexOf(name)
  return at === -1 ? null : (argv[at + 1] ?? null)
}
const has = (name) => argv.includes(name)

async function main() {
  if (has('--live') || has('--run')) {
    console.error(
      'REFUSED. The comparison run is not authorized.\n\n' +
        'Addendum 12.81 lists under "Not authorized": real API calls and "the\n' +
        'model comparison run". 12.78 checklist items 9 and 10 are the two that\n' +
        'have to come first - an API key Daaliyah creates, and her authorization\n' +
        'to make real calls and run the comparison.\n\n' +
        'There is no client in this directory and no key is read. Use --dry-run.',
    )
    exit(2)
  }

  const sheetPath = arg('--sheet') ?? DEFAULT_SHEET
  const { sha256, flyers } = await loadAnswerSheet(sheetPath, {
    requireApprovedHash: !has('--allow-unapproved-sheet'),
  })

  console.log('Daali flyer reading - comparison harness (preparation only)')
  console.log('===========================================================\n')
  console.log(`Answer sheet : ${sheetPath}`)
  console.log(`SHA256       : ${sha256}`)
  console.log(`              matches the hash recorded in addendum 12.81\n`)

  const screenshots = [...flyers.values()].filter((f) => f.group === 'screenshot')
  const generated = [...flyers.values()].filter((f) => f.group === 'generated')
  console.log(`Flyers parsed: ${flyers.size}  (${screenshots.length} screenshots, ${generated.length} generated)`)
  console.log(`Excluded from totals (12.81): ${EXCLUDED_FROM_TOTALS.join(', ')}`)
  console.log(`Scored toward accuracy: ${flyers.size - EXCLUDED_FROM_TOTALS.length}\n`)

  // What the sheet asks of the scorer, counted. This is the sheet's own shape,
  // and it is printed because "invented" is only measurable to the extent the
  // sheet records absence.
  let notStated = 0
  let emptyDateExpected = 0
  for (const record of flyers.values()) {
    for (const field of SCORED_FIELDS) if (expectsNothing(record, field)) notStated += 1
    if (expectsEmptyDateField(record)) emptyDateExpected += 1
  }
  console.log('What the sheet makes measurable')
  console.log('-------------------------------')
  console.log(`  fields marked NOT STATED      : ${notStated}`)
  console.log('    each one is a chance to invent, and the only reason')
  console.log('    "invented" can be counted at all')
  console.log(`  flyers whose date field stays empty: ${emptyDateExpected}`)
  console.log('    a date with no year, or more than one date (12.75, 12.79)\n')

  console.log('Models that would be compared')
  console.log('-----------------------------')
  for (const m of MODELS) {
    console.log(`  ${m.name.padEnd(12)} ${m.id.padEnd(20)} $${m.inPerMTok}/$${m.outPerMTok} per MTok`)
  }
  console.log(`\n  ${MODELS.length} models x ${flyers.size} flyers = ${MODELS.length * flyers.size} readings`)
  console.log('  All three get the SAME instructions below. The model is the only variable.\n')

  console.log('Extraction instructions, verbatim')
  console.log('---------------------------------')
  console.log(
    EXTRACTION_INSTRUCTIONS.split('\n')
      .map((l) => `  ${l}`)
      .join('\n'),
  )
  console.log('')

  // The scorer, checked against a reading built to be wrong in known ways.
  console.log('Scorer check, against a deliberately flawed sample reading')
  console.log('---------------------------------------------------------')
  const sample = sampleReadings(flyers)
  const results = [scoreModel({ modelName: 'sample', readings: sample, sheet: flyers })]
  console.log(formatReport(results, { sheetSha256: sha256 }))
  console.log('')
  console.log('NO API CALL WAS MADE. Nothing in this directory can make one.')
}

/**
 * A fabricated set of readings, wrong in four specific ways, so the scorer can
 * be seen to catch each: it invents a venue where the sheet says NOT STATED,
 * fills a date field that must stay empty, misses a title, and gets one right.
 */
function sampleReadings(flyers) {
  const out = new Map()
  let n = 0
  for (const [file, record] of flyers) {
    n += 1
    const fields = {}
    const date = {}

    // Right: whatever the sheet states for the title, echoed back.
    if (!expectsNothing(record, 'title')) {
      fields.title = record.fields.title?.text
    }
    // Wrong, deliberately: every fourth flyer loses its title.
    if (n % 4 === 0) delete fields.title

    // Invented, deliberately: a venue on every third flyer that states none.
    if (n % 3 === 0 && expectsNothing(record, 'venueName')) {
      fields.venueName = 'The Invented Room'
    }

    // Invented on the date FIELD: fill one that must stay empty.
    if (expectsEmptyDateField(record)) {
      date.extraction = record.fields.date?.text
      if (n % 2 === 0) date.populated = '2027-01-01T20:00'
    } else {
      date.extraction = record.fields.date?.text
      date.populated = '2027-01-01T20:00'
    }

    out.set(file, { fields, date, latencyMs: 1200 + n * 10, costMicros: 15_000 })
  }
  return out
}

main().catch((err) => {
  console.error(err.message)
  exit(1)
})
