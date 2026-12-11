import type { Prisma } from '@prisma/client'
import { guestChangesOffFrom, ticketsStepFrom } from '@/domain/draftDetails'
import { ticketSettingsReady } from '@/db/ticketSettings'

/**
 * COMMAND-LAYER WRITE (§12.169 decision 1). Moved here unchanged from
 * src/db/ticketSettings.ts. Called only inside the `attachFlyer`,
 * `updateDraft` and `updateEvent` commands, in their `runCommand` transactions
 * (owner check, idempotency key, command execution record, actor stamp). The
 * reads of the setting stay in src/db/ticketSettings.ts.
 */

/**
 * Mirror the setting, in the same transaction, after any write that can change
 * it. Read back from what was just stored - the draft's document and the
 * capacity that goes with it (the event's, once converted) - through the same
 * reading the editor uses, so the row can never say something the document
 * does not.
 */
export async function syncTicketSetting(tx: Prisma.TransactionClient, draftId: string): Promise<void> {
  if (!(await ticketSettingsReady(tx))) return
  const draft = await tx.daaliEventDraft.findUnique({
    where: { id: draftId },
    select: { details: true, capacity: true, event: { select: { capacity: true } } },
  })
  if (!draft) return
  const t = ticketsStepFrom(draft.details, draft.event ? draft.event.capacity : draft.capacity)
  // T1 (§12.158): the host's "Guests can change or cancel their RSVP".
  const guestChangesAllowed = !guestChangesOffFrom(draft.details)
  await tx.daaliTicketSetting.upsert({
    where: { draftId },
    create: { draftId, ticketsOn: t.on, ticketsFree: t.on && t.free, guestChangesAllowed },
    update: { ticketsOn: t.on, ticketsFree: t.on && t.free, guestChangesAllowed },
  })
}
