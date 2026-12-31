import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

/**
 * Reads and locks on `daali_event_drafts` - M1a slice A2.
 *
 * A NAMED DB HELPER, which is what rule (c) of the isolation guard allows to
 * touch Prisma outside the command layer. Every write still happens in a
 * command.
 *
 * TWO RULES LIVE HERE, AND THEY LIVE HERE ONLY ONCE EACH:
 *
 *   1. EXPIRY ON EVERY READ AND WRITE (12.42, ruling 3). An expired anonymous
 *      draft is gone the moment it expires, whether or not cleanup has run. The
 *      filter is `"expiresAt" IS NULL OR "expiresAt" > now()`: a CLAIMED draft
 *      has NULL there and must stay reachable, so a bare `> now()` would hide
 *      every signed-in draft - NULL comparisons are NULL, not true.
 *
 *   2. AUTHORIZATION IS THE OWNER OR THE TOKEN HASH, never the draft id. The id
 *      appears in a URL; the token never does.
 */

export type DraftRow = {
  id: string
  source: 'FLYER' | 'DESCRIBED' | 'MANUAL'
  ownerUserId: string | null
  anonTokenHash: string | null
  claimedAt: Date | null
  eventId: string | null
  convertedAt: Date | null
  expiresAt: Date | null
  lastSavedAt: Date | null
  title: string | null
  startsAt: Date | null
  endsAt: Date | null
  timezone: string | null
  timezoneSource: 'AUTO' | 'MANUAL' | null
  venueName: string | null
  venueAddress: string | null
  description: string | null
  capacity: number | null
  additionalInfo: string | null
  coverImageUrl: string | null
  coverImageWidth: number | null
  coverImageHeight: number | null
  coverSource: 'FLYER' | 'PHOTO' | null
  /** M1a slice D1. `SELECT *` already returns these; the type must know them. */
  coverFlyerId: string | null
  coverStoragePath: string | null
  fieldOrigins: Prisma.JsonValue | null
  titleFont: 'SERIF' | 'CLEAN' | 'CONDENSED' | null
  pageTheme: 'NAVY_GOLD' | 'DAALI_BLUE' | 'BLACK_WHITE' | 'CUSTOM' | null
  pageCustomColor: string | null
  /** R2 (scope 6.2). `SELECT *` returns these. */
  pageBackgroundColor: string | null
  pageBoxColor: string | null
  pageTextColor: string | null
  details: Prisma.JsonValue | null
  detailsVersion: number
  createdAt: Date
  updatedAt: Date
}

export type DraftAccess = {
  /** The signed-in organizer, when there is one. */
  userId?: string | null
  /** SHA-256 of the browser's draft token, when the cookie is present. */
  tokenHash?: string | null
}

/** True when this access may act on this row. The only authorization rule. */
export function mayAccess(row: DraftRow, access: DraftAccess): boolean {
  if (row.ownerUserId) return Boolean(access.userId) && row.ownerUserId === access.userId
  return Boolean(access.tokenHash) && row.anonTokenHash === access.tokenHash
}

/** True when an anonymous draft has run out, regardless of cleanup. */
export function isExpired(row: DraftRow, now: Date): boolean {
  return row.expiresAt !== null && row.expiresAt.getTime() <= now.getTime()
}

/**
 * THE ROW, LOCKED. `SELECT ... FOR UPDATE` as in `src/db/capacity.ts`.
 *
 * Taken FIRST by every write path - save, claim, replacement, conversion and
 * delete - so those paths serialize against each other instead of racing. This
 * is the mechanism that makes "exactly one event per draft" true; the unique
 * `eventId` is only the backstop (12.41, ruling 2).
 */
export async function lockDraft(tx: Prisma.TransactionClient, draftId: string): Promise<DraftRow | null> {
  const rows = await tx.$queryRaw<DraftRow[]>`
    SELECT * FROM daali_event_drafts WHERE "id" = ${draftId} FOR UPDATE`
  return rows[0] ?? null
}

/** An unlocked, authorized read, with the expiry rule applied. */
export async function findAuthorizedDraft(
  draftId: string,
  access: DraftAccess,
  now: Date,
): Promise<DraftRow | null> {
  const rows = await prisma.$queryRaw<DraftRow[]>`
    SELECT * FROM daali_event_drafts
     WHERE "id" = ${draftId}
       AND ("expiresAt" IS NULL OR "expiresAt" > ${now})`
  const row = rows[0]
  if (!row) return null
  return mayAccess(row, access) ? row : null
}

/** The anonymous draft this browser's token points at, if it is still live. */
export async function findDraftByToken(tokenHash: string, now: Date): Promise<DraftRow | null> {
  const rows = await prisma.$queryRaw<DraftRow[]>`
    SELECT * FROM daali_event_drafts
     WHERE "anonTokenHash" = ${tokenHash}
       AND "ownerUserId" IS NULL
       AND ("expiresAt" IS NULL OR "expiresAt" > ${now})`
  return rows[0] ?? null
}

/**
 * Cleanup: EXPIRED ANONYMOUS ROWS ONLY (12.42, ruling 7).
 *
 * `"anonTokenHash" IS NOT NULL` is what makes "anonymous" explicit rather than
 * implied by the expiry - the two are tied by a CHECK, and a delete statement
 * should not depend on a constraint it cannot see. Uploaded images are NOT
 * touched: image deletion belongs to the upload slice.
 */
export async function deleteExpiredAnonymousDrafts(now: Date): Promise<number> {
  return prisma.$executeRaw`
    DELETE FROM daali_event_drafts
     WHERE "anonTokenHash" IS NOT NULL
       AND "expiresAt" IS NOT NULL
       AND "expiresAt" <= ${now}`
}
