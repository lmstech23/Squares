import type { Prisma } from '@prisma/client'
import type { NotificationType } from './types'

/**
 * Enqueue joins the caller's transaction. The SEND never does.
 *
 * Inserting the row is a local write with no network call, so putting it in the
 * transaction costs nothing and removes the window where an RSVP commits with
 * nothing queued behind it. Since T1 the send is not even in the same request:
 * the queue worker (`queue.ts`) picks the row up after the response.
 */

/**
 * THE KEY NAMES THE THING BEING COMMUNICATED (Phase 0D), and the database
 * keeps one delivery per (type, key) - so enqueueing the same thing twice is a
 * no-op, never a second email.
 *
 *   RSVP_CONFIRMED   registration:{id}   a receipt belongs to a registration;
 *                                         an RSVP made again is a new one
 *   RSVP_CANCELLED   registration:{id}   a registration is cancelled once
 *   RSVP_REMOVED     registration:{id}   ... or removed once
 *   EVENT_CANCELLED  registration:{id}   an event is cancelled once, per guest
 *   RSVP_UPDATED     registration-log:{id}   one per change the guest saved
 *   EVENT_CHANGED    registration:{id}:change:{changeId}   one per save, per guest
 */
export function dedupeKeyFor(type: NotificationType, subjectId: string, changeId?: string): string {
  switch (type) {
    case 'RSVP_CONFIRMED':
    case 'RSVP_CANCELLED':
    case 'RSVP_REMOVED':
    case 'EVENT_CANCELLED':
      return `registration:${subjectId}`
    case 'RSVP_UPDATED':
      return `registration-log:${subjectId}`
    case 'EVENT_CHANGED':
      if (!changeId) throw new Error('EVENT_CHANGED needs the id of the save it reports.')
      return `registration:${subjectId}:change:${changeId}`
  }
}

export async function enqueueNotification(
  tx: Prisma.TransactionClient,
  args: {
    notificationType: NotificationType
    eventPersonId: string
    registrationId?: string | null
    subjectId: string
    /** EVENT_CHANGED: the save this email reports. */
    changeId?: string
    /** What the email must say that the rows will no longer hold (an object). */
    payload?: Record<string, unknown> | null
  },
): Promise<string | null> {
  const dedupeKey = dedupeKeyFor(args.notificationType, args.subjectId, args.changeId)
  const payload = args.payload ? JSON.stringify(args.payload) : null

  // ON CONFLICT DO NOTHING. A duplicate enqueue is not an error — it means this
  // thing already has a delivery record, which is exactly what we wanted.
  const rows = await tx.$queryRaw<{ id: string }[]>`
    INSERT INTO daali_notification_deliveries
      ("id", "notificationType", "dedupeKey", "eventPersonId", "registrationId", "status", "payload", "updatedAt")
    VALUES (gen_random_uuid()::text, ${args.notificationType}::daali_notification_type, ${dedupeKey},
            ${args.eventPersonId}, ${args.registrationId ?? null}, 'pending', ${payload}::jsonb, now())
    ON CONFLICT ("notificationType", "dedupeKey") DO NOTHING
    RETURNING "id"
  `
  return rows[0]?.id ?? null
}
