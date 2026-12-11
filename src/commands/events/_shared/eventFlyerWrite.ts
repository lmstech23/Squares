import type { Prisma } from '@prisma/client'
import type { FieldOrigins, ReadingValues } from '@/domain/flyer/provenance'
import { parseZoned } from '@/lib/zoned-time'
import type { FlyerEventRow } from '@/db/eventFlyerTarget'

/**
 * COMMAND-LAYER WRITE (§12.169 decision 1). Moved here unchanged from
 * src/db/eventFlyerTarget.ts: it writes a confirmed replacement flyer onto an
 * unpublished event, and the only caller is the `confirmFlyerReplacement`
 * command, inside its `runCommand` transaction - which supplies the owner
 * check, the idempotency key, the command execution record and the actor
 * stamp. Living under src/commands/ means only command code imports it; the
 * reads and the row lock it pairs with stay in src/db/eventFlyerTarget.ts.
 */

type Tx = Prisma.TransactionClient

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
