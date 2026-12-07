#!/usr/bin/env node
/**
 * WHAT THE GATE SAYS RIGHT NOW, for every candidate in the evaluation.
 *
 * NO CALL IS MADE AND NO KEY VALUE IS READ, PRINTED OR COMPARED. A key is
 * reported as `set` or `absent` and nothing more - that is all the gate itself
 * looks at.
 *
 * WHY THIS EXISTS. §12.102 requires that after the run the authorizations are
 * removed and "all candidates refusing again" is SHOWN. An assurance that they
 * were removed is not a demonstration; this prints the gate's own verdict, so
 * the before and after are the same check run twice.
 *
 *   npm run compare:gate
 */

import nextEnv from '@next/env'

// The same loader the harness uses: it prints which FILES it read and never a
// value.
nextEnv.loadEnvConfig(process.cwd(), true)

const { MODELS, PROVIDER_ENV, PAID_TIER_ENV, providersBilledBy } = await import(
  '@/domain/flyer/providers'
)
// `liveAllowed` is the harness's own gate - the SAME function run.mjs calls
// before the first request, so this prints the verdict that will actually be
// enforced rather than a second opinion about it.
const { liveAllowed } = await import('./live.mjs')
const { readinessFor } = await import('@/domain/flyer/providerReadiness')

/** The six candidates §12.102 authorizes, by id. */
export const SIX = [
  'gemini-4-carbon',
  'gpt-6.2-sol',
  'gpt-6.2-astra',
  'gpt-6.1-terra',
  'hybrid-openai-sol',
  'claude-sonnet-5-5',
]

const pad = (s, n) => String(s).padEnd(n)

const lines = []
const say = (l = '') => lines.push(l)

say('THE GATE, AS IT STANDS')
say('======================')
say('')
say(`  checked at  ${new Date().toISOString()}`)
say(`  ceiling     DAALI_DAILY_CEILING_USD = ${process.env.DAALI_DAILY_CEILING_USD ?? 'NOT SET (the built-in $5 applies)'}`)
say(`  active app  DAALI_FLYER_READER = ${process.env.DAALI_FLYER_READER ?? 'NOT SET'} / DAALI_FLYER_MODEL = ${process.env.DAALI_FLYER_MODEL ?? 'NOT SET'}`)
say('')
say('  A key is shown as set or absent. Its value is never read.')
say('')
say(
  '  ' +
    pad('candidate', 28) +
    pad('bills', 11) +
    pad('authorization variable', 34) +
    pad('value', 9) +
    pad('key', 8) +
    'verdict',
)
say('  ' + '-'.repeat(94))

let allAllowed = true
let allRefused = true
for (const id of SIX) {
  const model = MODELS.find((m) => m.id === id)
  if (!model) {
    say(`  ${pad(id, 28)}unknown candidate`)
    continue
  }
  const verdict = liveAllowed(process.env, [model])
  if (verdict.allowed) allRefused = false
  else allAllowed = false
  const readiness = readinessFor(model.id, process.env)

  const billed = providersBilledBy(model)
  let first = true
  for (const provider of billed) {
    const env = PROVIDER_ENV[provider]
    const auth = process.env[env.authEnv]
    const keySet = process.env[env.keyEnv] !== undefined
    say(
      '  ' +
        pad(first ? model.name : '', 28) +
        pad(provider, 11) +
        pad(env.authEnv, 34) +
        pad(auth === undefined ? 'NOT SET' : auth, 9) +
        pad(keySet ? 'set' : 'absent', 8) +
        (first
          ? verdict.allowed
            ? 'ALLOWED'
            : `REFUSED (${readiness.ready ? 'set-level' : readiness.reason})`
          : ''),
    )
    const paidEnv = PAID_TIER_ENV[provider]
    if (paidEnv) {
      say(
        '  ' +
          pad('', 28) +
          pad('', 11) +
          pad(paidEnv, 34) +
          pad(process.env[paidEnv] ?? 'NOT SET', 9),
      )
    }
    first = false
  }
}

say('')
const together = liveAllowed(
  process.env,
  SIX.map((id) => MODELS.find((m) => m.id === id)).filter(Boolean),
)
say(`  ALL SIX TOGETHER: ${together.allowed ? 'ALLOWED' : 'REFUSED'}`)
say(
  `  ${allAllowed ? 'Every candidate is allowed.' : allRefused ? 'EVERY CANDIDATE REFUSES.' : 'Some allowed, some refused - see the verdict column.'}`,
)
if (!together.allowed) {
  say('')
  say("  THE GATE'S OWN MESSAGE:")
  for (const line of together.message.split('\n')) say(`      ${line}`)
}

// Mistral is not authorized by any section and has no key in this checkout.
// Stated rather than assumed, because "no Mistral call" is a standing
// restriction and the cheapest way to honour it is for the key to be absent.
say('')
say(
  `  MISTRAL: key ${process.env.MISTRAL_API_KEY === undefined ? 'absent' : 'SET'}, ` +
    `DAALI_MISTRAL_CALLS_AUTHORIZED = ${process.env.DAALI_MISTRAL_CALLS_AUTHORIZED ?? 'NOT SET'}. ` +
    'A Mistral call is impossible, not merely forbidden.',
)

console.log(lines.join('\n'))
