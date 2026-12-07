#!/usr/bin/env node
/**
 * RUN 1 AGAINST RUN 2 - §12.101 D, completed before the run under §12.102.
 *
 * NO API CALL IS MADE AND NO KEY IS READ. This reads two sets of saved
 * readings and compares them. It is deliberately built and proved BEFORE the
 * paid run, because a comparison written afterwards is a comparison written
 * knowing what it has to show.
 *
 * WHAT IT ANSWERS. Not "which candidate is better" - that is the two scoring
 * reports' job and §12.102 forbids a recommendation anyway. This answers: ask
 * the same model the same question twice, and does it say the same thing? A
 * candidate that scores well once and differently the next time cannot be put
 * in front of an organizer, whatever its score.
 *
 * BOTH SCORINGS, UNCHANGED. The original verdicts come from `scoreModel` and
 * the semantic kinds from `assess`, both exactly as they already are. Nothing
 * here rescores anything: it runs each scorer twice, once per run, and
 * subtracts.
 *
 * THE THREE KINDS OF DIFFERENCE, because collapsing them would hide the only
 * one that matters:
 *
 *   wording      the two runs returned the same information written
 *                differently - "10PM-3AM" against "10 PM – 3 AM". The model
 *                did not change its answer. Judged by `sameInformation`, the
 *                same rule the semantic assessment uses, so this file invents
 *                no new leniency.
 *   different    the information itself changed. THIS is inconsistency.
 *   appeared /   one run returned a value and the other returned nothing.
 *   vanished
 *
 *   npm run compare:runs -- --run2 <dir>
 */

import { argv, exit } from 'node:process'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { loadAnswerSheet } from './parseAnswerSheet.mjs'
import { scoreModel, SCORED_FIELDS, FIELD_LABELS, EXCLUDED_FROM_TOTALS } from './score.mjs'
import { correctionsFor, correctionsWithMisfiledFor } from './score.mjs'
import { loadSavedRuns } from './live.mjs'
import { assess, sameInformation, KINDS, KIND_LABELS } from './semantic.mjs'
import { correctionsSemantic } from './semantic.mjs'

const DEFAULT_SHEET =
  'C:/Users/dtate/Downloads/daali-desktop-designs-dec2/flyers/expected-readings.md'
const DEFAULT_RUN1 = 'C:/Users/dtate/daali-backups/evaluation-2026-12-06/full'

/**
 * The six fields that become the event page the organizer publishes.
 *
 * `sections` and `additionalInfo` are deliberately NOT here: the answer sheet
 * cannot mark free text right or wrong, so a change there is usually a change
 * of phrasing. Keeping them out of this list is what lets the report say
 * whether a candidate is unstable WHERE IT MATTERS.
 */
const CORE_FIELDS = ['title', 'time', 'venueName', 'venueAddress', 'tickets', 'date']

const arg = (name, fallback = null) => {
  const at = argv.indexOf(name)
  return at === -1 ? fallback : (argv[at + 1] ?? fallback)
}

const sheetPath = arg('--sheet', DEFAULT_SHEET)
const run1Dir = arg('--run1', DEFAULT_RUN1)
const run2Dir = arg('--run2')
const outDir = arg('--out')

if (!run2Dir) {
  console.error('compare-runs: --run2 <dir> is required (the new run\'s saved readings).')
  exit(2)
}
for (const [label, dir] of [['--run1', run1Dir], ['--run2', run2Dir]]) {
  if (!existsSync(dir)) {
    console.error(`compare-runs: ${label} ${dir} does not exist.`)
    exit(2)
  }
}

const { sha256, flyers: sheet } = await loadAnswerSheet(sheetPath, {
  requireApprovedHash: true,
})

/** Every candidate in a directory, by model id. */
function runsById(dir) {
  const byId = new Map()
  for (const run of loadSavedRuns(dir)) byId.set(run.model.id, run)
  return byId
}

const one = runsById(run1Dir)
const two = runsById(run2Dir)

/** Both scorings for one saved run, with nothing about either changed. */
function scoreBoth(run) {
  const original = scoreModel({ modelName: run.model.name, readings: run.readings, sheet })
  const semantic = assess(original, sheet)
  return { run, original, semantic }
}

const num = (s, n) => String(s).padStart(n)
const pad = (s, n) => String(s).padEnd(n)
const money = (micros) => `$${(micros / 1e6).toFixed(5)}`
const delta = (a, b) => {
  const d = b - a
  return d === 0 ? '  =' : d > 0 ? `+${d}` : `${d}`
}
/** A value as the report shows it: one line, bounded, and never empty-looking. */
const show = (v) => {
  if (v === undefined || v === null || String(v).trim() === '') return '(nothing)'
  const flat = String(v).replace(/\s*\n\s*/g, ' / ').trim()
  return flat.length > 150 ? `${flat.slice(0, 147)}…` : flat
}

/**
 * How one field differed between the two runs.
 *
 * Returns null when the two runs returned the same text. `wording` leans on
 * `sameInformation`, which is the semantic assessment's own rule - so a
 * difference this file forgives is exactly one that file would forgive.
 */
function fieldDifference(field, a, b) {
  const aEmpty = a === undefined || a === null || String(a).trim() === ''
  const bEmpty = b === undefined || b === null || String(b).trim() === ''
  if (aEmpty && bEmpty) return null
  if (String(a ?? '') === String(b ?? '')) return null
  if (aEmpty) return 'appeared'
  if (bEmpty) return 'vanished'
  const same = sameInformation(field, a, b)
  return same.same ? 'wording' : 'different'
}

const out = []
const say = (l = '') => out.push(l)
const rule = (c = '-', n = 78) => say(c.repeat(n))

say('Daali flyer reading - RUN 1 AGAINST RUN 2')
say('=========================================')
say('')
say('Addendum §12.101 D and §12.102. Consistency, not quality: the question is')
say('whether a candidate asked the same thing twice answers the same way.')
say('')
say(`  run 1       ${run1Dir}`)
say(`  run 2       ${run2Dir}`)
say(`  answer sheet ${sheetPath}`)
say(`  sheet SHA256 ${sha256}`)
say('')
say('BOTH SCORINGS ARE THE EXISTING ONES, UNCHANGED. The original verdicts are')
say("`scoreModel`'s and the semantic kinds are `assess`'s; this file runs each")
say('of them once per run and subtracts. No baseline is rescored or rewritten.')
say('')
say('28 flyers submitted, 27 scored, flyer15 excluded (§12.81).')
say('')

const ids = [...new Set([...one.keys(), ...two.keys()])]
const paired = ids.filter((id) => one.has(id) && two.has(id))
const onlyTwo = ids.filter((id) => !one.has(id) && two.has(id))
const onlyOne = ids.filter((id) => one.has(id) && !two.has(id))

const scored = new Map()
for (const id of ids) {
  scored.set(id, {
    one: one.has(id) ? scoreBoth(one.get(id)) : null,
    two: two.has(id) ? scoreBoth(two.get(id)) : null,
    name: (two.get(id) ?? one.get(id)).model.name,
  })
}

// ---------------------------------------------------------------------------
// 1. WHAT IS BEING COMPARED, said plainly before any number.
// ---------------------------------------------------------------------------
say('WHAT CAN AND CANNOT BE COMPARED')
rule('=')
say('')
say(`  ${paired.length} candidate(s) ran twice and are compared run against run:`)
for (const id of paired) say(`      ${scored.get(id).name}`)
if (onlyTwo.length > 0) {
  say('')
  say(`  ${onlyTwo.length} candidate(s) have NO RUN 1 and cannot be compared to themselves.`)
  say('  They are shown against the others further down instead - §12.102:')
  say('  "Carbon has no run 1; show it against the others."')
  for (const id of onlyTwo) say(`      ${scored.get(id).name}`)
}
if (onlyOne.length > 0) {
  say('')
  say(`  ${onlyOne.length} candidate(s) ran in run 1 only and are not in run 2:`)
  for (const id of onlyOne) say(`      ${scored.get(id).name}`)
}
say('')

// ---------------------------------------------------------------------------
// 2. THE ORIGINAL SCORING, RUN AGAINST RUN.
// ---------------------------------------------------------------------------
say('THE ORIGINAL SCORING, RUN 1 AGAINST RUN 2')
rule('=')
say('')
say('  Marks over 27 flyers. Every column is `scoreModel`\'s own verdict.')
say('')
say(
  `  ${pad('candidate', 34)}${pad('run', 6)}${num('correct', 8)}${num('wrong', 7)}` +
    `${num('missed', 8)}${num('invented', 9)}${num('misfiled', 9)}${num('silent', 8)}`,
)
for (const id of paired) {
  const s = scored.get(id)
  for (const [label, side] of [['run 1', s.one], ['run 2', s.two]]) {
    const t = side.original.totals
    say(
      `  ${pad(label === 'run 1' ? s.name : '', 34)}${pad(label, 6)}${num(t.correct, 8)}${num(t.wrong, 7)}` +
        `${num(t.missed, 8)}${num(t.invented, 9)}${num(t.misfiled, 9)}${num(t.silent, 8)}`,
    )
  }
  const a = s.one.original.totals
  const b = s.two.original.totals
  say(
    `  ${pad('', 26)}${pad('delta', 6)}${num(delta(a.correct, b.correct), 8)}${num(delta(a.wrong, b.wrong), 7)}` +
      `${num(delta(a.missed, b.missed), 8)}${num(delta(a.invented, b.invented), 9)}` +
      `${num(delta(a.misfiled, b.misfiled), 9)}${num(delta(a.silent, b.silent), 8)}`,
  )
  say('')
}

// ---------------------------------------------------------------------------
// 3. THE SEMANTIC SCORING, RUN AGAINST RUN.
// ---------------------------------------------------------------------------
say('THE SEMANTIC SCORING, RUN 1 AGAINST RUN 2')
rule('=')
say('')
say('  The same marks, sorted into the five kinds of §12.100 item 4 plus')
say('  correct and silent. Derived from the verdicts above; none is altered.')
say('')
say(
  `  ${pad('candidate', 34)}${pad('run', 6)}` +
    KINDS.map((k) => num(k.slice(0, 9), 11)).join(''),
)
for (const id of paired) {
  const s = scored.get(id)
  for (const [label, side] of [['run 1', s.one], ['run 2', s.two]]) {
    const t = side.semantic.totals
    say(
      `  ${pad(label === 'run 1' ? s.name : '', 34)}${pad(label, 6)}` +
        KINDS.map((k) => num(t[k], 11)).join(''),
    )
  }
  const a = s.one.semantic.totals
  const b = s.two.semantic.totals
  say(
    `  ${pad('', 26)}${pad('delta', 6)}` + KINDS.map((k) => num(delta(a[k], b[k]), 11)).join(''),
  )
  say('')
}
say('  KINDS: ' + KINDS.map((k) => `${k} = ${KIND_LABELS[k]}`).join('; '))
say('')

// ---------------------------------------------------------------------------
// 4. EVERY CHANGED FIELD, ONE BY ONE. The deliverable §12.102 names.
// ---------------------------------------------------------------------------
say('EVERY FIELD THAT CHANGED BETWEEN THE RUNS')
rule('=')
say('')
say('  flyer, field, run 1, run 2 - as §12.102 asks. Every scored field of')
say('  every scored flyer is compared, including the ones both runs got right.')
say('')
say('  KIND OF CHANGE:')
say('    wording     the same information, written differently. The model did')
say('                not change its answer. Judged by the semantic')
say("                assessment's own `sameInformation` rule.")
say('    different   the information itself changed. This is inconsistency.')
say('    appeared    run 1 returned nothing here and run 2 returned a value.')
say('    vanished    run 1 returned a value and run 2 returned nothing.')
say('')

const changeRows = []
for (const id of paired) {
  const s = scored.get(id)
  const byFile1 = new Map(s.one.original.perFlyer.map((r) => [r.file, r]))
  const byFile2 = new Map(s.two.original.perFlyer.map((r) => [r.file, r]))
  const sem1 = new Map(s.one.semantic.perFlyer.map((r) => [r.file, r]))
  const sem2 = new Map(s.two.semantic.perFlyer.map((r) => [r.file, r]))

  for (const file of [...byFile2.keys()].sort(
    (x, y) => Number(x.replace(/\D/g, '')) - Number(y.replace(/\D/g, '')),
  )) {
    const r1 = byFile1.get(file)
    const r2 = byFile2.get(file)
    if (!r1 || !r2) continue
    for (const field of [...SCORED_FIELDS, 'date']) {
      const a = r1.got[field]
      const b = r2.got[field]
      const kind = fieldDifference(field, a, b)
      if (!kind) continue
      const v1 = field === 'date' ? r1.date.extraction : r1.fields[field]
      const v2 = field === 'date' ? r2.date.extraction : r2.fields[field]
      changeRows.push({
        model: s.name,
        modelId: id,
        file,
        excluded: EXCLUDED_FROM_TOTALS.includes(file),
        field,
        run1: show(a),
        run2: show(b),
        kind,
        verdict1: v1,
        verdict2: v2,
        semantic1: sem1.get(file)?.semantic?.[field]?.kind ?? null,
        semantic2: sem2.get(file)?.semantic?.[field]?.kind ?? null,
      })
    }
  }
}

for (const id of paired) {
  const s = scored.get(id)
  const mine = changeRows.filter((r) => r.modelId === id)
  const real = mine.filter((r) => r.kind !== 'wording')
  say(`  ${s.name}`)
  rule()
  if (mine.length === 0) {
    say('      Not one field changed. Both runs returned identical text for every')
    say('      field of every flyer.')
    say('')
    continue
  }
  say(
    `      ${mine.length} field(s) differ: ${real.length} where the information changed, ` +
      `${mine.length - real.length} wording only.`,
  )
  say('')
  for (const r of mine) {
    const marks =
      r.verdict1 === r.verdict2
        ? `verdict unchanged (${r.verdict1})`
        : `verdict ${r.verdict1} -> ${r.verdict2}`
    const kinds =
      r.semantic1 === r.semantic2
        ? `semantic unchanged (${r.semantic1 ?? '-'})`
        : `semantic ${r.semantic1 ?? '-'} -> ${r.semantic2 ?? '-'}`
    say(`      ${r.file}  ${FIELD_LABELS[r.field] ?? r.field}  [${r.kind}]${r.excluded ? '  (flyer15, excluded from totals)' : ''}`)
    say(`          run 1: ${r.run1}`)
    say(`          run 2: ${r.run2}`)
    say(`          ${marks}; ${kinds}`)
  }
  say('')
}

// ---------------------------------------------------------------------------
// 5. ORGANIZER CORRECTIONS, BOTH WAYS, BOTH RUNS.
// ---------------------------------------------------------------------------
say('ORGANIZER CORRECTIONS, RUN 1 AGAINST RUN 2')
rule('=')
say('')
say('  What the organizer has to retype. Four numbers per run: the original')
say('  scoring and the formatting-excluded scoring, each with and without')
say('  values that were filed in the wrong field.')
say('')
say(
  `  ${pad('candidate', 34)}${pad('run', 6)}${num('orig', 8)}${num('orig+mis', 10)}` +
    `${num('no-fmt', 9)}${num('no-fmt+mis', 12)}`,
)
for (const id of paired) {
  const s = scored.get(id)
  for (const [label, side] of [['run 1', s.one], ['run 2', s.two]]) {
    const rows = side.original.perFlyer.filter((r) => !r.excluded)
    const n = rows.length || 1
    const o = rows.reduce((acc, r) => acc + correctionsFor(r), 0) / n
    const om = rows.reduce((acc, r) => acc + correctionsWithMisfiledFor(r), 0) / n
    const sem = correctionsSemantic(side.semantic.perFlyer)
    say(
      `  ${pad(label === 'run 1' ? s.name : '', 34)}${pad(label, 6)}${num(o.toFixed(2), 8)}${num(om.toFixed(2), 10)}` +
        `${num(sem.perFlyerTyping.toFixed(2), 9)}${num(sem.perFlyerWithMisfiled.toFixed(2), 12)}`,
    )
  }
  say('')
}

// ---------------------------------------------------------------------------
// 6. LATENCY, RELIABILITY AND COST - reported, never ranked.
// ---------------------------------------------------------------------------
function timing(side) {
  const rows = side.original.perFlyer.filter((r) => r.latencyMs !== null)
  const ms = rows.map((r) => r.latencyMs)
  const mean = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0
  const slowest = ms.length ? Math.max(...ms) : 0
  const costRows = side.original.perFlyer.filter((r) => r.costMicros !== null)
  const perReading = costRows.length
    ? costRows.reduce((a, r) => a + r.costMicros, 0) / costRows.length
    : 0
  return {
    mean,
    slowest,
    perReading,
    retries: side.original.totals.retries,
    withRetries: side.original.totals.flyersWithRetries,
    readings: rows.length,
  }
}

say('LATENCY, RELIABILITY AND COST')
rule('=')
say('')
say('  Cost is reported and nothing else. §12.100: "Do not eliminate any')
say('  candidate solely because of cost."')
say('')
say(
  `  ${pad('candidate', 34)}${pad('run', 6)}${num('mean', 9)}${num('slowest', 10)}` +
    `${num('retries', 9)}${num('flyers', 8)}${num('per reading', 14)}`,
)
for (const id of ids) {
  const s = scored.get(id)
  for (const [label, side] of [['run 1', s.one], ['run 2', s.two]]) {
    if (!side) {
      if (label === 'run 1') say(`  ${pad(s.name, 34)}${pad(label, 6)}${num('—', 9)}${num('no run 1', 10)}`)
      continue
    }
    const t = timing(side)
    say(
      `  ${pad(label === 'run 1' || !s.one ? s.name : '', 34)}${pad(label, 6)}` +
        `${num(`${(t.mean / 1000).toFixed(1)}s`, 9)}${num(`${(t.slowest / 1000).toFixed(1)}s`, 10)}` +
        `${num(t.retries, 9)}${num(t.withRetries, 8)}${num(money(t.perReading), 14)}`,
    )
  }
  say('')
}

// ---------------------------------------------------------------------------
// 7. THE CANDIDATE WITH NO RUN 1, AGAINST THE OTHERS.
// ---------------------------------------------------------------------------
if (onlyTwo.length > 0) {
  say('THE CANDIDATES WITH NO RUN 1, SHOWN AGAINST THE OTHERS')
  rule('=')
  say('')
  say('  §12.102. A first run cannot be compared to itself, so it is placed')
  say('  beside every run-2 result instead. This is one reading each, not a')
  say('  consistency measurement, and it says nothing about repeatability.')
  say('')
  say(
    `  ${pad('candidate', 34)}${pad('run', 8)}${num('correct', 8)}${num('sem.correct', 13)}` +
      `${num('genuine', 9)}${num('fabricated', 12)}${num('no-fmt corr', 13)}`,
  )
  for (const id of ids) {
    const s = scored.get(id)
    if (!s.two) continue
    const t = s.two.original.totals
    const st = s.two.semantic.totals
    const sem = correctionsSemantic(s.two.semantic.perFlyer)
    say(
      `  ${pad(s.name, 34)}${pad(s.one ? 'run 2' : 'first', 8)}${num(t.correct, 8)}${num(st.correct, 13)}` +
        `${num(st.genuine, 9)}${num(st.fabricated, 12)}${num(sem.perFlyerTyping.toFixed(2), 13)}`,
    )
  }
  say('')
}

// ---------------------------------------------------------------------------
// 8. THE ONE-LINE ANSWER.
// ---------------------------------------------------------------------------
say('CONSISTENCY, IN ONE LINE EACH')
rule('=')
say('')
for (const id of paired) {
  const s = scored.get(id)
  const mine = changeRows.filter((r) => r.modelId === id && !r.excluded)
  const real = mine.filter((r) => r.kind !== 'wording')
  const marksChanged = mine.filter((r) => r.verdict1 !== r.verdict2).length
  const compared = s.two.original.totals.flyersScored * (SCORED_FIELDS.length + 1)
  say(
    `  ${pad(s.name, 34)} ${num(real.length, 3)} of ${compared} fields changed meaning, ` +
      `${num(mine.length - real.length, 3)} wording only, ${num(marksChanged, 3)} verdict(s) moved`,
  )
}
say('')
say('  "Changed meaning" is the number that matters: it is how often the same')
say('  model, given the same flyer and the same instructions, returned')
say('  different information. Wording changes cost an organizer nothing.')
say('')

// ---------------------------------------------------------------------------
// 9. AND WHERE THE INSTABILITY IS, which decides whether it matters.
// ---------------------------------------------------------------------------
say('WHERE THE CHANGES FALL: THE SIX FIELDS THAT REACH AN EVENT PAGE, OR NOT')
rule('=')
say('')
say('  The count above treats every field alike, and they are not alike. Six')
say('  fields become the event page an organizer publishes - the name, the')
say('  time, the venue, the address, the tickets and the date. The other two,')
say('  `sections` and `additional info`, are free text the answer sheet cannot')
say('  mark right or wrong, so a change there is a change in phrasing far more')
say('  often than a change in fact.')
say('')
say('  A candidate that is unstable only in free text is stable where it')
say('  counts. That distinction is the point of this table and it is a')
say('  MEASUREMENT, not a recommendation.')
say('')
say(
  `  ${pad('candidate', 34)}${num('core: meaning', 15)}${num('wording', 9)}` +
    `${num('free: meaning', 15)}${num('wording', 9)}`,
)
for (const id of paired) {
  const s = scored.get(id)
  const mine = changeRows.filter((r) => r.modelId === id && !r.excluded)
  const isCore = (f) => CORE_FIELDS.includes(f)
  const n = (core, meaning) =>
    mine.filter((r) => isCore(r.field) === core && (r.kind !== 'wording') === meaning).length
  say(
    `  ${pad(s.name, 34)}${num(n(true, true), 15)}${num(n(true, false), 9)}` +
      `${num(n(false, true), 15)}${num(n(false, false), 9)}`,
  )
}
say('')
say(`  core = ${CORE_FIELDS.join(', ')}`)
say('  free = sections, additionalInfo')
say('')
say('NO CANDIDATE IS SELECTED OR RECOMMENDED HERE. §12.102 reserves that.')
say('')

const text = out.join('\n')
console.log(text)

if (outDir) {
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'run-comparison.txt'), text, 'utf8')
  writeFileSync(
    join(outDir, 'run-comparison-changes.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        run1: run1Dir,
        run2: run2Dir,
        sheetSha256: sha256,
        comparedCandidates: paired,
        firstRunOnly: onlyTwo,
        run1Only: onlyOne,
        changes: changeRows,
      },
      null,
      2,
    ),
    'utf8',
  )
  console.log(`\nWritten to ${outDir}`)
}
