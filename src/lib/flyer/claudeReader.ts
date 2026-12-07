/**
 * The real flyer reader - M1a slice D2, prepared under §12.89 item b.
 *
 * BEHIND THE SAME INTERFACE THE STAND-IN USES. `FlyerReader` was written in D1
 * with this in mind: one method, every field optional, `null` for "could not
 * read this at all". Nothing above this file knows which reader it has, so
 * every screen, limit and recovery path already built and tested in D1 applies
 * unchanged to a real reading.
 *
 * IT CANNOT RUN WITHOUT DAALIYAH'S AUTHORIZATION. `liveReadiness` must say
 * ready - which needs the reader selected, real calls authorized in her own
 * variable, and a key present - and the constructor throws otherwise. A reader
 * that merely logged a warning and carried on would be a reader that spends
 * money on a misconfiguration.
 *
 * IT NEVER READS THE KEY. The SDK takes it from the environment itself. No line
 * here reads, compares, logs or passes the value, and `apiKeyPresent` reports
 * only whether it is set.
 *
 * ITS COST IS REPORTED, NOT ASSUMED. `usage` comes back on every reading and is
 * what the caller reconciles the reservation against (§12.75). A reader that
 * returned no usage would make the $5 ceiling a guess.
 *
 * ONE CALL PER READING. No retry on a bad reading, no second opinion, no
 * fallback to another model: each of those would spend money the organizer's
 * allowance already counted once, and §12.7 counts attempts, not calls. The one
 * exception is a request the API rejects BEFORE doing any work - see
 * `THINKING_REJECTED` below - which costs nothing and is not a reading.
 */

import Anthropic from '@anthropic-ai/sdk'
import type { FlyerFormat } from '@/domain/flyer/fileChecks'
import {
  EXTRACTION_INSTRUCTIONS,
  EXTRACTION_SCHEMA,
  extractionIsEmpty,
  parseExtraction,
} from '@/domain/flyer/extraction'
import {
  liveReadiness,
  thinkingSetting,
  type EnvLike,
  type ModelChoice,
  type ThinkingSetting,
} from '@/domain/flyer/readerConfig'
import type { FlyerReader, FlyerReading } from './readFlyer'

/**
 * The slice of the SDK this reader uses, and nothing more.
 *
 * NARROW ON PURPOSE. A test substitutes this with a few lines rather than a
 * mock of a whole client, and no test in this repository can accidentally make
 * a network call: CI never has the three variables set, and the only thing
 * under test here is what is sent and how the answer is read.
 */
export type MessagesClient = {
  messages: {
    create(body: Record<string, unknown>): Promise<unknown>
  }
}

/** The media type the API is told, derived from the bytes, never a filename. */
function mediaTypeFor(format: FlyerFormat): 'image/jpeg' | 'image/png' | 'image/webp' {
  return format === 'image/png' ? 'image/png' : format === 'image/webp' ? 'image/webp' : 'image/jpeg'
}

/** How many output tokens one reading may use. */
export const MAX_OUTPUT_TOKENS = 4_096

export class ClaudeFlyerReader implements FlyerReader {
  readonly name: string
  readonly model: ModelChoice
  private readonly client: MessagesClient
  private readonly thinking: ThinkingSetting

  constructor(opts: { env?: EnvLike; client?: MessagesClient } = {}) {
    const env = opts.env ?? process.env
    const readiness = liveReadiness(env)
    if (!readiness.ready) {
      // THE REFUSAL IS THE FEATURE. Every path that could reach a billable call
      // passes through this line, and it throws rather than degrading.
      throw new Error(`The real flyer reader is not authorized to run. ${readiness.message}`)
    }
    this.model = readiness.model
    this.name = this.model.name
    this.thinking = thinkingSetting(env)

    if (opts.client) {
      // A client was injected, so nothing here can reach the network. This is
      // how the tests exercise the request and the parsing.
      this.client = opts.client
      return
    }

    // BUILDING A REAL CLIENT IS THE MOMENT A CALL BECOMES POSSIBLE, so the
    // PROCESS's own switch is checked here as well - not the `env` object the
    // caller passed. Otherwise a caller could hand in an authorized-looking
    // env and get a billing client inside a test run, which is the hole the
    // switch exists to close.
    const processReadiness = liveReadiness(process.env)
    if (!processReadiness.ready && processReadiness.reason === 'DISABLED_IN_THIS_PROCESS') {
      throw new Error(`The real flyer reader is not authorized to run. ${processReadiness.message}`)
    }
    // The key is taken from the environment BY THE SDK. Nothing here reads it.
    this.client = new Anthropic() as unknown as MessagesClient
  }

  async read(image: Uint8Array, format: FlyerFormat): Promise<FlyerReading | null> {
    const data = Buffer.from(image).toString('base64')
    let response: unknown
    try {
      response = await this.client.messages.create(this.body(data, format, this.thinking))
    } catch (err) {
      if (this.thinking !== 'off' && thinkingRejected(err)) {
        // THE REQUEST WAS REFUSED BEFORE ANY WORK, so nothing was billed and
        // this is not a second reading. A model that does not accept adaptive
        // thinking must still be readable, or selecting it would break the
        // product rather than cost a little less.
        response = await this.client.messages.create(this.body(data, format, 'off'))
      } else {
        throw err
      }
    }

    const { json, usage } = unpack(response)
    const extraction = parseExtraction(json)
    // NOTHING READ IS THE "Oops…" PATH (§12.74), not an empty form claiming a
    // reading happened. The distinction matters because §12.87 finding 2 was
    // exactly this: a screen claiming a reading that never happened.
    if (extractionIsEmpty(extraction)) return null
    return usage ? { extraction, raw: json, usage } : { extraction, raw: json }
  }

  /** The request, identical for every model but the id. */
  private body(data: string, format: FlyerFormat, thinking: ThinkingSetting) {
    const body: Record<string, unknown> = {
      model: this.model.id,
      max_tokens: MAX_OUTPUT_TOKENS,
      // THE SCHEMA IS ENFORCED BY THE API, so a reading cannot come back as
      // prose and no model is scored badly for answering in the wrong shape.
      output_config: { format: { type: 'json_schema', schema: EXTRACTION_SCHEMA } },
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: mediaTypeFor(format), data },
            },
            { type: 'text', text: EXTRACTION_INSTRUCTIONS },
          ],
        },
      ],
    }
    if (thinking === 'adaptive') body.thinking = { type: 'adaptive' }
    return body
  }
}

/**
 * Was the request refused for the thinking setting alone?
 *
 * NARROW BY DESIGN: a 400 that mentions the field by name. Anything broader
 * would retry requests that failed for a real reason, and a retry that follows
 * a real failure is a second bill.
 */
export function thinkingRejected(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status
  if (status !== 400) return false
  const message = String((err as { message?: string }).message ?? '')
  return /thinking/i.test(message)
}

/**
 * The JSON and the token counts out of one response.
 *
 * STRUCTURED OUTPUT STILL ARRIVES AS A TEXT BLOCK, so the text is parsed -
 * inside a try, because a truncated answer (`max_tokens`) is well-formed
 * JSON up to the point it stops and is not JSON at all afterwards. A parse
 * failure reads as nothing found, which is the "Oops…" page with the flyer
 * still in place, rather than an error.
 */
export function unpack(response: unknown): {
  json: unknown
  usage?: { inputTokens: number; outputTokens: number }
} {
  const row = (response ?? {}) as Record<string, unknown>
  const content = Array.isArray(row.content) ? row.content : []
  const text = content
    .filter((b): b is { type: string; text: string } => {
      const block = b as { type?: unknown; text?: unknown }
      return block.type === 'text' && typeof block.text === 'string'
    })
    .map((b) => b.text)
    .join('')

  let json: unknown = null
  try {
    json = text === '' ? null : JSON.parse(text)
  } catch {
    json = null
  }

  const rawUsage = row.usage as { input_tokens?: unknown; output_tokens?: unknown } | undefined
  const inputTokens = Number(rawUsage?.input_tokens ?? NaN)
  const outputTokens = Number(rawUsage?.output_tokens ?? NaN)
  if (!Number.isFinite(inputTokens) || !Number.isFinite(outputTokens)) return { json }
  return { json, usage: { inputTokens, outputTokens } }
}
