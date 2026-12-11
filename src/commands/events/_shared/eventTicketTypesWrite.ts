import { Prisma } from '@prisma/client'
import { DRAFT_DETAILS_VERSION, withTicketTypes, type DraftTicketType } from '@/domain/draftDetails'
import { ticketTypesTableReady } from '@/db/ticketTypes'

/**
 * COMMAND-LAYER WRITE (§12.169 decision 1). Moved here unchanged from
 * src/db/ticketTypes.ts. Called only inside commands - `convertDraft` (from
 * `updateDraft` and `claimDraft`), `replaceEventSections` and
 * `confirmFlyerReplacement` - in their `runCommand` transactions. The reads
 * (`readEventTicketTypes`) stay in src/db/ticketTypes.ts. The draft-row
 * fallback stays until every database has the ticket-type table.
 */

const dateOf = (s: string | null): Date | null => (s ? new Date(`${s}T00:00:00.000Z`) : null)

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
