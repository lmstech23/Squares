import type { Prisma } from '@prisma/client'

/**
 * A SERIES ROW, LOCKED, for events.setSeriesPageStyle (R2, scope 5.5, 6.1):
 * `SELECT ... FOR UPDATE`, as `src/db/capacity.ts` locks an event, so two
 * style changes for one series are made one after the other. A read; the
 * command does the writes.
 */
export async function lockSeriesForStyle(
  tx: Prisma.TransactionClient,
  seriesId: string,
): Promise<{ id: string; ownerUserId: string } | null> {
  const rows = await tx.$queryRaw<{ id: string; ownerUserId: string }[]>`
    SELECT "id", "ownerUserId" FROM daali_event_series WHERE "id" = ${seriesId} FOR UPDATE`
  return rows[0] ?? null
}
