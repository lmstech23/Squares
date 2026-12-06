import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEVELOPMENT_DAILY_CEILING_MICROS, decide } from './quota'
import {
  MODELS,
  costMicros,
  modelById,
  modelsOf,
  providersBilledBy,
  reservationMicros,
  type ProviderId,
} from './providers'

/**
 * ONE $5 A DAY ACROSS EVERY PROVIDER - §12.94.
 *
 * Daaliyah's words: "Keep the $5 daily spending ceiling across all providers
 * combined, not $5 per provider." The design session had suggested $5 each;
 * that is not adopted.
 *
 * HOW IT IS TRUE STRUCTURALLY, not by discipline: the spend ledger's subject
 * is the INSTALLATION - one row a day, `INSTALLATION_SUBJECT = 'daali'` - and
 * neither the row nor `decide()` has any notion of a provider. There is
 * nowhere for a second allowance to live. These tests pin that down, because
 * the easy mistake when adding providers is to give each one its own row.
 */

const ALL_PROVIDERS: ProviderId[] = ['anthropic', 'gemini', 'openai', 'mistral', 'hybrid']

test('THE CEILING HAS NO NOTION OF A PROVIDER', () => {
  // `decide` takes a spend and an estimate. It cannot be told which provider
  // is asking, which is exactly why there cannot be one allowance each.
  const under = decide({
    spentMicros: DEVELOPMENT_DAILY_CEILING_MICROS - 1,
    estimateMicros: 0,
    subject: { kind: 'ORGANIZER', count: 1 },
    ip: { count: 1 },
    exempt: false,
  })
  assert.equal(under.allowed, true)

  const over = decide({
    spentMicros: DEVELOPMENT_DAILY_CEILING_MICROS,
    estimateMicros: 1,
    subject: { kind: 'ORGANIZER', count: 1 },
    ip: { count: 1 },
    exempt: false,
  })
  assert.equal(over.allowed, false)
  assert.equal(over.allowed === false && over.refusal.kind, 'SPEND_CEILING')
})

test('SPEND FROM ONE PROVIDER REFUSES THE NEXT PROVIDER’S READING', () => {
  // The whole point of a combined ceiling. $4.99 spent on Gemini must leave
  // only a cent for OpenAI - not a fresh $5.
  const spentOnGemini = DEVELOPMENT_DAILY_CEILING_MICROS - 10
  const openAi = modelById('gpt-6.2-astra')
  assert.ok(openAi)
  const verdict = decide({
    spentMicros: spentOnGemini,
    estimateMicros: reservationMicros(openAi),
    subject: { kind: 'ORGANIZER', count: 1 },
    ip: { count: 1 },
    exempt: false,
  })
  assert.equal(verdict.allowed, false)
  assert.equal(verdict.allowed === false && verdict.refusal.kind, 'SPEND_CEILING')
})

test('the ceiling is never exempted, for any provider', () => {
  // §12.75, restated by §12.90 and §12.94. The development scan exemption
  // skips the COUNTS and nothing else.
  for (const model of MODELS) {
    const verdict = decide({
      spentMicros: DEVELOPMENT_DAILY_CEILING_MICROS,
      estimateMicros: reservationMicros(model),
      subject: { kind: 'ORGANIZER', count: 1 },
      ip: { count: 1 },
      exempt: true,
    })
    assert.equal(verdict.allowed, false, `${model.id} slipped past the ceiling while exempt`)
  }
})

test('no single reading can be refused by its own reservation', () => {
  // If one reservation exceeded the ceiling, that model could never read a
  // flyer at all - a configuration that looks like a broken product.
  for (const model of MODELS) {
    assert.ok(
      reservationMicros(model) < DEVELOPMENT_DAILY_CEILING_MICROS,
      `${model.id} reserves more than the whole day`,
    )
  }
})

test('every provider is represented, and every model is priced', () => {
  for (const provider of ALL_PROVIDERS) {
    assert.ok(modelsOf(provider).length > 0, `no models for ${provider}`)
  }
  for (const model of MODELS) {
    assert.ok(
      model.inPerMTok !== undefined || model.perPageMicros !== undefined,
      `${model.id} has no price`,
    )
    assert.ok(reservationMicros(model) > 0, `${model.id} reserves nothing`)
  }
})

// --- what each kind of billing costs ----------------------------------------

test('a per-page product is costed by pages, not tokens', () => {
  const ocr = modelById('mistral-ocr-4-1')
  assert.ok(ocr)
  // $4 per 1,000 pages is 4,000 micros a page.
  assert.equal(costMicros({ pages: 1 }, ocr), 4_000)
  assert.equal(costMicros({ pages: 3 }, ocr), 12_000)
  // Tokens it does not charge for cost nothing.
  assert.equal(costMicros({ inputTokens: 100_000, pages: 1 }, ocr), 4_000)
})

test('A HYBRID IS BILLED BOTH WAYS, because it really is', () => {
  const hybrid = modelById('hybrid-ocr-ministral-14b')
  assert.ok(hybrid)
  // One OCR page at $4/1000 plus 1,000 in and 500 out at $0.2/MTok each.
  assert.equal(costMicros({ inputTokens: 1_000, outputTokens: 500, pages: 1 }, hybrid), 4_000 + 200 + 100)
})

test('a hybrid names both companies it bills, and never "hybrid"', () => {
  assert.deepEqual(providersBilledBy(modelById('hybrid-ocr-ministral-14b')!), ['mistral'])
  assert.deepEqual(providersBilledBy(modelById('hybrid-ocr-sonnet')!), ['mistral', 'anthropic'])
  assert.deepEqual(providersBilledBy(modelById('gpt-6-luna')!), ['openai'])
  for (const model of MODELS) {
    assert.ok(
      !providersBilledBy(model).includes('hybrid' as ProviderId),
      `${model.id} claims to bill "hybrid", which is not a company`,
    )
  }
})

test('cost is whole micros, rounded up, never negative', () => {
  const luna = modelById('gpt-6-luna')
  assert.ok(luna)
  // 1 input token at $0.1/MTok is a tenth of a micro and must not round to 0.
  assert.equal(costMicros({ inputTokens: 1, outputTokens: 0 }, luna), 1)
  assert.equal(costMicros({ inputTokens: -5_000 }, luna), 0)
  assert.equal(costMicros({}, luna), 0)
})

// --- what the whole evaluation would cost -----------------------------------

test('THE EVALUATION DOES NOT FIT IN ONE DAY, and the plan must say so', () => {
  // 27 scored flyers on every candidate at reserved rates. If this were under
  // $5 the day-by-day schedule would be pointless; it is not, which is why
  // §12.94 allows spreading it over several days.
  const FLYERS = 28
  const worstCase = MODELS.filter((m) => m.provider !== 'anthropic').reduce(
    (total, m) => total + reservationMicros(m) * FLYERS,
    0,
  )
  assert.ok(
    worstCase > DEVELOPMENT_DAILY_CEILING_MICROS,
    'if this ever fits in one day, the schedule in the evaluation doc should be simplified',
  )
})

test('the cheapest candidate on each provider fits inside one day', () => {
  // Otherwise no provider could be evaluated at all without raising the
  // ceiling, which §12.94 forbids.
  const FLYERS = 28
  for (const provider of ALL_PROVIDERS) {
    const cheapest = modelsOf(provider)
      .map((m) => reservationMicros(m) * FLYERS)
      .sort((a, b) => a - b)[0]
    assert.ok(
      cheapest < DEVELOPMENT_DAILY_CEILING_MICROS,
      `${provider}'s cheapest 28-flyer run reserves ${cheapest}, over the day's ceiling`,
    )
  }
})
