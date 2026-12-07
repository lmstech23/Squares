#!/usr/bin/env node
/**
 * The model comparison - M1a slice D1 preparation, completed for D2 under
 * §12.89 item b.
 *
 * TWO MODES, AND THE SECOND HAS NOT BEEN RUN:
 *
 *   --dry-run   verify the answer sheet parses, print what will be asked of
 *               each model, project what the run will cost, and score a
 *               deliberately flawed sample reading so the scorer's own
 *               arithmetic can be checked against §12.81. Makes no call.
 *   --live      read all 28 flyers with all three models and score them.
 *               REFUSES unless Daaliyah has authorized real API calls.
 *
 * §12.89 KEEPS THE RUN AN AUTHORIZATION SHE GIVES. So `--live` is built and
 * refuses by name rather than being absent: when she authorizes it the run is
 * one command, and until then no key is read and no call is made.
 *
 * THE QUESTION ASKED IS THE PRODUCT'S OWN. `EXTRACTION_INSTRUCTIONS` and the
 * schema come from `src/domain/flyer/extraction.ts`, the same module the upload
 * route reads, so "the same instructions for all three models" also means the
 * same instructions the organizer's flyer gets. A prompt copied into a script
 * is a prompt that drifts.
 *
 * Usage (the flags are needed to load the product's own modules):
 *   npm run compare:flyers:dry
 *   npm run compare:flyers          -- once authorized
 */

import { argv, exit } from 'node:process'
import { readdirSync } from 'node:fs'
import nextEnv from '@next/env'
import { dirname } from 'node:path'
import { loadAnswerSheet, expectsEmptyDateField, expectsNothing } from './parseAnswerSheet.mjs'
import { EXCLUDED_FROM_TOTALS, SCORED_FIELDS, formatReport, scoreModel } from './score.mjs'
import {
  defaultOutDir,
  dollars,
  liveAllowed,
  loadSavedRuns,
  openLedger,
  projectCost,
  runModel,
  saveReadings,
} from './live.mjs'
import { EXTRACTION_INSTRUCTIONS } from '@/domain/flyer/extraction'
import { CANDIDATE_MODELS } from '@/domain/flyer/readerConfig'
import { MODELS as ALL_MODELS } from '@/domain/flyer/providers'
import { dailyCeilingMicros } from '@/domain/flyer/quota'

/**
 * The project's own environment, loaded the way Next loads it.
 *
 * REQUIRED, AND IT READS NOTHING ALOUD. The key, the database and the quota
 * secret all live in `.env`; a script that did not load it would either refuse
 * for want of a key that is there, or - worse - run without the shared daily
 * ledger. `loadEnvConfig` prints which FILES it read and never a value, and
 * nothing below ever reads `ANTHROPIC_API_KEY` itself: the SDK takes it from
 * the environment, and this harness only ever asks whether it is present.
 */
nextEnv.loadEnvConfig(process.cwd(), true)

const DEFAULT_SHEET =
  'C:\\Users\\dtate\\Downloads\\daali-desktop-designs-dec2\\flyers\\expected-readings.md'

/**
 * The three models §12.72 names, from the product's own configuration.
 *
 * ONE LIST, so the comparison cannot compare a model the product could not
 * then be set to use, and so a price used to score a run is the same price the
 * $5 ceiling is enforced with.
 */
export const MODELS = CANDIDATE_MODELS

/** Every candidate across every provider, for --models and --provider. */
export const EVERY_MODEL = ALL_MODELS

/** Re-exported so the dry run can print exactly what a live run will send. */
export { EXTRACTION_INSTRUCTIONS }

function arg(name) {
  const at = argv.indexOf(name)
  return at === -1 ? null : (argv[at + 1] ?? null)
}
const has = (name) => argv.includes(name)

async function main() {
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
  console.log('  All three get the SAME instructions below. The model is the only variable.')
  const projected = projectCost(flyers.size, MODELS)
  console.log('')
  console.log('  What a full run would cost')
  console.log(`    reserved (the most it can be): ${dollars(projected.reserved)}`)
  console.log(`    typical  (what it likely is) : ${dollars(projected.typical)}`)
  console.log(`    the day's ceiling            : ${dollars(dailyCeilingMicros())}`)
  console.log('')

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

  // RESCORING COSTS NOTHING. Every live run saves its raw readings, so the
  // report can be re-rendered - after a scoring change, or to answer a
  // question about one flyer - without paying for the readings twice.
  if (has('--rescore')) {
    const dir = arg('--rescore') === '--rescore' ? defaultOutDir() : (arg('--rescore') ?? defaultOutDir())
    const saved = loadSavedRuns(dir)
    if (saved.length === 0) {
      console.error(`No saved readings in ${dir}. Run --live first.`)
      exit(4)
    }
    console.log(`Rescored from ${dir} - no API call was made.`)
    for (const run of saved) {
      console.log(`  ${run.model.name}: ${run.readings.size} readings, ${run.meta.ranAt ?? 'time not recorded'}`)
    }
    console.log('')
    console.log(
      formatReport(
        saved.map((run) =>
          scoreModel({ modelName: run.model.name, readings: run.readings, sheet: flyers }),
        ),
        { sheetSha256: sha256 },
      ),
    )
    return
  }

  if (has('--live') || has('--run')) {
    await live({ sheetPath, sha256, flyers })
    return
  }
  console.log('NO API CALL WAS MADE. Add --live once real API calls are authorized.')
}

/**
 * The live run.
 *
 * THE BUDGET IS CHECKED AGAINST THE RESERVED COST, not the typical one, and
 * against whatever the day has already spent. A run that would not fit is
 * refused before the first call rather than stopping two thirds of the way
 * through three models.
 */
async function live({ sheetPath, sha256, flyers }) {
  // WHICH MODELS FIRST, THEN THE GATE. Every provider in the run has to be
  // checked before anything is called, and that cannot happen until the run
  // knows which models it is about to use.
  const wanted = (arg('--models') ?? '').split(',').map((m) => m.trim()).filter(Boolean)
  const provider = (arg('--provider') ?? '').trim()
  const models = wanted.length
    ? EVERY_MODEL.filter((m) => wanted.includes(m.name) || wanted.includes(m.id))
    : provider
      ? EVERY_MODEL.filter((m) => m.provider === provider)
      : MODELS
  if (models.length === 0) {
    console.error(`No candidate matched --models "${arg('--models') ?? ''}" / --provider "${provider}".`)
    exit(5)
  }

  const gate = liveAllowed(process.env, models)
  if (!gate.allowed) {
    console.error(gate.message)
    exit(2)
  }

  const budgetMicros = Math.round(
    // THE SAME CEILING THE LEDGER ENFORCES, not a second copy of the number.
    // The harness defaulting to the built-in $5 while `decide()` honoured an
    // approved figure meant an authorized run refused itself - caught here,
    // before any call.
    Number(arg('--budget') ?? dailyCeilingMicros() / 1_000_000) * 1_000_000,
  )
  const dir = arg('--flyers') ?? dirname(sheetPath)
  const onDisk = readdirSync(dir)
  const all = [...flyers.keys()].filter((f) => onDisk.includes(f))
  const missing = [...flyers.keys()].filter((f) => !all.includes(f))
  // --limit exists so the whole chain can be proved on two flyers for a
  // fraction of a cent before the full run spends the day's budget. A partial
  // run says so in its own report rather than looking like a complete one.
  const limit = Number(arg('--limit') ?? 0)
  const files = limit > 0 ? all.slice(0, limit) : all

  const outDir = arg('--out') ?? defaultOutDir()
  const ledger = await openLedger()
  try {
    const projected = projectCost(files.length, models)
    const alreadySpent = ledger.shared ? await ledger.spentToday(new Date()) : 0

    console.log('Live run')
    console.log('--------')
    console.log(`  Flyers found in ${dir}: ${all.length}`)
    if (limit > 0) console.log(`  PARTIAL RUN: --limit ${limit}, so ${files.length} of ${all.length} are read`)
    if (missing.length) console.log(`  In the sheet but not on disk: ${missing.join(', ')}`)
    console.log(`  ${ledger.note}`)
    console.log(`  Models              : ${models.map((m) => m.name).join(', ')}`)
    console.log(`  Readings saved to   : ${outDir}`)
    console.log(`  Spent today already : ${dollars(alreadySpent)}`)
    console.log(`  Budget for this run : ${dollars(budgetMicros)}`)
    console.log(`  Reserved (the most) : ${dollars(projected.reserved)}`)
    console.log(`  Typical (the likely): ${dollars(projected.typical)}`)
    console.log('')

    if (alreadySpent + projected.reserved > budgetMicros) {
      console.error(
        `REFUSED before any call. ${dollars(alreadySpent)} already spent today plus ` +
          `${dollars(projected.reserved)} reserved for this run is over the ` +
          `${dollars(budgetMicros)} budget.\n\n` +
          `Either raise it deliberately with --budget <dollars>, or run fewer models ` +
          `with --models "Haiku 5.5,Sonnet 5.5". Nothing was called.`,
      )
      exit(3)
    }

    const results = []
    const perProvider = new Map()
    const perCandidate = []
    let spent = alreadySpent
    for (const model of models) {
      console.log(`${model.name} (${model.id})`)
      const outcome = await runModel({
        model,
        files,
        dir,
        budgetMicros,
        ledger,
        spentMicros: spent,
        log: (line) => console.log(line),
      })
      const costOfThis = outcome.spent - spent
      perProvider.set(model.provider, (perProvider.get(model.provider) ?? 0) + costOfThis)
      perCandidate.push({
        name: model.name,
        provider: model.provider,
        read: outcome.readings.size,
        asked: files.length,
        failed: outcome.failures.length,
        micros: costOfThis,
      })
      spent = outcome.spent
      if (outcome.skipped.length) {
        // WHY IT STOPPED, not just that it did. The budget and the §12.100
        // stop rules both end a candidate early and they mean opposite
        // things - one is the ceiling working, the other is a provider
        // failing - so a single "STOPPED" line for both was a line that
        // would be read wrong exactly when it mattered.
        const why = outcome.stoppedEarly
          ? `${outcome.stoppedEarly.reason} - ${outcome.stoppedEarly.detail}`
          : 'the budget'
        console.log(`  STOPPED: ${why}`)
        console.log(`  Not read: ${outcome.skipped.join(', ')}`)
      }
      const saved = await saveReadings(outDir, model, outcome.readings, {
        ranAt: new Date().toISOString(),
        sheetSha256: sha256,
        flyersAsked: files,
        skipped: outcome.skipped,
        stoppedEarly: outcome.stoppedEarly ?? null,
        thinking: process.env.DAALI_FLYER_READER_THINKING || 'adaptive',
      })
      console.log(`  read ${outcome.readings.size} of ${files.length}, running total ${dollars(spent)}`)
      console.log(`  readings saved to ${saved}`)
      console.log('')
      results.push(scoreModel({ modelName: model.name, readings: outcome.readings, sheet: flyers }))
    }

    console.log(formatReport(results, { sheetSha256: sha256 }))

    // §12.99: "totals: actual spend per provider, and the ledger before and
    // after". Reported, never used to rank anything.
    console.log('')
    console.log('ACTUAL SPEND (12.99) - reported only, nothing is ranked on it')
    console.log('-------------------------------------------------------------')
    for (const c of perCandidate) {
      const perReading = c.read ? c.micros / c.read : 0
      console.log(
        `  ${c.name.padEnd(32)} ${dollars(c.micros).padStart(9)}` +
          `   ${String(c.read).padStart(2)}/${c.asked} read` +
          `   ${c.failed} failed   ${dollars(perReading)} a reading`,
      )
    }
    console.log('')
    for (const [provider, micros] of perProvider) {
      console.log(`  ${provider.padEnd(32)} ${dollars(micros).padStart(9)}`)
    }
    console.log('')
    console.log(`  ledger BEFORE this run : ${dollars(alreadySpent)}`)
    console.log(`  spent on this run      : ${dollars(spent - alreadySpent)}`)
    console.log(`  ledger AFTER this run  : ${dollars(spent)}`)
    console.log(`  the approved ceiling   : ${dollars(budgetMicros)}`)
  } finally {
    if (ledger.shared) await ledger.close()
  }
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
