import { prisma } from '@/lib/prisma'
import type { PublishedEventRow } from '@/lib/events/publishedEvents'

/**
 * The signed-in host's published events, for the Events main page (§12.139).
 * Their own only (`organizerUserId`), published at some point (`publishedAt`),
 * with the address that is active now. READS ONLY.
 */
export async function findPublishedForOwner(userId: string | null | undefined): Promise<PublishedEventRow[]> {
  if (!userId) return []
  const events = await prisma.daaliEvent.findMany({
    where: { organizerUserId: userId, publishedAt: { not: null }, status: { in: ['PUBLISHED', 'CLOSED'] } },
    select: {
      id: true,
      title: true,
      startsAt: true,
      timezone: true,
      coverImageUrl: true,
      publishedAt: true,
      vanityPaths: { where: { status: 'ACTIVE' }, select: { displayPath: true }, take: 1 },
    },
  })
  return events.map((e) => ({
    eventId: e.id,
    title: e.title,
    startsAt: e.startsAt,
    timezone: e.timezone,
    coverImageUrl: e.coverImageUrl,
    publishedAt: e.publishedAt,
    displayPath: e.vanityPaths[0]?.displayPath ?? null,
  }))
}
