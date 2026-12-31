import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

/**
 * THE ADDRESS OF A SERIES (R2, §12.250; SCHEDULING-R2-SCOPE.md 2.2): the
 * address the host chose belongs to the series and opens the series page.
 * Reads only.
 */
export async function seriesAddressOf(
  seriesId: string | null | undefined,
  db: Pick<Prisma.TransactionClient, 'daaliVanityPath'> = prisma,
): Promise<{ displayPath: string; pathKey: string } | null> {
  if (!seriesId) return null
  return db.daaliVanityPath.findFirst({
    where: { daaliEventSeriesId: seriesId, status: 'ACTIVE' },
    select: { displayPath: true, pathKey: true },
  })
}

/**
 * WHERE /e/<slug> REDIRECTS (Rev 4 §6, T9; R2 scope 2.4): a single event with
 * an ACTIVE address answers 307 to it, as before. A DATE OF A SERIES never
 * redirects - the address opens the series page - so its own page renders.
 * Null: render the page here.
 */
export async function eventLinkRedirect(event: { id: string; seriesId: string | null }): Promise<string | null> {
  if (event.seriesId) return null
  const active = await prisma.daaliVanityPath.findFirst({
    where: { daaliEventId: event.id, status: 'ACTIVE' },
    select: { displayPath: true },
  })
  return active?.displayPath ?? null
}

/** A RETIRED address's current spelling: its event's, or (R2) its series'. */
export async function currentAddressOf(row: { daaliEventId: string | null; daaliEventSeriesId: string | null }): Promise<string | null> {
  if (row.daaliEventId) {
    return (await prisma.daaliVanityPath.findFirst({ where: { daaliEventId: row.daaliEventId, status: 'ACTIVE' }, select: { displayPath: true } }))?.displayPath ?? null
  }
  if (row.daaliEventSeriesId) return (await seriesAddressOf(row.daaliEventSeriesId))?.displayPath ?? null
  return null
}

/**
 * The host's event, LOCKED for a series publish (`SELECT ... FOR UPDATE`, as
 * `src/db/capacity.ts`). Two publishes of one event are made one after the
 * other; the second sees the first's series. Before R2 the first date's
 * address did this, and the address now belongs to the series.
 */
export async function lockEventForSeriesPublish(
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<{ id: string; seriesId: string | null } | null> {
  const rows = await tx.$queryRaw<{ id: string; seriesId: string | null }[]>`
    SELECT "id", "seriesId" FROM daali_events WHERE "id" = ${eventId} FOR UPDATE`
  return rows[0] ?? null
}
