import { randomUUID } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { emailProvider } from './providers'
import { renderEventEmail, type EventEmailData } from './templates/eventEmail'
import { getOrCreateAccessToken } from '@/lib/accessToken'
import { assertNever } from '@/domain/assertNever'
import { resolveAppUrl } from '@/lib/appUrl'
import { loadPublicEvent } from '@/lib/events/publicEvent'
import { changesClosed } from '@/domain/rsvpCutoff'
import { changeLines, snapshotsFrom } from '@/lib/events/materialChange'
import type { NotificationType } from './types'

const SEND_TIMEOUT_MS = 4000

/**
 * THE QUEUE (T1, §12.155: "Queue notifications rather than sending them
 * synchronously within event mutations"). This is the 0D.1 step the Phase 0D
 * README planned - lease, fencing, retry - on the SAME delivery table, with the
 * same provider abstraction, deduplication and failure rules. Nothing new
 * replaces 0D.0; it is finished.
 *
 * ⚠️ THE INVARIANT, UNCHANGED SINCE 0D.0:
 *   A FAILED EMAIL MUST NEVER ROLL BACK OR INVALIDATE THE ACTION THAT QUEUED IT.
 *
 * Structurally guaranteed:
 *   1. The action only INSERTS a delivery row, inside its own transaction
 *      (`enqueueNotification`). No action sends.
 *   2. Sending happens here, after the action committed and after its response
 *      (`kickQueue` schedules a drain with Next's `after()`), or when the host
 *      presses Resend. Never inside a command.
 *   3. Nothing here throws to its caller, and it writes only delivery rows.
 *
 * THE LEASE. A worker claims due rows with FOR UPDATE SKIP LOCKED and stamps
 * each with its own token and an expiry. Every later write is fenced on that
 * token, so a worker whose lease expired (it hung, the instance died) cannot
 * overwrite what the next worker did. A row whose lease expired is claimable
 * again.
 *
 * RETRY. A provider failure leaves the row `pending` with the error and moves
 * `availableAt` forward (1, 5, 15, 60 minutes); after MAX_ATTEMPTS it is
 * `failed` and shown to the host, who can still resend - the 0D.0 recovery,
 * kept. There is NO SCHEDULER in this phase (§12.165: no production scheduler
 * or deployment configuration): a waiting retry is sent by the next drain,
 * which any later action, the host's guest list or a Resend starts.
 *
 * SKIPPED, NOT FAILED. A message that no longer applies is marked `skipped`
 * with the reason, so the host is not shown a false failure: a confirmation
 * or update for an RSVP that was cancelled before it went out, or a change
 * email for an event that was then cancelled.
 *
 * No live email on dev: with no RESEND_API_KEY the console provider writes
 * the message to the server log and nothing leaves the machine.
 */

export const MAX_ATTEMPTS = 5
/** Minutes to wait after attempt n (1-based) fails. */
const BACKOFF_MINUTES = [1, 5, 15, 60]
const LEASE_SECONDS = 120

export function retryDelayMinutes(attempts: number): number {
  return BACKOFF_MINUTES[Math.min(Math.max(attempts, 1), BACKOFF_MINUTES.length) - 1]
}

type Built =
  | { ok: true; email: { to: string; subject: string; text: string; html: string; idempotencyKey: string } }
  | { ok: false; skip: true; reason: string }
  | { ok: false; skip: false; error: string }

type ClaimedRow = { id: string }

/** Claim up to `limit` due rows for this worker. */
async function claimDue(limit: number, lease: string, onlyId?: string): Promise<string[]> {
  const rows = onlyId
    ? await prisma.$queryRaw<ClaimedRow[]>`
        UPDATE daali_notification_deliveries d
           SET "leaseToken" = ${lease}, "leaseExpiresAt" = now() + make_interval(secs => ${LEASE_SECONDS}::float8), "updatedAt" = now()
         WHERE d.id IN (
           SELECT id FROM daali_notification_deliveries
            WHERE id = ${onlyId} AND status = 'pending'
              AND ("leaseExpiresAt" IS NULL OR "leaseExpiresAt" < now())
            FOR UPDATE SKIP LOCKED)
        RETURNING d.id`
    : await prisma.$queryRaw<ClaimedRow[]>`
        UPDATE daali_notification_deliveries d
           SET "leaseToken" = ${lease}, "leaseExpiresAt" = now() + make_interval(secs => ${LEASE_SECONDS}::float8), "updatedAt" = now()
         WHERE d.id IN (
           SELECT id FROM daali_notification_deliveries
            WHERE status = 'pending' AND "availableAt" <= now()
              AND ("leaseExpiresAt" IS NULL OR "leaseExpiresAt" < now())
            ORDER BY "availableAt", "createdAt"
            LIMIT ${limit}
            FOR UPDATE SKIP LOCKED)
        RETURNING d.id`
  return rows.map((r) => r.id)
}

/**
 * Send every delivery that is due, in batches, until none is left (or the
 * round limit is reached). Never throws. Returns how each row ended.
 */
export async function drainNotifications(opts: { batch?: number; rounds?: number } = {}): Promise<{
  sent: number
  skipped: number
  failed: number
  retrying: number
}> {
  const out = { sent: 0, skipped: 0, failed: 0, retrying: 0 }
  const batch = opts.batch ?? 20
  for (let round = 0; round < (opts.rounds ?? 10); round++) {
    let ids: string[] = []
    const lease = randomUUID()
    try {
      ids = await claimDue(batch, lease)
    } catch {
      return out
    }
    if (!ids.length) break
    for (const id of ids) out[await sendClaimed(id, lease)]++
  }
  return out
}

/**
 * Send ONE delivery now, if it is pending: the host's Resend, and tests. The
 * same lease and fencing as the drain, so it can never double-send with it.
 */
export async function deliverNotification(deliveryId: string): Promise<void> {
  const lease = randomUUID()
  try {
    const ids = await claimDue(1, lease, deliveryId)
    if (ids.length) await sendClaimed(deliveryId, lease)
  } catch {
    // Nothing in here may escape into the caller's request.
  }
}

/** The host's Resend (0D.0): a failed or waiting delivery becomes due now. */
export async function requeueForResend(deliveryId: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE daali_notification_deliveries
       SET status = 'pending', "availableAt" = now(), "updatedAt" = now()
     WHERE id = ${deliveryId} AND status IN ('pending', 'failed')
       AND ("leaseExpiresAt" IS NULL OR "leaseExpiresAt" < now())`
}

type Outcome = 'sent' | 'skipped' | 'failed' | 'retrying'

async function sendClaimed(id: string, lease: string): Promise<Outcome> {
  try {
    const delivery = await prisma.daaliNotificationDelivery.findUnique({
      where: { id },
      select: {
        id: true, notificationType: true, dedupeKey: true, status: true, attempts: true,
        eventPersonId: true, registrationId: true, payload: true, leaseToken: true,
      },
    })
    // Gone, or already taken over by another worker: not ours to send.
    if (!delivery || delivery.leaseToken !== lease || delivery.status !== 'pending') return 'skipped'

    const built = await buildEmail(delivery.notificationType, delivery.registrationId, delivery.dedupeKey, delivery.payload)
    if (!built.ok) {
      // A message that cannot be built correctly is never sent (0D.0). One
      // that no longer applies is skipped. Neither is an attempt at sending.
      await settle(id, lease, built.skip ? { kind: 'skipped', reason: built.reason } : { kind: 'failed', error: built.error })
      return built.skip ? 'skipped' : 'failed'
    }

    const counted = await prisma.$executeRaw`
      UPDATE daali_notification_deliveries SET attempts = attempts + 1, "updatedAt" = now()
       WHERE id = ${id} AND "leaseToken" = ${lease}`
    if (counted === 0) return 'skipped'
    const attempts = delivery.attempts + 1

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS)
    try {
      const result = await emailProvider().send(built.email, controller.signal)
      if (result.ok) {
        await settle(id, lease, { kind: 'sent', providerMessageId: result.providerMessageId })
        return 'sent'
      }
      return await retryOrFail(id, lease, attempts, result.error)
    } finally {
      clearTimeout(timer)
    }
  } catch (e) {
    return retryOrFail(id, lease, MAX_ATTEMPTS, e instanceof Error ? e.message : String(e)).catch(() => 'failed' as const)
  }
}

async function retryOrFail(id: string, lease: string, attempts: number, error: string): Promise<Outcome> {
  if (attempts >= MAX_ATTEMPTS) {
    await settle(id, lease, { kind: 'failed', error })
    return 'failed'
  }
  await settle(id, lease, { kind: 'retry', error, minutes: retryDelayMinutes(attempts) })
  return 'retrying'
}

type Settlement =
  | { kind: 'sent'; providerMessageId: string | null }
  | { kind: 'skipped'; reason: string }
  | { kind: 'failed'; error: string }
  | { kind: 'retry'; error: string; minutes: number }

/** Every write after the claim is fenced on the lease token. */
async function settle(id: string, lease: string, s: Settlement): Promise<void> {
  switch (s.kind) {
    case 'sent':
      await prisma.$executeRaw`
        UPDATE daali_notification_deliveries
           SET status = 'sent', "sentAt" = now(), "providerMessageId" = ${s.providerMessageId}, "lastError" = NULL,
               "leaseToken" = NULL, "leaseExpiresAt" = NULL, "updatedAt" = now()
         WHERE id = ${id} AND "leaseToken" = ${lease}`
      return
    case 'skipped':
      await prisma.$executeRaw`
        UPDATE daali_notification_deliveries
           SET status = 'skipped', "lastError" = ${s.reason.slice(0, 1000)},
               "leaseToken" = NULL, "leaseExpiresAt" = NULL, "updatedAt" = now()
         WHERE id = ${id} AND "leaseToken" = ${lease}`
      return
    case 'failed':
      await prisma.$executeRaw`
        UPDATE daali_notification_deliveries
           SET status = 'failed', "lastError" = ${s.error.slice(0, 1000)},
               "leaseToken" = NULL, "leaseExpiresAt" = NULL, "updatedAt" = now()
         WHERE id = ${id} AND "leaseToken" = ${lease}`
      return
    case 'retry':
      await prisma.$executeRaw`
        UPDATE daali_notification_deliveries
           SET status = 'pending', "lastError" = ${s.error.slice(0, 1000)},
               "availableAt" = now() + make_interval(mins => ${s.minutes}::int),
               "leaseToken" = NULL, "leaseExpiresAt" = NULL, "updatedAt" = now()
         WHERE id = ${id} AND "leaseToken" = ${lease}`
      return
    default:
      assertNever(s)
  }
}

const skip = (reason: string): Built => ({ ok: false, skip: true, reason })
const fail = (error: string): Built => ({ ok: false, skip: false, error })

/** Which emails still make sense once the event is cancelled. */
function stillAppliesWhenCancelled(type: NotificationType): boolean {
  switch (type) {
    case 'EVENT_CANCELLED':
    case 'RSVP_CANCELLED':
    case 'RSVP_REMOVED':
      return true
    case 'RSVP_CONFIRMED':
    case 'RSVP_UPDATED':
    case 'EVENT_CHANGED':
      return false
    default:
      return assertNever(type)
  }
}

/** Which emails need the RSVP to be live when they go out. */
function needsLiveRsvp(type: NotificationType): boolean {
  switch (type) {
    case 'RSVP_CONFIRMED':
    case 'RSVP_UPDATED':
    case 'EVENT_CHANGED':
    case 'EVENT_CANCELLED':
      return true
    case 'RSVP_CANCELLED':
    case 'RSVP_REMOVED':
      return false
    default:
      return assertNever(type)
  }
}

async function buildEmail(
  type: NotificationType,
  registrationId: string | null,
  dedupeKey: string,
  payload: unknown,
): Promise<Built> {
  if (!registrationId) return fail('Delivery has no registration.')

  // Checked BEFORE any other work. A misconfigured origin is the same failure
  // for every delivery, so fail it early and identically (0D.0).
  const appUrl = resolveAppUrl()
  if (!appUrl.ok) return fail(appUrl.error)

  const reg = await prisma.daaliRegistration.findUnique({
    where: { id: registrationId },
    select: {
      partySize: true, status: true,
      person: { select: { id: true, name: true, email: true } },
      event: { select: { id: true, slug: true, status: true } },
    },
  })
  if (!reg) return fail('Registration no longer exists.')
  if (!reg.event.slug) return fail('Event has no public link yet.')
  if (reg.event.status === 'CANCELLED' && !stillAppliesWhenCancelled(type)) return skip('The event was cancelled.')
  if (needsLiveRsvp(type) && reg.status !== 'CONFIRMED') return skip('Registration is no longer confirmed.')

  const ev = await loadPublicEvent(reg.event.id)
  if (!ev) return fail('Event no longer exists.')

  // The token is DERIVED at send time (0D.0): never carried or stored.
  const token = await prisma.$transaction((tx) => getOrCreateAccessToken(tx, reg.person.id))
  const origin = appUrl.origin
  const abs = (u: string | null) => (u ? (/^https?:\/\//i.test(u) ? u : `${origin}${u.startsWith('/') ? '' : '/'}${u}`) : null)

  // The change-or-cancel link only when the host allows guest changes
  // (§12.158), and only before the cutoff it states.
  const manage =
    ev.guestChangesAllowed && !changesClosed(ev.startsAt, new Date())
      ? { url: `${origin}/e/${reg.event.slug}/rsvp/${token}`, cutoff: ev.cutoff }
      : null

  let changed: EventEmailData['changed']
  if (type === 'EVENT_CHANGED') {
    const snaps = snapshotsFrom(payload)
    if (!snaps) return fail('Change email has no record of what changed.')
    changed = changeLines(snaps.before, snaps.after)
    if (!changed.length) return skip('Nothing material changed.')
  }
  const previous =
    type === 'RSVP_UPDATED' && payload && typeof payload === 'object'
      ? Number((payload as { previousPartySize?: unknown }).previousPartySize) || null
      : null

  const email = renderEventEmail({
    kind: type,
    personName: reg.person.name,
    eventTitle: ev.title,
    hostName: ev.view.hostName,
    flyerUrl: abs(ev.view.cover?.url ?? null),
    dayLine: ev.view.dateLine,
    timeLine: ev.view.timeLine,
    venueName: ev.view.venueName,
    venueAddress: ev.view.venueAddress,
    // Already "only with an address, and only when the host has not switched
    // it off" (§12.150 item 2), as on the guest page.
    directionsUrl: ev.view.directionsUrl,
    partySize: reg.partySize,
    previousPartySize: previous,
    // /e/<slug> never retires and forwards to the event's current address.
    eventUrl: `${origin}/e/${reg.event.slug}`,
    calendarUrl: `${origin}/e/${reg.event.slug}/calendar.ics`,
    manage,
    changed,
  })

  return {
    ok: true,
    email: { to: reg.person.email, ...email, idempotencyKey: `${type}:${dedupeKey}` },
  }
}

/**
 * READ-ONLY: the email a queued delivery would send right now, or why it
 * would not be sent - built exactly as the queue builds it, and NOT sent.
 * Nothing is claimed, counted or settled. For evidence and previews.
 */
export async function renderDelivery(deliveryId: string): Promise<
  | { ok: true; subject: string; html: string; text: string; to: string }
  | { ok: false; skipped: boolean; reason: string }
> {
  const d = await prisma.daaliNotificationDelivery.findUnique({
    where: { id: deliveryId },
    select: { notificationType: true, registrationId: true, dedupeKey: true, payload: true },
  })
  if (!d) return { ok: false, skipped: false, reason: 'No such delivery.' }
  const built = await buildEmail(d.notificationType, d.registrationId, d.dedupeKey, d.payload)
  if (!built.ok) return { ok: false, skipped: built.skip, reason: built.skip ? built.reason : built.error }
  return { ok: true, subject: built.email.subject, html: built.email.html, text: built.email.text, to: built.email.to }
}
