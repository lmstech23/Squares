/**
 * Scoring one model's reading against the answer sheet - M1a slice D1,
 * model-comparison preparation (12.81).
 *
 * FOUR RULES FROM 12.81, AND THEY ARE THE WHOLE DESIGN:
 *
 *   1. INVENTED IS REPORTED SEPARATELY FROM MISSED, and is the more serious
 *      failure. Daaliyah: "I consider invented information a more serious
 *      failure." They are never added into one "accuracy" number, because a
 *      single number lets a model that invents beat one that is merely silent.
 *
 *   2. DATES ARE SCORED ON TWO LAYERS: extraction (what the model reports the
 *      flyer prints) and editor population (what reaches the date field). "A
 *      model that extracts correctly and populates nothing is correct on both
 *      layers."
 *
 *   3. FLYER 15 IS EXCLUDED FROM THE ACCURACY TOTALS - it is flyer 9 at a
 *      different crop. It is still reported, so the exclusion is visible
 *      rather than silent.
 *
 *   4. NOTHING IS INFERRED. A model that deduces a year from a weekday has
 *      invented, not extracted.
 *
 * NO API CALL HAPPENS ANYWHERE IN THIS DIRECTORY. 12.81 authorizes preparation
 * only: "Build the comparison harness against it without making any API call."
 * `run.mjs` refuses to run without an explicit authorization flag that does not
 * exist yet.
 */

import { expectsEmptyDateField, expectsNothing } from './parseAnswerSheet.mjs'

/** 12.81: reported with the set, excluded from the accuracy totals. */
export const EXCLUDED_FROM_TOTALS = ['flyer15.png']

/** How each scored field is named in a report. */
export const FIELD_LABELS = {
  title: 'event name',
  time: 'time',
  venueName: 'venue',
  venueAddress: 'address',
  tickets: 'tickets/prices',
  sections: 'sections',
  additionalInfo: 'additional info',
  date: 'date',
}

/**
 * The fields an organizer would have to notice and retype - 12.96's "critical
 * extraction errors". Sections are not here: nothing in D2 writes them to a
 * page.
 */
export const CRITICAL_FIELDS = ['title', 'time', 'venueName', 'venueAddress', 'tickets']

/** A value as a report shows it: short, quoted, and never "undefined". */
function show(value) {
  if (value === undefined || value === null || value === '') return '(nothing)'
  const text = String(value).replace(/\s+/g, ' ').trim()
  return text.length > 110 ? `"${text.slice(0, 110)}…"` : `"${text}"`
}

/**
 * How many fields an organizer would have to FIX on one flyer - §12.97.
 *
 * DERIVED, NOT SCORED SEPARATELY. It reads the field verdicts the existing
 * scoring already produced against the unchanged answer sheet; §12.97 is
 * explicit that the scoring baseline is not modified, so nothing here changes
 * a verdict, only counts them a second way.
 *
 * THREE VERDICTS COST THE ORGANIZER WORK, and they are the three §12.96 names:
 *
 *   wrong      incorrectly extracted - they must notice it and retype it
 *   missed     omitted               - they must type it
 *   invented   on no part of the flyer - they must notice it and DELETE it
 *
 * `misfiled` is NOT counted. A value read correctly and put in the wrong box
 * is a real fault, but it is Daali's instructions to fix, not the organizer's
 * typing - and counting it here would make the number say something other
 * than what it claims.
 *
 * `silent` and `correct` cost nothing.
 *
 * THE DATE COUNTS ONCE, on extraction. The field-population layer is Daali's
 * own rule (a yearless date leaves the field empty on purpose), so charging
 * the organizer for it would be charging them for a decision Daali made.
 */
const CORRECTION_VERDICTS = ['wrong', 'missed', 'invented']

export function correctionsFor(row) {
  let n = 0
  for (const verdict of Object.values(row.fields)) {
    if (CORRECTION_VERDICTS.includes(verdict)) n += 1
  }
  if (CORRECTION_VERDICTS.includes(row.date.extraction)) n += 1
  return n
}

/**
 * The same count, PLUS values put in the wrong box - §12.99, second way.
 *
 * The design session's point, and it is right: a value read correctly but
 * placed in the wrong field still has to be MOVED by the organizer. It is
 * less work than retyping and more than nothing, so it is reported as its own
 * number rather than folded into the first - two honest figures instead of
 * one argued-about one.
 */
export function correctionsWithMisfiledFor(row) {
  let n = correctionsFor(row)
  for (const verdict of Object.values(row.fields)) {
    if (verdict === 'misfiled') n += 1
  }
  return n
}

export const SCORED_FIELDS = [
  'title',
  'time',
  'venueName',
  'venueAddress',
  'tickets',
  'sections',
  'additionalInfo',
]

/**
 * One field's verdict.
 *
 *   correct   the sheet states a value and the model returned a matching one
 *   missed    the sheet states a value and the model returned nothing
 *   invented  the sheet says NOT STATED and the model returned something
 *   wrong     both state a value and they do not match
 *   silent    the sheet says NOT STATED and the model returned nothing
 */
export function scoreField(record, field, got) {
  const nothingExpected = expectsNothing(record, field)
  const gotSomething = got !== undefined && got !== null && String(got).trim() !== ''

  if (nothingExpected) {
    if (!gotSomething) return 'silent'
    // §12.91: A CORRECT VALUE IN A DIFFERENT FIELD IS NOT INVENTED. If the
    // sheet states this value somewhere else in the same flyer's entry, the
    // model read the flyer correctly and filed it in the wrong box. That is a
    // different fault with a different fix - the instructions, not the model -
    // and lumping it in with invention made invention unmeasurable.
    return statedElsewhere(record, field, got) ? 'misfiled' : 'invented'
  }
  if (!gotSomething) return 'missed'
  return matches(record.fields[field], got) ? 'correct' : 'wrong'
}

/** Does the sheet state this value under some OTHER field of the same flyer? */
function statedElsewhere(record, field, got) {
  for (const [name, entry] of Object.entries(record.fields)) {
    if (name === field) continue
    if (expectsNothing(record, name)) continue
    if (matches(entry, got)) return true
  }
  return false
}

/**
 * Is what the model said the same as what the sheet says?
 *
 * DELIBERATELY LENIENT ON FORM AND STRICT ON CONTENT. "5–7 PM" and "5-7 pm" are
 * the same reading and a scorer that called them different would measure
 * formatting. What it will not do is accept a different value: the comparison
 * is per-token containment in one direction or the other, after the
 * punctuation and case that flyers vary freely are normalised away.
 */
function matches(entry, got) {
  const expected = [entry.text, ...entry.extra].join(' ')
  const a = normalise(expected)
  const b = normalise(String(got))
  if (!a || !b) return false
  if (a === b) return true

  // The sheet's bullet often carries more than the field - a parenthetical, a
  // list of inclusions - so containment either way counts as a match.
  if (a.includes(b) || b.includes(a)) return true

  // Otherwise every significant word of the shorter must appear in the longer.
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  const words = short.split(' ').filter((w) => w.length > 2)
  if (words.length === 0) return false
  return words.every((w) => long.includes(w))
}

function normalise(text) {
  return String(text)
    .toLowerCase()
    .replace(/\bnot stated\b/g, '')
    .replace(/[‐-―]/g, '-')
    .replace(/[^a-z0-9:+-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Score the date on both layers (12.81).
 *
 * The two are reported side by side and never merged, because they fail for
 * different reasons: a wrong extraction is a reading fault, and a wrong
 * population is Daali's own rule being applied wrongly.
 */
export function scoreDate(record, got) {
  const expectEmpty = expectsEmptyDateField(record)
  const extraction = scoreField(record, 'date', got?.extraction)

  const populated = got?.populated !== undefined && got?.populated !== null && got?.populated !== ''
  let population
  if (expectEmpty) {
    // THE CASE 12.81 SINGLED OUT. Leaving it empty is correct, and filling it
    // is the invention - a year or a chosen day that no flyer printed.
    population = populated ? 'invented' : 'correct'
  } else {
    population = populated ? 'correct' : 'missed'
  }

  return { extraction, population }
}

/** One model's result over the whole set. */
export function scoreModel({ modelName, readings, sheet }) {
  const perFlyer = []
  const totals = {
    correct: 0,
    missed: 0,
    invented: 0,
    misfiled: 0,
    wrong: 0,
    silent: 0,
    dateExtractionCorrect: 0,
    datePopulationCorrect: 0,
    datePopulationInvented: 0,
    flyersScored: 0,
    flyersExcluded: 0,
    latencyMsTotal: 0,
    costMicrosTotal: 0,
    // §12.100 item 9. THE RELIABILITY LINE READ THIS AND IT WAS NEVER WRITTEN,
    // so `r.totals.retries ?? 0` printed a 0 for every candidate whatever had
    // happened - and the 6 December report says "0 retr(ies)" nine times while
    // the saved readings record five retries on Gemini 4 Hydrogen. A counter
    // that cannot report a non-zero value is not a check. This is a counter,
    // not a verdict: no scored value depends on it, so fixing it changes no
    // score and leaves the scoring methodology §12.100 preserves untouched.
    retries: 0,
    flyersWithRetries: 0,
  }

  for (const [file, record] of sheet) {
    const reading = readings.get(file)
    const excluded = EXCLUDED_FROM_TOTALS.includes(file)

    const fields = {}
    for (const field of SCORED_FIELDS) {
      fields[field] = scoreField(record, field, reading?.fields?.[field])
    }
    const date = scoreDate(record, reading?.date)

    // §12.96 asks for critical errors as "flyer, field, expected, returned",
    // so both sides are carried on the row rather than recomputed later from
    // data the report no longer has.
    const expected = { date: record.fields.date?.text }
    const got = { date: reading?.date?.extraction }
    for (const field of SCORED_FIELDS) {
      expected[field] = record.fields[field]?.text
      got[field] = reading?.fields?.[field]
    }

    const row = {
      file,
      group: record.group,
      excluded,
      fields,
      date,
      expected,
      got,
      latencyMs: reading?.latencyMs ?? null,
      costMicros: reading?.costMicros ?? null,
      retries: reading?.retries ?? 0,
      failed: !reading,
    }
    perFlyer.push(row)

    // 12.81: excluded from the TOTALS, still reported above.
    if (excluded) {
      totals.flyersExcluded += 1
      continue
    }
    totals.flyersScored += 1
    for (const verdict of Object.values(fields)) totals[verdict] += 1
    if (date.extraction === 'correct' || date.extraction === 'silent') {
      totals.dateExtractionCorrect += 1
    }
    if (date.population === 'correct') totals.datePopulationCorrect += 1
    if (date.population === 'invented') totals.datePopulationInvented += 1
    totals.latencyMsTotal += reading?.latencyMs ?? 0
    totals.costMicrosTotal += reading?.costMicros ?? 0
    totals.retries += reading?.retries ?? 0
    if ((reading?.retries ?? 0) > 0) totals.flyersWithRetries += 1
  }

  return { modelName, perFlyer, totals }
}

/**
 * The report. Invented is printed FIRST and on its own, because 12.81 makes it
 * the more serious failure and a reader should not have to look for it.
 */
export function formatReport(results, { sheetSha256 }) {
  const lines = []
  lines.push('Daali flyer reading - model comparison')
  lines.push('======================================')
  lines.push('')
  lines.push(`Answer sheet SHA256: ${sheetSha256}`)
  lines.push(`Excluded from totals (12.81): ${EXCLUDED_FROM_TOTALS.join(', ') || 'none'}`)
  lines.push('')
  lines.push('BY KIND (12.91, 12.96) - the three faults, counted apart')
  lines.push('--------------------------------------------------------')
  for (const r of results) {
    const t = r.totals
    const stated = t.correct + t.missed + t.wrong
    const pct = stated ? ((t.correct / stated) * 100).toFixed(1) : '0.0'
    lines.push(`${r.modelName}`)
    lines.push(`  correct                 ${String(t.correct).padStart(3)} of ${stated} fields the sheet states  (${pct}%)`)
    lines.push(`  INVENTED                ${String(t.invented).padStart(3)}   on no part of the flyer`)
    lines.push(`  incorrectly extracted   ${String(t.wrong).padStart(3)}   the sheet states a value and the model read another`)
    lines.push(`  omitted                 ${String(t.missed).padStart(3)}   the sheet states a value and the model read nothing`)
    lines.push(`  wrong field             ${String(t.misfiled).padStart(3)}   read correctly, filed in the wrong box`)
    lines.push(`  correctly silent        ${String(t.silent).padStart(3)}   the flyer states nothing and the model said nothing`)
  }
  lines.push('')

  // §12.96: "Include field-level accuracy ... An aggregate score alone is
  // insufficient." One row per field per model, so a model that is strong on
  // names and weak on addresses is visible as that, not as an average.
  lines.push('FIELD BY FIELD (12.96) - correct / incorrect / omitted / invented')
  lines.push('------------------------------------------------------------------')
  for (const r of results) {
    lines.push(`${r.modelName}`)
    lines.push(`  ${'field'.padEnd(16)} ${'correct'.padStart(8)} ${'incorrect'.padStart(10)} ${'omitted'.padStart(8)} ${'invented'.padStart(9)} ${'misfiled'.padStart(9)}`)
    for (const field of SCORED_FIELDS) {
      const tally = { correct: 0, wrong: 0, missed: 0, invented: 0, misfiled: 0, silent: 0 }
      for (const row of r.perFlyer) {
        if (row.excluded) continue
        tally[row.fields[field]] += 1
      }
      lines.push(
        `  ${FIELD_LABELS[field].padEnd(16)} ${String(tally.correct).padStart(8)} ${String(tally.wrong).padStart(10)}` +
          ` ${String(tally.missed).padStart(8)} ${String(tally.invented).padStart(9)} ${String(tally.misfiled).padStart(9)}`,
      )
    }
    const dateCorrect = r.perFlyer.filter((f) => !f.excluded && f.date.extraction === 'correct').length
    const dateScored = r.perFlyer.filter((f) => !f.excluded).length
    lines.push(`  ${'date'.padEnd(16)} ${String(dateCorrect).padStart(8)} of ${dateScored} (extraction); field population reported below`)
  }
  lines.push('')
  lines.push('  NOTE: the answer sheet records START and END time in ONE bullet, so')
  lines.push('  "time" above is both. Flyers whose sheet entry separates them are')
  lines.push('  listed in the critical errors below with what was expected.')
  lines.push('')

  // §12.96: "critical extraction errors" listed one by one. The core event
  // details - what an organizer would have to retype - come first.
  lines.push('INVENTED - on no part of the flyer (12.81, 12.91, 12.96)')
  lines.push('----------------------------------------------------------')
  for (const r of results) {
    const rows = r.perFlyer.filter(
      (f) => !f.excluded && (Object.values(f.fields).includes('invented') || f.date.population === 'invented'),
    )
    lines.push(
      `${r.modelName.padEnd(26)} ${String(r.totals.invented + r.totals.datePopulationInvented).padStart(3)} invented value(s) across ${rows.length} flyer(s)`,
    )
    for (const f of rows) {
      const where = Object.entries(f.fields)
        .filter(([, v]) => v === 'invented')
        .map(([k]) => FIELD_LABELS[k] ?? k)
      if (f.date.population === 'invented') where.push('date field')
      lines.push(`     ${f.file}: ${where.join(', ')}`)
    }
  }
  lines.push('')

  lines.push('CRITICAL EXTRACTION ERRORS (12.96) - flyer, field, expected, returned')
  lines.push('---------------------------------------------------------------------')
  for (const r of results) {
    const rows = []
    for (const row of r.perFlyer) {
      if (row.excluded) continue
      for (const field of CRITICAL_FIELDS) {
        const verdict = row.fields[field]
        if (verdict === 'correct' || verdict === 'silent') continue
        rows.push({ file: row.file, field, verdict, expected: row.expected?.[field], got: row.got?.[field] })
      }
      if (row.date.extraction === 'wrong' || row.date.extraction === 'missed') {
        rows.push({ file: row.file, field: 'date', verdict: row.date.extraction, expected: row.expected?.date, got: row.got?.date })
      }
    }
    lines.push(`${r.modelName}  -  ${rows.length} critical error(s)`)
    for (const e of rows) {
      lines.push(`  ${e.file}  [${FIELD_LABELS[e.field] ?? e.field}]  ${e.verdict}`)
      lines.push(`      expected: ${show(e.expected)}`)
      lines.push(`      returned: ${show(e.got)}`)
    }
    if (rows.length === 0) lines.push('  none')
  }
  lines.push('')

  // §12.97: "the number of organizer corrections that would be required per
  // flyer". The number that answers "how much work is this reading saving
  // me?", which an accuracy percentage does not.
  lines.push('ORGANIZER CORRECTIONS PER FLYER (12.97)')
  lines.push('----------------------------------------')
  lines.push('  TWO WAYS (12.99), because they answer different questions.')
  lines.push('    typing only    - incorrect, omitted or invented: the organizer must')
  lines.push('                     retype it, type it, or notice it and delete it.')
  lines.push('    incl. misfiled - the same, plus a value read correctly and put in the')
  lines.push('                     wrong box, which they still have to MOVE.')
  lines.push('')
  for (const r of results) {
    const scored = r.perFlyer.filter((f) => !f.excluded)
    for (const [label, count] of [
      ['typing only   ', correctionsFor],
      ['incl. misfiled', correctionsWithMisfiledFor],
    ]) {
      const counts = scored.map((f) => ({ file: f.file, n: count(f) }))
      const total = counts.reduce((a, c) => a + c.n, 0)
      const mean = scored.length ? total / scored.length : 0
      const clean = counts.filter((c) => c.n === 0).length
      const worst = counts.slice().sort((a, b) => b.n - a.n)[0]
      lines.push(
        `${r.modelName.padEnd(32)} ${label}  ${mean.toFixed(2)} per flyer` +
          `   ${String(total).padStart(3)} in all   ${clean} clean` +
          `   worst: ${worst ? `${worst.file} (${worst.n})` : 'n/a'}`,
      )
    }
  }
  lines.push('')

  lines.push('RELIABILITY (12.96)')
  lines.push('-------------------')
  for (const r of results) {
    const attempted = r.perFlyer.filter((f) => !f.excluded).length
    const failed = r.perFlyer.filter((f) => !f.excluded && f.failed).length
    lines.push(
      `${r.modelName.padEnd(34)} ${attempted - failed} of ${attempted} readings returned` +
        `   ${failed} failure(s)   ${r.totals.retries ?? 0} retr(ies)` +
        ` on ${r.totals.flyersWithRetries ?? 0} reading(s)`,
    )
  }
  lines.push('')

  lines.push('DATES - two layers, scored separately (12.81)')
  lines.push('--------------------------------------------')
  for (const r of results) {
    lines.push(
      `${r.modelName.padEnd(14)} extraction ${r.totals.dateExtractionCorrect}/${r.totals.flyersScored}` +
        `   field population ${r.totals.datePopulationCorrect}/${r.totals.flyersScored}`,
    )
  }
  lines.push('')
  lines.push('TIME AND COST')
  lines.push('-------------')
  for (const r of results) {
    // DIVIDED BY THE READINGS ACTUALLY MADE, not by the flyers scored. A model
    // that failed on half the set would otherwise show a flatteringly low mean
    // latency and cost per reading - the one place where a failure could look
    // like an advantage.
    const made = r.perFlyer.filter((f) => !f.excluded && !f.failed).length
    const n = made || 1
    lines.push(
      `${r.modelName.padEnd(14)} ${(r.totals.latencyMsTotal / n / 1000).toFixed(2)}s mean` +
        `   $${(r.totals.costMicrosTotal / 1e6).toFixed(4)} total` +
        `   $${(r.totals.costMicrosTotal / 1e6 / n).toFixed(5)} per reading` +
        `   over ${made} reading(s)`,
    )
  }
  lines.push('')
  // §12.100 item 10. THESE TWO LINES WERE STALE AND SAID SO IN EVERY REPORT.
  // 12.72's "cheapest model that reads correctly and never invents" was
  // replaced by §12.95, which puts accuracy, completeness, reliability,
  // hallucination prevention, privacy and response time first and has cost
  // reported rather than ranked - and §12.100 repeats it: "Do not eliminate
  // any candidate solely because of cost." A report that closed by naming the
  // superseded rule was inviting the reader to apply it.
  lines.push('No recommendation is made here, and nothing above is ranked on cost.')
  lines.push('')
  lines.push('12.95 sets the rule, replacing 12.72\'s "cheapest model that reads')
  lines.push('correctly": accuracy, completeness, reliability, hallucination')
  lines.push('prevention, privacy and response time come first. Cost is reported')
  lines.push('so the business decision can weigh it, and that decision is')
  lines.push('Daaliyah\'s - 12.100: "Do not eliminate any candidate solely because')
  lines.push('of cost."')
  return lines.join('\n')
}
