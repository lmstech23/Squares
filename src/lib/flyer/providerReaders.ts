/**
 * Gemini, OpenAI, Mistral and the hybrid, behind the SAME reader interface -
 * prepared under addendum §12.93 and §12.94.
 *
 * NOT ONE OF THESE HAS BEEN CALLED. §12.94: "No paid call to any new provider
 * until Daaliyah authorizes it after the accounts are configured." Each
 * adapter refuses at construction unless its own authorization is set, and no
 * test process can construct one at all.
 *
 * WHY THEY ALL IMPLEMENT `FlyerReader`. §12.93 requires Daali to stay
 * provider-independent "so we can switch AI models without rebuilding the
 * Events module". The upload route, the limits, the merge, every screen and
 * every recovery path already work against that one interface, so a provider
 * is an adapter and a table row - never a branch anywhere above this file.
 *
 * WHY PLAIN `fetch` AND NOT THREE MORE SDKS. Each of these is one JSON POST
 * with an image and a schema: no streaming, no tool loop, no retries we want.
 * Three SDKs would be three dependencies, three release cadences and three
 * more things to audit, added BEFORE a single call is authorized. The research
 * also left several request shapes unconfirmed (see
 * `docs/daali-events/provider-evaluation.md`), so the bodies below will need
 * checking against a live call whichever way they are built - and a body
 * written out in one place is the easiest thing to correct. Anthropic keeps
 * its official SDK, which is already in use and already paid for.
 *
 * THE SAME QUESTION FOR EVERY PROVIDER. `EXTRACTION_INSTRUCTIONS` and
 * `EXTRACTION_SCHEMA` come from the one shared module, so §12.94's "same
 * instructions and schema" is structural rather than asserted.
 */

import type { FlyerFormat } from '@/domain/flyer/fileChecks'
import {
  EXTRACTION_INSTRUCTIONS,
  EXTRACTION_SCHEMA,
  extractionIsEmpty,
  parseExtraction,
} from '@/domain/flyer/extraction'
import { readinessFor, type EnvLike } from '@/domain/flyer/providerReadiness'
import {
  HELD_PROVIDERS,
  apiModelId,
  modelById,
  type ModelChoice,
  type ReadingUsage,
} from '@/domain/flyer/providers'
import type { FlyerReader, FlyerReading } from './readFlyer'

/**
 * What a transcription pass is asked for: the words, not an interpretation.
 *
 * DELIBERATELY NOT AN EXTRACTION. If pass one already decided what the title
 * was, the hybrid would be two readings averaged rather than a reading with a
 * transcript beside it, and the comparison would not answer §12.93's
 * question.
 */
export const TRANSCRIBE_INSTRUCTIONS =
  'Transcribe every word printed on this flyer, exactly as printed, in reading order. ' +
  'Do not interpret, summarise, correct or reorder anything. Do not add anything that is ' +
  'not printed. Output the text only.'

/** How a transcript is offered to the reader that follows it. */
export function transcriptPreamble(text: string): string {
  return (
    'Below is a machine transcription of this flyer. Use it to check spellings and to catch ' +
    'small text you might otherwise miss. It is NOT authoritative: a transcription loses ' +
    'layout, so it can run columns together, separate a label from its value, and put lines ' +
    'in the wrong order. Where the image and the transcription disagree, THE IMAGE IS ' +
    'CORRECT. Do not report anything that appears only in the transcription and cannot be ' +
    `seen on the flyer.

--- transcription ---
${text}
--- end transcription ---`
  )
}

/**
 * Retry a request the provider could not serve YET - the same policy for
 * every provider.
 *
 * ONLY TRANSIENT STATUSES, AND NEVER A 400. A 429 or a 5xx means "ask again";
 * a 400 means the request was wrong and asking again would be wrong again, at
 * the same price. Gemini's own words during validation: "This model is
 * currently experiencing high demand. Spikes in demand are usually
 * temporary."
 *
 * WHY IT IS NOT "A REPAIR FOR ONE CANDIDATE" (§12.99). It is applied
 * identically to all nine, changes no instruction, schema or score, and
 * without it a model that happened to meet a capacity spike would read 0 of
 * 28 and look useless. §12.99 asks for failures AND RETRIES to be reported,
 * which presumes retries exist; every one is counted and shown.
 *
 * BOUNDED AT TWO, with a short backoff. A reading is worth asking for three
 * times at most; past that the provider is down, which is a result.
 */
const RETRYABLE = new Set([429, 500, 502, 503, 504])
export const MAX_RETRIES = 2

/**
 * How long one request may take before it is abandoned.
 *
 * NODE'S `fetch` HAS NO DEFAULT TIMEOUT, so a connection that stalls hangs
 * for ever. A 252-reading evaluation stopped dead on one such request and had
 * to be killed by hand - the slowest honest reading in the whole run was
 * about 12 seconds, so 90 is generous by any measure and still finite.
 *
 * A TIMEOUT IS RETRYABLE, like a 503: the request never became a response.
 */
export const REQUEST_TIMEOUT_MS = 90_000

export async function sendWithRetry(
  http: Http,
  url: string,
  init: RequestInit,
  count: { retries: number } = { retries: 0 },
): Promise<Response> {
  let last: Response | null = null
  let thrown: unknown = null
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const res = await http(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
      if (res.ok || !RETRYABLE.has(res.status)) return res
      last = res
      thrown = null
    } catch (err) {
      // A CONNECTION THAT NEVER BECAME A RESPONSE is the same kind of
      // "ask again" as a 503, and must be retried the same way. Found
      // mid-run: `fetch failed` on a slow model was ending readings that a
      // single retry would have saved, which would have been reported as
      // that model's unreliability rather than as this client's.
      thrown = err
      last = null
    }
    if (attempt < MAX_RETRIES) {
      count.retries += 1
      await new Promise((r) => setTimeout(r, 1_500 * (attempt + 1)))
    }
  }
  if (last) return last
  throw thrown instanceof Error ? thrown : new Error(String(thrown))
}

/** The one HTTP call shape these adapters need. Injected in tests. */
export type Http = (url: string, init: RequestInit) => Promise<Response>

/** How many output tokens one reading may use. */
export const MAX_OUTPUT_TOKENS = 4_096

function mediaType(format: FlyerFormat): 'image/jpeg' | 'image/png' | 'image/webp' {
  return format === 'image/png' ? 'image/png' : format === 'image/webp' ? 'image/webp' : 'image/jpeg'
}

const base64 = (image: Uint8Array) => Buffer.from(image).toString('base64')

/**
 * Read a provider's answer, whatever shape it arrived in.
 *
 * A PARSE FAILURE IS "NOTHING FOUND", NEVER AN ERROR. A truncated answer is
 * well-formed JSON up to the point it stops, and the organizer should get the
 * "Oops…" page with their flyer in place rather than a crash.
 */
function readJson(text: string): unknown {
  if (!text.trim()) return null
  try {
    return JSON.parse(text)
  } catch {
    // Some models wrap JSON in a fenced block even when asked not to.
    const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text)
    if (!fenced) return null
    try {
      return JSON.parse(fenced[1])
    } catch {
      return null
    }
  }
}

/** Shared construction: the gate, then the model. */
function admit(modelId: string, env: EnvLike, injected: boolean): ModelChoice {
  const readiness = readinessFor(modelId, env)
  if (!readiness.ready) {
    throw new Error(`${modelId} is not authorized to run. ${readiness.message}`)
  }
  if (!injected) {
    // BUILDING A REAL CALLER IS THE MOMENT A CALL BECOMES POSSIBLE, so the
    // PROCESS's own switch is consulted here too - not the `env` the caller
    // passed. Otherwise a caller could hand in an authorized-looking env and
    // get a billing client inside a test run.
    const here = readinessFor(modelId, process.env)
    if (!here.ready && here.reason === 'DISABLED_IN_THIS_PROCESS') {
      throw new Error(`${modelId} is not authorized to run. ${here.message}`)
    }
  }
  return readiness.model
}

function keyOf(name: string, env: EnvLike): string {
  // The value is read ONLY to put it in an Authorization header, never logged,
  // compared, returned or stored.
  return (env[name] ?? '').trim()
}

// --- Google Gemini ----------------------------------------------------------

/**
 * Gemini, through the Interactions API.
 *
 * STRUCTURED OUTPUT IS `response_format`, WITH `mime_type` AND `schema`, and
 * the API revision header the documentation shows. The older `generateContent`
 * field name could not be confirmed from Google's current pages, so the
 * documented path is the one used.
 *
 * THE UNPAID TIER IS REFUSED UPSTREAM, in `readinessFor`: Google's own terms
 * say unpaid content is used to improve its products, may be read by humans,
 * and must not carry personal information. Flyers do.
 */
export class GeminiFlyerReader implements FlyerReader {
  /** Transient retries made for the reading in progress (§12.99). */
  protected tally = { retries: 0 }
  readonly name: string
  readonly model: ModelChoice
  private readonly env: EnvLike
  private readonly http: Http

  constructor(modelId: string, opts: { env?: EnvLike; http?: Http } = {}) {
    this.env = opts.env ?? process.env
    this.model = admit(modelId, this.env, opts.http !== undefined)
    this.name = this.model.name
    this.http = opts.http ?? fetch
  }

  async read(image: Uint8Array, format: FlyerFormat): Promise<FlyerReading | null> {
    // generateContent, NOT the Interactions API. Interactions is steps-based
    // on this project and wants a `step_list` input shape; generateContent is
    // the long-standing surface and takes the turn shape below. Both were
    // tried during the two-flyer validation, at no cost, because a 400 is
    // refused before any work is done.
    this.tally = { retries: 0 }
    const res = await sendWithRetry(
      this.http,
      `https://generativelanguage.googleapis.com/v1beta/models/${apiModelId(this.model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': keyOf('GEMINI_API_KEY', this.env),
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { inline_data: { mime_type: mediaType(format), data: base64(image) } },
                { text: EXTRACTION_INSTRUCTIONS },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            // The SAME schema every other provider is sent (§12.94, §12.99).
            responseJsonSchema: EXTRACTION_SCHEMA,
          },
        }),
      },
      this.tally,
    )
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 1200)}`)
    const body = (await res.json()) as Record<string, unknown>
    return finish(body, geminiText(body), geminiUsage(body), this.tally.retries)
  }
}

function geminiText(body: Record<string, unknown>): string {
  // Interactions returns output items; a candidates/parts shape is also
  // accepted so a change of surface does not read as an empty flyer.
  const chunks: string[] = []
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!node || typeof node !== 'object') return
    const row = node as Record<string, unknown>
    if (typeof row.text === 'string') chunks.push(row.text)
    for (const key of ['output', 'content', 'parts', 'candidates', 'message']) walk(row[key])
  }
  walk(body.output ?? body.candidates ?? body)
  return chunks.join('')
}

function geminiUsage(body: Record<string, unknown>): ReadingUsage | undefined {
  const u = (body.usage ?? body.usageMetadata) as Record<string, unknown> | undefined
  if (!u) return undefined
  const input = num(u.input_tokens ?? u.promptTokenCount ?? u.inputTokens)
  const output = num(u.output_tokens ?? u.candidatesTokenCount ?? u.outputTokens)
  if (input === undefined && output === undefined) return undefined
  return { inputTokens: input ?? 0, outputTokens: output ?? 0 }
}

// --- OpenAI -----------------------------------------------------------------

/**
 * OpenAI, through the Responses API - the surface its own docs recommend for
 * new work.
 *
 * `store: false` IS DELIBERATE AND IMPORTANT. Responses are stored by default;
 * OpenAI's data page lists a 30-day application-state retention for
 * `/v1/responses` unless it is turned off. Daali has no use for a stored copy
 * of somebody's flyer on a third party's servers.
 *
 * `detail: "original"` because the docs recommend it for reading text out of
 * an image, which is the whole task.
 */
export class OpenAiFlyerReader implements FlyerReader {
  /** Transient retries made for the reading in progress (§12.99). */
  protected tally = { retries: 0 }
  readonly name: string
  readonly model: ModelChoice
  private readonly env: EnvLike
  private readonly http: Http

  constructor(modelId: string, opts: { env?: EnvLike; http?: Http } = {}) {
    this.env = opts.env ?? process.env
    this.model = admit(modelId, this.env, opts.http !== undefined)
    this.name = this.model.name
    this.http = opts.http ?? fetch
  }

  async read(image: Uint8Array, format: FlyerFormat): Promise<FlyerReading | null> {
    // A TWO-PASS HYBRID: a cheap model transcribes the flyer, then the
    // stronger one is given the image AND that transcript. Same idea as the
    // OCR hybrid, on one provider, so it can be evaluated while Mistral is
    // held (§12.96).
    if (this.model.transcribeModelId) return this.twoPass(image, format)
    return this.onePass(image, format, EXTRACTION_INSTRUCTIONS)
  }

  /**
   * Pass one: transcribe. Pass two: read the image with the transcript beside
   * it.
   *
   * THE IMAGE IS STILL SENT in pass two, and the prompt says the image wins.
   * A transcript loses layout, which is what goes wrong on the laid-out,
   * multi-column posters a hybrid is meant to help with.
   */
  private async twoPass(image: Uint8Array, format: FlyerFormat): Promise<FlyerReading | null> {
    const transcript = await this.transcribe(image, format)
    const reading = await this.onePass(
      image,
      format,
      `${EXTRACTION_INSTRUCTIONS}

${transcriptPreamble(transcript.text)}`,
    )
    if (!reading) return null
    return {
      ...reading,
      usage: {
        ...(reading.usage ?? {}),
        transcribeInputTokens: transcript.inputTokens,
        transcribeOutputTokens: transcript.outputTokens,
      },
      // §12.99: "for hybrids, both passes and the transcript". A hybrid that
      // read badly could have done so because the transcription was wrong,
      // and only the transcript itself shows which.
      transcript: transcript.text,
      passes: [
        {
          pass: 1,
          purpose: 'transcribe',
          model: this.model.transcribeModelId,
          inputTokens: transcript.inputTokens,
          outputTokens: transcript.outputTokens,
        },
        {
          pass: 2,
          purpose: 'read',
          model: apiModelId(this.model),
          inputTokens: reading.usage?.inputTokens ?? 0,
          outputTokens: reading.usage?.outputTokens ?? 0,
        },
      ],
    }
  }

  private async transcribe(
    image: Uint8Array,
    format: FlyerFormat,
  ): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
    const res = await sendWithRetry(this.http, 'https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${keyOf('OPENAI_API_KEY', this.env)}`,
      },
      body: JSON.stringify({
        model: this.model.transcribeModelId,
        store: false,
        max_output_tokens: MAX_OUTPUT_TOKENS,
        input: [
          {
            role: 'user',
            content: [
              {
                type: 'input_image',
                detail: 'original',
                image_url: `data:${mediaType(format)};base64,${base64(image)}`,
              },
              { type: 'input_text', text: TRANSCRIBE_INSTRUCTIONS },
            ],
          },
        ],
      }),
    }, this.tally)
    if (!res.ok) throw new Error(`OpenAI transcribe ${res.status}: ${(await res.text()).slice(0, 1200)}`)
    const body = (await res.json()) as Record<string, unknown>
    const usage = openAiUsage(body)
    return {
      text: openAiText(body),
      inputTokens: usage?.inputTokens ?? 0,
      outputTokens: usage?.outputTokens ?? 0,
    }
  }

  private async onePass(
    image: Uint8Array,
    format: FlyerFormat,
    instructions: string,
  ): Promise<FlyerReading | null> {
    const res = await sendWithRetry(this.http, 'https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${keyOf('OPENAI_API_KEY', this.env)}`,
      },
      body: JSON.stringify({
        model: apiModelId(this.model),
        store: false,
        max_output_tokens: MAX_OUTPUT_TOKENS,
        input: [
          {
            role: 'user',
            content: [
              {
                type: 'input_image',
                detail: 'original',
                image_url: `data:${mediaType(format)};base64,${base64(image)}`,
              },
              { type: 'input_text', text: instructions },
            ],
          },
        ],
        text: {
          format: {
            type: 'json_schema',
            name: 'flyer_extraction',
            // NOT strict. OpenAI's strict mode requires every key in
            // `properties` to appear in `required`, and Daali's schema is
            // deliberately the opposite: every field is optional because
            // ABSENT MEANS ABSENT - a reader that found no venue must have no
            // way to say anything but nothing. Satisfying strict would mean
            // making every field nullable-and-required, which is a change to
            // the SCHEMA, and §12.99 forbids changing instructions, schema or
            // scoring for one candidate. So the flag goes instead: every
            // provider is sent the identical schema, and `parseExtraction` is
            // the guard it always was.
            strict: false,
            schema: EXTRACTION_SCHEMA,
          },
        },
      }),
    }, this.tally)
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 1200)}`)
    const body = (await res.json()) as Record<string, unknown>
    return finish(body, openAiText(body), openAiUsage(body), this.tally.retries)
  }
}

function openAiText(body: Record<string, unknown>): string {
  if (typeof body.output_text === 'string') return body.output_text
  const chunks: string[] = []
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!node || typeof node !== 'object') return
    const row = node as Record<string, unknown>
    if (row.type === 'output_text' && typeof row.text === 'string') chunks.push(row.text)
    walk(row.content)
  }
  walk(body.output)
  return chunks.join('')
}

function openAiUsage(body: Record<string, unknown>): ReadingUsage | undefined {
  const u = body.usage as Record<string, unknown> | undefined
  if (!u) return undefined
  const input = num(u.input_tokens)
  const output = num(u.output_tokens)
  if (input === undefined && output === undefined) return undefined
  return { inputTokens: input ?? 0, outputTokens: output ?? 0 }
}

// --- Mistral ----------------------------------------------------------------

/** The OCR half, on its own: text and nothing interpreted. */
export async function mistralOcr(
  image: Uint8Array,
  format: FlyerFormat,
  opts: { env?: EnvLike; http?: Http; model?: string; tally?: { retries: number } } = {},
): Promise<{ text: string; pages: number }> {
  const env = opts.env ?? process.env
  // THE HOLD IS CHECKED HERE TOO, not only at the reader gate. §12.96 holds
  // ALL Mistral testing, synthetic flyers included, so the function that
  // would do the sending refuses on its own rather than trusting every
  // caller to have passed through a gate first.
  const held = HELD_PROVIDERS.mistral
  if (held) throw new Error(held)
  const http = opts.http ?? fetch
  const tally = opts.tally ?? { retries: 0 }
  const res = await sendWithRetry(http, 'https://api.mistral.ai/v1/ocr', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${keyOf('MISTRAL_API_KEY', env)}`,
    },
    body: JSON.stringify({
      model: opts.model ?? 'mistral-ocr-4-1',
      document: {
        type: 'image_url',
        image_url: `data:${mediaType(format)};base64,${base64(image)}`,
      },
      include_image_base64: false,
    }),
  }, tally)
  if (!res.ok) throw new Error(`Mistral OCR ${res.status}: ${(await res.text()).slice(0, 1200)}`)
  const body = (await res.json()) as { pages?: { markdown?: string }[] }
  const pages = Array.isArray(body.pages) ? body.pages : []
  return {
    text: pages.map((p) => p.markdown ?? '').join('\n\n').trim(),
    // Billed per page; a flyer is one image, which we count as one page. The
    // docs do not state this outright - it is named as unconfirmed in the
    // evaluation doc and in the provider table.
    pages: Math.max(pages.length, 1),
  }
}

/** A Mistral chat model reading the image directly. */
export class MistralFlyerReader implements FlyerReader {
  /** Transient retries made for the reading in progress (§12.99). */
  protected tally = { retries: 0 }
  readonly name: string
  readonly model: ModelChoice
  private readonly env: EnvLike
  private readonly http: Http

  constructor(modelId: string, opts: { env?: EnvLike; http?: Http } = {}) {
    this.env = opts.env ?? process.env
    this.model = admit(modelId, this.env, opts.http !== undefined)
    this.name = this.model.name
    this.http = opts.http ?? fetch
  }

  async read(image: Uint8Array, format: FlyerFormat): Promise<FlyerReading | null> {
    if (this.model.perPageMicros !== undefined && this.model.inPerMTok === undefined) {
      // OCR alone returns text, not an extraction. It is half of the hybrid,
      // and saying so is better than returning an empty reading that looks
      // like a flyer nobody could read.
      throw new Error(
        `${this.model.id} is an OCR model: it returns text, not an extraction. ` +
          'Use a hybrid model id to combine it with a reader.',
      )
    }
    return chatRead(this.http, this.env, this.model, [
      {
        type: 'image_url',
        image_url: `data:${mediaType(format)};base64,${base64(image)}`,
      },
      { type: 'text', text: EXTRACTION_INSTRUCTIONS },
    ])
  }
}

async function chatRead(
  http: Http,
  env: EnvLike,
  model: ModelChoice,
  content: unknown[],
  extraUsage: ReadingUsage = {},
  tally: { retries: number } = { retries: 0 },
): Promise<FlyerReading | null> {
  const res = await sendWithRetry(http, 'https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${keyOf('MISTRAL_API_KEY', env)}`,
    },
    body: JSON.stringify({
      model: apiModelId(model),
      max_tokens: MAX_OUTPUT_TOKENS,
      messages: [{ role: 'user', content }],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'flyer_extraction', strict: true, schema: EXTRACTION_SCHEMA },
      },
    }),
  }, tally)
  if (!res.ok) throw new Error(`Mistral ${res.status}: ${(await res.text()).slice(0, 1200)}`)
  const body = (await res.json()) as Record<string, unknown>
  const choices = (body.choices ?? []) as { message?: { content?: unknown } }[]
  const text = choices.map((c) => (typeof c.message?.content === 'string' ? c.message.content : '')).join('')
  const u = body.usage as Record<string, unknown> | undefined
  const usage: ReadingUsage = {
    inputTokens: (num(u?.prompt_tokens) ?? 0) + (extraUsage.inputTokens ?? 0),
    outputTokens: (num(u?.completion_tokens) ?? 0) + (extraUsage.outputTokens ?? 0),
    ...(extraUsage.pages !== undefined ? { pages: extraUsage.pages } : {}),
  }
  return finish(body, text, u || extraUsage.pages !== undefined ? usage : undefined, tally.retries)
}

// --- the hybrid: OCR text PLUS the image --------------------------------------

/**
 * OCR first, then the image AND the OCR text to a reader - §12.94's fourth
 * alternative.
 *
 * THE IMAGE IS STILL SENT. The question §12.93 asks is whether OCR text
 * *added to* the image reads better than the image alone, so dropping the
 * image would answer a different question. The text is offered as a
 * transcript to check against, and the instructions below say plainly that
 * the flyer itself is what counts - an OCR layer gets reading order wrong on
 * exactly the laid-out, multi-column posters this is meant to help with.
 *
 * IT BILLS TWICE, to two companies, and `readinessFor` requires both
 * authorizations before it will run.
 */
export class HybridFlyerReader implements FlyerReader {
  /** Transient retries made for the reading in progress (§12.99). */
  protected tally = { retries: 0 }
  readonly name: string
  readonly model: ModelChoice
  private readonly env: EnvLike
  private readonly http: Http

  constructor(modelId: string, opts: { env?: EnvLike; http?: Http } = {}) {
    this.env = opts.env ?? process.env
    this.model = admit(modelId, this.env, opts.http !== undefined)
    this.name = this.model.name
    this.http = opts.http ?? fetch
  }

  async read(image: Uint8Array, format: FlyerFormat): Promise<FlyerReading | null> {
    const ocr = await mistralOcr(image, format, {
      env: this.env,
      http: this.http,
      model: this.model.ocrModelId,
    })

    const preamble =
      `${EXTRACTION_INSTRUCTIONS}\n\n` +
      'Below is a machine transcription of this flyer, produced by an OCR service. ' +
      'Use it to check spellings and to catch small text you might otherwise miss. ' +
      'It is NOT authoritative: OCR loses layout, so it can run columns together, ' +
      'separate a label from its value, and put lines in the wrong order. Where the ' +
      'image and the transcription disagree, THE IMAGE IS CORRECT. Do not report ' +
      'anything that appears only in the transcription and cannot be seen on the flyer.\n\n' +
      `--- OCR transcription ---\n${ocr.text}\n--- end transcription ---`

    if (this.model.id.endsWith('sonnet')) {
      return this.viaAnthropic(image, format, preamble, ocr.pages)
    }
    return chatRead(
      this.http,
      this.env,
      this.model,
      [
        { type: 'image_url', image_url: `data:${mediaType(format)};base64,${base64(image)}` },
        { type: 'text', text: preamble },
      ],
      { pages: ocr.pages },
    )
  }

  /** The Anthropic half of the Sonnet hybrid, over the same HTTP seam. */
  private async viaAnthropic(
    image: Uint8Array,
    format: FlyerFormat,
    text: string,
    pages: number,
  ): Promise<FlyerReading | null> {
    const res = await sendWithRetry(this.http, 'https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': keyOf('ANTHROPIC_API_KEY', this.env),
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5-5',
        max_tokens: MAX_OUTPUT_TOKENS,
        output_config: { format: { type: 'json_schema', schema: EXTRACTION_SCHEMA } },
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: mediaType(format), data: base64(image) },
              },
              { type: 'text', text },
            ],
          },
        ],
      }),
    }, this.tally)
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 1200)}`)
    const body = (await res.json()) as Record<string, unknown>
    const blocks = (body.content ?? []) as { type?: string; text?: string }[]
    const out = blocks.filter((b) => b.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('')
    const u = body.usage as Record<string, unknown> | undefined
    return finish(body, out, {
      inputTokens: num(u?.input_tokens) ?? 0,
      outputTokens: num(u?.output_tokens) ?? 0,
      pages,
    })
  }
}

// --- shared tail ------------------------------------------------------------

function num(v: unknown): number | undefined {
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

/**
 * The same ending for every provider: parse, and decide whether anything was
 * read at all.
 *
 * NOTHING READ IS `null`, which is the "Oops…" page with the flyer still in
 * place - not an empty form claiming a reading happened (§12.87 finding 2).
 */
function finish(
  _body: unknown,
  text: string,
  usage: ReadingUsage | undefined,
  retries = 0,
): FlyerReading | null {
  const raw = readJson(text)
  const extraction = parseExtraction(raw)
  if (extractionIsEmpty(extraction)) return null
  return {
    extraction,
    raw,
    ...(usage ? { usage } : {}),
    ...(retries > 0 ? { retries } : {}),
  }
}

/**
 * The reader for a model id, whichever provider it belongs to.
 *
 * THE ONLY PLACE THAT MAPS AN ID TO A CLASS. Everything above it - the route,
 * the harness, the commands - asks for a model id and gets a `FlyerReader`.
 */
export function readerForModel(
  modelId: string,
  opts: { env?: EnvLike; http?: Http } = {},
): FlyerReader {
  const model = modelById(modelId)
  if (!model) throw new Error(`No price is recorded for "${modelId}".`)
  switch (model.provider) {
    case 'gemini':
      return new GeminiFlyerReader(modelId, opts)
    case 'openai':
      return new OpenAiFlyerReader(modelId, opts)
    case 'mistral':
      return new MistralFlyerReader(modelId, opts)
    case 'hybrid':
      return new HybridFlyerReader(modelId, opts)
    case 'anthropic':
      throw new Error(
        'Anthropic has its own adapter on the official SDK: use ClaudeFlyerReader.',
      )
  }
}
