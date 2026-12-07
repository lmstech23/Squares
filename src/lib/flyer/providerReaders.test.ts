import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  GeminiFlyerReader,
  HybridFlyerReader,
  MistralFlyerReader,
  OpenAiFlyerReader,
  mistralOcr,
  readerForModel,
  TRANSCRIBE_INSTRUCTIONS,
} from './providerReaders'
import { EXTRACTION_INSTRUCTIONS, EXTRACTION_SCHEMA } from '@/domain/flyer/extraction'
import { LIVE_DISABLED_ENV } from '@/domain/flyer/providerReadiness'
import { MODELS, PROVIDER_ENV, apiModelId, costMicros, modelById } from '@/domain/flyer/providers'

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
    { make: () => new GeminiFlyerReader('gemini-3.5-flash-lite', { env: {}, http }), who: 'gemini' },
    { make: () => new OpenAiFlyerReader('gpt-6-luna', { env: {}, http }), who: 'openai' },
    { make: () => new OpenAiFlyerReader('hybrid-openai-sol', { env: {}, http }), who: 'openai hybrid' },
  ]
  for (const c of cases) {
    assert.throws(c.make, /not authorized/, c.who)
  }
})

test('MISTRAL IS HELD ENTIRELY, and no authorization lifts it', () => {
  // §12.96: "Hold all Mistral testing, including synthetic flyers." A hold
  // outranks an authorization, so setting one must not appear to work.
  const { http } = fakeHttp({})
  const env = authorized('mistral', 'anthropic')
  for (const make of [
    () => new MistralFlyerReader('ministral-14b-2512', { env, http }),
    () => new MistralFlyerReader('mistral-ocr-4-1', { env, http }),
    () => new HybridFlyerReader('hybrid-ocr-ministral-14b', { env, http }),
    () => new HybridFlyerReader('hybrid-ocr-sonnet', { env, http }),
  ]) {
    assert.throws(make, /HELD by addendum §12\.96/)
  }
})

test('even the OCR function itself refuses, not only the gate', async () => {
  // The function that would do the sending says no on its own, rather than
  // trusting every caller to have passed a gate first.
  const { http, calls } = fakeHttp({ pages: [{ markdown: 'x' }] })
  await assert.rejects(
    () => mistralOcr(PIXELS, 'image/jpeg', { env: authorized('mistral'), http }),
    /HELD by addendum §12\.96/,
  )
  assert.equal(calls.length, 0, 'nothing was sent')
})

test('ONE PROVIDER’S AUTHORIZATION IS NOT ANOTHER’S', () => {
  const { http } = fakeHttp({})
  // Gemini authorized; OpenAI must still refuse.
  assert.throws(
    () => new OpenAiFlyerReader('gpt-6-luna', { env: authorized('gemini'), http }),
    /openai are not authorized/,
  )
})

test('THE OPENAI HYBRID IS NOT HELD, because it touches no held provider', () => {
  // Two passes on one provider: a cheap model transcribes, a stronger one
  // extracts. It is the only hybrid that can be evaluated while Mistral is
  // held, and it is a fair test of the idea itself.
  const { http } = fakeHttp({})
  assert.throws(
    () => new OpenAiFlyerReader('hybrid-openai-sol', { env: {}, http }),
    /openai are not authorized/,
  )
  assert.doesNotThrow(
    () => new OpenAiFlyerReader('hybrid-openai-sol', { env: authorized('openai'), http }),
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
  for (const id of ['gemini-3.5-flash-lite', 'gpt-6-luna', 'hybrid-openai-sol']) {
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

  const g = fakeHttp({ candidates: [{ content: { parts: [{ text: JSON.stringify(EXTRACTION) }] } }] })
  await new GeminiFlyerReader('gemini-3.5-flash-lite', { env: authorized('gemini'), http: g.http }).read(PIXELS, 'image/jpeg')
  // generateContent: contents[].parts[], with the schema in generationConfig.
  sent.push(String((g.calls[0].body.contents as { parts: { text?: string }[] }[])[0].parts[1].text))
  schemas.push((g.calls[0].body.generationConfig as { responseJsonSchema: unknown }).responseJsonSchema)
  assert.match(g.calls[0].url, /:generateContent$/)
  assert.ok(!('Api-Revision' in g.calls[0].headers), 'pinning a revision selects a step-shaped API')

  const o = fakeHttp({ output_text: JSON.stringify(EXTRACTION) })
  await new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http: o.http }).read(PIXELS, 'image/jpeg')
  sent.push(String((o.calls[0].body.input as { content: { text?: string }[] }[])[0].content[1].text))
  schemas.push(((o.calls[0].body.text as { format: { schema: unknown } }).format).schema)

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
  const o = fakeHttp({ output_text: JSON.stringify(EXTRACTION) })
  const reader = new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http: o.http })
  await reader.read(PIXELS, 'image/jpeg')
  await reader.read(PIXELS, 'image/jpeg')
  assert.equal(o.calls.length, 2, 'one each, no retries')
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
  const o = fakeHttp({ output_text: '```json\n' + JSON.stringify(EXTRACTION) + '\n```' })
  const reading = await new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http: o.http }).read(PIXELS, 'image/jpeg')
  assert.equal(reading?.extraction.title, 'Skyline All-White Day Party')
})

test('an error status is raised, not swallowed into a false reading', async () => {
  const o = fakeHttp({ error: 'rate limited' }, 429)
  await assert.rejects(
    () => new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http: o.http }).read(PIXELS, 'image/jpeg'),
    /OpenAI 429/,
  )
})

test('THE HYBRID SENDS THE IMAGE AS WELL AS THE TRANSCRIPT', async () => {
  // The question is whether a transcript ADDED TO the image reads better than
  // the image alone. Dropping the image would answer a different question.
  const o = fakeHttp((n: number) =>
    n === 1
      ? { output_text: 'SKYLINE ALL-WHITE DAY PARTY / The Rooftop', usage: { input_tokens: 800, output_tokens: 90 } }
      : { output_text: JSON.stringify(EXTRACTION), usage: { input_tokens: 1_200, output_tokens: 300 } },
  )
  const reading = await new OpenAiFlyerReader('hybrid-openai-sol', {
    env: authorized('openai'),
    http: o.http,
  }).read(PIXELS, 'image/jpeg')

  assert.equal(o.calls.length, 2, 'transcribe, then read')
  assert.equal(o.calls[0].body.model, 'gpt-6-luna', 'the cheap model transcribes')
  assert.equal(o.calls[1].body.model, 'gpt-6.2-sol', 'the stronger one reads')

  // Pass one asks for words, not an interpretation.
  const first = (o.calls[0].body.input as { content: { text?: string }[] }[])[0].content
  assert.equal(first[1].text, TRANSCRIBE_INSTRUCTIONS)
  assert.equal('text' in o.calls[0].body, false, 'no schema on the transcription pass')

  // Pass two sends the image AND the transcript, and names the image as
  // authoritative.
  const second = (o.calls[1].body.input as { content: Record<string, unknown>[] }[])[0].content
  assert.equal(second[0].type, 'input_image', 'the image is still sent')
  const prompt = String(second[1].text)
  assert.ok(prompt.startsWith(EXTRACTION_INSTRUCTIONS), 'the same instructions come first')
  assert.ok(prompt.includes('SKYLINE ALL-WHITE DAY PARTY'), 'the transcript is included')
  assert.ok(prompt.includes('THE IMAGE IS CORRECT'), 'and the image is named as authoritative')
  assert.equal(reading?.extraction.title, 'Skyline All-White Day Party')
})

test('A TWO-PASS HYBRID IS BILLED FOR BOTH PASSES', async () => {
  const o = fakeHttp((n: number) =>
    n === 1
      ? { output_text: 'text', usage: { input_tokens: 800, output_tokens: 90 } }
      : { output_text: JSON.stringify(EXTRACTION), usage: { input_tokens: 1_200, output_tokens: 300 } },
  )
  const reading = await new OpenAiFlyerReader('hybrid-openai-sol', {
    env: authorized('openai'),
    http: o.http,
  }).read(PIXELS, 'image/jpeg')

  assert.deepEqual(reading?.usage, {
    inputTokens: 1_200,
    outputTokens: 300,
    transcribeInputTokens: 800,
    transcribeOutputTokens: 90,
  })

  // And the money adds both, at each pass's own price: Sol at $2/$10 and
  // Luna at $0.1/$0.5.
  const model = modelById('hybrid-openai-sol')
  assert.ok(model)
  assert.equal(
    costMicros(reading!.usage!, model),
    1_200 * 2 + 300 * 10 + 800 * 0.1 + 90 * 0.5,
  )
})

test('a transcription that fails stops the reading, rather than reading blind', async () => {
  const o = fakeHttp({ error: 'overloaded' }, 503)
  await assert.rejects(
    () => new OpenAiFlyerReader('hybrid-openai-sol', { env: authorized('openai'), http: o.http }).read(PIXELS, 'image/jpeg'),
    /OpenAI transcribe 503/,
  )
})

// --- the catalogue ----------------------------------------------------------

test('every model in the catalogue has a price and a reachable adapter', () => {
  for (const m of MODELS) {
    const priced = m.inPerMTok !== undefined || m.perPageMicros !== undefined
    assert.ok(priced, `${m.id} has no price, so it could not be reconciled`)
    assert.ok(PROVIDER_ENV[m.provider], `${m.id} names an unknown provider`)
  }
})

test('NO CONFIGURATION NAME IS EVER SENT AS A MODEL ID', () => {
  // A hybrid's id names an arrangement, not a model the provider knows.
  // Sending it would be a 404 at best and a wrong bill at worst.
  for (const m of MODELS) {
    const sent = apiModelId(m)
    assert.ok(!sent.startsWith('hybrid-'), `${m.id} would send "${sent}" to the API`)
    if (m.transcribeModelId) {
      assert.ok(modelById(m.transcribeModelId), `${m.id} transcribes with an unpriced model`)
    }
  }
})

test('A TRANSIENT FAILURE IS RETRIED, AND A 400 IS NOT', async () => {
  // §12.99 asks for failures and retries. A 429 or 5xx means "ask again"; a
  // 400 means the request was wrong, and asking again would be wrong again
  // at the same price. The policy is identical for every provider.
  let n = 0
  const flaky = {
    calls: [] as unknown[],
    http: async (_url: string, init: RequestInit) => {
      flaky.calls.push(JSON.parse(String(init.body)))
      n += 1
      if (n === 1) return { ok: false, status: 503, json: async () => ({}), text: async () => 'busy' } as unknown as Response
      return {
        ok: true,
        status: 200,
        json: async () => ({ output_text: JSON.stringify(EXTRACTION) }),
        text: async () => '',
      } as unknown as Response
    },
  }
  const reading = await new OpenAiFlyerReader('gpt-6-luna', {
    env: authorized('openai'),
    http: flaky.http,
  }).read(PIXELS, 'image/jpeg')
  assert.equal(flaky.calls.length, 2, 'one retry')
  assert.equal(reading?.retries, 1, 'and it is reported')

  const bad = fakeHttp({ error: 'bad schema' }, 400)
  await assert.rejects(
    () => new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http: bad.http }).read(PIXELS, 'image/jpeg'),
    /OpenAI 400/,
  )
  assert.equal(bad.calls.length, 1, 'a 400 is never retried')
})

test('A CONNECTION THAT NEVER BECAME A RESPONSE IS RETRIED TOO', async () => {
  // A thrown `fetch failed` is the same kind of "ask again" as a 503. Without
  // this, a slow model's dropped connections would be reported as that
  // model's unreliability rather than as the client's.
  let n = 0
  const http = async () => {
    n += 1
    if (n === 1) throw new Error('fetch failed')
    return {
      ok: true,
      status: 200,
      json: async () => ({ output_text: JSON.stringify(EXTRACTION) }),
      text: async () => '',
    } as unknown as Response
  }
  const reading = await new OpenAiFlyerReader('gpt-6-luna', {
    env: authorized('openai'),
    http,
  }).read(PIXELS, 'image/jpeg')
  assert.equal(n, 2, 'one retry')
  assert.equal(reading?.retries, 1)
})

test('a connection that never recovers raises the original error', async () => {
  const http = async () => {
    throw new Error('fetch failed')
  }
  await assert.rejects(
    () => new OpenAiFlyerReader('gpt-6-luna', { env: authorized('openai'), http }).read(PIXELS, 'image/jpeg'),
    /fetch failed/,
  )
})
