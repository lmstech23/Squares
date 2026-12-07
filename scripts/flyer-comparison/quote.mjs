#!/usr/bin/env node
/**
 * The cost quote for §12.100 item A - for Daaliyah's approval.
 *
 * NO CALL IS MADE AND NO KEY IS READ. Every figure below comes from the
 * catalogue in `providers.ts` and from the readings the 6 December run already
 * saved. §12.100: "No paid call is authorized yet: I approve the cost figure
 * first."
 *
 * TWO NUMBERS PER CANDIDATE, because they answer different questions and
 * quoting only one is how a run stops two thirds of the way through:
 *
 *   typical    what it will probably cost. For four of the five candidates
 *              this is MEASURED - the same flyers, the same instructions,
 *              read six days ago - not projected.
 *   reserved   the most it can cost. This is what the ceiling is checked
 *              against before the first call, so it is the number that has to
 *              fit inside whatever is approved.
 *
 *   npm run compare:quote
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { MODELS, costMicros, reservationMicros } from '@/domain/flyer/providers'
import { TYPICAL_USAGE } from './live.mjs'
import { CONSECUTIVE_FAILURE_LIMIT, CANDIDATE_WALL_CLOCK_MS } from './live.mjs'
import { MAX_RETRIES, REQUEST_TIMEOUT_MS } from '@/lib/flyer/providerReaders'

const FLYERS = 28
const EVIDENCE = 'C:/Users/dtate/daali-backups/evaluation-2026-12-06'

/** §12.100 item A1 and A2 - what she asked to be quoted, and nothing else. */
const CARBON = ['gemini-4-carbon']
const REPEAT = ['gpt-6.2-sol', 'gpt-6.2-astra', 'hybrid-openai-sol', 'claude-sonnet-5-5']

const byId = new Map(MODELS.map((m) => [m.id, m]))
const money = (micros) => {
  const v = micros / 1e6
  return `$${v !== 0 && Math.abs(v) < 0.01 ? v.toFixed(4) : v.toFixed(2)}`
}
/** A per-reading cost needs five places: a whole cent is a big unit here. */
const precise = (micros) => `$${(micros / 1e6).toFixed(5)}`
const pad = (s, n) => String(s).padEnd(n)
const num = (s, n) => String(s).padStart(n)

/** What a candidate actually cost per reading on 6 December, if it ran. */
function measured(id) {
  for (const folder of ['full', 'validation']) {
    const dir = join(EVIDENCE, folder)
    if (!existsSync(dir)) continue
    for (const name of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      const saved = JSON.parse(readFileSync(join(dir, name), 'utf8'))
      if (saved.model?.id !== id) continue
      const rows = Object.values(saved.readings).filter(Boolean)
      if (rows.length === 0) continue
      const total = rows.reduce((a, r) => a + (r.costMicros ?? 0), 0)
      return { perReading: total / rows.length, n: rows.length, from: folder }
    }
  }
  return null
}

function quoteFor(id) {
  const model = byId.get(id)
  if (!model) throw new Error(`unknown model ${id}`)
  const seen = measured(id)
  const perTypical = seen ? seen.perReading : costMicros(TYPICAL_USAGE, model)
  return {
    model,
    seen,
    typical: Math.round(perTypical * FLYERS),
    reserved: reservationMicros(model) * FLYERS,
  }
}

const out = []
const say = (l = '') => out.push(l)
const rule = (c = '-', n = 78) => say(c.repeat(n))

say('Daali flyer reading - COST QUOTE FOR APPROVAL')
say('=============================================')
say('')
say('Addendum §12.100 item A. Quote only: no paid call is made, no provider')
say('authorization is set, and the daily ceiling stays at $5 until she approves')
say('a figure.')
say('')
say(`Each run reads the same ${FLYERS} flyers with the same instructions and the same`)
say('unchanged answer sheet. 27 are scored; flyer15 is excluded (§12.81).')
say('')

const carbon = CARBON.map(quoteFor)
const repeat = REPEAT.map(quoteFor)

function table(title, rows) {
  say(title)
  rule()
  say(`  ${pad('candidate', 34)}${num('per reading', 13)}${num('typical', 10)}${num('reserved', 11)}   basis`)
  for (const q of rows) {
    const per = q.typical / FLYERS
    say(
      `  ${pad(q.model.name, 34)}${num(precise(per), 13)}${num(money(q.typical), 10)}${num(money(q.reserved), 11)}` +
        `   ${q.seen ? `measured, ${q.seen.n} reading(s) on 6 Dec` : 'projected from the catalogue'}`,
    )
  }
  const t = rows.reduce((a, q) => a + q.typical, 0)
  const r = rows.reduce((a, q) => a + q.reserved, 0)
  rule()
  say(`  ${pad('subtotal', 34)}${num('', 13)}${num(money(t), 10)}${num(money(r), 11)}`)
  say('')
  return { typical: t, reserved: r }
}

const a1 = table('A1. GEMINI 4 CARBON, re-run alone on the 28 flyers', carbon)
say('  Carbon has no full run to measure, so its per-reading figure is the mean')
say('  of the two validation readings it DID complete on 6 December. Those two')
say('  cost more than any other candidate\'s, so this is the pessimistic end of')
say('  a thin sample rather than the flattering one.')
say('')

const a2 = table('A2. ONE REPEAT RUN OF FOUR CANDIDATES, to measure consistency', repeat)
say('  All four are measured from their own 28 readings of 6 December, so these')
say('  are not estimates - they are what the identical run cost six days ago.')
say('')
say('  Re-reading Sonnet also closes the evidence gap in §12.100 item 9: its')
say('  benchmark readings predate the harness saving raw readings, and this run')
say('  saves them.')
say('')

say('THE TOTAL TO APPROVE')
rule('=')
say('')
say(`  ${pad('', 34)}${num('typical', 12)}${num('reserved', 12)}`)
say(`  ${pad('A1  Carbon re-run', 34)}${num(money(a1.typical), 12)}${num(money(a1.reserved), 12)}`)
say(`  ${pad('A2  repeat of four', 34)}${num(money(a2.typical), 12)}${num(money(a2.reserved), 12)}`)
rule()
say(
  `  ${pad('TOTAL', 34)}${num(money(a1.typical + a2.typical), 12)}${num(money(a1.reserved + a2.reserved), 12)}`,
)
say('')
say(`  ONE FIGURE: ${money(a1.reserved + a2.reserved)}, which is the reserved total - the most the`)
say('  two runs can cost, and the number the ceiling is checked against before')
say('  the first call.')
say('')
say('  THE CEILING HAS TO BE A LITTLE HIGHER THAN THAT, and the reason is the')
say('  shared ledger rather than arithmetic. The run and the app draw on ONE')
say('  daily number, so whatever the day has already spent counts against the')
say('  same total - including the evaluation itself if it falls on the same UTC')
say(`  day. Set DAALI_DAILY_CEILING_USD to ${Math.ceil((a1.reserved + a2.reserved) / 1e6) + 3} and the run fits with room for`)
say('  her own uploads; the run reads the ledger and prints the day\'s spend')
say('  before the first call, so the margin can be checked rather than assumed.')
say('')
say(`  The likely outcome is ${money(a1.typical + a2.typical)}. On 6 December the same method quoted`)
say('  $4.13 typical against $2.63 actual, so the typical figure has been running')
say('  high rather than low.')
say('')
say('  Nothing is ranked or chosen on these numbers. §12.100: "Do not eliminate')
say('  any candidate solely because of cost."')
say('')

say('WHAT HAPPENS IF GOOGLE SAYS "HIGH DEMAND" AGAIN (§12.100 item A1)')
rule('=')
say('')
say('MONEY WAS NEVER THE EXPOSURE, and this is worth saying plainly because the')
say('question pairs the two. A call that fails releases its whole reservation')
say('and costs nothing - that is why 6 December\'s collapse of Carbon, dozens of')
say('503s and timeouts, spent $0 on the readings that failed. What a failing')
say('provider actually drains is the run: single Carbon readings took 200, 452')
say('and 219 seconds before anything stopped them.')
say('')
say('So the limit is on TIME, and it is now in the harness rather than in a')
say('plan. Four bounds, innermost first:')
say('')
say(`  1. ONE ATTEMPT        ${REQUEST_TIMEOUT_MS / 1000} seconds, then abandoned.`)
say(`  2. ONE FLYER          ${MAX_RETRIES + 1} attempts (${MAX_RETRIES} retries), so at most about`)
say(`                        ${Math.round(((MAX_RETRIES + 1) * REQUEST_TIMEOUT_MS) / 60000)} minutes. A 503 and a dropped connection are`)
say('                        both retried; a 400 never is.')
say(`  3. ONE CANDIDATE      stopped after ${CONSECUTIVE_FAILURE_LIMIT} flyers in a row fail every`)
say('                        attempt. A provider under load fails in runs, not')
say(`                        at random, so ${CONSECUTIVE_FAILURE_LIMIT} in a row is where the next`)
say('                        twenty-five are not worth waiting for. Worst case')
say(`                        about ${Math.round((CONSECUTIVE_FAILURE_LIMIT * (MAX_RETRIES + 1) * REQUEST_TIMEOUT_MS) / 60000)} minutes.`)
say(`  4. ONE CANDIDATE      ${CANDIDATE_WALL_CLOCK_MS / 60000} minutes total, whatever else is happening.`)
say('                        Hydrogen - the slowest candidate measured, at a')
say('                        22-second mean - read all 28 in about ten.')
say('')
say('  Stopping Carbon stops only Carbon. The flyers it did not reach are')
say('  recorded as skipped with the reason, and the run moves to the next')
say('  candidate - which is what §12.99 directed on the day and what this now')
say('  does without anyone watching.')
say('')
say('  WHAT I WILL REPORT if it happens again: how far it got, the exact error')
say('  Google returned, which of the four bounds stopped it, and what it spent.')
say('  Carbon would then be unevaluated for a second time, and whether to try a')
say('  third is yours - I will not re-run it inside the same session.')
say('')
say('  All four bounds are covered by tests in')
say('  `src/domain/flyer/semanticAssessment.test.ts`, which drive a reader that')
say('  fails on demand. Nothing here was verified against a live provider,')
say('  because that would be the paid call §12.100 withholds.')
say('')

console.log(out.join('\n'))
