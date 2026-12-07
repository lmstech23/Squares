/**
 * The flyer reader's interface - M1a slice D1.
 *
 * ONE FUNCTION, TWO IMPLEMENTATIONS. D1 ships the stand-in only (12.72: "two
 * stages: D1 with a stand-in reader, D2 with the real reader"). The real one
 * arrives in D2, behind this same interface, and needs its own authorization -
 * 12.81 does not grant it and neither does anything else.
 *
 * EVERY FIELD IS OPTIONAL AND ABSENT MEANS ABSENT. There is deliberately no
 * "unknown" sentinel, because a sentinel is a value, and a value is something a
 * later version could mistake for a reading. This is how "Daali never invents"
 * becomes structural instead of a hope about a prompt: a reader that did not
 * find a venue has no way to say anything except nothing.
 *
 * `null` FROM `read` MEANS "COULD NOT READ THIS AT ALL" - the "Oops..." path,
 * which is a different outcome from a reading that found little.
 *
 * NOTHING ABOUT FONTS OR COLOURS. 12.18 settled that every event starts CLEAN
 * and DAALI_BLUE whether or not a flyer was uploaded, and the addendum states
 * the Slice D reading "does not propose or set a font or colors". A reader
 * cannot leak a palette through a field that does not exist.
 */

import type { FlyerExtraction } from '@/domain/flyer/readingPlan'
import type { FlyerFormat } from '@/domain/flyer/fileChecks'
import type { ReadingUsage } from '@/domain/flyer/providers'

/** What one reading reports, plus what it cost. */
export type FlyerReading = {
  extraction: FlyerExtraction
  /**
   * What the reading consumed, when the reader is one that bills. The
   * stand-in reports nothing, and the ceiling reconciliation treats absence
   * as zero spend.
   *
   * TOKENS OR PAGES, BECAUSE PROVIDERS BILL DIFFERENTLY (§12.94). A
   * per-page product such as Mistral's OCR reports pages; a token product
   * reports tokens; the hybrid reports both, because it is billed both ways.
   * `costMicros` in `providers.ts` is the one place any of it becomes money.
   */
  usage?: ReadingUsage
  /**
   * The model's structured output BEFORE Daali parsed it (§12.105, the
   * development-only diagnostics). Not the HTTP response: no headers, no key,
   * no image - only the JSON the model returned. Read by the diagnostics
   * recorder and by nothing else; the product works from `extraction`.
   */
  raw?: unknown
  /** A hybrid's first-pass transcript, kept for review (§12.99). */
  transcript?: string
  /** Transient retries made before this reading succeeded (§12.99). */
  retries?: number
  /** A hybrid's passes, each with its model and tokens (§12.99). */
  passes?: { pass: number; purpose: string; model?: string; inputTokens: number; outputTokens: number }[]
}

export interface FlyerReader {
  /** The name that appears in logs and in the comparison report. */
  readonly name: string
  read(image: Uint8Array, format: FlyerFormat): Promise<FlyerReading | null>
}

/**
 * Which reader is in use.
 *
 * FAILS CLOSED ONTO THE STAND-IN. A missing or unrecognised setting gives the
 * stand-in, never the billing reader: the failure mode of a typo must be "no
 * money was spent", not "real calls began".
 */
export const READER_ENV = 'DAALI_FLYER_READER'

export function readerKind(
  env: Record<string, string | undefined> = process.env,
): 'fixture' | 'claude' {
  return env[READER_ENV] === 'claude' ? 'claude' : 'fixture'
}
