/**
 * Which model reads a flyer, what it costs, and who is allowed to call it -
 * M1a slice D2, prepared under §12.89 item b.
 *
 * THE MODEL NAME IS CONFIGURATION, NOT A LITERAL IN THE CALL SITE (§12.89
 * item b). One variable changes which model reads every flyer, and the
 * comparison names the three candidates in one place so the harness and the
 * product cannot disagree about what "Sonnet" means.
 *
 * TWO INDEPENDENT SWITCHES, AND BOTH MUST BE ON:
 *
 *   DAALI_FLYER_READER=claude          which reader runs
 *   DAALI_REAL_API_CALLS_AUTHORIZED=   Daaliyah's authorization, in her words
 *
 * The second exists because the first is a technical setting that a deployment,
 * a copied `.env` or a typo could flip. §12.89 keeps "real API calls" as an
 * authorization she gives, not a routine technical decision, and this is that
 * distinction expressed in code: selecting the reader is not the same act as
 * authorizing money to be spent, so it takes a different variable.
 *
 * EVERY GATE FAILS CLOSED. A missing variable, an unrecognised value, a
 * mistyped model - each gives "the stand-in" or "refused", never "call the
 * API". The failure mode of any mistake here must be that no money was spent.
 *
 * THE $5 CEILING IS NOT HERE AND IS NOT OPTIONAL. It lives in `quota.ts` as
 * check 1 of 4 with no exemption, and nothing in this file can raise it.
 */

/** The environment variable that holds the Anthropic API key. */
export const API_KEY_ENV = 'ANTHROPIC_API_KEY'

/** The variable that selects the model. */
export const MODEL_ENV = 'DAALI_FLYER_MODEL'

/** Daaliyah's authorization for real, billable calls. */
export const LIVE_AUTHORIZED_ENV = 'DAALI_REAL_API_CALLS_AUTHORIZED'

/** Whether the reader asks the model to think first. */
export const THINKING_ENV = 'DAALI_FLYER_READER_THINKING'

/**
 * A process declaring that NO billable reader may run inside it.
 *
 * WHY THIS EXISTS, and it was found the hard way. Once Daaliyah's
 * authorization and the key live in `.env`, any process that loads `.env` has
 * an open gate - and importing a Next route loads `.env` as a side effect. So
 * a route test that set `DAALI_FLYER_READER=claude` to prove the gate SHUT
 * went through it instead and made a real call. The $5 ceiling capped the
 * damage, which is exactly what it is for, but a test suite must cost nothing
 * at all.
 *
 * The test bootstraps set this before any module is evaluated. Next's env
 * loader only sets variables it finds in the files and never clears others, so
 * a value set at bootstrap survives the route's import.
 *
 * IT IS CHECKED FIRST, before the reader selection, the authorization and the
 * key - because it is the one condition that must win over all three.
 */
export const LIVE_DISABLED_ENV = 'DAALI_NO_LIVE_READER'

export type EnvLike = Record<string, string | undefined>

/**
 * A candidate model: its id, and what it bills per million tokens.
 *
 * PRICES ARE HERE BECAUSE THE CEILING IS REAL. The $5 a day is enforced from
 * a ledger in micros (§12.75), so a reading's cost has to be computable from
 * its token counts without a network call and without a lookup table in a
 * script. If a price is wrong the ceiling is wrong, which is why these three
 * rows are the only place any price appears.
 */
export type ModelChoice = {
  /** The name a report prints. */
  name: string
  /** The exact model id sent to the API. */
  id: string
  inPerMTok: number
  outPerMTok: number
}

/** The three models §12.72 names for the comparison. */
export const CANDIDATE_MODELS: readonly ModelChoice[] = [
  { name: 'Haiku 5.5', id: 'claude-haiku-5-5', inPerMTok: 0.1, outPerMTok: 0.5 },
  { name: 'Sonnet 5.5', id: 'claude-sonnet-5-5', inPerMTok: 2, outPerMTok: 10 },
  { name: 'Opus 5.5', id: 'claude-opus-5-5', inPerMTok: 4, outPerMTok: 20 },
] as const

/**
 * The model used until the comparison says otherwise.
 *
 * SONNET, PROVISIONALLY. The comparison exists precisely to settle this, and
 * until it has run, the middle of the three is the honest default: Haiku would
 * be chosen for price before accuracy was measured, and Opus for price nobody
 * has agreed to. Changing it is one variable, which is the point.
 */
export const DEFAULT_MODEL_ID = 'claude-sonnet-5-5'

export function modelFor(env: EnvLike = process.env): ModelChoice {
  const wanted = (env[MODEL_ENV] ?? '').trim()
  if (wanted === '') return byId(DEFAULT_MODEL_ID)
  const known = CANDIDATE_MODELS.find((m) => m.id === wanted || m.name === wanted)
  // AN UNKNOWN MODEL IS NOT PASSED THROUGH. A model whose prices Daali does not
  // know cannot be reconciled against the ceiling, so an unrecognised value
  // falls back to the default rather than billing at a price nobody recorded.
  return known ?? byId(DEFAULT_MODEL_ID)
}

/** True when the configured model name was not one of the three. */
export function modelWasUnrecognised(env: EnvLike = process.env): boolean {
  const wanted = (env[MODEL_ENV] ?? '').trim()
  if (wanted === '') return false
  return !CANDIDATE_MODELS.some((m) => m.id === wanted || m.name === wanted)
}

function byId(id: string): ModelChoice {
  const found = CANDIDATE_MODELS.find((m) => m.id === id)
  if (!found) throw new Error(`no price recorded for model ${id}`)
  return found
}

/**
 * Is a real, billable call authorized?
 *
 * THE VALUE HAS TO BE THE WORD "yes". Not "true", not "1", not any non-empty
 * string: a variable that is accidentally set to something meaningless must not
 * read as authorization. Daaliyah types the word or no calls are made.
 */
export function realCallsAuthorized(env: EnvLike = process.env): boolean {
  return (env[LIVE_AUTHORIZED_ENV] ?? '').trim().toLowerCase() === 'yes'
}

/** Is the key present? Its VALUE is never read, compared or logged. */
export function apiKeyPresent(env: EnvLike = process.env): boolean {
  return (env[API_KEY_ENV] ?? '').trim() !== ''
}

export type LiveReadiness =
  | { ready: true; model: ModelChoice }
  | {
      ready: false
      reason: 'DISABLED_IN_THIS_PROCESS' | 'READER_NOT_SELECTED' | 'NOT_AUTHORIZED' | 'NO_KEY'
      message: string
    }

/**
 * Everything that must be true before one real call is made, in one place.
 *
 * ORDER IS CHEAPEST AND LEAST ALARMING FIRST: not selected, then not
 * authorized, then no key. The last is the only one that mentions a credential
 * at all, and it reports only presence.
 */
export function liveReadiness(env: EnvLike = process.env): LiveReadiness {
  if ((env[LIVE_DISABLED_ENV] ?? '') === '1') {
    return {
      ready: false,
      reason: 'DISABLED_IN_THIS_PROCESS',
      message:
        'No billable reader may run in this process. A test suite must cost nothing, ' +
        `whatever is in .env; ${LIVE_DISABLED_ENV}=1 says so.`,
    }
  }
  if ((env.DAALI_FLYER_READER ?? '') !== 'claude') {
    return {
      ready: false,
      reason: 'READER_NOT_SELECTED',
      message: `The stand-in reader is in use. Set DAALI_FLYER_READER=claude to select the real one.`,
    }
  }
  if (!realCallsAuthorized(env)) {
    return {
      ready: false,
      reason: 'NOT_AUTHORIZED',
      message:
        `Real API calls are not authorized. ${LIVE_AUTHORIZED_ENV}=yes records Daaliyah's ` +
        `authorization; addendum §12.89 keeps that an authorization she gives, not a technical setting.`,
    }
  }
  if (!apiKeyPresent(env)) {
    return {
      ready: false,
      reason: 'NO_KEY',
      message: `No ${API_KEY_ENV} is set. Daali reads only whether it is present, never its value.`,
    }
  }
  return { ready: true, model: modelFor(env) }
}

/**
 * What one reading costs, in micros, given its token counts.
 *
 * MICROS, AND INTEGER MICROS. The ledger column is a bigint and the ceiling is
 * compared exactly; a float would make "is $5.000000001 over the line" depend
 * on rounding. Rounded UP, so a reading can never cost less than it did.
 */
export function costMicros(
  usage: { inputTokens: number; outputTokens: number },
  model: ModelChoice,
): number {
  // tokens / 1e6 * dollars * 1e6 micros === tokens * dollars-per-MTok.
  const exact = usage.inputTokens * model.inPerMTok + usage.outputTokens * model.outPerMTok
  return Math.ceil(Math.max(exact, 0))
}

/**
 * How many tokens a flyer reading is assumed to use before it is made.
 *
 * DELIBERATELY GENEROUS. This is a RESERVATION, not an estimate of the typical
 * case: it is written to the ledger before the call so that two uploads
 * arriving together cannot both slip under the ceiling, and it is corrected
 * downwards the moment the real counts are known. A reservation that is too
 * small is the one that lets the ceiling be exceeded; one that is too large
 * only refuses a reading slightly early, and says so in the approved words.
 *
 * The input figure covers a 1568-square image (the largest the API observes,
 * about 3,300 tokens) plus the instructions and the schema. The output figure
 * covers a long reading with thinking on.
 */
export const RESERVED_INPUT_TOKENS = 4_500
export const RESERVED_OUTPUT_TOKENS = 3_000

/** The reservation for one reading under the configured model, in micros. */
export function reservationMicros(model: ModelChoice): number {
  return costMicros(
    { inputTokens: RESERVED_INPUT_TOKENS, outputTokens: RESERVED_OUTPUT_TOKENS },
    model,
  )
}

export type ThinkingSetting = 'adaptive' | 'off'

/**
 * Whether the reader asks the model to think before answering.
 *
 * ON BY DEFAULT, because the hard part of this task is not seeing the words on
 * the flyer - it is the rules against guessing. A flyer printing two dates, a
 * date with no year, a holiday in the title, a doors time beside an unlabelled
 * one: §12.75 and §12.79 all turn on noticing something and then DECLINING to
 * fill a field. Those are the readings worth paying a little more for.
 *
 * It is one variable, so the comparison can be run both ways if the numbers
 * suggest it is not worth it.
 */
export function thinkingSetting(env: EnvLike = process.env): ThinkingSetting {
  return (env[THINKING_ENV] ?? '').trim().toLowerCase() === 'off' ? 'off' : 'adaptive'
}
