#!/usr/bin/env node
/**
 * Ask Gemini which models the key can actually reach - §12.97 item 6.
 *
 * NO FLYER IS SENT AND NOTHING IS BILLED. `GET /v1beta/models` is a list
 * call: it returns names and metadata, and carries no content. That is the
 * whole reason it can be run before any spending is approved.
 *
 * WHY ASK THE API RATHER THAN TRUST THE PRICING PAGE. §12.97 wants "the model
 * ids the API itself returns", because a documented id and an id your key can
 * reach are different claims - a page can be regional, cached, or ahead of
 * what a particular project is entitled to. The design session's copy of the
 * page listed only `gemini-4-argon`, which is exactly that problem.
 *
 * IT STOPS if `gemini-4-hydrogen` or `gemini-4-carbon` is missing, because
 * the evaluation's middle and most capable Gemini candidates would then not
 * exist for this key and the plan would need changing before, not during, a
 * run.
 *
 * WHAT IT CANNOT TELL YOU: the list does not say whether the project is on
 * the paid tier. Google's API exposes no field for it. The script says so
 * rather than guessing, and reports what `DAALI_GEMINI_PAID_TIER` says - the
 * variable Daaliyah sets once billing is attached, which is what the adapter
 * actually enforces.
 *
 *   npm run gemini:models
 */

import { exit } from 'node:process'
import nextEnv from '@next/env'
nextEnv.loadEnvConfig(process.cwd(), true)

const { PROVIDER_ENV, PAID_TIER_ENV, modelsOf } = await import('@/domain/flyer/providers')

/** The ids the evaluation needs. §12.97: stop if either is missing. */
const REQUIRED = ['gemini-4-hydrogen', 'gemini-4-carbon']

const keyEnv = PROVIDER_ENV.gemini.keyEnv
const key = (process.env[keyEnv] ?? '').trim()

console.log('Gemini model list - no flyer is sent, nothing is billed')
console.log('======================================================\n')

if (!key) {
  console.log(`${keyEnv} is NOT SET, so there is nothing to ask.`)
  console.log('Add the key to .env and run this again. Daali reads only whether it is set.')
  exit(3)
}

// The key goes in a header and nowhere else. It is never logged or printed.
const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
  headers: { 'x-goog-api-key': key },
})

if (!res.ok) {
  const body = await res.text()
  // A failure body can echo request details, so only the status and a short,
  // trimmed extract are shown - never the whole thing.
  console.error(`REFUSED by Google: HTTP ${res.status}`)
  console.error(body.replace(key, '«key»').slice(0, 400))
  exit(4)
}

const body = await res.json()
const names = (body.models ?? [])
  .map((m) => String(m.name ?? '').replace(/^models\//, ''))
  .filter(Boolean)
  .sort()

console.log(`The API returned ${names.length} model id(s) for this key.\n`)

const candidates = modelsOf('gemini').map((m) => m.id)
console.log('The evaluation\'s Gemini candidates:')
for (const id of candidates) {
  const present = names.includes(id)
  console.log(`  ${present ? 'present' : 'MISSING'}  ${id}`)
}

const missing = REQUIRED.filter((id) => !names.includes(id))

console.log('\nEvery id the key can reach:')
for (const name of names) console.log(`  ${name}`)

const paidEnv = PAID_TIER_ENV.gemini
const paidSaid = (process.env[paidEnv] ?? '').trim().toLowerCase() === 'yes'
console.log('\nPaid tier')
console.log('---------')
console.log('  The model list does not report a billing tier - Google exposes no field')
console.log('  for it, so this cannot be confirmed from the API. What Daali enforces is')
console.log(`  ${paidEnv}, which you set once the project has an active billing account.`)
console.log(`  ${paidEnv} is currently: ${paidSaid ? 'yes' : 'NOT SET - Gemini is refused'}`)

if (missing.length) {
  console.error(`\nSTOPPING. These required ids are not available to this key: ${missing.join(', ')}.`)
  console.error('§12.97: stop if gemini-4-hydrogen or gemini-4-carbon is missing.')
  exit(5)
}

console.log('\nBoth required ids are present. No flyer was sent and nothing was billed.')
