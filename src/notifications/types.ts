/**
 * The six transactional emails of T1 (§12.155). No reminders, nothing
 * promotional: each one tells a guest about their own RSVP or their own event.
 *
 *   RSVP_CONFIRMED   a guest RSVPs
 *   RSVP_UPDATED     a guest changes their party size
 *   RSVP_CANCELLED   a guest cancels their own RSVP
 *   RSVP_REMOVED     the host removes a guest
 *   EVENT_CANCELLED  the host cancels the event (one per confirmed guest)
 *   EVENT_CHANGED    a material change: date, time, time zone, venue, address
 */
export type NotificationType =
  | 'RSVP_CONFIRMED'
  | 'RSVP_UPDATED'
  | 'RSVP_CANCELLED'
  | 'RSVP_REMOVED'
  | 'EVENT_CANCELLED'
  | 'EVENT_CHANGED'
/** `skipped`: the message no longer applies (superseded) - not a failure. */
export type NotificationStatus = 'pending' | 'sent' | 'failed' | 'skipped'

export type OutboundEmail = {
  to: string
  subject: string
  text: string
  html: string
  /** Stable across attempts, and never including the attempt number. The case it
   *  protects is a send that timed out but actually delivered. */
  idempotencyKey: string
}

export type SendOutcome =
  | { ok: true; providerMessageId: string | null }
  | { ok: false; error: string }

export interface EmailProvider {
  readonly name: string
  send(email: OutboundEmail, signal?: AbortSignal): Promise<SendOutcome>
}
