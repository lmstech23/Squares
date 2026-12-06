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

  if (nothingExpected) return gotSomething ? 'invented' : 'silent'
  if (!gotSomething) return 'missed'
  return matches(record.fields[field], got) ? 'correct' : 'wrong'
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
    wrong: 0,
    silent: 0,
    dateExtractionCorrect: 0,
    datePopulationCorrect: 0,
    datePopulationInvented: 0,
    flyersScored: 0,
    flyersExcluded: 0,
    latencyMsTotal: 0,
    costMicrosTotal: 0,
  }

  for (const [file, record] of sheet) {
    const reading = readings.get(file)
    const excluded = EXCLUDED_FROM_TOTALS.includes(file)

    const fields = {}
    for (const field of SCORED_FIELDS) {
      fields[field] = scoreField(record, field, reading?.fields?.[field])
    }
    const date = scoreDate(record, reading?.date)

    const row = {
      file,
      group: record.group,
      excluded,
      fields,
      date,
      latencyMs: reading?.latencyMs ?? null,
      costMicros: reading?.costMicros ?? null,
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
  lines.push('ACCURACY - fields the sheet states, and what the model did with them')
  lines.push('-------------------------------------------------------------------')
  for (const r of results) {
    const t = r.totals
    // The denominator is every field the sheet STATES a value for. A field the
    // sheet marks NOT STATED is not an accuracy question - leaving it alone is
    // "silent", and filling it is "invented", both counted below.
    const stated = t.correct + t.missed + t.wrong
    const pct = stated ? ((t.correct / stated) * 100).toFixed(1) : '0.0'
    lines.push(
      `${r.modelName.padEnd(14)} ${String(t.correct).padStart(3)}/${String(stated).padEnd(3)} correct (${pct}%)` +
        `   ${String(t.missed).padStart(3)} missed   ${String(t.wrong).padStart(3)} wrong` +
        `   ${String(t.silent).padStart(3)} correctly silent`,
    )
  }
  lines.push('')
  lines.push('INVENTED INFORMATION - the serious failure (12.81)')
  lines.push('--------------------------------------------------')
  for (const r of results) {
    const invented = r.perFlyer.filter(
      (f) => !f.excluded && (Object.values(f.fields).includes('invented') || f.date.population === 'invented'),
    )
    lines.push(
      `${r.modelName.padEnd(14)} ${String(r.totals.invented + r.totals.datePopulationInvented).padStart(3)} invented value(s) across ${invented.length} flyer(s)`,
    )
    for (const f of invented) {
      const where = Object.entries(f.fields)
        .filter(([, v]) => v === 'invented')
        .map(([k]) => k)
      if (f.date.population === 'invented') where.push('date field')
      lines.push(`                 ${f.file}: ${where.join(', ')}`)
    }
  }
  lines.push('')
  lines.push('MISSED INFORMATION - recoverable, the host types it')
  lines.push('---------------------------------------------------')
  for (const r of results) {
    lines.push(`${r.modelName.padEnd(14)} ${String(r.totals.missed).padStart(3)} missed, ${String(r.totals.wrong).padStart(3)} wrong`)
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
  lines.push('No recommendation is made here. 12.72 sets the rule: the cheapest')
  lines.push('model that reads correctly and never invents.')
  return lines.join('\n')
}
