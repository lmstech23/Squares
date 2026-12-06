import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  API_KEY_ENV,
  CANDIDATE_MODELS,
  DEFAULT_MODEL_ID,
  LIVE_AUTHORIZED_ENV,
  LIVE_DISABLED_ENV,
  MODEL_ENV,
  RESERVED_INPUT_TOKENS,
  RESERVED_OUTPUT_TOKENS,
  THINKING_ENV,
  apiKeyPresent,
  costMicros,
  liveReadiness,
  modelFor,
  modelWasUnrecognised,
  realCallsAuthorized,
  reservationMicros,
  thinkingSetting,
} from './readerConfig'
import { DEVELOPMENT_DAILY_CEILING_MICROS } from './quota'

/**
 * The reader's configuration and its gates - M1a slice D2, prepared under
 * §12.89 item b.
 *
 * NO TEST HERE MAKES A CALL OR READS A KEY. Every case is a plain object
 * standing in for the environment, which is the whole reason these functions
 * take one.
 */

const LIVE = {
  DAALI_FLYER_READER: 'claude',
  [LIVE_AUTHORIZED_ENV]: 'yes',
  [API_KEY_ENV]: 'not-a-real-key-and-never-read',
}

// --- the gates --------------------------------------------------------------

test('all three gates must be open before one real call', () => {
  const ready = liveReadiness(LIVE)
  assert.equal(ready.ready, true)
  assert.equal(ready.ready && ready.model.id, DEFAULT_MODEL_ID)
})

test('THE STAND-IN IS THE DEFAULT, with nothing set at all', () => {
  const ready = liveReadiness({})
  assert.equal(ready.ready, false)
  assert.equal(ready.ready === false && ready.reason, 'READER_NOT_SELECTED')
})

test('SELECTING THE READER IS NOT AUTHORIZING MONEY', () => {
  // §12.89 keeps real API calls an authorization Daaliyah gives. A deployment
  // or a copied `.env` can flip a technical setting; it cannot give that.
  const ready = liveReadiness({ DAALI_FLYER_READER: 'claude', [API_KEY_ENV]: 'x' })
  assert.equal(ready.ready, false)
  assert.equal(ready.ready === false && ready.reason, 'NOT_AUTHORIZED')
})

test('authorization without a key refuses, and says only that one is absent', () => {
  const ready = liveReadiness({ DAALI_FLYER_READER: 'claude', [LIVE_AUTHORIZED_ENV]: 'yes' })
  assert.equal(ready.ready, false)
  assert.equal(ready.ready === false && ready.reason, 'NO_KEY')
  assert.ok(ready.ready === false && ready.message.includes(API_KEY_ENV))
})

test('ONLY THE WORD "yes" IS AUTHORIZATION', () => {
  // A variable set to something meaningless must not read as permission.
  for (const value of ['true', '1', 'YES please', 'no', '', ' ', 'authorized']) {
    assert.equal(
      realCallsAuthorized({ [LIVE_AUTHORIZED_ENV]: value }),
      false,
      `"${value}" must not authorize`,
    )
  }
  assert.equal(realCallsAuthorized({ [LIVE_AUTHORIZED_ENV]: 'yes' }), true)
  assert.equal(realCallsAuthorized({ [LIVE_AUTHORIZED_ENV]: ' YES ' }), true, 'case and spacing')
})

test('the key is reported as present or absent, never compared', () => {
  assert.equal(apiKeyPresent({}), false)
  assert.equal(apiKeyPresent({ [API_KEY_ENV]: '   ' }), false)
  assert.equal(apiKeyPresent({ [API_KEY_ENV]: 'anything' }), true)
})

// --- the model --------------------------------------------------------------

test('the model is configuration, and the default is one of the three', () => {
  assert.ok(CANDIDATE_MODELS.some((m) => m.id === DEFAULT_MODEL_ID))
  assert.equal(modelFor({}).id, DEFAULT_MODEL_ID)
  assert.equal(modelFor({ [MODEL_ENV]: 'claude-haiku-5-5' }).id, 'claude-haiku-5-5')
  assert.equal(modelFor({ [MODEL_ENV]: 'Opus 5.5' }).id, 'claude-opus-5-5', 'by name too')
})

test('AN UNKNOWN MODEL IS NOT PASSED THROUGH TO THE API', () => {
  // A model whose price Daali does not know cannot be reconciled against the
  // $5 ceiling, so it falls back rather than billing at a price nobody recorded.
  assert.equal(modelFor({ [MODEL_ENV]: 'claude-3-opus-20240229' }).id, DEFAULT_MODEL_ID)
  assert.equal(modelFor({ [MODEL_ENV]: 'gpt-4' }).id, DEFAULT_MODEL_ID)
  assert.equal(modelWasUnrecognised({ [MODEL_ENV]: 'gpt-4' }), true)
  assert.equal(modelWasUnrecognised({ [MODEL_ENV]: 'claude-haiku-5-5' }), false)
  assert.equal(modelWasUnrecognised({}), false, 'unset is not a mistake')
})

test('every candidate has a price, in both directions', () => {
  for (const m of CANDIDATE_MODELS) {
    assert.ok((m.inPerMTok ?? 0) > 0, m.name)
    assert.ok((m.outPerMTok ?? 0) > 0, m.name)
    assert.ok(m.id.startsWith('claude-'), m.id)
    assert.equal(m.provider, 'anthropic', m.id)
  }
})

// --- the money --------------------------------------------------------------

test('cost is tokens times dollars-per-MTok, in whole micros', () => {
  const sonnet = modelFor({ [MODEL_ENV]: 'claude-sonnet-5-5' })
  // 1,000 input tokens at $2/MTok is $0.002, which is 2,000 micros.
  assert.equal(costMicros({ inputTokens: 1_000, outputTokens: 0 }, sonnet), 2_000)
  assert.equal(costMicros({ inputTokens: 0, outputTokens: 1_000 }, sonnet), 10_000)
  assert.equal(costMicros({ inputTokens: 1_000, outputTokens: 1_000 }, sonnet), 12_000)
})

test('a cost is rounded UP and never negative', () => {
  const haiku = modelFor({ [MODEL_ENV]: 'claude-haiku-5-5' })
  // 1 input token at $0.1/MTok is a tenth of a micro, and must not round to 0.
  assert.equal(costMicros({ inputTokens: 1, outputTokens: 0 }, haiku), 1)
  assert.equal(costMicros({ inputTokens: -5_000, outputTokens: 0 }, haiku), 0)
})

test('the reservation is generous, and well under the day’s ceiling', () => {
  for (const model of CANDIDATE_MODELS) {
    const reserved = reservationMicros(model)
    assert.ok(reserved > 0, model.name)
    // A SINGLE READING MUST NEVER BE REFUSED BY ITS OWN RESERVATION. If one
    // reservation exceeded the ceiling, no flyer could ever be read at all.
    assert.ok(
      reserved < DEVELOPMENT_DAILY_CEILING_MICROS / 10,
      `${model.name} reserves ${reserved}, which is more than a tenth of the day`,
    )
  }
})

test('THE RESERVATION COVERS A REALISTIC READING', () => {
  // The point of reserving is that the correction afterwards is downwards. A
  // reservation smaller than a typical reading is the one failure that lets the
  // ceiling be exceeded.
  const typical = { inputTokens: 3_600, outputTokens: 1_200 }
  for (const model of CANDIDATE_MODELS) {
    assert.ok(
      reservationMicros(model) >= costMicros(typical, model),
      `${model.name} under-reserves a typical reading`,
    )
  }
  assert.ok(RESERVED_INPUT_TOKENS >= 3_300, 'a 1568-square image alone is about 3,300 tokens')
  assert.ok(RESERVED_OUTPUT_TOKENS >= 1_000)
})

// --- thinking ---------------------------------------------------------------

test('thinking is on unless it is turned off', () => {
  assert.equal(thinkingSetting({}), 'adaptive')
  assert.equal(thinkingSetting({ [THINKING_ENV]: 'adaptive' }), 'adaptive')
  assert.equal(thinkingSetting({ [THINKING_ENV]: 'OFF' }), 'off')
  assert.equal(thinkingSetting({ [THINKING_ENV]: 'nonsense' }), 'adaptive', 'fails towards on')
})

// --- the kill switch a test process sets (found by a test that spent money) -

test('A PROCESS CAN FORBID EVERY BILLABLE CALL, and that wins over all three gates', () => {
  // The hole it closes: once the authorization and the key live in `.env`, any
  // process that loads `.env` has an open gate - and importing a Next route
  // loads `.env` as a side effect. A route test that set the reader to prove
  // the gate SHUT went through it and called the API instead.
  const fullyAuthorized = { ...LIVE, [LIVE_DISABLED_ENV]: '1' }
  const ready = liveReadiness(fullyAuthorized)
  assert.equal(ready.ready, false)
  assert.equal(ready.ready === false && ready.reason, 'DISABLED_IN_THIS_PROCESS')
  assert.match(ready.ready === false ? ready.message : '', /must cost nothing/)
})

test('it is checked FIRST, before the reader, the authorization and the key', () => {
  // Order matters: it must win even when nothing else is set, so the message
  // a developer sees names the real reason.
  const off = liveReadiness({ [LIVE_DISABLED_ENV]: '1' })
  assert.equal(off.ready === false && off.reason, 'DISABLED_IN_THIS_PROCESS')
})

test('only the exact value "1" disables; nothing else silently does', () => {
  for (const value of ['', '0', 'true', 'yes']) {
    const ready = liveReadiness({ ...LIVE, [LIVE_DISABLED_ENV]: value })
    assert.equal(ready.ready, true, `"${value}" must not be read as disabled`)
  }
})

test('THIS TEST PROCESS ITSELF CANNOT MAKE A BILLABLE CALL', () => {
  // Not a hypothetical: the bootstrap must actually have run.
  assert.equal(process.env[LIVE_DISABLED_ENV], '1')
  const ready = liveReadiness()
  assert.equal(ready.ready, false)
  assert.equal(ready.ready === false && ready.reason, 'DISABLED_IN_THIS_PROCESS')
})
