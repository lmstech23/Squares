/**
 * Which reader serves one upload, and why - extracted under §12.95.
 *
 * WHY THIS IS ITS OWN FUNCTION. §12.95 left an open technical point: test
 * processes now fall back to the stand-in reader, and "proof is owed that the
 * running application can never do so when the real reader is selected". A
 * decision buried in a route cannot be proved - that is the same lesson
 * §12.87 produced about Back and the upload button. So the decision is a pure
 * function over the environment, and the route only calls it.
 *
 * THERE ARE EXACTLY THREE OUTCOMES, and the middle one is the dangerous one:
 *
 *   stand-in   the free reader. Its titles say "Stand-in:" in words
 *   real       a paid reader, after every gate has passed
 *   refuse     no reading, with the reason
 *
 * THE FALLBACK TO THE STAND-IN HAPPENS ON EXACTLY ONE CONDITION:
 * `DAALI_NO_LIVE_READER=1`, which only a test bootstrap sets. Every other
 * failure - not authorized, no key, held provider, unpaid tier, unknown model
 * - REFUSES. A running application with the real reader selected therefore
 * cannot silently serve invented sample details and let an organizer mistake
 * them for their flyer.
 *
 * THAT DISTINCTION IS THE WHOLE POINT. A refusal is visible: the organizer
 * sees the approved line and their flyer is still saved. A silent stand-in is
 * not: "Stand-in: Comedy Night" in the event name field looks like a reading.
 */

import { readinessFor, type EnvLike } from './providerReadiness'

export type ReaderDecision =
  | { use: 'stand-in'; because: 'NOT_SELECTED' | 'CALLS_DISABLED_IN_THIS_PROCESS' }
  | { use: 'real'; modelId: string }
  | { use: 'refuse'; reason: string; message: string }

/** The variable that selects a real reader at all. */
export const READER_ENV = 'DAALI_FLYER_READER'
/** The variable that names which model. */
export const MODEL_ENV = 'DAALI_FLYER_MODEL'

/** The model used when a real reader is selected but none is named. */
export const DEFAULT_MODEL_ID = 'claude-sonnet-5-5'

/**
 * Decide, from the environment alone.
 *
 * FAILS TOWARDS THE STAND-IN ONLY WHERE THAT IS FREE AND INTENDED, and
 * towards a refusal everywhere else.
 */
export function readerDecision(env: EnvLike = process.env): ReaderDecision {
  // 1. No real reader selected: the stand-in, as every D1 screen expects.
  if ((env[READER_ENV] ?? '').trim() !== 'claude') {
    return { use: 'stand-in', because: 'NOT_SELECTED' }
  }

  const modelId = (env[MODEL_ENV] ?? '').trim() || DEFAULT_MODEL_ID
  const readiness = readinessFor(modelId, env)
  if (readiness.ready) return { use: 'real', modelId }

  // 2. THE ONLY FALLBACK. A test process says billable calls are forbidden
  //    here; for a test that means "use the free one", not "error" - a suite
  //    must not pass or fail according to which reader `.env` selects.
  if (readiness.reason === 'DISABLED_IN_THIS_PROCESS') {
    return { use: 'stand-in', because: 'CALLS_DISABLED_IN_THIS_PROCESS' }
  }

  // 3. Everything else refuses, visibly.
  return { use: 'refuse', reason: readiness.reason, message: readiness.message }
}

/**
 * Could this environment EVER serve stand-in details while the real reader is
 * selected?
 *
 * The question §12.95 asks, answerable directly. True only when the process
 * has declared that no billable call may happen in it.
 */
export function wouldSilentlyUseStandIn(env: EnvLike = process.env): boolean {
  const decision = readerDecision(env)
  return decision.use === 'stand-in' && decision.because === 'CALLS_DISABLED_IN_THIS_PROCESS'
}
