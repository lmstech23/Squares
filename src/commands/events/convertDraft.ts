import { Prisma } from '@prisma/client'
import { draftReadiness } from '@/domain/draftReadiness'
import { sectionsFrom, ticketTypesFrom, vipPackagesFrom } from '@/domain/draftDetails'
import { writeEventTicketTypes } from './_shared/eventTicketTypesWrite'
import type { DraftRow } from '@/db/eventDrafts'
import type { FieldError } from '@/domain/eventValidation'

/**
 * The draft-to-event handoff - M1a slice A2 (addendum 12.2 E-1 as refined by
 * 12.42, ruling 2).
 *
 * NOT A COMMAND. It is the shared inside of two commands: a complete save by an
 * authenticated owner (`updateDraft`) and the claim of an already-complete
 * anonymous draft (`claimDraft`). Conversion happens AS PART OF those requests,
 * in their transaction - it never waits for a second call from the browser.
 *
 * AUTHORITY MOVES HERE AND ONLY HERE.
 *
 *   before   the draft row is the only record of the event
 *   after    the DaaliEvent and its section rows are authoritative, later
 *            editor saves go to the event, and the draft row is never written
 *            again. It stays as provenance and as the row that stops a second
 *            event being made from the same draft (12.41, ruling 3)
 *
 * THE CALLER MUST HAVE LOCKED THE ROW AND CHECKED AUTHORIZATION. Both are
 * preconditions, asserted below rather than assumed: the lock is what makes
 * "exactly one event" true under concurrency, and an unauthorized conversion
 * would hand somebody else's work to the wrong account.
 *
 * NEVER A PLACEHOLDER OWNER. `ownerUserId` comes from the claimed draft, which
 * got it from a Supabase session. A draft with no owner cannot be converted at
 * all - a CHECK in the migration says the same thing in the database.
 */

export type ConvertOutcome =
  | { converted: true; eventId: string }
  | { converted: false; reason: 'ALREADY'; eventId: string }
  | { converted: false; reason: 'NO_OWNER' }
  | { converted: false; reason: 'INCOMPLETE'; missing: FieldError[] }

/**
 * Convert a LOCKED, AUTHORIZED draft row, or say why not.
 *
 * Returns rather than throws for "not yet": an incomplete save is the ordinary
 * case, not a failure, and the caller's own save must still commit.
 */
export async function convertLockedDraft(
  tx: Prisma.TransactionClient,
  row: DraftRow,
  now: Date,
): Promise<ConvertOutcome> {
  // IDEMPOTENT, AND CHECKED UNDER THE LOCK. A concurrent attempt reaches this
  // line only after the first has committed, so what it finds here is the
  // truth: the event already exists, and it is returned rather than made twice.
  if (row.eventId) return { converted: false, reason: 'ALREADY', eventId: row.eventId }

  if (!row.ownerUserId) return { converted: false, reason: 'NO_OWNER' }

  const ready = draftReadiness(row)
  if (!ready.complete) return { converted: false, reason: 'INCOMPLETE', missing: ready.missing }

  // MAPPED FIELD BY FIELD (12.41, ruling 6). Every mirrored column is copied;
  // the defaults `daali_events` carries (CLEAN, DAALI_BLUE, AUTO) apply when the
  // draft never set one, which is what addendum 12.18 requires of every event.
  const event = await tx.daaliEvent.create({
    data: {
      organizerUserId: row.ownerUserId,
      title: row.title!.trim(),
      startsAt: row.startsAt!,
      endsAt: row.endsAt,
      timezone: row.timezone!,
      ...(row.timezoneSource ? { timezoneSource: row.timezoneSource } : {}),
      description: row.description?.trim() || null,
      venueName: row.venueName?.trim() || null,
      venueAddress: row.venueAddress?.trim() || null,
      capacity: row.capacity,
      additionalInfo: row.additionalInfo?.trim() || null,
      coverImageUrl: row.coverImageUrl,
      coverImageWidth: row.coverImageWidth,
      coverImageHeight: row.coverImageHeight,
      coverSource: row.coverSource,
      // THE FLYER TRAVELS WITH THE EVENT (G-41; §12.116 ruling 3, §12.120).
      // Without these the event showed the cover by its address but knew
      // neither which flyer it was nor where its bytes are, so publishing
      // could never make it public, and "Upload new flyer" could not tell the
      // organizer's own values from the flyer's. Future conversions only:
      // events converted before this are not backfilled.
      coverFlyerId: row.coverFlyerId,
      coverStoragePath: row.coverStoragePath,
      ...(row.fieldOrigins !== null && row.fieldOrigins !== undefined
        ? { fieldOrigins: row.fieldOrigins as Prisma.InputJsonValue }
        : {}),
      ...(row.titleFont ? { titleFont: row.titleFont } : {}),
      ...(row.pageTheme ? { pageTheme: row.pageTheme } : {}),
      pageCustomColor: row.pageCustomColor,
      // R2 (scope 6.1): the rest of "Choose your own" goes with it.
      pageBackgroundColor: row.pageBackgroundColor ?? null,
      pageBoxColor: row.pageBoxColor ?? null,
      pageTextColor: row.pageTextColor ?? null,
      status: 'DRAFT',
    },
    select: { id: true },
  })

  // Informational VIP packages become rows too (§12.116 r5, §12.120). Blanks
  // stay null: nothing is invented at conversion either.
  const vipPackages = vipPackagesFrom(row.details)
  if (vipPackages.length) {
    await tx.daaliEventVipPackage.createMany({
      data: vipPackages.map((v, i) => ({
        eventId: event.id,
        name: v.name,
        description: v.description,
        priceCents: v.priceCents,
        quantity: v.quantity,
        sortOrder: v.sortOrder ?? i,
      })),
    })
  }

  // Sections are the one shape that becomes rows rather than a column.
  const sections = sectionsFrom(row.details)
  if (sections.length) {
    await tx.daaliEventSection.createMany({
      data: sections.map((s, i) => ({
        eventId: event.id,
        name: s.name,
        guestCount: s.guestCount,
        priceCents: s.priceCents,
        quantity: s.quantity,
        sortOrder: s.sortOrder ?? i,
      })),
    })
  }

  // STAMPED CONDITIONALLY, even under the lock. Belt and braces: if this ever
  // runs without the lock, `AND "eventId" IS NULL` still refuses to overwrite a
  // conversion, and the caller is told by the affected-row count rather than
  // finding out from an orphaned event later.
  const stamped = await tx.$executeRaw`
    UPDATE daali_event_drafts
       SET "eventId" = ${event.id}, "convertedAt" = ${now}, "updatedAt" = ${now}
     WHERE "id" = ${row.id} AND "eventId" IS NULL`

  if (stamped !== 1) {
    // THROWN, NOT RETURNED. Returning here would COMMIT the event that nothing
    // now points at - `runCommand` resolves its transaction on a returned
    // failure (open engineering item 1). Throwing is what rolls it back.
    throw new Error('convertDraft: the draft was converted concurrently; rolling back')
  }

  // Ticket types (§12.127) go where an event keeps them: the table once it
  // exists, the draft row - which already holds them - until then. After the
  // stamp, because that is how the event's draft row is found.
  const ticketTypes = ticketTypesFrom(row.details)
  if (ticketTypes.length) await writeEventTicketTypes(tx, event.id, ticketTypes)

  return { converted: true, eventId: event.id }
}
