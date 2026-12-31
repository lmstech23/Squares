import { prisma } from '@/lib/prisma'
import type { OwnedRow } from '@/lib/events/myEvents'

/**
 * Everything a signed-in host owns, for My Events and the main page's Recent
 * event (§12.142, §12.143). READS ONLY, and only what is theirs, by the same
 * checks the rest of the editor uses:
 *
 *   drafts   `ownerUserId` is theirs, not yet an event, not expired - the
 *            drafts "Continue your draft" offers (12.52 ruling 2)
 *   events   `organizerUserId` is theirs, any status
 *
 * `touchedAt` follows `findUnfinishedForOwner`: the event once it exists, the
 * draft's last save before that.
 */
export async function findOwnedEvents(userId: string | null | undefined, now: Date): Promise<OwnedRow[]> {
  if (!userId) return []
  const [drafts, events] = await Promise.all([
    prisma.daaliEventDraft.findMany({
      where: { ownerUserId: userId, eventId: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      select: {
        id: true, title: true, startsAt: true, timezone: true, coverImageUrl: true,
        lastSavedAt: true, updatedAt: true, createdAt: true,
      },
    }),
    prisma.daaliEvent.findMany({
      where: { organizerUserId: userId },
      select: {
        id: true, title: true, startsAt: true, timezone: true, coverImageUrl: true, status: true,
        publishedAt: true, updatedAt: true, createdAt: true, slug: true, seriesId: true,
        draft: { select: { id: true, createdAt: true } },
        vanityPaths: { where: { status: 'ACTIVE' }, select: { displayPath: true }, take: 1 },
      },
    }),
  ])
  return [
    ...drafts.map((d) => ({
      draftId: d.id,
      eventId: null,
      title: d.title,
      startsAt: d.startsAt,
      timezone: d.timezone,
      coverImageUrl: d.coverImageUrl,
      status: null,
      publishedAt: null,
      displayPath: null,
      touchedAt: d.lastSavedAt ?? d.updatedAt,
      createdAt: d.createdAt,
    })),
    ...events.map((e) => ({
      draftId: e.draft?.id ?? null,
      eventId: e.id,
      title: e.title,
      startsAt: e.startsAt,
      timezone: e.timezone,
      coverImageUrl: e.coverImageUrl,
      status: e.status,
      publishedAt: e.publishedAt,
      displayPath: e.vanityPaths[0]?.displayPath ?? null,
      // R2: a date of a series has no address of its own; "Manage" opens it.
      dateLink: e.seriesId && e.slug ? `/e/${encodeURIComponent(e.slug)}` : null,
      touchedAt: e.updatedAt,
      createdAt: e.draft?.createdAt ?? e.createdAt,
    })),
  ]
}
