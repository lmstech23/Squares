#!/usr/bin/env node
/**
 * Ask OpenAI which models the key can actually reach - §12.98 item 4.
 *
 * NO FLYER IS SENT AND NOTHING IS BILLED. `GET /v1/models` is a list call: it
 * returns ids and metadata, generates no tokens, and so has nothing to charge
 * for. That is why it can run before any spending is approved - the same
 * reasoning as the Gemini list in `gemini-models.mjs`.
 *
 * WHY ASK THE API RATHER THAN TRUST THE PRICING PAGE. A documented id and an
 * id a particular key can reach are different claims. OpenAI's own
 * deprecation table shows `gpt-5`, `gpt-5-mini` and `gpt-5-nano` retiring on
 * 11 December 2026, days from now, so what a key is actually entitled to is
 * worth asking rather than assuming.
 *
 * IT REPORTS, AND DOES NOT STOP. §12.98 names stopping only for the Gemini
 * ids. A missing OpenAI id is reported clearly and the decision is left to
 * Daaliyah, because the four candidates are not equally load-bearing: the
 * evaluation could proceed without one of them, and it is not this script's
 * place to decide that.
 *
 *   npm run openai:models
 */

import { exit } from 'node:process'
import nextEnv from '@next/env'
nextEnv.loadEnvConfig(process.cwd(), true)

const { PROVIDER_ENV, modelsOf } = await import('@/domain/flyer/providers')

/** The four §12.98 names, plus the ids the two hybrids transcribe with. */
const WANTED = ['gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.2-sol', 'gpt-6.2-astra']

const keyEnv = PROVIDER_ENV.openai.keyEnv
const key = (process.env[keyEnv] ?? '').trim()

console.log('OpenAI model list - no flyer is sent, nothing is billed')
console.log('======================================================\n')

if (!key) {
  console.log(`${keyEnv} is NOT SET, so there is nothing to ask.`)
  console.log('Add the key to .env and run this again. Daali reads only whether it is set.')
  exit(3)
}

// The key goes in a header and nowhere else. It is never logged or printed.
const res = await fetch('https://api.openai.com/v1/models', {
  headers: { authorization: `Bearer ${key}` },
})

if (!res.ok) {
  const body = await res.text()
  // A failure body can echo request details, so only the status and a short,
  // trimmed extract are shown - with any occurrence of the key removed.
  console.error(`REFUSED by OpenAI: HTTP ${res.status}`)
  console.error(body.replaceAll(key, '«key»').slice(0, 400))
  exit(4)
}

const body = await res.json()
const names = (body.data ?? [])
  .map((m) => String(m.id ?? ''))
  .filter(Boolean)
  .sort()

console.log(`The API returned ${names.length} model id(s) for this key.\n`)

console.log("The evaluation's OpenAI candidates:")
for (const id of WANTED) {
  console.log(`  ${names.includes(id) ? 'present' : 'MISSING'}  ${id}`)
}

// Both hybrids transcribe with a model of their own; a hybrid cannot run if
// its first pass is unavailable.
const transcribers = [...new Set(modelsOf('openai').map((m) => m.transcribeModelId).filter(Boolean))]
console.log('\nThe transcription models the two hybrids use:')
for (const id of transcribers) {
  console.log(`  ${names.includes(id) ? 'present' : 'MISSING'}  ${id}`)
}

const gpt = names.filter((n) => n.startsWith('gpt-'))
console.log(`\nEvery gpt-* id the key can reach (${gpt.length} of ${names.length}):`)
for (const name of gpt) console.log(`  ${name}`)

const missing = [...WANTED, ...transcribers].filter((id) => !names.includes(id))
if (missing.length) {
  console.log(`\nNOT AVAILABLE TO THIS KEY: ${[...new Set(missing)].join(', ')}.`)
  console.log('Reported, not treated as fatal - §12.98 names stopping only for the Gemini ids.')
} else {
  console.log('\nEvery OpenAI candidate is present. No flyer was sent and nothing was billed.')
}
