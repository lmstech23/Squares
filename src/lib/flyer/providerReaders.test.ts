import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  GeminiFlyerReader,
  HybridFlyerReader,
  MistralFlyerReader,
  OpenAiFlyerReader,
  mistralOcr,
  readerForModel,
} from './providerReaders'
import { EXTRACTION_INSTRUCTIONS, EXTRACTION_SCHEMA } from '@/domain/flyer/extraction'
import { LIVE_DISABLED_ENV } from '@/domain/flyer/providerReadiness'
import { MODELS, PROVIDER_ENV } from '@/domain/flyer/providers'

/**
 * The other providers' adapters - prepared under §12.93 and §12.94, and NOT
 * called.
 *
 * NOT ONE TEST HERE CAN REACH THE NETWORK. Every case injects an `http`, and
 * the one case that would build a real caller asserts that it throws. That is
 * the same guarantee §12.91 item 2 bought for Anthropic, extended to the four
 * new providers.
 *
 * NO KEY IS READ ANYWHERE. The strings below are not keys.
 */

const PIXELS = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])

/** An environment with every gate open for the named providers. */
function authorized(...providers: (keyof typeof PROVIDER_ENV)[]): Record<string, string> {
  const env: Record<string, string> = { DAALI_GEMINI_PAID_TIER: 'yes' }
  for (const p of providers) {
    env[PROVIDER_ENV[p].authEnv] = 'yes'
    env[PROVIDER_ENV[p].keyEnv] = 'not-a-real-key'
  }
  return env
}

/** Records the requests, answers with what it is given. */
function fakeHttp(reply: unknown, status = 200) {
  const calls: { url: string; body: Record<string, unknown>; headers: Record<string, string> }[] = []
  const http = async (url: string, init: RequestInit) => {
    calls.push({
      url,
      body: JSON.parse(String(init.body)),
      headers: (init.headers ?? {}) as Record<string, string>,
    })
    const value = typeof reply === 'function' ? (reply as (n: number) => unknown)(calls.length) : reply
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => value,
      text: async () => JSON.stringify(value),
    } as unknown as Response
  }
  return { calls, http }
}

const EXTRACTION = { title: 'Skyline All-White Day Party', venueName: 'The Rooftop' }

// --- the gate, for every provider ------------------------------------------

test('EVERY ADAPTER REFUSES UNTIL ITS OWN PROVIDER IS AUTHORIZED', () => {
  const { http } = fakeHttp({})
  const cases = [
    { make: () => new GeminiFlyerReader('gemini-3.5-flash-lite', { env: {}, http }), who: /gemini/ },
    { make: () => new OpenAiFlyerReader('gpt-6-luna', { env: {}, http }), who: /openai/ },
    { make: () => new MistralFlyerReader('ministral-14b-2512', { env: {}, http }), who: /mistral/ },
    { make: () => new HybridFlyerReader('hybrid-ocr-ministral-14b', { env: {}, http }), who: /mistral/ },
  ]
  for (const c of cases) {
    assert.throws(c.make, /not authorized/, String(c.who))
  }
})

test('ONE PROVIDER’S AUTHORIZATION IS NOT ANOTHER’S', () => {
  const { http } = fakeHttp({})
  // Gemini authorized; OpenAI must still refuse.
  assert.throws(
    () => new OpenAiFlyerReader('gpt-6-luna', { env: authorized('gemini'), http }),
    /openai are not authorized/,
  )
})

test('A HYBRID NEEDS BOTH PROVIDERS IT BILLS', () => {
  // OCR text from Mistral plus a reading from Anthropic is two paid calls to
  // two companies.
  const { http } = fakeHttp({})
  assert.throws(
    () => new HybridFlyerReader('hybrid-ocr-sonnet', { env: authorized('mistral'), http }),
    /anthropic are not authorized/,
  )
  assert.throws(
    () => new HybridFlyerReader('hybrid-ocr-sonnet', { env: authorized('anthropic'), http }),
    /mistral are not authorized/,
  )
  assert.doesNotThrow(
    () => new HybridFlyerReader('hybrid-ocr-sonnet', { env: authorized('mistral', 'anthropic'), http }),
  )
})

test('authorized but no key still refuses, naming only presence', () => {
  const { http } = fakeHttp({})
  assert.throws(
    () => new GeminiFlyerReader('gemini-3.5-flash-lite', {
      env: { DAALI_GEMINI_CALLS_AUTHORIZED: 'yes', DAALI_GEMINI_PAID_TIER: 'yes' },
      http,
    }),
    /No GEMINI_API_KEY is set/,
  )
})

test('GEMINI REFUSES WITHOUT A PAID ACCOUNT, and says why', () => {
  // Google's unpaid tier trains on what is sent and allows human review, and
  // its own terms say not to send personal information to it. A flyer carries
  // a promoter's name, telephone number and address.
  const { http } = fakeHttp({})
  const env = { ...authorized('gemini') }
  delete (env as Record<string, string | undefined>).DAALI_GEMINI_PAID_TIER
  assert.throws(
    () => new GeminiFlyerReader('gemini-3.5-flash-lite', { env, http }),
    /unpaid tier/,
  )
})

test('NO TEST PROCESS CAN BUILD A REAL CALLER, whatever is in .env', () => {
  // The switch the test bootstraps set before any module loaded.
  assert.equal(process.env[LIVE_DISABLED_ENV], '1')
  for (const id of ['gemini-3.5-flash-lite', 'gpt-6-luna', 'ministral-14b-2512', 'hybrid-ocr-ministral-14b']) {
    assert.throws(
      () => readerForModel(id, { env: authorized('gemini', 'openai', 'mistral', 'anthropic') }),
      /No billable reader may run in this process/,
      id,
    )
  }
})

test('a model with no recorded price is refused, not passed through', () => {
  const { http } = fakeHttp({})
  assert.throws(() => readerForModel('gpt-9-imaginary', { http }), /No price is recorded/)
  assert.throws(
    () => new OpenAiFlyerReader('gpt-9-imaginary', { env: authorized('openai'), http }),
    /No price is recorded/,
  )
})

// --- what each adapter sends ------------------------------------------------

test('every provider is asked THE SAME QUESTION', async () => {
  // §12.94: "same instructions and schema". Structural, not asserted: all
  // four import the one shared module.
  const sent: string[] = []
  const schemas: unknown[] = []

  const g = fakeHttp({ output: [{ content: [{ text: JSON.stringify(EXTRACTION) }] }] })
  await new GeminiFlyerReader('gemini-3.5-flash-lite', { env: authorized('gemini'), http: g.http }).read(PIXELS, 'image/jpeg')
  sent.push(String((g.calls[0].body.input as { content: { text?: string }[] }[])[0].content[1].text))
  schemas.push((g.calls[0].body.response_format as { schema: unknown }).schema)

  const o = fakeHttp({ output_text: JSON.stringify(EXTRACTION) })
  await new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http: o.http }).read(PIXELS, 'image/jpeg')
  sent.push(String((o.calls[0].body.input as { content: { text?: string }[] }[])[0].content[1].text))
  schemas.push(((o.calls[0].body.text as { format: { schema: unknown } }).format).schema)

  const m = fakeHttp({ choices: [{ message: { content: JSON.stringify(EXTRACTION) } }] })
  await new MistralFlyerReader('ministral-14b-2512', { env: authorized('mistral'), http: m.http }).read(PIXELS, 'image/jpeg')
  sent.push(String((m.calls[0].body.messages as { content: { text?: string }[] }[])[0].content[1].text))
  schemas.push((m.calls[0].body.response_format as { json_schema: { schema: unknown } }).json_schema.schema)

  for (const text of sent) assert.equal(text, EXTRACTION_INSTRUCTIONS)
  for (const schema of schemas) assert.deepEqual(schema, EXTRACTION_SCHEMA)
})

test('the image goes as its own bytes, and the media type comes from the format', async () => {
  const o = fakeHttp({ output_text: JSON.stringify(EXTRACTION) })
  await new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http: o.http }).read(PIXELS, 'image/png')
  const content = (o.calls[0].body.input as { content: Record<string, unknown>[] }[])[0].content
  assert.equal(content[0].type, 'input_image')
  assert.match(String(content[0].image_url), /^data:image\/png;base64,/)
  assert.equal(content[0].detail, 'original', 'the docs recommend it for reading text')
})

test('OPENAI IS TOLD NOT TO STORE THE FLYER', async () => {
  // Responses are stored for 30 days by default. Daali has no use for a copy
  // of somebody's flyer sitting on a third party's servers.
  const o = fakeHttp({ output_text: JSON.stringify(EXTRACTION) })
  await new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http: o.http }).read(PIXELS, 'image/jpeg')
  assert.equal(o.calls[0].body.store, false)
})

test('ONE CALL PER READING for the single-provider adapters', async () => {
  const m = fakeHttp({ choices: [{ message: { content: JSON.stringify(EXTRACTION) } }] })
  const reader = new MistralFlyerReader('ministral-14b-2512', { env: authorized('mistral'), http: m.http })
  await reader.read(PIXELS, 'image/jpeg')
  await reader.read(PIXELS, 'image/jpeg')
  assert.equal(m.calls.length, 2, 'one each, no retries')
})

// --- what comes back --------------------------------------------------------

test('a reading reports its extraction and what it consumed', async () => {
  const o = fakeHttp({
    output_text: JSON.stringify(EXTRACTION),
    usage: { input_tokens: 3_100, output_tokens: 420 },
  })
  const reading = await new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http: o.http }).read(PIXELS, 'image/jpeg')
  assert.equal(reading?.extraction.title, 'Skyline All-White Day Party')
  assert.deepEqual(reading?.usage, { inputTokens: 3_100, outputTokens: 420 })
})

test('A READING THAT FOUND NOTHING IS null, not an empty form', async () => {
  for (const reply of [{ output_text: '{}' }, { output_text: '' }, { output_text: 'I cannot read this' }]) {
    const o = fakeHttp(reply)
    const reading = await new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http: o.http }).read(PIXELS, 'image/jpeg')
    assert.equal(reading, null, JSON.stringify(reply))
  }
})

test('JSON inside a fenced block is still read', async () => {
  const m = fakeHttp({
    choices: [{ message: { content: '```json\n' + JSON.stringify(EXTRACTION) + '\n```' } }],
  })
  const reading = await new MistralFlyerReader('ministral-14b-2512', { env: authorized('mistral'), http: m.http }).read(PIXELS, 'image/jpeg')
  assert.equal(reading?.extraction.title, 'Skyline All-White Day Party')
})

test('an error status is raised, not swallowed into a false reading', async () => {
  const o = fakeHttp({ error: 'rate limited' }, 429)
  await assert.rejects(
    () => new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http: o.http }).read(PIXELS, 'image/jpeg'),
    /OpenAI 429/,
  )
})

test('OCR ON ITS OWN SAYS SO rather than returning an empty reading', async () => {
  // It returns text, not an extraction. Half of the hybrid, not a reader.
  const { http } = fakeHttp({ pages: [{ markdown: 'SKYLINE' }] })
  const reader = new MistralFlyerReader('mistral-ocr-4-1', { env: authorized('mistral'), http })
  await assert.rejects(() => reader.read(PIXELS, 'image/jpeg'), /returns text, not an extraction/)
})

// --- the hybrid -------------------------------------------------------------

test('THE HYBRID SENDS THE IMAGE AS WELL AS THE OCR TEXT', async () => {
  // The question is whether OCR text ADDED TO the image reads better than the
  // image alone. Dropping the image would answer a different question.
  const h = fakeHttp((n: number) =>
    n === 1
      ? { pages: [{ markdown: 'SKYLINE ALL-WHITE DAY PARTY\nThe Rooftop' }] }
      : { choices: [{ message: { content: JSON.stringify(EXTRACTION) } }], usage: { prompt_tokens: 900, completion_tokens: 200 } },
  )
  const reading = await new HybridFlyerReader('hybrid-ocr-ministral-14b', {
    env: authorized('mistral'),
    http: h.http,
  }).read(PIXELS, 'image/jpeg')

  assert.equal(h.calls.length, 2, 'OCR then the reader')
  assert.match(h.calls[0].url, /\/v1\/ocr$/)
  assert.match(h.calls[1].url, /chat\/completions$/)

  const content = (h.calls[1].body.messages as { content: Record<string, unknown>[] }[])[0].content
  assert.equal(content[0].type, 'image_url', 'the image is still sent')
  const prompt = String(content[1].text)
  assert.ok(prompt.startsWith(EXTRACTION_INSTRUCTIONS), 'the same instructions come first')
  assert.ok(prompt.includes('SKYLINE ALL-WHITE DAY PARTY'), 'the transcription is included')
  assert.ok(prompt.includes('THE IMAGE IS CORRECT'), 'and the image is named as authoritative')

  assert.equal(reading?.usage?.pages, 1, 'the OCR page is billed too')
  assert.equal(reading?.usage?.inputTokens, 900)
})

test('the hybrid bills a page AND tokens', async () => {
  const h = fakeHttp((n: number) =>
    n === 1
      ? { pages: [{ markdown: 'text' }] }
      : { choices: [{ message: { content: JSON.stringify(EXTRACTION) } }], usage: { prompt_tokens: 1_000, completion_tokens: 500 } },
  )
  const reading = await new HybridFlyerReader('hybrid-ocr-ministral-14b', {
    env: authorized('mistral'),
    http: h.http,
  }).read(PIXELS, 'image/jpeg')
  assert.deepEqual(reading?.usage, { inputTokens: 1_000, outputTokens: 500, pages: 1 })
})

test('mistralOcr returns the page text and the page count', async () => {
  const { http, calls } = fakeHttp({ pages: [{ markdown: 'line one' }, { markdown: 'line two' }] })
  const out = await mistralOcr(PIXELS, 'image/jpeg', { env: authorized('mistral'), http })
  assert.equal(out.text, 'line one\n\nline two')
  assert.equal(out.pages, 2)
  assert.equal(calls[0].body.include_image_base64, false, 'no need to be sent the image back')
})

// --- the catalogue ----------------------------------------------------------

test('every model in the catalogue has a price and a reachable adapter', () => {
  for (const m of MODELS) {
    const priced = m.inPerMTok !== undefined || m.perPageMicros !== undefined
    assert.ok(priced, `${m.id} has no price, so it could not be reconciled`)
    assert.ok(PROVIDER_ENV[m.provider], `${m.id} names an unknown provider`)
  }
})
