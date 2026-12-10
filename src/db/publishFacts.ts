import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { sectionsStepOn, ticketTypeIsComplete, vipPackageIsComplete } from '@/domain/draftDetails'
import type { PublishFacts } from '@/domain/publishReadiness'
import { readEventTicketTypes } from './ticketTypes'
import { readTicketsSetting } from './ticketSettings'

type Db = Prisma.TransactionClient | typeof prisma

/**
 * The Publish checklist's facts for a STORED event (§3.8, §1.5), for the
 * publish command. Null for an event with no draft row (the Phase 0B create
 * path), which the checklist does not cover - the server's half of the rule the Publish step shows.
 * The event's Tickets setting, ticket types and "Sections & VIP" step are kept
 * on its own draft row and its rows (§12.124 T2, §12.127).
 */
export async function storedPublishFacts(eventId: string, db: Db = prisma): Promise<PublishFacts | null> {
  const event = await db.daaliEvent.findUnique({
    where: { id: eventId },
    select: {
      title: true, startsAt: true, capacity: true,
      sections: { select: { guestCount: true, priceCents: true } },
      vipPackages: { select: { name: true, priceCents: true } },
      draft: { select: { id: true, details: true } },
    },
  })
  if (!event) return null
  // AN EVENT WITH NO DRAFT ROW came from the Phase 0B create path, not the
  // editor: it has no Tickets step or Publish checklist, and is left to the
  // checks it always had.
  if (!event.draft) return null
  const details = event.draft?.details ?? null
  const tickets = await readTicketsSetting(event.draft?.id ?? null, details, event.capacity, db)
  const types = await readEventTicketTypes(eventId, details, db)
  // Event section rows cannot be stored incomplete (guest count and price are
  // required columns); a VIP package can.
  const completeVips = event.vipPackages.filter(vipPackageIsComplete).length
  const unfinishedVips = event.vipPackages.length - completeVips
  return {
    title: event.title,
    // An event always has a start instant: a draft converts only once its
    // date AND start time are there.
    hasDate: true,
    hasStartTime: true,
    ticketsOn: tickets.on,
    ticketsFree: tickets.free,
    completeTicketTypes: types.filter(ticketTypeIsComplete).length,
    sectionsOn: sectionsStepOn(details) || event.sections.length > 0 || event.vipPackages.length > 0,
    completeSectionEntries: event.sections.length + completeVips,
    unfinishedSectionEntries: unfinishedVips,
  }
}
