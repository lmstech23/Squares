/**
 * Who may read a flyer today, and what Daali may spend doing it - M1a slice D1
 * (addendum 12.7, the approved plan 7, and the exception in 12.75/12.78).
 *
 * FOUR CHECKS, IN ONE ORDER, AND THE ORDER IS A RULING:
 *
 *   1. the spending ceiling     $5 a day. NO EXEMPTION, EVER
 *   2. the subject's own count  3 not signed in, 20 an organizer (12.7)
 *   3. the network's count      30 a day (12.7)
 *   4. then, and only then, read
 *
 * THE CEILING IS FIRST AND CANNOT BE EXEMPTED. 12.75: "The $5 daily spending
 * ceiling must still apply." A reading is a reading; the development exception
 * is about COUNTING readings, not about paying for them. Putting the ceiling
 * first is how that becomes structural rather than a comment.
 *
 * THE EXCEPTION IS KEYED ON THE ACCOUNT'S ID, NOT ITS EMAIL (12.78). An email
 * is display only and never an identity key - `currentOrganizer.ts` says so in
 * those words - and a Supabase account's address can change while its id
 * cannot. So the setting holds an id.
 *
 * IT CANNOT REACH PRODUCTION. Four independent layers, and this file is the
 * first: `scanExemptUserId` returns null unless NODE_ENV is something other
 * than production AND the setting is present. The env guard refuses to start if
 * the setting is set in production, a test asserts this function's behaviour
 * under production, and the variable is never added to a production
 * environment. Any one of the four is sufficient.
 */

/** 12.7, as restated in the 12.78 checklist item A.7. */
export const LIMIT_ANON_PER_DAY = 3
export const LIMIT_ORGANIZER_PER_DAY = 20
export const LIMIT_IP_PER_DAY = 30

/**
 * The daily development spending ceiling, in millionths of a dollar.
 *
 * $5, APPROVED IN 12.72 AS A DEVELOPMENT CEILING AND NOT THE PRODUCTION
 * POLICY. The name says development because the number means nothing without
 * that qualification, and a constant called DAILY_SPEND_CEILING would read, to
 * whoever finds it next, as a decision about real traffic that nobody made.
 *
 * Integer micros, never a float: a ceiling decided by floating-point
 * accumulation is a ceiling that eventually lets one more call through.
 */
export const DEVELOPMENT_DAILY_CEILING_MICROS = 5_000_000

/**
 * A temporary ceiling Daaliyah has approved, in whole dollars.
 *
 * §12.99 approved $18 "for this evaluation session only", and §12.96 asked for
 * "a simple configuration-based solution using the existing spending
 * safeguards" rather than new machinery. So this is one optional variable on
 * the constant above, and nothing else about spending changes: one combined
 * ledger row across every provider, reserve-before and reconcile-after, the
 * per-provider authorizations, and no test able to spend anything.
 *
 * IT CAN ONLY RAISE A DELIBERATE, WHOLE NUMBER. A value that is not a
 * positive number falls back to the $5 constant rather than being trusted -
 * the failure mode of a typo must be the smaller ceiling, never a larger one
 * or none at all.
 *
 * IT IS MEANT TO BE REMOVED. §12.99: "Restore the $5 daily ceiling afterward."
 * Unset, this reads as $5 again, which is why removing one line is the whole
 * of that restoration.
 */
export const CEILING_ENV = 'DAALI_DAILY_CEILING_USD'

export function dailyCeilingMicros(env: EnvLike = process.env): number {
  const raw = (env[CEILING_ENV] ?? '').trim()
  if (raw === '') return DEVELOPMENT_DAILY_CEILING_MICROS
  const dollars = Number(raw)
  if (!Number.isFinite(dollars) || dollars <= 0) return DEVELOPMENT_DAILY_CEILING_MICROS
  return Math.round(dollars * 1_000_000)
}

export const EXEMPT_USER_ID_ENV = 'DAALI_DEV_SCAN_EXEMPT_USER_ID'

export type EnvLike = Record<string, string | undefined>

export type QuotaSubjectKind = 'ANON_SESSION' | 'ORGANIZER' | 'IP' | 'INSTALLATION'

/**
 * The development exception's account id, or null.
 *
 * NULL IN PRODUCTION WHATEVER THE SETTING SAYS. That is layer 1 of the four,
 * and it is the only one that lives in the code path itself.
 */
export function scanExemptUserId(env: EnvLike = process.env): string | null {
  if (env.NODE_ENV === 'production') return null
  const raw = env[EXEMPT_USER_ID_ENV]
  if (raw === undefined) return null
  const id = raw.trim()
  return id === '' ? null : id
}

/** Is this organizer the designated development test account? */
export function isScanExempt(userId: string | null, env: EnvLike = process.env): boolean {
  if (!userId) return false
  const exempt = scanExemptUserId(env)
  return exempt !== null && exempt === userId
}

/** Per-subject daily allowance. The exception removes the count, not the cost. */
export function dailyLimitFor(kind: 'ANON_SESSION' | 'ORGANIZER' | 'IP'): number {
  if (kind === 'ANON_SESSION') return LIMIT_ANON_PER_DAY
  if (kind === 'ORGANIZER') return LIMIT_ORGANIZER_PER_DAY
  return LIMIT_IP_PER_DAY
}

export type QuotaRefusal =
  /** Daali's own ceiling. Nobody's allowance was touched. */
  | { kind: 'SPEND_CEILING' }
  /** This subject has read enough today. */
  | { kind: 'DAILY_SCANS'; subject: 'ANON_SESSION' | 'ORGANIZER' | 'IP' }

/** What the route needs to know before it spends anything. */
export type QuotaDecision = { allowed: true } | { allowed: false; refusal: QuotaRefusal }

/**
 * Would this reading be allowed? A pure decision over already-counted state.
 *
 * `estimateMicros` is the conservative cost RESERVED before the call, not the
 * cost after it. Reserving before and reconciling after is what stops two
 * uploads arriving in the same instant from both slipping under the ceiling.
 */
export function decide(input: {
  spentMicros: number
  estimateMicros: number
  ceilingMicros?: number
  subject: { kind: 'ANON_SESSION' | 'ORGANIZER'; count: number }
  ip: { count: number }
  exempt: boolean
}): QuotaDecision {
  const ceiling = input.ceilingMicros ?? dailyCeilingMicros()

  // 1. THE CEILING, FIRST, AND NO EXEMPTION.
  if (input.spentMicros + input.estimateMicros > ceiling) {
    return { allowed: false, refusal: { kind: 'SPEND_CEILING' } }
  }

  // The development account skips the counts and nothing else.
  if (input.exempt) return { allowed: true }

  // 2. The subject's own allowance.
  if (input.subject.count > dailyLimitFor(input.subject.kind)) {
    return { allowed: false, refusal: { kind: 'DAILY_SCANS', subject: input.subject.kind } }
  }

  // 3. The network's.
  if (input.ip.count > LIMIT_IP_PER_DAY) {
    return { allowed: false, refusal: { kind: 'DAILY_SCANS', subject: 'IP' } }
  }

  return { allowed: true }
}

/**
 * The UTC date a reading counts against. "Per day" in 12.7 is a UTC day, and
 * A2 already settled it that way for the draft limit.
 */
export function utcWindowDay(now: Date): string {
  return now.toISOString().slice(0, 10)
}
