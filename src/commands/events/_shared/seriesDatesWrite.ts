import { Prisma, type DaaliEventDraftSource } from '@prisma/client'
import { candidateSlug } from '@/domain/slug'
import { DRAFT_DETAILS_VERSION, validateDraftDetails, type DraftDetails } from '@/domain/draftDetails'

/**
 * A SERIES' FURTHER DATES, WRITTEN FROM ONE DATE'S OWN ROWS (R1 bulk path,
 * scope section 3; shared since R4). Used by events.publishSeries (from the
 * host's own event), and by events.addSeriesDates and events.restoreSeriesDate
 * (from the series' first date), so every date of a series is made the same
 * way, in a fixed number of statements whatever the number of dates.
 */

/** What a further date copies from the source date (the columns read by name, scope section 3). */
export const COPY_SELECT = {
  title: true, description: true, timezone: true, timezoneSource: true, venueName: true, venueAddress: true, capacity: true,
  coverImageUrl: true, coverImageWidth: true, coverImageHeight: true, coverSource: true, fieldOrigins: true,
  additionalInfo: true, titleFont: true, pageTheme: true, pageCustomColor: true,
  pageBackgroundColor: true, pageBoxColor: true, pageTextColor: true,
} as const

export const asDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)

/** A further date's details document: the source's, without the repeat or schedule, and with early bird off (section 2.4). */
export function detailsForCopy(details: unknown): DraftDetails | null {
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, details)
  if (!checked.ok || !checked.details) return null
  const next: DraftDetails = { ...checked.details }
  delete next.repeat
  delete next.schedule
  if (next.ticketTypes) {
    next.ticketTypes = next.ticketTypes.map((t) => ({ ...t, earlyBird: false, earlyBirdPriceCents: null, earlyBirdEndsOn: null }))
  }
  return next
}

/**
 * `n` slugs no event holds yet, checked in ONE read per round: taken or
 * repeated candidates are drawn again, up to 8 rounds. Null when that is not
 * enough; the caller rolls back. The unique index stays the backstop.
 */
export async function freeSlugs(tx: Prisma.TransactionClient, title: string, n: number): Promise<string[] | null> {
  const chosen = new Set<string>()
  for (let round = 0; round < 8 && chosen.size < n; round++) {
    const candidates = new Set<string>()
    while (candidates.size < n - chosen.size) {
      const s = candidateSlug(title)
      if (!chosen.has(s)) candidates.add(s)
    }
    const taken = new Set((await tx.daaliEvent.findMany({ where: { slug: { in: [...candidates] } }, select: { slug: true } })).map((e) => e.slug))
    for (const s of candidates) if (!taken.has(s)) chosen.add(s)
  }
  return chosen.size < n ? null : [...chosen]
}

export type NewSeriesDate = {
  row: { seriesRuleId: string; slotDate: string; slotStartTime: string; startsAt: Date | null; endsAt: Date | null }
  eventId: string
  draftId: string
  slug: string
}

/** The further dates, copied from `srcEventId` and its draft row. Writes nothing when `made` is empty. */
export async function writeCopiedDates(
  tx: Prisma.TransactionClient,
  opts: {
    srcEventId: string
    srcDraft: { id: string; source: DaaliEventDraftSource; details: unknown }
    ownerUserId: string
    seriesId: string
    publishedAt: Date
    made: NewSeriesDate[]
  },
): Promise<void> {
  const { ownerUserId, publishedAt, made } = opts
  if (!made.length) return
  const src = await tx.daaliEvent.findUniqueOrThrow({ where: { id: opts.srcEventId }, select: COPY_SELECT })
  const [sections, vips, ticketTypes, ticketSetting, pageLook] = await Promise.all([
    tx.daaliEventSection.findMany({ where: { eventId: opts.srcEventId }, orderBy: { sortOrder: 'asc' } }),
    tx.daaliEventVipPackage.findMany({ where: { eventId: opts.srcEventId }, orderBy: { sortOrder: 'asc' } }),
    tx.daaliEventTicketType.findMany({ where: { eventId: opts.srcEventId }, orderBy: { sortOrder: 'asc' } }),
    tx.daaliTicketSetting.findUnique({ where: { draftId: opts.srcDraft.id } }),
    tx.daaliPageLookChoice.findUnique({ where: { draftId: opts.srcDraft.id } }),
  ])
  const copyDetails = detailsForCopy(opts.srcDraft.details)

    if (made.length) {
      await tx.daaliEvent.createMany({
        data: made.map(({ row, eventId, slug }) => ({
          id: eventId,
          organizerUserId: ownerUserId,
          title: src.title,
          slug,
          description: src.description,
          startsAt: row.startsAt!,
          endsAt: row.endsAt,
          timezone: src.timezone,
          timezoneSource: src.timezoneSource,
          venueName: src.venueName,
          venueAddress: src.venueAddress,
          capacity: src.capacity,
          status: 'PUBLISHED',
          publishedAt,
          // The same flyer, by its one permanent address (/f/<id>): public
          // once the first date is published, and still after it is
          // cancelled. No copy, no new address; coverFlyerId stays on the
          // first date, where the address belongs.
          coverImageUrl: src.coverImageUrl,
          coverImageWidth: src.coverImageWidth,
          coverImageHeight: src.coverImageHeight,
          coverSource: src.coverSource,
          ...(src.fieldOrigins !== null ? { fieldOrigins: src.fieldOrigins as Prisma.InputJsonValue } : {}),
          additionalInfo: src.additionalInfo,
          titleFont: src.titleFont,
          pageTheme: src.pageTheme,
          pageCustomColor: src.pageCustomColor,
          pageBackgroundColor: src.pageBackgroundColor,
          pageBoxColor: src.pageBoxColor,
          pageTextColor: src.pageTextColor,
          seriesId: opts.seriesId,
          seriesRuleId: row.seriesRuleId,
          slotDate: asDate(row.slotDate),
          slotStartTime: row.slotStartTime,
        })),
      })
      if (sections.length) {
        await tx.daaliEventSection.createMany({
          data: made.flatMap(({ eventId }) => sections.map((s) => ({ eventId, name: s.name, guestCount: s.guestCount, priceCents: s.priceCents, quantity: s.quantity, sortOrder: s.sortOrder }))),
        })
      }
      if (vips.length) {
        await tx.daaliEventVipPackage.createMany({
          data: made.flatMap(({ eventId }) => vips.map((v) => ({ eventId, name: v.name, description: v.description, priceCents: v.priceCents, quantity: v.quantity, sortOrder: v.sortOrder }))),
        })
      }
      if (ticketTypes.length) {
        // §2.4: the early bird end date does not carry over, so early bird is off.
        await tx.daaliEventTicketType.createMany({
          data: made.flatMap(({ eventId }) => ticketTypes.map((t) => ({
            eventId, name: t.name, priceCents: t.priceCents, quantity: t.quantity, sortOrder: t.sortOrder,
            earlyBird: false, earlyBirdPriceCents: null, earlyBirdEndsOn: null,
          }))),
        })
      }
      // Each date keeps its settings where every page and route reads them:
      // on its own converted draft row.
      await tx.daaliEventDraft.createMany({
        data: made.map(({ eventId, draftId }) => ({
          id: draftId,
          source: opts.srcDraft.source,
          ownerUserId,
          claimedAt: publishedAt,
          eventId,
          convertedAt: publishedAt,
          title: src.title,
          details: copyDetails === null ? Prisma.DbNull : (copyDetails as Prisma.InputJsonValue),
          detailsVersion: DRAFT_DETAILS_VERSION,
        })),
      })
      if (ticketSetting) {
        await tx.daaliTicketSetting.createMany({
          data: made.map(({ draftId }) => ({ draftId, ticketsOn: ticketSetting.ticketsOn, ticketsFree: ticketSetting.ticketsFree, guestChangesAllowed: ticketSetting.guestChangesAllowed })),
        })
      }
      if (pageLook) {
        await tx.daaliPageLookChoice.createMany({ data: made.map(({ draftId }) => ({ draftId, look: pageLook.look })) })
      }
    }
}
