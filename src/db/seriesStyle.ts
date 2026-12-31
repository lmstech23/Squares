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

/** An event's status and page style, read under its row lock. */
export type LockedEventStyle = {
  id: string
  status: string
  seriesId: string | null
  titleFont: string | null
  pageTheme: string | null
  pageCustomColor: string | null
  pageBackgroundColor: string | null
  pageBoxColor: string | null
  pageTextColor: string | null
}

/**
 * AN EVENT ROW, LOCKED, with what the readable-colours rule reads (R2, scope
 * 5.3; §12.256): `SELECT ... FOR UPDATE`, so a style save and a publish of the
 * same event are made one after the other and each checks what the other left.
 */
export async function lockEventStyle(
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<LockedEventStyle | null> {
  const rows = await tx.$queryRaw<LockedEventStyle[]>`
    SELECT "id", "status"::text AS "status", "seriesId", "titleFont"::text AS "titleFont", "pageTheme"::text AS "pageTheme", "pageCustomColor",
           "pageBackgroundColor", "pageBoxColor", "pageTextColor"
      FROM daali_events WHERE "id" = ${eventId} FOR UPDATE`
  return rows[0] ?? null
}
