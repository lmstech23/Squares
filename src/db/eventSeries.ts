import { prisma } from '@/lib/prisma'

/**
 * R1 reads for repeating events. Reads only: every write is a command
 * (events.setRepeat, events.publishSeries).
 */

/**
 * Does this event's draft hold a repeat or schedule choice? Decides, in the
 * publish route, whether publishing goes to events.publishSeries or - as for
 * every event before R1 - to publishEvent, unchanged.
 *
 * THE KEY DECIDES, NOT ITS VALIDITY (ruling 21): a draft whose `repeat` or
 * `schedule` cannot be read goes to publishSeries, which refuses it with a
 * message. It is never published as a single event.
 */
export async function eventRepeats(eventId: string): Promise<boolean> {
  const draft = await prisma.daaliEventDraft.findUnique({ where: { eventId }, select: { details: true } })
  const d = draft?.details
  return typeof d === 'object' && d !== null && !Array.isArray(d) && ('repeat' in d || 'schedule' in d)
}

/** How many OTHER dates share this event's series (0 for a single event). */
export async function otherSeriesDates(eventId: string): Promise<number> {
  const e = await prisma.daaliEvent.findUnique({ where: { id: eventId }, select: { seriesId: true } })
  if (!e?.seriesId) return 0
  return (await prisma.daaliEvent.count({ where: { seriesId: e.seriesId } })) - 1
}
