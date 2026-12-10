import type { Prisma } from '@prisma/client'
import { fail, type CommandResult } from '@/lib/commands/types'
import type { FieldOrigins, ReadingValues } from '@/domain/flyer/provenance'
import { parseZoned } from '@/lib/zoned-time'

/**
 * "Upload new flyer" on a signed-in organizer's UNPUBLISHED event - §12.111 R8,
 * brought into Milestone 1 by §12.116 ruling 4 and §12.120 (G-42).
 *
 * WHY THIS EXISTS. A signed-in owner's draft becomes a `DaaliEvent` at its
 * first complete save (A2). From then on the event is authoritative and the
 * draft row is never written again - so a replacement flyer has to land on the
 * EVENT, cover and details together (§12.108 item 6), or the organizer is left
 * with "That draft is now an event." and no way forward.
 *
 * THE DRAFT ID STAYS THE HANDLE. The editor, the upload route and the
 * confirmation route all address the work by its draft id; the draft row
 * points at the event (`eventId`) and is where authorization starts. The
 * event is then checked here: its owner, and that it is not published.
 *
 * PUBLISHED EVENTS ARE REFUSED. Replacement on a published event is deferred
 * until the published-event editing experience is defined (§12.111 R9).
 */

/** The event columns a replacement reads and writes. */
export type FlyerEventRow = {
  id: string
  organizerUserId: string
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED'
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
  fieldOrigins: unknown
  coverFlyerId: string | null
}

type Tx = Prisma.TransactionClient

/** Lock the event row, as `lockDraft` locks a draft: replacements serialize. */
export async function lockEventForFlyer(tx: Tx, eventId: string): Promise<FlyerEventRow | null> {
  const rows = await tx.$queryRaw<FlyerEventRow[]>`
    SELECT "id", "organizerUserId", "status", "title", "startsAt", "endsAt",
           "timezone", "timezoneSource", "venueName", "venueAddress",
           "description", "additionalInfo", "capacity", "fieldOrigins", "coverFlyerId"
      FROM daali_events WHERE "id" = ${eventId} FOR UPDATE`
  return rows[0] ?? null
}

/**
 * PROPOSED WORDING, not yet approved: the refusal for a published event. It
 * cannot be reached on dev today (nothing publishes before E1), and is listed
 * for Daaliyah's approval in the Milestone 1 report.
 */
export const EVENT_PUBLISHED_MESSAGE = 'This event is already published.'

/**
 * May this organizer replace the flyer on this event? Null when yes; the
 * failure to return when no. NOT_FOUND for "not yours", as everywhere on the
 * Events path - "it exists but is not yours" is not something to reveal.
 */
export function eventReplacementRefusal<T>(
  event: Pick<FlyerEventRow, 'organizerUserId' | 'status'> | null,
  userId: string | null,
): CommandResult<T> | null {
  if (!event || !userId || event.organizerUserId !== userId) {
    return fail<T>('NOT_FOUND', 'That event no longer exists.')
  }
  if (event.status !== 'DRAFT') return fail<T>('CONFLICT', EVENT_PUBLISHED_MESSAGE)
  return null
}

/** The event's current values, in the shape the merge works in. */
export function eventCurrentValues(e: FlyerEventRow): ReadingValues {
  return {
    title: e.title,
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt ? e.endsAt.toISOString() : null,
    venueName: e.venueName,
    venueAddress: e.venueAddress,
    description: e.description,
    additionalInfo: e.additionalInfo,
  }
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/**
 * Write a confirmed replacement onto the event: values, origins, cover and any
 * extra columns in ONE statement (§12.108 item 6).
 *
 * THREE COLUMNS CANNOT BE BLANK ON AN EVENT. `title`, `startsAt` and
 * `timezone` are NOT NULL on `daali_events` (a draft can be blank; an event
 * cannot). When the new flyer gives no name, or no usable start date AND
 * time, the event keeps its existing value for that column and that field's
 * previous origin - the one case where a value is carried over. It is reported
 * as a limitation; nothing is invented in its place (§12.116 ruling 9).
 *
 * An end that would not be after the resulting start is not written, for the
 * same reason the draft refuses it.
 */
export async function writeEventValues(
  tx: Tx,
  event: FlyerEventRow,
  values: ReadingValues,
  origins: FieldOrigins,
  previousOrigins: FieldOrigins,
  zone: string | null,
  extra: Record<string, unknown>,
): Promise<{ kept: ('title' | 'startsAt')[] }> {
  const data: Record<string, unknown> = { ...extra }
  const nextOrigins: FieldOrigins = { ...origins }
  const kept: ('title' | 'startsAt')[] = []

  if (zone) {
    data.timezone = zone
    data.timezoneSource = 'AUTO'
  }
  const eventZone = zone ?? event.timezone
  const instant = (wall: string): Date | null => parseZoned(wall, eventZone, 'earlier')

  if (Object.hasOwn(values, 'title')) {
    const t = values.title?.trim()
    if (t) data.title = t
    else {
      kept.push('title')
      restoreOrigin(nextOrigins, previousOrigins, 'title')
    }
  }

  let start = event.startsAt
  if (Object.hasOwn(values, 'startsAt')) {
    const raw = values.startsAt
    const at = raw && !DATE_ONLY.test(raw) ? instant(raw) : null
    if (at) {
      data.startsAt = at
      start = at
    } else {
      kept.push('startsAt')
      restoreOrigin(nextOrigins, previousOrigins, 'startsAt')
    }
  }

  if (Object.hasOwn(values, 'endsAt')) {
    const raw = values.endsAt
    const at = raw && !DATE_ONLY.test(raw) ? instant(raw) : null
    data.endsAt = at && at > start ? at : null
  }
  if (Object.hasOwn(values, 'venueName')) data.venueName = values.venueName ?? null
  if (Object.hasOwn(values, 'venueAddress')) data.venueAddress = values.venueAddress ?? null
  if (Object.hasOwn(values, 'description')) data.description = values.description ?? null
  if (Object.hasOwn(values, 'additionalInfo')) data.additionalInfo = values.additionalInfo ?? null

  data.fieldOrigins = nextOrigins as Prisma.InputJsonValue
  await tx.daaliEvent.update({ where: { id: event.id }, data })
  return { kept }
}

function restoreOrigin(next: FieldOrigins, previous: FieldOrigins, field: 'title' | 'startsAt') {
  if (previous[field]) next[field] = previous[field]
  else delete next[field]
}
