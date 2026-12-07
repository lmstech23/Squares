#!/usr/bin/env node
/**
 * The semantic accuracy assessment, as a report - addendum §12.100 items 4-7.
 *
 * IT READS SAVED READINGS AND MAKES NO CALL. Everything below comes out of the
 * JSON the §12.99 run already saved, scored by the unchanged `score.mjs` and
 * then re-read by `semantic.mjs`. There is no `--live` here and no provider
 * adapter is imported, so this cannot spend a cent however it is invoked.
 *
 * IT WRITES SOMEWHERE NEW. §12.100 item 3: the 6 December evidence package is
 * preserved, not rescored and not regenerated. `--out` defaults to a dated
 * folder of its own beside it.
 *
 *   npm run compare:semantic
 *   npm run compare:semantic -- --out <folder> --readings <folder>
 */

import { argv, exit } from 'node:process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadAnswerSheet } from './parseAnswerSheet.mjs'
import { scoreModel, FIELD_LABELS, CRITICAL_FIELDS, SCORED_FIELDS, EXCLUDED_FROM_TOTALS } from './score.mjs'
import { correctionsFor, correctionsWithMisfiledFor } from './score.mjs'
import { loadSavedRuns } from './live.mjs'
import { assess, FORMATTING_RULES, FORMATTING_LIMITS, KIND_LABELS, VERIFIED_FLYER_TEXT } from './semantic.mjs'

const DEFAULT_SHEET =
  'C:/Users/dtate/Downloads/daali-desktop-designs-dec2/flyers/expected-readings.md'
const DEFAULT_READINGS = 'C:/Users/dtate/daali-backups/evaluation-2026-12-06/full'
const DEFAULT_OUT = 'C:/Users/dtate/daali-backups/semantic-2026-12-07'

function arg(name, fallback) {
  const at = argv.indexOf(name)
  return at === -1 ? fallback : (argv[at + 1] ?? fallback)
}

const sheetPath = arg('--sheet', DEFAULT_SHEET)
const readingsDir = arg('--readings', DEFAULT_READINGS)
const outDir = arg('--out', DEFAULT_OUT)

const { sha256, flyers } = await loadAnswerSheet(sheetPath)
const saved = loadSavedRuns(readingsDir)
if (saved.length === 0) {
  console.error(`No saved readings in ${readingsDir}.`)
  exit(4)
}

const runs = saved.map((run) => {
  const base = scoreModel({ modelName: run.model.name, readings: run.readings, sheet: flyers })
  return { run, base, semantic: assess(base, flyers) }
})

const out = []
const say = (line = '') => out.push(line)
const rule = (char = '-', n = 78) => say(char.repeat(n))
const pad = (s, n) => String(s).padEnd(n)
const num = (s, n) => String(s).padStart(n)

// ---------------------------------------------------------------- the header

say('Daali flyer reading - SEMANTIC ACCURACY ASSESSMENT')
say('==================================================')
say('')
say('Addendum §12.100 items 4-7. For the design session.')
say(`Produced 7 December 2026 from the readings saved on 6 December. NO API CALL`)
say('was made to produce it, and nothing in the 6 December evidence package was')
say('rescored, regenerated or touched (§12.100 item 3).')
say('')
say(`Answer sheet : ${sheetPath}`)
say(`SHA256       : ${sha256}`)
say('               the hash §12.81 records - unchanged')
say(`Readings     : ${readingsDir}`)
say('')
say('NO MODEL IS SELECTED OR RECOMMENDED HERE. §12.100 forbids it, cost ranks')
say('nothing, and the business decision is Daaliyah\'s.')
say('')

// ------------------------------------------------------- item 7, the count

const scoredCount = flyers.size - EXCLUDED_FROM_TOTALS.length
say('THE SAMPLE COUNT, PLAINLY (§12.100 item 7)')
rule()
say(`  ${flyers.size} flyers were SUBMITTED to each candidate.`)
say(`  ${scoredCount} flyers are SCORED.`)
say(`  ${EXCLUDED_FROM_TOTALS.join(', ')} is excluded, and is the whole difference.`)
say('')
say('  It is flyer9 at a different crop, excluded from the accuracy totals by')
say('  §12.81 so one flyer cannot count twice. It is still read and still saved;')
say('  the exclusion is visible rather than silent.')
say('')
say(`  8 completed candidates x ${flyers.size} submitted = ${8 * flyers.size} readings.`)
say(`  8 completed candidates x ${scoredCount} scored    = ${8 * scoredCount} scored readings.`)
say('')
say('  Both numbers in the 6 December report are right and they count different')
say('  things. Where that report says 224 it is counting readings taken; where')
say('  the design session says 27 it is counting flyers scored.')
say('')

// -------------------------------------------------- item 4, the rule itself

say('THE RULE USED TO CALL SOMETHING FORMATTING-ONLY (§12.100 item 4)')
rule()
say('')
say('Two values are the same information when they are identical after these')
say('transformations, and only these. Each one removes FORM. None removes or')
say('adds a fact.')
say('')
for (const [i, r] of FORMATTING_RULES.entries()) say(`  ${num(i + 1, 2)}. ${r}`)
say('')
say('WHAT IT DELIBERATELY DOES NOT FORGIVE. §12.100 asks for every non-formatting')
say('item listed one by one so the design session can check it by eye. A rule')
say('that forgives too much hides items from that list; one that forgives too')
say('little only makes the list longer. So where a call is arguable the item is')
say('listed:')
say('')
for (const r of FORMATTING_LIMITS) say(`  - ${r}`)
say('')
say('Every listed item below prints the two canonical forms the rule compared,')
say('so the call can be checked rather than taken on trust.')
say('')

// ------------------------------------------------------- the five kinds key

say('THE FIVE KINDS')
rule()
say('')
say('  formatting-only   same information, written differently')
say('  genuine           both sides state something and the information differs')
say('  omitted           the sheet states it; the model returned nothing or less')
say('  fabricated        on no part of the flyer')
say('  wrong field       read correctly, filed in the wrong box')
say('')
say('  correct / correctly silent are also counted, so the columns add up to')
say('  every field of every scored flyer.')
say('')
say('§12.100: "A value that is printed on the flyer is not fabricated; say where')
say('it was filed." So a value the sheet records ANYWHERE - under another field,')
say('or in a bullet the parser does not map to a field at all - is wrong-field,')
say('and the location is named. Where the sheet records nothing, the flyer image')
say('itself was read before anything was called a fabrication; see THE SHEET')
say('AND THE FLYER below.')
say('')

// ------------------------------------------- item 4, per candidate per kind

const order = [...runs].sort((a, b) => b.semantic.totals.correct - a.semantic.totals.correct)

say('SEMANTIC ACCURACY PER CANDIDATE (§12.100 item 4)')
rule('=')
say('')
say(`Every field of every scored flyer: ${scoredCount} flyers x ${SCORED_FIELDS.length + 1} fields = ${scoredCount * (SCORED_FIELDS.length + 1)} marks.`)
say('')
say(`  ${pad('candidate', 32)}${num('correct', 8)}${num('silent', 8)}${num('format', 8)}${num('genuine', 8)}${num('omitted', 8)}${num('fabric', 7)}${num('wrongfld', 9)}`)
rule()
for (const { semantic } of order) {
  const t = semantic.totals
  say(
    `  ${pad(semantic.modelName, 32)}${num(t.correct, 8)}${num(t.silent, 8)}${num(t.formatting, 8)}` +
      `${num(t.genuine, 8)}${num(t.omitted, 8)}${num(t.fabricated, 7)}${num(t.wrongField, 9)}`,
  )
}
say('')
say('  "correct" counts the marks the baseline scored correct, plus the handful')
say('  where the sheet itself accepts the value (flyer18\'s crop). A mark whose')
say('  only fault is formatting is NOT folded in here - it has its own column,')
say('  so the two readings can be seen apart rather than argued about.')
say('')

// core fields

say('THE SAME, OVER THE CORE FIELDS ONLY')
rule()
say('')
say(`  Core fields: ${CRITICAL_FIELDS.map((f) => FIELD_LABELS[f]).join(', ')}, date.`)
say('  These are the fields that reach an event page. Sections and additional')
say('  info are left out here and reported below, for the reason given there.')
say('')
say(`  ${pad('candidate', 32)}${num('correct', 8)}${num('silent', 8)}${num('format', 8)}${num('genuine', 8)}${num('omitted', 8)}${num('fabric', 7)}${num('wrongfld', 9)}`)
rule()
for (const { semantic } of [...runs].sort((a, b) => b.semantic.core.correct - a.semantic.core.correct)) {
  const t = semantic.core
  say(
    `  ${pad(semantic.modelName, 32)}${num(t.correct, 8)}${num(t.silent, 8)}${num(t.formatting, 8)}` +
      `${num(t.genuine, 8)}${num(t.omitted, 8)}${num(t.fabricated, 7)}${num(t.wrongField, 9)}`,
  )
}
say('')

// --------------------------------------------------------- field by field

say('FIELD BY FIELD, PER CANDIDATE (§12.100 item 4)')
rule('=')
for (const { semantic } of order) {
  say('')
  say(`${semantic.modelName}`)
  rule()
  say(`  ${pad('field', 20)}${num('correct', 8)}${num('silent', 8)}${num('format', 8)}${num('genuine', 8)}${num('omitted', 8)}${num('fabric', 7)}${num('wrongfld', 9)}`)
  for (const field of [...CRITICAL_FIELDS, 'date', 'sections', 'additionalInfo']) {
    const t = semantic.byField[field]
    say(
      `  ${pad(FIELD_LABELS[field] ?? field, 20)}${num(t.correct, 8)}${num(t.silent, 8)}${num(t.formatting, 8)}` +
        `${num(t.genuine, 8)}${num(t.omitted, 8)}${num(t.fabricated, 7)}${num(t.wrongField, 9)}`,
    )
  }
}
say('')

// ------------------------------------------------- item 4, the item list

say('EVERY NON-FORMATTING ITEM, ONE BY ONE (§12.100 item 4)')
rule('=')
say('')
say('Formatting-only differences are not listed - they are counted above and')
say('the rule that identified them is printed at the top. Everything else is')
say('here: flyer, field, expected, returned, kind. Items on a core field are')
say('marked [core].')
say('')
for (const { semantic } of order) {
  say('')
  say(`${semantic.modelName} - ${semantic.items.length} item(s)`)
  rule('=')
  if (semantic.items.length === 0) {
    say('  Nothing but formatting differences.')
    continue
  }
  for (const it of semantic.items) {
    say('')
    say(`  ${it.file}  [${it.fieldLabel}]${it.critical ? '  [core]' : ''}`)
    say(`      kind      : ${KIND_LABELS[it.kind]}${it.subtype ? ` - ${it.subtype}` : ''}`)
    say(`      baseline  : ${it.baseline}`)
    say(`      expected  : ${show(it.expected)}`)
    say(`      returned  : ${show(it.got)}`)
    if (it.canonicalExpected || it.canonicalGot) {
      say(`      compared  : ${show(it.canonicalExpected)}`)
      say(`              vs  ${show(it.canonicalGot)}`)
    }
    if (it.note) say(`      note      : ${it.note}`)
  }
}
say('')

// ------------------------------------------- item 5, corrections excl. fmt

say('ORGANIZER CORRECTIONS WITH FORMATTING EXCLUDED (§12.100 item 5)')
rule('=')
say('')
say('§12.97\'s measure: how many fields an organizer has to fix on one flyer.')
say('Here a formatting-only difference stops counting as a fix, because an')
say('organizer retyping "10PM-3AM" as "10 PM - 3 AM" is not correcting an error')
say('and most would never bother.')
say('')
say('Reported both ways, as §12.99 established. "typing" counts what they must')
say('retype, type or delete; "incl. misfiled" adds values read correctly and put')
say('in the wrong box, which they must move.')
say('')
say(`  ${pad('candidate', 32)}${num('typing', 8)}${num('+misfil', 9)}${num('clean', 7)}   worst flyer`)
rule()
const byCorrections = [...runs].sort(
  (a, b) => a.semantic.corrections.perFlyerTyping - b.semantic.corrections.perFlyerTyping,
)
for (const { semantic } of byCorrections) {
  const c = semantic.corrections
  say(
    `  ${pad(semantic.modelName, 32)}${num(c.perFlyerTyping.toFixed(2), 8)}${num(c.perFlyerWithMisfiled.toFixed(2), 9)}` +
      `${num(c.cleanFlyers, 7)}   ${c.worst.file} (${c.worst.n})`,
  )
}
say('')
say(`  "clean" is flyers needing no typing at all, out of ${scoredCount}.`)
say('')
say('  SIDE BY SIDE WITH THE ORIGINAL MEASURE, which is unchanged and still the')
say('  baseline. The gap between the two columns is entirely formatting.')
say('')
say(`  ${pad('candidate', 32)}${num('orig', 8)}${num('excl fmt', 10)}${num('orig+mis', 10)}${num('excl+mis', 10)}`)
rule()
for (const { base, semantic } of byCorrections) {
  const scored = base.perFlyer.filter((r) => !r.excluded)
  const o = scored.reduce((a, r) => a + correctionsFor(r), 0) / scored.length
  const om = scored.reduce((a, r) => a + correctionsWithMisfiledFor(r), 0) / scored.length
  const c = semantic.corrections
  say(
    `  ${pad(semantic.modelName, 32)}${num(o.toFixed(2), 8)}${num(c.perFlyerTyping.toFixed(2), 10)}` +
      `${num(om.toFixed(2), 10)}${num(c.perFlyerWithMisfiled.toFixed(2), 10)}`,
  )
}
say('')

// ------------------------------------------- item 6, the complete comparison

say('THE COMPLETE COMPARISON, EVERY COMPLETED CANDIDATE (§12.100 item 6)')
rule('=')
say('')
say('Nine rows: the eight candidates that completed, and Sonnet 5.5 run 2 as the')
say('benchmark, scored identically. Gemini 4 Hydrogen is HERE. §12.100 item 3')
say('deprioritizes it for interactive use on latency and retains its results; it')
say('is not removed and nothing below ranks it down.')
say('')
say('COST IS REPORTED AND RANKS NOTHING (§12.100). No candidate is dropped,')
say('ranked down or recommended on what it costs.')
say('')
const headers =
  `  ${pad('candidate', 32)}${num('orig', 6)}${num('sem', 6)}${num('fmt', 5)}${num('gen', 5)}${num('omit', 6)}` +
  `${num('fab', 5)}${num('wfld', 6)}${num('corr', 7)}${num('mean s', 9)}${num('slowest', 9)}${num('$/read', 10)}`
say(headers)
rule('-', headers.length)
for (const { run, base, semantic } of order) {
  const scored = base.perFlyer.filter((r) => !r.excluded)
  const lat = scored.filter((r) => r.latencyMs != null).map((r) => r.latencyMs)
  const mean = lat.length ? lat.reduce((a, b) => a + b, 0) / lat.length / 1000 : null
  const slowest = lat.length ? Math.max(...lat) / 1000 : null
  const cost = scored.reduce((a, r) => a + (r.costMicros ?? 0), 0) / (scored.length || 1)
  const t = semantic.totals
  say(
    `  ${pad(semantic.modelName, 32)}${num(base.totals.correct, 6)}${num(t.correct, 6)}${num(t.formatting, 5)}` +
      `${num(t.genuine, 5)}${num(t.omitted, 6)}${num(t.fabricated, 5)}${num(t.wrongField, 6)}` +
      `${num(semantic.corrections.perFlyerTyping.toFixed(2), 7)}${num(mean === null ? 'n/a' : mean.toFixed(2), 9)}` +
      `${num(slowest === null ? 'n/a' : slowest.toFixed(2), 9)}${num(`$${(cost / 1e6).toFixed(5)}`, 10)}`,
  )
  void run
}
say('')
say('  orig  the 6 December score, correct out of the 122 fields the sheet states')
say(`  sem   correct on the semantic reading, out of the ${scoredCount * (SCORED_FIELDS.length + 1)} marks that cover`)
say('        every field of every scored flyer, absences included')
say('  corr  organizer corrections per flyer, typing only, formatting excluded')
say('  The two accuracy columns count different denominators ON PURPOSE and are')
say('  not comparable to each other; each column is comparable down its own.')
say('')
say('NOT IN THIS TABLE, and not evaluated: Gemini 4 Carbon. It passed the')
say('two-flyer validation and then could not complete the full run - Google')
say('returned 503 "This model is currently experiencing high demand", then')
say('stopped responding. Unevaluated, not poor. §12.100 item 1 approves the')
say('re-run subject to cost.')
say('')

// ----------------------------------------------- the sheet and the flyer

say('THE SHEET AND THE FLYER - FOUR THINGS WORTH KNOWING')
rule('=')
say('')
say('None of these changes a baseline verdict. All four change how a mark should')
say('be read, and three of them cost every candidate the same marks, so they')
say('move the level and not the order.')
say('')
say('1. FLYER 6\'s TICKET TIERS ARE NOT MEASURED BY THE BASELINE.')
say('   The sheet\'s bullet there reads "Ticket types (super early bird), currency')
say('   JMD, not converted:". The parser maps a bullet to a field by its label,')
say('   and that label is not one of the aliases, so the bullet is held as a note')
say('   and the tickets field reads as NOT STATED - on a flyer that prints four')
say('   priced tiers down its centre. Its four nested lines then attach to the')
say('   bullet before them, which is Address.')
say('')
say('   The effect: every candidate that read those tiers correctly is scored')
say('   invented or misfiled, and WHICH of the two depended on a space -')
say('   "$5,000JMD" scored invented, "$5,000 JMD" scored misfiled. That is the')
say('   labelling the design session noticed in its finding 5, and this is the')
say('   cause. Here both read as wrong-field, with the location named.')
say('')
say('2. THREE "none stated" BULLETS READ AS A VALUE, NOT AS AN ABSENCE.')
say('   `expectsNothing` anchors on the exact phrase "NOT STATED". Three')
say('   Additional Info bullets say "none stated" instead, so a model that')
say('   correctly returned nothing is scored as having MISSED something. Here')
say('   those marks read as correctly silent.')
say('')
say('3. FLYER 18 IS A CROP AND THE SHEET ACCEPTS EITHER READING OF IT.')
say('   Its Name bullet: NOT STATED (the visible words are "Lyons Jamaican')
say('   Cuisine"; whether that is the event name or the venue cannot be told')
say('   from the crop; either reading is accepted). The baseline reads the')
say('   opening NOT STATED and scores any value there as invented. Here a value')
say('   the sheet QUOTES is read as accepted, and a value it forbids by name')
say('   ("Do not infer December 31") is read as a fabrication.')
say('')
say('4. ADDITIONAL INFO CANNOT BE SCORED RIGHT OR WRONG, AND IS REPORTED ANYWAY.')
say('   The sheet\'s Additional Info bullet is a curated summary of what is left')
say('   on the flyer, not a transcript of it. A model returning a different')
say('   SELECTION of lines that are genuinely printed is neither right nor wrong')
say('   against it. Those marks appear above as "genuine - different value", and')
say('   nearly every one of them is a different selection rather than a')
say('   misreading. That is why the core-field table is the one to read for')
say('   accuracy, and why the design session was right that the lead between the')
say('   two strongest candidates sits in Additional Info.')
say('')
if (Object.keys(VERIFIED_FLYER_TEXT).length) {
  say('FLYERS READ DIRECTLY, to settle a fabrication question')
  rule()
  say('')
  say('§12.100 defines fabricated as "on no part of the flyer", and the sheet is')
  say('not a transcript, so its silence settles nothing. Where the automatic rule')
  say('flagged a fabrication the flyer image was opened and read. What was found')
  say('printed on it is transcribed in `semantic.mjs` so it can be checked against')
  say('the same image:')
  say('')
  for (const file of Object.keys(VERIFIED_FLYER_TEXT)) {
    say(`  ${file}  - read 7 December 2026`)
  }
  say('')
  say('  This evidence can only move a mark from fabricated to wrong-field, never')
  say('  the reverse.')
  say('')
}

// ------------------------------------------------- a correction to carry

say('ONE CORRECTION TO CARRY FORWARD - THE README\'S GPT-6.1 TERRA ROW')
rule('=')
say('')
say('Every table above was recomputed from the saved readings with the unchanged')
say('scorer, and all nine rows reproduce `full/report.txt` of 6 December to the')
say('mark. That check is the reason this was found.')
say('')
say('`README.md` in the 6 December package summarises Terra as:')
say('')
say('    GPT-6.1 Terra   90 (73.8%)   invented 3   wrong 22   omitted 10   misfiled 4')
say('')
say('`full/report.txt`, and the raw readings underneath it, say:')
say('')
say('    GPT-6.1 Terra   95 (77.9%)   invented 1   wrong 21   omitted  6   misfiled 4')
say('')
say('THE EVIDENCE IS RIGHT AND THE SUMMARY IS WRONG. `report.txt` is generated')
say('from the readings; the README row was typed by hand, and that hand was')
say('mine. No other row in the README differs from the report, and no reading,')
say('cost, latency or total is affected.')
say('')
say('§12.100 item 3 preserves the 6 December package unchanged, so nothing in')
say('it has been edited - the correction lives here instead. It matters twice')
say('over: the README row was carried into the addendum\'s own §12.100 context')
say('paragraph, so that paragraph understates Terra as well. Terra moves from')
say('eighth to joint sixth on the original score and displaces nobody above it.')
say('')

// ------------------------------------------------------------- provenance

say('PROVENANCE OF THE READINGS (§12.100 item 9)')
rule('=')
say('')
say('')
say('§12.100 item 9: confirm every scored reading came from the corrected')
say('harness, or list any that did not. One candidate did not, and the honest')
say('answer has two parts.')
say('')
say(`  ${pad('candidate', 34)}${pad('taken (UTC)', 26)}${num('read', 6)}${num('fail', 6)}${num('retry', 7)}  raw kept`)
rule('-', 92)
for (const { base, run, semantic } of order) {
  const all = [...run.readings.values()]
  const raw = all.filter((r) => r && 'raw' in r).length
  say(
    `  ${pad(semantic.modelName, 34)}${pad(run.meta.ranAt ?? 'not recorded', 26)}${num(all.length, 6)}` +
      `${num(flyers.size - all.length, 6)}${num(base.totals.retries, 7)}  ${raw}/${all.length}`,
  )
}
say('')
say('  "retry" counts the scored readings only, and it is a NEW column: see')
say('  the retry-counter note below, because the 6 December report could not')
say('  print anything but a zero there.')
say('')
say('  THE THREE FAULTS, AND WHEN EACH WAS FIXED.')
say('')
say('  1. No request timeout        fixed 7 Dec, after Flash-Lite and Hydrogen')
say('  2. Dropped connection        fixed 7 Dec, after Flash-Lite and Hydrogen')
say('     not retried')
say('  3. Harness read the old      fixed 7 Dec, before any full-run reading')
say('     $5 ceiling')
say('')
say('  SIX OF THE EIGHT - the OpenAI candidates and both hybrids - were read')
say('  after all three fixes. Flash-Lite and Hydrogen were read in the same')
say('  invocation that uncovered faults 1 and 2, so they were taken before')
say('  those two were in place.')
say('')
say('  NEITHER FIX COULD HAVE CHANGED A SCORED VALUE. Both act only on a call')
say('  that FAILED, and Flash-Lite and Hydrogen each returned all 28 readings')
say('  with no failure at all - so there was nothing for either fix to reach.')
say('  Hydrogen\'s five retries were retries on a 503, which the harness already')
say('  did correctly; fault 2 was about a THROWN connection error, which is a')
say('  different path and one Hydrogen never took. Fault 3 refused a run')
say('  outright and never altered a reading.')
say('')
say('  SONNET 5.5 RUN 2 IS THE ONE THAT DID NOT, and in a different way. It was')
say('  read on 6 December at 16:22 UTC under §12.91, hours before the §12.99')
say('  work began, and copied into the package as the benchmark rather than')
say('  re-read. Two consequences, both visible in the table:')
say('')
say('    - its 28 readings carry no `raw`, `usage`, `retries`, `transcript` or')
say('      `passes`, because the harness did not save them yet. §12.99 asked')
say('      for the raw reading beside the scored one; for Sonnet alone there')
say('      is only the scored one.')
say('    - its scored fields, latency and cost ARE complete, which is why it')
say('      scores identically and belongs in every table above.')
say('')
say('  Re-reading Sonnet would close that gap and costs about $0.21. It is in')
say('  the quote as part of the §12.100 item 2 repeat, which re-reads Sonnet')
say('  anyway - so the gap closes with the consistency run and needs no')
say('  separate decision.')
say('')
say('A SECOND HARNESS FAULT, FOUND WHILE ANSWERING ITEM 9')
rule()
say('')
say('The 6 December report\'s RELIABILITY section prints "0 retr(ies)" against')
say('all nine candidates. It could not have printed anything else: the line')
say('read `totals.retries`, and nothing ever wrote that field. The per-reading')
say('retry count was being saved correctly all along - the summary just never')
say('looked at it.')
say('')
const hydrogen = runs.find((r) => /hydrogen/i.test(r.semantic.modelName))
if (hydrogen) {
  say(`What the saved readings actually record: Gemini 4 Hydrogen retried`)
  say(`${hydrogen.base.totals.retries} time(s), on ${hydrogen.base.totals.flyersWithRetries} of its 27 scored readings. Every other candidate`)
  say('retried zero times, so for eight of the nine the printed 0 was right by')
  say('luck rather than by measurement.')
}
say('')
say('IT CHANGES THE RELIABILITY PICTURE FOR ONE CANDIDATE, and it is the one')
say('already flagged for 22-second mean latency. Hydrogen completed everything')
say('it was asked, and it needed a second attempt five times to do it; the 6')
say('December report showed it as flawless on both counts. Nothing else moves:')
say('no score, no cost, no latency - a retry is counted after the fact and no')
say('verdict reads it.')
say('')
say('The counter is fixed in `score.mjs` for every run from here. The 6')
say('December package is left exactly as it is (§12.100 item 3), so its')
say('RELIABILITY section still shows the nine zeroes; this note is the')
say('correction.')
say('')

writeFileSync(join(mkdirIfNeeded(outDir), 'semantic-report.txt'), `${out.join('\n')}\n`, 'utf8')

// The machine-readable form beside it, so a later run can diff against this
// one without re-deriving anything by hand.
writeFileSync(
  join(outDir, 'semantic-items.json'),
  `${JSON.stringify(
    {
      producedAt: new Date().toISOString(),
      sheetSha256: sha256,
      readingsDir,
      flyersSubmitted: flyers.size,
      flyersScored: scoredCount,
      excluded: EXCLUDED_FROM_TOTALS,
      formattingRules: FORMATTING_RULES,
      formattingLimits: FORMATTING_LIMITS,
      candidates: runs.map(({ run, base, semantic }) => ({
        model: run.model,
        ranAt: run.meta.ranAt ?? null,
        baselineCorrect: base.totals.correct,
        semantic: semantic.totals,
        core: semantic.core,
        byField: semantic.byField,
        corrections: semantic.corrections,
        items: semantic.items,
      })),
    },
    null,
    2,
  )}\n`,
  'utf8',
)

console.log(out.join('\n'))
console.log('')
console.log(`Written to ${outDir}`)
console.log('NO API CALL WAS MADE. The 6 December evidence package was not modified.')

function mkdirIfNeeded(dir) {
  mkdirSync(dir, { recursive: true })
  return dir
}

function show(value) {
  if (value === undefined || value === null || value === '') return '(nothing)'
  const text = String(value).replace(/\s+/g, ' ').trim()
  return text.length > 150 ? `"${text.slice(0, 150)}..."` : `"${text}"`
}
