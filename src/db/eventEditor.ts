import { prisma } from '@/lib/prisma'
import type { DraftSection, DraftVipPackage } from '@/domain/draftDetails'
import type { UnfinishedWork } from '@/lib/events/unfinishedWork'

/**
 * Owner-scoped reads for the editor and for "Continue your draft" -
 * M1a slice B (addendum 12.49 ruling 1, 12.52 ruling 2).
 *
 * A NAMED DB HELPER, read-only. Rule (c) of the isolation guard allows Prisma
 * here; every write still happens in a command, and nothing in this file
 * writes.
 *
 * AUTHORIZATION IS IN THE `WHERE` CLAUSE, not in a check afterwards. Both
 * queries below are scoped by the organizer's own id, so a row belonging to
 * somebody else is NOT FOUND rather than forbidden - the editor shows Board 4
 * and learns nothing about what exists (12.52, ruling 2: "Never expose another
 * organizer's draft or event"). The API keeps its established contract, where
 * `updateEvent` answers FORBIDDEN; a page is a different audience.
 *
 * AFTER CONVERSION THE EVENT IS AUTHORITATIVE. The draft row is frozen
 * provenance - A2 never writes it again - so reloading the editor must read the
 * event and its section rows, never the draft's snapshot of them. That is the
 * recovery gap 12.52 ruling 2 closed, and `findEditableEventForOwner` is where
 * it is closed.
 */

export type EditableEvent = {
  id: string
  title: string
  startsAt: Date
  endsAt: Date | null
  timezone: string
  timezoneSource: 'AUTO' | 'MANUAL'
  venueName: string | null
  venueAddress: string | null
  description: string | null
  additionalInfo: string | null
  capacity: number | null
  coverImageUrl: string | null
  coverImageWidth: number | null
  coverImageHeight: number | null
  coverSource: 'FLYER' | 'PHOTO' | null
  /** Carried from the draft at conversion since G-41; null on older events. */
  coverFlyerId: string | null
  fieldOrigins: unknown
  titleFont: 'SERIF' | 'CLEAN' | 'CONDENSED'
  pageTheme: 'NAVY_GOLD' | 'DAALI_BLUE' | 'BLACK_WHITE' | 'CUSTOM'
  pageCustomColor: string | null
  /** R2 (scope 6.2). */
  pageBackgroundColor: string | null
  pageBoxColor: string | null
  pageTextColor: string | null
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED'
  publishedAt: Date | null
  updatedAt: Date
}

export type EditableEventWithSections = {
  event: EditableEvent
  sections: DraftSection[]
  vipPackages: DraftVipPackage[]
}

/** The event behind a converted draft, with its sections, for its owner only. */
export async function findEditableEventForOwner(
  eventId: string,
  userId: string | null | undefined,
): Promise<EditableEventWithSections | null> {
  if (!userId) return null

  const rows = await prisma.$queryRaw<EditableEvent[]>`
    SELECT "id", "title", "startsAt", "endsAt", "timezone", "timezoneSource",
           "venueName", "venueAddress", "description", "additionalInfo", "capacity",
           "coverImageUrl", "coverImageWidth", "coverImageHeight", "coverSource",
           "coverFlyerId", "fieldOrigins",
           "titleFont", "pageTheme", "pageCustomColor",
           "pageBackgroundColor", "pageBoxColor", "pageTextColor", "status", "publishedAt", "updatedAt"
      FROM daali_events
     WHERE "id" = ${eventId} AND "organizerUserId" = ${userId}`

  const event = rows[0]
  if (!event) return null

  const sections = await prisma.$queryRaw<
    { name: string | null; guestCount: number | null; priceCents: number | null; quantity: number | null; sortOrder: number }[]
  >`
    SELECT "name", "guestCount", "priceCents", "quantity", "sortOrder"
      FROM daali_event_sections
     WHERE "eventId" = ${eventId}
     ORDER BY "sortOrder" ASC, "id" ASC`

  const vipPackages = await prisma.daaliEventVipPackage.findMany({
    where: { eventId },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: { name: true, description: true, priceCents: true, quantity: true, sortOrder: true },
  })

  return { event, sections, vipPackages }
}

/**
 * The same event, sections and VIP packages, with NO owner check - for the
 * PUBLIC pages (E1-4), which decide visibility themselves from the status.
 */
export async function findEventWithSectionsForPublicPage(eventId: string): Promise<EditableEventWithSections | null> {
  const owner = await prisma.daaliEvent.findUnique({ where: { id: eventId }, select: { organizerUserId: true } })
  return owner ? findEditableEventForOwner(eventId, owner.organizerUserId) : null
}

type UnfinishedRow = {
  draftId: string
  eventId: string | null
  title: string | null
  touchedAt: Date
  createdAt: Date
}

/**
 * Every piece of unfinished work this organizer can continue: their drafts that
 * have not converted, and their events that have converted but are not
 * published.
 *
 * `touchedAt` is read from whichever row is authoritative - the event once it
 * exists, the draft before that - so the selection rule in
 * `chooseUnfinished` compares like with like.
 *
 * PUBLISHED EVENTS ARE NOT UNFINISHED and are excluded. A draft whose event has
 * been published disappears from this list, which is the intended behaviour:
 * the landing page is for getting back to work, not a dashboard (12.49 ruling 1
 * forbids introducing one).
 */
export async function findUnfinishedForOwner(
  userId: string | null | undefined,
  now: Date,
): Promise<UnfinishedWork[]> {
  if (!userId) return []

  const rows = await prisma.$queryRaw<UnfinishedRow[]>`
    SELECT d."id" AS "draftId",
           d."eventId" AS "eventId",
           COALESCE(e."title", d."title") AS "title",
           CASE WHEN e."id" IS NULL
                THEN COALESCE(d."lastSavedAt", d."updatedAt")
                ELSE e."updatedAt"
           END AS "touchedAt",
           d."createdAt" AS "createdAt"
      FROM daali_event_drafts d
      LEFT JOIN daali_events e ON e."id" = d."eventId"
     WHERE d."ownerUserId" = ${userId}
       AND (d."expiresAt" IS NULL OR d."expiresAt" > ${now})
       AND (
             d."eventId" IS NULL
             OR (e."organizerUserId" = ${userId} AND e."publishedAt" IS NULL)
           )`

  return rows.map((r) => ({
    draftId: r.draftId,
    eventId: r.eventId,
    title: r.title,
    touchedAt: r.touchedAt,
    createdAt: r.createdAt,
  }))
}
