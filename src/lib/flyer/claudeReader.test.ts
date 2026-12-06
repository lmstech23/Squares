import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ClaudeFlyerReader, MAX_OUTPUT_TOKENS, thinkingRejected, unpack } from './claudeReader'
import { API_KEY_ENV, LIVE_AUTHORIZED_ENV, MODEL_ENV } from '@/domain/flyer/readerConfig'
import { EXTRACTION_INSTRUCTIONS, EXTRACTION_SCHEMA } from '@/domain/flyer/extraction'

/**
 * The real reader - M1a slice D2, prepared under §12.89 item b.
 *
 * NOT ONE OF THESE TESTS CAN REACH THE NETWORK. The client is injected, the
 * environment is a plain object, and the SDK is never constructed. That is
 * what makes a reader that bills safe to have in a repository whose CI runs on
 * every push.
 *
 * NO KEY IS READ ANYWHERE. The string below is not a key and is not sent
 * anywhere; only its PRESENCE is ever consulted, by `apiKeyPresent`.
 */

const LIVE = {
  DAALI_FLYER_READER: 'claude',
  [LIVE_AUTHORIZED_ENV]: 'yes',
  [API_KEY_ENV]: 'not-a-real-key',
}

/** A client that records what it was asked and answers with what it is given. */
function fakeClient(reply: unknown | ((body: Record<string, unknown>) => unknown)) {
  const calls: Record<string, unknown>[] = []
  return {
    calls,
    client: {
      messages: {
        create: async (body: Record<string, unknown>) => {
          calls.push(body)
          const value = typeof reply === 'function'
            ? (reply as (b: Record<string, unknown>) => unknown)(body)
            : reply
          if (value instanceof Error) throw value
          return value
        },
      },
    },
  }
}

const answer = (json: unknown, usage = { input_tokens: 3_000, output_tokens: 400 }) => ({
  content: [{ type: 'text', text: JSON.stringify(json) }],
  usage,
})

const PIXELS = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])

// --- the gate ---------------------------------------------------------------

test('IT CANNOT BE CONSTRUCTED WITHOUT DAALIYAH’S AUTHORIZATION', () => {
  const { client } = fakeClient(answer({}))
  assert.throws(
    () => new ClaudeFlyerReader({ env: {}, client }),
    /not authorized to run/,
    'with nothing set',
  )
  assert.throws(
    () => new ClaudeFlyerReader({ env: { DAALI_FLYER_READER: 'claude', [API_KEY_ENV]: 'x' }, client }),
    /Real API calls are not authorized/,
    'reader selected but no authorization',
  )
  assert.throws(
    () =>
      new ClaudeFlyerReader({
        env: { DAALI_FLYER_READER: 'claude', [LIVE_AUTHORIZED_ENV]: 'yes' },
        client,
      }),
    new RegExp(API_KEY_ENV),
    'authorized but no key',
  )
})

test('with all three gates open it constructs, and names its model', () => {
  const { client } = fakeClient(answer({}))
  const reader = new ClaudeFlyerReader({ env: { ...LIVE, [MODEL_ENV]: 'claude-haiku-5-5' }, client })
  assert.equal(reader.model.id, 'claude-haiku-5-5')
  assert.equal(reader.name, 'Haiku 5.5')
})

// --- what is sent -----------------------------------------------------------

test('the request is the shared instructions and the shared schema', () => {
  const { client, calls } = fakeClient(answer({ title: 'Skyline' }))
  const reader = new ClaudeFlyerReader({ env: LIVE, client })
  return reader.read(PIXELS, 'image/jpeg').then(() => {
    assert.equal(calls.length, 1)
    const body = calls[0]
    assert.equal(body.model, 'claude-sonnet-5-5')
    assert.equal(body.max_tokens, MAX_OUTPUT_TOKENS)
    assert.deepEqual(body.output_config, {
      format: { type: 'json_schema', schema: EXTRACTION_SCHEMA },
    })
    const content = (body.messages as { content: Record<string, unknown>[] }[])[0].content
    assert.equal(content[0].type, 'image')
    assert.deepEqual(content[0].source, {
      type: 'base64',
      media_type: 'image/jpeg',
      data: Buffer.from(PIXELS).toString('base64'),
    })
    assert.equal(content[1].text, EXTRACTION_INSTRUCTIONS)
  })
})

test('ONE CALL PER READING, and the image is the only thing that varies', async () => {
  // §12.7 counts attempts. A retry on a poor reading, or a second opinion from
  // another model, would spend twice what the organizer's allowance recorded.
  const { client, calls } = fakeClient(answer({ title: 'Skyline' }))
  const reader = new ClaudeFlyerReader({ env: LIVE, client })
  await reader.read(PIXELS, 'image/jpeg')
  await reader.read(new Uint8Array([1, 2, 3]), 'image/png')
  assert.equal(calls.length, 2, 'one call each, no retries')
  assert.equal(calls[0].model, calls[1].model)
  assert.equal(
    JSON.stringify(calls[0].output_config),
    JSON.stringify(calls[1].output_config),
    'the same question both times',
  )
})

test('the media type comes from the format, never a filename', async () => {
  for (const [format, media] of [
    ['image/jpeg', 'image/jpeg'],
    ['image/png', 'image/png'],
    ['image/webp', 'image/webp'],
  ] as const) {
    const { client, calls } = fakeClient(answer({ title: 'x' }))
    const reader = new ClaudeFlyerReader({ env: LIVE, client })
    await reader.read(PIXELS, format)
    const content = (calls[0].messages as { content: Record<string, unknown>[] }[])[0].content
    assert.equal((content[0].source as { media_type: string }).media_type, media)
  }
})

test('thinking is sent by default, and omitted when turned off', async () => {
  const on = fakeClient(answer({ title: 'x' }))
  await new ClaudeFlyerReader({ env: LIVE, client: on.client }).read(PIXELS, 'image/jpeg')
  assert.deepEqual(on.calls[0].thinking, { type: 'adaptive' })

  const off = fakeClient(answer({ title: 'x' }))
  await new ClaudeFlyerReader({
    env: { ...LIVE, DAALI_FLYER_READER_THINKING: 'off' },
    client: off.client,
  }).read(PIXELS, 'image/jpeg')
  assert.equal('thinking' in off.calls[0], false)
})

// --- what comes back --------------------------------------------------------

test('a reading reports its extraction AND what it cost', async () => {
  const { client } = fakeClient(
    answer(
      { title: 'Skyline', dates: [{ month: 12, day: 12, year: 2026 }] },
      { input_tokens: 3_400, output_tokens: 520 },
    ),
  )
  const reader = new ClaudeFlyerReader({ env: LIVE, client })
  const reading = await reader.read(PIXELS, 'image/jpeg')
  assert.equal(reading?.extraction.title, 'Skyline')
  assert.deepEqual(reading?.usage, { inputTokens: 3_400, outputTokens: 520 })
})

test('A READING THAT FOUND NOTHING IS null, not an empty form', async () => {
  // The "Oops…" path (§12.74). §12.87 finding 2 was a screen claiming a
  // reading that never happened; this is the distinction that prevents it.
  for (const empty of [{}, { venueName: 'unknown' }, { dates: [] }]) {
    const { client } = fakeClient(answer(empty))
    const reader = new ClaudeFlyerReader({ env: LIVE, client })
    assert.equal(await reader.read(PIXELS, 'image/jpeg'), null, JSON.stringify(empty))
  }
})

test('a truncated or non-JSON answer reads as nothing found, never as an error', async () => {
  for (const text of ['{"title": "Skyl', 'I could not read this flyer.', '']) {
    const { client } = fakeClient({ content: [{ type: 'text', text }], usage: { input_tokens: 1, output_tokens: 1 } })
    const reader = new ClaudeFlyerReader({ env: LIVE, client })
    assert.equal(await reader.read(PIXELS, 'image/jpeg'), null, text)
  }
})

test('an error from the API is raised, not swallowed into a false reading', async () => {
  const boom = Object.assign(new Error('overloaded'), { status: 529 })
  const { client } = fakeClient(boom)
  const reader = new ClaudeFlyerReader({ env: LIVE, client })
  await assert.rejects(() => reader.read(PIXELS, 'image/jpeg'), /overloaded/)
})

// --- the one permitted second attempt --------------------------------------

test('A 400 ABOUT THINKING IS RETRIED ONCE WITHOUT IT', async () => {
  // The request was refused before any work, so nothing was billed and this is
  // not a second reading. A model that does not accept adaptive thinking must
  // still be readable, or selecting it would break the product.
  let first = true
  const { client, calls } = fakeClient((body: Record<string, unknown>) => {
    if (first && 'thinking' in body) {
      first = false
      return Object.assign(new Error('thinking.type: adaptive is not supported'), { status: 400 })
    }
    return answer({ title: 'Skyline' })
  })
  const reader = new ClaudeFlyerReader({ env: LIVE, client })
  const reading = await reader.read(PIXELS, 'image/jpeg')
  assert.equal(reading?.extraction.title, 'Skyline')
  assert.equal(calls.length, 2)
  assert.deepEqual(calls[0].thinking, { type: 'adaptive' })
  assert.equal('thinking' in calls[1], false)
})

test('ANY OTHER FAILURE IS NOT RETRIED', async () => {
  // A retry after a real failure is a second bill.
  for (const err of [
    Object.assign(new Error('credit balance is too low'), { status: 400 }),
    Object.assign(new Error('thinking'), { status: 500 }),
    Object.assign(new Error('rate limited'), { status: 429 }),
  ]) {
    const { client, calls } = fakeClient(err)
    const reader = new ClaudeFlyerReader({ env: LIVE, client })
    await assert.rejects(() => reader.read(PIXELS, 'image/jpeg'))
    assert.equal(calls.length, 1, err.message)
  }
})

test('the retry is not attempted when thinking was already off', async () => {
  const err = Object.assign(new Error('thinking is not supported'), { status: 400 })
  const { client, calls } = fakeClient(err)
  const reader = new ClaudeFlyerReader({
    env: { ...LIVE, DAALI_FLYER_READER_THINKING: 'off' },
    client,
  })
  await assert.rejects(() => reader.read(PIXELS, 'image/jpeg'))
  assert.equal(calls.length, 1)
})

test('thinkingRejected is narrow on purpose', () => {
  assert.equal(thinkingRejected(Object.assign(new Error('bad thinking'), { status: 400 })), true)
  assert.equal(thinkingRejected(Object.assign(new Error('bad request'), { status: 400 })), false)
  assert.equal(thinkingRejected(Object.assign(new Error('thinking'), { status: 429 })), false)
  assert.equal(thinkingRejected(new Error('thinking')), false)
  assert.equal(thinkingRejected(null), false)
})

// --- unpacking --------------------------------------------------------------

test('text blocks are joined, and other block types ignored', () => {
  const { json } = unpack({
    content: [
      { type: 'thinking', thinking: 'let me look at the flyer' },
      { type: 'text', text: '{"title":' },
      { type: 'text', text: '"Skyline"}' },
    ],
  })
  assert.deepEqual(json, { title: 'Skyline' })
})

test('usage is absent rather than zero when the response carries none', () => {
  assert.equal(unpack({ content: [] }).usage, undefined)
  assert.equal(unpack({ content: [], usage: {} }).usage, undefined)
  assert.deepEqual(unpack({ content: [], usage: { input_tokens: 2, output_tokens: 3 } }).usage, {
    inputTokens: 2,
    outputTokens: 3,
  })
})

test('A REAL CLIENT CANNOT BE BUILT IN A PROCESS THAT FORBIDS CALLS', () => {
  // Passing an authorized-looking `env` must not buy a billing client inside
  // a test run. Injecting a client is the only way to construct one here, and
  // an injected client cannot reach the network.
  assert.equal(process.env.DAALI_NO_LIVE_READER, '1', 'the bootstrap must have run')
  assert.throws(
    () => new ClaudeFlyerReader({ env: LIVE }),
    /No billable reader may run in this process/,
    'no client injected, so it would have built a real one',
  )
  // With a client injected it still constructs, which is what the tests above
  // rely on.
  const { client } = fakeClient(answer({ title: 'x' }))
  assert.doesNotThrow(() => new ClaudeFlyerReader({ env: LIVE, client }))
})
