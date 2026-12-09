import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import {
  DRAFT_DETAILS_VERSION, ticketTypesFrom, withTicketTypes, type DraftTicketType,
} from '@/domain/draftDetails'

/**
 * WHERE A CONVERTED EVENT'S TICKET TYPES LIVE - M1a, §12.127 item 1.
 *
 * Ticket types have their own table, `daali_event_ticket_types`, created by
 * migration `20261209000000_daali_m1a_ticket_types`. That migration is applied
 * to a persistent database only on Daaliyah's approval, and until then the app
 * must keep working without it ("do not ship code that breaks existing drafts
 * or events while the migration is pending").
 *
 * So there are two homes, chosen by whether the table EXISTS:
 *
 *   table present  the table is authoritative. A save writes it and clears
 *                  the copy on the event's own draft row.
 *   table absent   the event's own draft row's `details.ticketTypes` holds
 *                  them - the same row that already carries the Tickets
 *                  on/off flags (§12.124 T2).
 *
 * A READ prefers the table and falls back to the draft row when the table has
 * nothing for the event, so ticket types saved before the migration are still
 * there afterwards and move into the table on the next save. A DRAFT (not yet
 * an event) always keeps them in its details, as it keeps sections.
 *
 * The existence check is cached once it is true: a table is never dropped
 * back out from under a running process.
 */

type Db = Prisma.TransactionClient | typeof prisma

let ready = false

export async function ticketTypesTableReady(db: Db = prisma): Promise<boolean> {
  if (ready) return true
  const rows = await db.$queryRaw<{ present: boolean }[]>`
    SELECT to_regclass('public.daali_event_ticket_types') IS NOT NULL AS "present"`
  ready = rows[0]?.present === true
  return ready
}

/** Test seam: forget the cached answer. */
export function resetTicketTypesReadiness(): void {
  ready = false
}

const ymd = (d: Date | null): string | null => (d ? d.toISOString().slice(0, 10) : null)
const dateOf = (s: string | null): Date | null => (s ? new Date(`${s}T00:00:00.000Z`) : null)

/** An event's ticket types, from wherever they are kept. */
export async function readEventTicketTypes(
  eventId: string,
  draftDetails: unknown,
  db: Db = prisma,
): Promise<DraftTicketType[]> {
  if (await ticketTypesTableReady(db)) {
    const rows = await db.daaliEventTicketType.findMany({
      where: { eventId },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    })
    if (rows.length) {
      return rows.map((r) => ({
        name: r.name,
        priceCents: r.priceCents,
        earlyBird: r.earlyBird,
        earlyBirdPriceCents: r.earlyBirdPriceCents,
        earlyBirdEndsOn: ymd(r.earlyBirdEndsOn),
        quantity: r.quantity,
        sortOrder: r.sortOrder,
      }))
    }
  }
  return ticketTypesFrom(draftDetails)
}

/**
 * Replace an event's ticket types inside the caller's transaction. Validated
 * by the caller (`validateDraftDetails`).
 */
export async function writeEventTicketTypes(
  tx: Prisma.TransactionClient,
  eventId: string,
  types: DraftTicketType[],
): Promise<void> {
  const draft = await tx.daaliEventDraft.findUnique({ where: { eventId }, select: { id: true, details: true } })
  const tableReady = await ticketTypesTableReady(tx)

  if (tableReady) {
    await tx.daaliEventTicketType.deleteMany({ where: { eventId } })
    if (types.length) {
      await tx.daaliEventTicketType.createMany({
        data: types.map((t, i) => ({
          eventId,
          name: t.name,
          priceCents: t.priceCents,
          earlyBird: t.earlyBird,
          earlyBirdPriceCents: t.earlyBird ? t.earlyBirdPriceCents : null,
          earlyBirdEndsOn: t.earlyBird ? dateOf(t.earlyBirdEndsOn) : null,
          quantity: t.quantity,
          sortOrder: t.sortOrder ?? i,
        })),
      })
    }
  }

  // The draft row's copy: the home while the table is absent, and cleared
  // once the table holds them so there is only ever one answer.
  if (draft) {
    const details = withTicketTypes(draft.details, tableReady ? [] : types)
    await tx.daaliEventDraft.update({
      where: { id: draft.id },
      data: {
        details: details === null ? Prisma.DbNull : (details as Prisma.InputJsonValue),
        detailsVersion: DRAFT_DETAILS_VERSION,
      },
    })
  }
}
