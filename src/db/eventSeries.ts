import { prisma } from '@/lib/prisma'
import { repeatFrom } from '@/domain/draftDetails'

/**
 * R1 reads for repeating events. Reads only: every write is a command
 * (events.setRepeat, events.publishSeries).
 */

/**
 * Does this event's draft hold a repeat choice? Decides, in the publish route,
 * whether publishing goes to events.publishSeries or - as for every event
 * before R1 - to publishEvent, unchanged.
 */
export async function eventRepeats(eventId: string): Promise<boolean> {
  const draft = await prisma.daaliEventDraft.findUnique({ where: { eventId }, select: { details: true } })
  return draft ? repeatFrom(draft.details) !== null : false
}

/** How many OTHER dates share this event's series (0 for a single event). */
export async function otherSeriesDates(eventId: string): Promise<number> {
  const e = await prisma.daaliEvent.findUnique({ where: { id: eventId }, select: { seriesId: true } })
  if (!e?.seriesId) return 0
  return (await prisma.daaliEvent.count({ where: { seriesId: e.seriesId } })) - 1
}
