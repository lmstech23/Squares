import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readerDecision, wouldSilentlyUseStandIn, DEFAULT_MODEL_ID } from './readerDecision'
import { LIVE_DISABLED_ENV } from './providerReadiness'
import { MODELS, PROVIDER_ENV } from './providers'

/**
 * THE RUNNING APPLICATION CAN NEVER SILENTLY SERVE STAND-IN DETAILS - the
 * open technical point §12.95 left.
 *
 * Why it matters: a refusal is visible. The organizer sees the approved line
 * and their flyer is still saved. A silent stand-in is not visible at all -
 * "Stand-in: Comedy Night" sitting in the event name field looks exactly like
 * a reading, and an organizer would have no way to tell.
 */

const REAL = {
  DAALI_FLYER_READER: 'claude',
  DAALI_REAL_API_CALLS_AUTHORIZED: 'yes',
  ANTHROPIC_API_KEY: 'not-a-real-key',
}

test('THE STAND-IN FALLBACK HAPPENS ON EXACTLY ONE CONDITION', () => {
  // With the real reader fully configured, it is the real reader.
  assert.deepEqual(readerDecision(REAL), { use: 'real', modelId: DEFAULT_MODEL_ID })

  // Add the one variable a test bootstrap sets, and only then does it fall
  // back - and it says why.
  assert.deepEqual(readerDecision({ ...REAL, [LIVE_DISABLED_ENV]: '1' }), {
    use: 'stand-in',
    because: 'CALLS_DISABLED_IN_THIS_PROCESS',
  })
})

test('EVERY OTHER FAILURE REFUSES, and is never a silent stand-in', () => {
  const cases: [string, Record<string, string>][] = [
    ['not authorized', { DAALI_FLYER_READER: 'claude', ANTHROPIC_API_KEY: 'x' }],
    ['no key', { DAALI_FLYER_READER: 'claude', DAALI_REAL_API_CALLS_AUTHORIZED: 'yes' }],
    ['unknown model', { ...REAL, DAALI_FLYER_MODEL: 'gpt-9-imaginary' }],
    ['held provider', { ...REAL, DAALI_FLYER_MODEL: 'ministral-14b-2512', DAALI_MISTRAL_CALLS_AUTHORIZED: 'yes', MISTRAL_API_KEY: 'x' }],
    ['unpaid tier', { ...REAL, DAALI_FLYER_MODEL: 'gemini-3.5-flash-lite', DAALI_GEMINI_CALLS_AUTHORIZED: 'yes', GEMINI_API_KEY: 'x' }],
  ]
  for (const [label, env] of cases) {
    const decision = readerDecision(env)
    assert.equal(decision.use, 'refuse', `${label} fell back to the stand-in`)
    assert.ok(decision.use === 'refuse' && decision.message.length > 0, label)
  }
})

test('A RUNNING APPLICATION CANNOT FALL BACK, whatever else is wrong', () => {
  // `DAALI_NO_LIVE_READER` is set by the test bootstraps and by nothing else -
  // it is not in `.env.example`, not in `.env`, and no product code sets it.
  // So for every way the configuration can be broken, with that variable
  // absent, the answer is "refuse", never "stand-in".
  const broken: Record<string, string>[] = [
    { DAALI_FLYER_READER: 'claude' },
    { DAALI_FLYER_READER: 'claude', DAALI_REAL_API_CALLS_AUTHORIZED: 'no', ANTHROPIC_API_KEY: 'x' },
    { DAALI_FLYER_READER: 'claude', DAALI_REAL_API_CALLS_AUTHORIZED: 'yes' },
    { ...REAL, DAALI_FLYER_MODEL: '' },
  ]
  for (const env of broken) {
    assert.equal(wouldSilentlyUseStandIn(env), false, JSON.stringify(env))
  }
  // The empty-model case resolves to the default and is a real reading.
  assert.equal(readerDecision({ ...REAL, DAALI_FLYER_MODEL: '' }).use, 'real')
})

test('no model in the catalogue can be reached without its own gates', () => {
  // Selecting a model is not authorizing it. With the reader selected and
  // Anthropic authorized, every OTHER provider's model still refuses.
  for (const model of MODELS) {
    if (model.provider === 'anthropic') continue
    const decision = readerDecision({ ...REAL, DAALI_FLYER_MODEL: model.id })
    assert.equal(decision.use, 'refuse', `${model.id} was reachable on Anthropic's authorization`)
  }
})

test('MISTRAL IS HELD, and no variable lifts it', () => {
  // §12.96: "Hold all Mistral testing, including synthetic flyers." A hold
  // outranks an authorization, so setting one must not appear to work.
  const fullyAuthorized = {
    ...REAL,
    [PROVIDER_ENV.mistral.authEnv]: 'yes',
    [PROVIDER_ENV.mistral.keyEnv]: 'not-a-real-key',
  }
  for (const id of ['mistral-ocr-4-1', 'ministral-14b-2512', 'mistral-large-4-0', 'hybrid-ocr-ministral-14b', 'hybrid-ocr-sonnet']) {
    const decision = readerDecision({ ...fullyAuthorized, DAALI_FLYER_MODEL: id })
    assert.equal(decision.use, 'refuse', id)
    assert.equal(decision.use === 'refuse' && decision.reason, 'HELD', id)
    assert.match(decision.use === 'refuse' ? decision.message : '', /12\.96/, id)
  }
})

test('a hybrid that sends anything to Mistral is held too', () => {
  // Including the Sonnet hybrid, whose reading half is not Mistral at all -
  // its OCR half is, and that is enough.
  const env = {
    ...REAL,
    DAALI_FLYER_MODEL: 'hybrid-ocr-sonnet',
    [PROVIDER_ENV.mistral.authEnv]: 'yes',
    [PROVIDER_ENV.mistral.keyEnv]: 'x',
  }
  const decision = readerDecision(env)
  assert.equal(decision.use === 'refuse' && decision.reason, 'HELD')
})

test('THE OPENAI HYBRID IS NOT HELD, because it touches no held provider', () => {
  // The two-pass hybrid transcribes and extracts with OpenAI only, so the
  // hybrid idea can still be evaluated while Mistral is held.
  const env = {
    ...REAL,
    DAALI_FLYER_MODEL: 'hybrid-openai-sol',
    [PROVIDER_ENV.openai.authEnv]: 'yes',
    [PROVIDER_ENV.openai.keyEnv]: 'not-a-real-key',
  }
  assert.deepEqual(readerDecision(env), { use: 'real', modelId: 'hybrid-openai-sol' })
})

test('with no reader selected it is the stand-in, as every D1 screen expects', () => {
  assert.deepEqual(readerDecision({}), { use: 'stand-in', because: 'NOT_SELECTED' })
  assert.deepEqual(readerDecision({ DAALI_FLYER_READER: 'fixture' }), {
    use: 'stand-in',
    because: 'NOT_SELECTED',
  })
})

test('THIS TEST PROCESS WOULD FALL BACK, which is why the suite is safe', () => {
  // The bootstrap really did run, and that is the only reason a test can
  // exercise the route at all with a reader selected.
  assert.equal(process.env[LIVE_DISABLED_ENV], '1')
  assert.equal(wouldSilentlyUseStandIn({ ...REAL, [LIVE_DISABLED_ENV]: '1' }), true)
})
