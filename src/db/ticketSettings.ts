import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { guestChangesOffFrom, ticketsStepFrom } from '@/domain/draftDetails'

/**
 * THE TICKETS ON/OFF SETTING, IN A TYPED HOME OF ITS OWN - §12.129.
 *
 * Daaliyah asked for "a proper column for the Tickets on/off setting". Until
 * now it lived only as two flags inside the draft's `details` document
 * (§12.124 T2). Migration `20261211000000_daali_m1a_tickets_setting` creates
 * `daali_ticket_settings`: one row per draft (a converted event keeps its draft
 * row), with typed `ticketsOn` and `ticketsFree` columns.
 *
 * BEFORE THE MIGRATION NOTHING CHANGES. The table is looked for (and the answer
 * cached once it is there, as for page looks); until it exists, reads come from
 * the details document exactly as before and the mirror write is skipped.
 *
 * AFTER IT, every write of the setting writes the row in the same transaction
 * (`syncTicketSetting`), and reads prefer the row. A draft saved before the
 * migration has no row and is read from its document until its next save -
 * no existing row is rewritten by the migration.
 */

type Db = Prisma.TransactionClient | typeof prisma

export type TicketsSetting = { on: boolean; free: boolean }

let ready = false

export async function ticketSettingsReady(db: Db = prisma): Promise<boolean> {
  if (ready) return true
  const rows = await db.$queryRaw<{ present: boolean }[]>`
    SELECT to_regclass('public.daali_ticket_settings') IS NOT NULL AS "present"`
  ready = rows[0]?.present === true
  return ready
}

/** Test seam: forget the cached answer. */
export function resetTicketSettingsReadiness(): void {
  ready = false
}

/**
 * The setting for a draft (or its converted event): the stored row when there
 * is one, else the details document as before (including the pre-T2 reading of
 * a capacity as a free RSVP).
 */
export async function readTicketsSetting(
  draftId: string | null,
  details: unknown,
  capacity: number | null,
  db: Db = prisma,
): Promise<TicketsSetting> {
  if (draftId && (await ticketSettingsReady(db))) {
    const row = await db.daaliTicketSetting.findUnique({ where: { draftId } })
    if (row) return { on: row.ticketsOn, free: row.ticketsOn && row.ticketsFree }
  }
  return ticketsStepFrom(details, capacity)
}

/**
 * "GUESTS CAN CHANGE OR CANCEL THEIR RSVP" (§12.158, §12.159; T1), for a draft
 * or its converted event: the typed column when the row exists, else the
 * details document, else ON - today's behaviour for an event saved before T1.
 */
export async function readGuestChangesAllowed(
  draftId: string | null,
  details: unknown,
  db: Db = prisma,
): Promise<boolean> {
  if (draftId) {
    const row = await db.daaliTicketSetting.findUnique({ where: { draftId }, select: { guestChangesAllowed: true } })
    if (row) return row.guestChangesAllowed
  }
  return !guestChangesOffFrom(details)
}

/** The same answer for an event, from its own draft row. Usable inside a transaction. */
export async function guestChangesAllowedForEvent(eventId: string, db: Db = prisma): Promise<boolean> {
  const draft = await db.daaliEventDraft.findUnique({ where: { eventId }, select: { id: true, details: true } })
  return readGuestChangesAllowed(draft?.id ?? null, draft?.details ?? null, db)
}
