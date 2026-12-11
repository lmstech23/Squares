import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

/**
 * THE FIRST VISIT TO A PAGE ADDRESS - a NAMED DB HELPER (§12.169 decision 3).
 *
 * The public event page (`src/app/[vanity]/page.tsx`, vanity-path addendum
 * Rev 4 §6 step 6) records when an ACTIVE address first resolved to a public
 * event. The addendum's rule: set once, "atomically, and never overwritten"
 * (12.28, C-5).
 *
 * WHY A NAMED HELPER AND NOT A COMMAND. The guard's definition of a named db
 * helper is a statement that IS the guarantee. This is ONE statement, and its
 * WHERE clause is the whole rule: it writes only while the timestamp is empty,
 * so
 *   - an existing first-visit timestamp can never be overwritten;
 *   - concurrent first visits cannot disagree - the row lock lets exactly one
 *     of them find the column empty; the others match nothing;
 *   - it touches no other column of the row.
 * There is no actor and no organizer intent to record: it is an observation
 * made while serving a public page, by any visitor.
 *
 * The time is the database's, in UTC, as every other timestamp in this table.
 */

type Db = Prisma.TransactionClient | typeof prisma

/** Record the first visit. True when this call recorded it; false when it was already recorded. */
export async function recordFirstVisit(pathKey: string, db: Db = prisma): Promise<boolean> {
  const n = await db.$executeRaw`
    UPDATE daali_vanity_paths
       SET "firstResolvedAt" = (now() AT TIME ZONE 'UTC')
     WHERE "pathKey" = ${pathKey}
       AND "firstResolvedAt" IS NULL`
  return n === 1
}

/**
 * The page's call: a failure to record the visit NEVER stops the page from
 * rendering. It is logged and the page goes on; the next visit tries again.
 */
export async function recordFirstVisitSafely(
  pathKey: string,
  record: (pathKey: string) => Promise<boolean> = recordFirstVisit,
): Promise<void> {
  try {
    await record(pathKey)
  } catch (err) {
    console.error('[vanity] could not record the first visit', (err as Error).message)
  }
}
