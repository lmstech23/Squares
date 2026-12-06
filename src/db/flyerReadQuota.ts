import { createHmac } from 'crypto'
import type { Prisma } from '@prisma/client'
import { draftIpSecret, type EnvLike } from '@/domain/draftToken'
import { utcWindowDay, type QuotaSubjectKind } from '@/domain/flyer/quota'

/**
 * The flyer-reading ledger - M1a slice D1 (addendum 12.7, the approved plan 7).
 *
 * THE STATEMENTS HERE ARE THE GUARANTEE, which is why this file is on the
 * isolation guard's write allowlist beside `anonDraftQuota.ts` for the same
 * reason: the atomicity cannot be expressed as a Prisma delegate call inside a
 * command.
 *
 * NO RAW IDENTIFIER IS STORED OR LOGGED. Every subject is an HMAC under
 * ANON_DRAFT_IP_HASH_SECRET - addresses, session tokens AND user ids alike. A
 * user id in a quota table is a liability nobody needs, and nothing here ever
 * reads one back.
 *
 * A MISSING SECRET IS A FAILURE, NOT A DISABLED LIMIT. `draftIpSecret` throws,
 * the request fails, and nobody gets an unlimited allowance because a
 * deployment forgot a variable.
 */

/** The stored form of any subject. Never reversible, never logged. */
export function hashSubject(kind: QuotaSubjectKind, raw: string, env: EnvLike = process.env): string {
  // The kind is mixed in so the same string under two kinds cannot collide -
  // a user id that happened to equal a session token would otherwise share a row.
  return createHmac('sha256', draftIpSecret(env)).update(`${kind}:${raw}`).digest('hex')
}

export type CountedSubject = { kind: QuotaSubjectKind; hash: string }

/**
 * Count one attempt against each subject and report every count.
 *
 * ONE STATEMENT PER SUBJECT, each an insert-or-increment, so two concurrent
 * uploads cannot both read 2 and both write 3: the second blocks on the row
 * until the first commits, then increments what it finds.
 *
 * COUNTED BEFORE THE READING, ROLLED BACK IF DAALI FAILS. 12.7 says Daali's own
 * failures do not consume the allowance, and 12.75 says a reading the organizer
 * DECLINES still counts. Those two together are why the count is written here,
 * before the reader is called, and rolled back only on Daali's failure: by the
 * time a Yes/No question is asked the reading has already succeeded, so No
 * cannot refund it.
 */
export async function countReadAttempt(
  tx: Prisma.TransactionClient,
  subjects: CountedSubject[],
  now: Date,
): Promise<Record<string, number>> {
  const day = utcWindowDay(now)

  // Bounded housekeeping, so this table needs no cron of its own.
  await tx.$executeRaw`
    DELETE FROM daali_flyer_read_quota WHERE "windowDay" < (${day}::date - 1)`

  const counts: Record<string, number> = {}
  for (const subject of subjects) {
    // ONE CLOCK (12.43 ruling 6): the window and the timestamp both come from
    // the `now` the caller was given, never from the database's now().
    const rows = await tx.$queryRaw<{ count: number }[]>`
      INSERT INTO daali_flyer_read_quota
        ("subjectKind", "subjectHash", "windowDay", "count", "spentMicros", "updatedAt")
      VALUES (${subject.kind}::daali_flyer_quota_subject, ${subject.hash}, ${day}::date, 1, 0, ${now})
      ON CONFLICT ("subjectKind", "subjectHash", "windowDay")
      DO UPDATE SET "count" = daali_flyer_read_quota."count" + 1, "updatedAt" = ${now}
      RETURNING "count"`
    counts[subject.kind] = Number(rows[0]?.count ?? 0)
  }
  return counts
}

/** The single installation row's spend so far today, in micros. */
export async function spentTodayMicros(
  tx: Prisma.TransactionClient,
  installationHash: string,
  now: Date,
): Promise<number> {
  const day = utcWindowDay(now)
  const rows = await tx.$queryRaw<{ spentMicros: bigint }[]>`
    SELECT "spentMicros" FROM daali_flyer_read_quota
     WHERE "subjectKind" = 'INSTALLATION'::daali_flyer_quota_subject
       AND "subjectHash" = ${installationHash}
       AND "windowDay" = ${day}::date`
  return Number(rows[0]?.spentMicros ?? 0)
}

/**
 * Add to today's spend and return the new total.
 *
 * RESERVE BEFORE, RECONCILE AFTER. The caller reserves a conservative estimate
 * before calling a reader and then adjusts by the difference once the real
 * token counts are known. Reserving first is what stops two uploads arriving in
 * the same instant from both slipping under the ceiling; `GREATEST(..., 0)` is
 * what stops a negative reconciliation taking the total below zero, which a
 * CHECK constraint would otherwise refuse outright.
 */
export async function addSpendMicros(
  tx: Prisma.TransactionClient,
  installationHash: string,
  deltaMicros: number,
  now: Date,
): Promise<number> {
  const day = utcWindowDay(now)
  const rows = await tx.$queryRaw<{ spentMicros: bigint }[]>`
    INSERT INTO daali_flyer_read_quota
      ("subjectKind", "subjectHash", "windowDay", "count", "spentMicros", "updatedAt")
    VALUES ('INSTALLATION'::daali_flyer_quota_subject, ${installationHash}, ${day}::date, 0,
            GREATEST(${Math.trunc(deltaMicros)}::bigint, 0), ${now})
    ON CONFLICT ("subjectKind", "subjectHash", "windowDay")
    DO UPDATE SET
      "spentMicros" = GREATEST(
        daali_flyer_read_quota."spentMicros" + ${Math.trunc(deltaMicros)}::bigint, 0),
      "updatedAt" = ${now}
    RETURNING "spentMicros"`
  return Number(rows[0]?.spentMicros ?? 0)
}

/**
 * Undo one counted attempt, for a failure that was Daali's own.
 *
 * 12.7: Daali's failures do not consume the allowance. `GREATEST(count - 1, 0)`
 * rather than a bare decrement, because a count below zero would hand out an
 * unlimited allowance - the one failure this table must not have, and the
 * reason the CHECK constraint exists as well.
 */
export async function rollBackReadAttempt(
  tx: Prisma.TransactionClient,
  subjects: CountedSubject[],
  now: Date,
): Promise<void> {
  const day = utcWindowDay(now)
  for (const subject of subjects) {
    await tx.$executeRaw`
      UPDATE daali_flyer_read_quota
         SET "count" = GREATEST("count" - 1, 0), "updatedAt" = ${now}
       WHERE "subjectKind" = ${subject.kind}::daali_flyer_quota_subject
         AND "subjectHash" = ${subject.hash}
         AND "windowDay" = ${day}::date`
  }
}
