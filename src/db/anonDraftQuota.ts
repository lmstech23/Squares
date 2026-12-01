import { createHmac } from 'crypto'
import type { Prisma } from '@prisma/client'
import { draftIpSecret, DRAFT_IP_SECRET_ENV, type EnvLike } from '@/domain/draftToken'

/**
 * How many drafts one network has started today - M1a slice A2 (addendum
 * 12.42, ruling 5).
 *
 * SEPARATE FROM THE FLYER SCAN LIMITS (12.7). Those are per anonymous session,
 * per signed-in organizer and per IP for READINGS, they cost money, and they
 * belong to the flyer slice. This one bounds row creation by an unauthenticated
 * caller and nothing else.
 *
 * 30 PER IP PER UTC DAY by default. The number is deliberately not lower than
 * 12.7's 30 scans per IP per day: every scan needs a draft, so a tighter draft
 * limit would quietly make an approved limit unreachable. Signed-in organizers
 * are exempt (12.42, ruling 1) - they are identified, and their drafts do not
 * expire.
 *
 * NO RAW ADDRESS IS STORED OR LOGGED. What is stored is an HMAC of the address
 * under ANON_DRAFT_IP_HASH_SECRET. The address itself is never written to the
 * database, never put in an error message and never logged by this module.
 *
 * A MISSING SECRET IS A FAILURE, NOT A DISABLED LIMIT. `ipHashSecret()` throws,
 * the create fails, and nobody gets an unlimited quota because a deployment
 * forgot a variable. The same holds for a misconfigured limit: a value that is
 * not a positive whole number falls back to the default rather than to
 * "unlimited".
 */

export const DEFAULT_ANON_DRAFT_LIMIT = 30
export const LIMIT_ENV = 'ANON_DRAFT_CREATES_PER_IP_PER_DAY'
/** Re-exported: the secret accessors live beside the token they also key. */
export const SECRET_ENV = DRAFT_IP_SECRET_ENV
export type { EnvLike }

export function anonDraftLimit(env: EnvLike = process.env): number {
  const raw = env[LIMIT_ENV]
  if (raw === undefined || raw === '') return DEFAULT_ANON_DRAFT_LIMIT
  // FAILS CLOSED ONTO THE DEFAULT. A typo must never read as "no limit".
  if (!/^[0-9]+$/.test(raw)) return DEFAULT_ANON_DRAFT_LIMIT
  const n = Number(raw)
  return n >= 1 ? n : DEFAULT_ANON_DRAFT_LIMIT
}

/** The stored form of an address. Never reversible, never logged. */
export function hashIp(ip: string, env: EnvLike = process.env): string {
  return createHmac('sha256', draftIpSecret(env)).update(ip).digest('hex')
}

/** The UTC date this request counts against. "Per day" in 12.7 is a UTC day. */
export function utcWindowDay(now: Date): string {
  return now.toISOString().slice(0, 10)
}

/**
 * Count this attempt and say whether it is allowed. ONE STATEMENT.
 *
 * The insert-or-increment is a single `ON CONFLICT ... DO UPDATE ... RETURNING`,
 * so two concurrent requests cannot both read 29 and both write 30: the second
 * blocks on the row until the first commits, then increments what it finds.
 *
 * ROLLED BACK WITH THE CALLER. This runs inside the create transaction, so a
 * create that fails for any other reason does not consume anybody's allowance -
 * and a REFUSED attempt rolls its own increment back, which does not weaken the
 * limit: the committed count is already at the ceiling, so every later attempt
 * is refused by the same comparison.
 */
export async function countAnonDraftCreate(
  tx: Prisma.TransactionClient,
  ipHash: string,
  now: Date,
  limit: number,
): Promise<{ allowed: boolean; count: number; limit: number }> {
  const day = utcWindowDay(now)

  // Bounded housekeeping, so this table needs no cron of its own: A2's cleanup
  // route is scoped to expired draft rows only (12.42, ruling 7).
  await tx.$executeRaw`
    DELETE FROM daali_anon_draft_quota WHERE "windowDay" < (${day}::date - 1)`

  // ONE CLOCK (12.43, ruling 6). The window and the timestamp both come from
  // the `now` the command was given, never from the database's `now()`: two
  // clocks deciding one expiry is how a row lands in yesterday's window while
  // claiming today's timestamp.
  const rows = await tx.$queryRaw<{ count: number }[]>`
    INSERT INTO daali_anon_draft_quota ("ipHash", "windowDay", "count", "updatedAt")
    VALUES (${ipHash}, ${day}::date, 1, ${now})
    ON CONFLICT ("ipHash", "windowDay")
    DO UPDATE SET "count" = daali_anon_draft_quota."count" + 1, "updatedAt" = ${now}
    RETURNING "count"`

  const count = Number(rows[0]?.count ?? 0)
  return { allowed: count <= limit, count, limit }
}
