/**
 * May THIS provider be called, right now, in THIS process? - prepared under
 * addendum §12.94.
 *
 * ONE GATE FOR EVERY PROVIDER. Anthropic's gate (§12.89 to §12.92) grew up
 * first and is kept working unchanged; this generalises it so that adding
 * Gemini, OpenAI, Mistral or the hybrid adds a row to the provider table and
 * nothing else. A second gate with its own idea of "authorized" would be a way
 * round the first.
 *
 * THE CHECKS, IN THIS ORDER, AND THE ORDER IS THE POINT:
 *
 *   1. the process forbids billable calls   DAALI_NO_LIVE_READER=1
 *   2. the provider's account is on a tier that is safe for flyers
 *   3. Daaliyah has authorized THIS provider  DAALI_<X>_CALLS_AUTHORIZED=yes
 *   4. a key for it is present                (presence only, never the value)
 *   5. the model id is one whose price Daali knows
 *
 * 1 IS FIRST BECAUSE IT MUST WIN OVER ALL THE OTHERS. A test suite must cost
 * nothing whatever is in `.env` - the hole that let a route test spend real
 * money once already (§12.91 item 2).
 *
 * 2 IS NOT A FORMALITY. Google's unpaid tier trains on what is sent to it and
 * allows human review; a flyer carries a promoter's name, telephone number and
 * address. See `PAID_TIER_REQUIRED`.
 *
 * EVERY GATE FAILS CLOSED. A missing variable, an unrecognised value or a
 * mistyped model gives "refused", never "call the API": the failure mode of
 * any mistake here must be that no money was spent.
 */

import {
  HELD_PROVIDERS,
  PAID_TIER_ENV,
  PAID_TIER_REQUIRED,
  PROVIDER_ENV,
  providersBilledBy,
  modelById,
  type ModelChoice,
  type ProviderId,
} from './providers'

export type EnvLike = Record<string, string | undefined>

/** A process declaring that no billable reader may run inside it. */
export const LIVE_DISABLED_ENV = 'DAALI_NO_LIVE_READER'

export type ProviderReadiness =
  | { ready: true; model: ModelChoice }
  | {
      ready: false
      reason:
        | 'DISABLED_IN_THIS_PROCESS'
        | 'UNKNOWN_MODEL'
        | 'HELD'
        | 'PAID_TIER_REQUIRED'
        | 'NOT_AUTHORIZED'
        | 'NO_KEY'
      message: string
    }

/**
 * Is a billable call to this provider authorized?
 *
 * THE VALUE HAS TO BE THE WORD "yes". Not "true", not "1", not any non-empty
 * string: a variable accidentally set to something meaningless must not read
 * as authorization. Daaliyah types the word, per provider, or no calls happen.
 */
export function providerAuthorized(provider: ProviderId, env: EnvLike = process.env): boolean {
  const name = PROVIDER_ENV[provider].authEnv
  return (env[name] ?? '').trim().toLowerCase() === 'yes'
}

/** Is a key present for this provider? Its VALUE is never read or compared. */
export function providerKeyPresent(provider: ProviderId, env: EnvLike = process.env): boolean {
  return (env[PROVIDER_ENV[provider].keyEnv] ?? '').trim() !== ''
}

/** Does this process forbid every billable call? */
export function callsDisabledHere(env: EnvLike = process.env): boolean {
  return (env[LIVE_DISABLED_ENV] ?? '') === '1'
}

/**
 * Everything that must be true before one real call to `modelId` is made.
 *
 * A HYBRID IS CHECKED AGAINST BOTH PROVIDERS IT BILLS. OCR text plus a chat
 * model is two paid calls to two companies; authorizing one is not authorizing
 * the other.
 */
export function readinessFor(modelId: string, env: EnvLike = process.env): ProviderReadiness {
  if (callsDisabledHere(env)) {
    return {
      ready: false,
      reason: 'DISABLED_IN_THIS_PROCESS',
      message:
        'No billable reader may run in this process. A test suite must cost nothing, ' +
        `whatever is in .env; ${LIVE_DISABLED_ENV}=1 says so.`,
    }
  }

  const model = modelById(modelId)
  if (!model) {
    return {
      ready: false,
      reason: 'UNKNOWN_MODEL',
      message:
        `No price is recorded for "${modelId}", so a reading by it could not be reconciled ` +
        'against the $5 daily ceiling. Add it to src/domain/flyer/providers.ts first.',
    }
  }

  // Every provider this one model really bills, so a hybrid cannot slip past
  // on one authorization.
  for (const provider of providersBilledBy(model)) {
    // A HOLD OUTRANKS AN AUTHORIZATION. §12.96 holds Mistral entirely until
    // its privacy requirements are resolved - synthetic flyers included - and
    // no environment variable lifts that. Checked before the authorization so
    // that setting one cannot appear to work.
    const held = HELD_PROVIDERS[provider]
    if (held) return { ready: false, reason: 'HELD', message: held }

    const paidTierNeeded = PAID_TIER_REQUIRED[provider]
    if (paidTierNeeded) {
      const name = PAID_TIER_ENV[provider]
      const confirmed = name ? (env[name] ?? '').trim().toLowerCase() === 'yes' : false
      if (!confirmed) {
        return { ready: false, reason: 'PAID_TIER_REQUIRED', message: paidTierNeeded }
      }
    }

    if (!providerAuthorized(provider, env)) {
      return {
        ready: false,
        reason: 'NOT_AUTHORIZED',
        message:
          `Paid calls to ${provider} are not authorized. ` +
          `${PROVIDER_ENV[provider].authEnv}=yes records Daaliyah's authorization; ` +
          'addendum §12.94 keeps that an authorization she gives, not a technical setting.',
      }
    }

    if (!providerKeyPresent(provider, env)) {
      return {
        ready: false,
        reason: 'NO_KEY',
        message:
          `No ${PROVIDER_ENV[provider].keyEnv} is set. Daali reads only whether it is ` +
          'present, never its value.',
      }
    }
  }

  return { ready: true, model }
}

/**
 * A one-line account of where each provider stands, for a report.
 *
 * NO VALUE IS EVER INCLUDED - only whether a thing is set. This is what gets
 * printed when somebody asks "what is configured?", so it has to be safe to
 * print.
 */
export function providerStatus(env: EnvLike = process.env): {
  provider: ProviderId
  keyEnv: string
  keyPresent: boolean
  authEnv: string
  authorized: boolean
  paidTierEnv?: string
  paidTierConfirmed?: boolean
}[] {
  return (Object.keys(PROVIDER_ENV) as ProviderId[]).map((provider) => {
    const { keyEnv, authEnv } = PROVIDER_ENV[provider]
    const paidTierEnv = PAID_TIER_ENV[provider]
    return {
      provider,
      keyEnv,
      keyPresent: providerKeyPresent(provider, env),
      authEnv,
      authorized: providerAuthorized(provider, env),
      ...(paidTierEnv
        ? {
            paidTierEnv,
            paidTierConfirmed: (env[paidTierEnv] ?? '').trim().toLowerCase() === 'yes',
          }
        : {}),
    }
  })
}
