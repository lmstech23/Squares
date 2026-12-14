import { prisma } from '@/lib/prisma'
import { runCommand } from '@/lib/commands/runCommand'
import { requireOrganizer, requireOwnership, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { canTransition } from '@/domain/eventStatus'
import { lockEventForSeating } from '@/db/capacity'
import { enqueueNotification } from '@/notifications/enqueue'

/**
 * CANCEL AN EVENT (T1, §12.155 item 2; lifecycle rule accepted in §12.165).
 *
 * NOT CLOSING. Closing (`closeEvent`) says "registration is over" and sends
 * nothing. Cancelling says "this event will not happen": the status becomes
 * CANCELLED with its timestamp, and every guest with a confirmed RSVP is sent
 * the event cancellation email. Two commands, two buttons, two sentences.
 *
 *   - Only a published or closed event can be cancelled. A never-published
 *     event is deleted instead (ILLEGAL_TRANSITION here).
 *   - CANCELLED is final; cancelling again changes nothing and sends nothing.
 *   - RSVPs are kept as they are, for the record; nothing about them changes.
 *   - One transaction: the status, its timestamp and the queued emails commit
 *     together or not at all. The emails are sent after the response.
 *
 * The database enforces the pairing too: CANCELLED exactly when "cancelledAt"
 * is set, and only after publishing (the T1 migration's CHECKs).
 */

export type CancelEventInput = { eventId: string }
export type CancelEventResult = { eventId: string; status: 'CANCELLED'; guestsNotified: number }

export const cancelEvent: Command<CancelEventInput, CancelEventResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<CancelEventResult>('cancelEvent', ctx.actor)
  if (refused) return refused
  const denied = requireOrganizer<CancelEventResult>(ctx.actor)
  if (denied) return denied

  const event = await prisma.daaliEvent.findUnique({
    where: { id: input.eventId },
    select: { id: true, organizerUserId: true, status: true },
  })
  if (!event) return fail('NOT_FOUND', 'That event no longer exists.')

  const notYours = requireOwnership<CancelEventResult>(ctx.actor, event)
  if (notYours) return notYours

  // KEEP THIS ORDER (§12.176, §12.177). The AI check, the sign-in check and
  // the ownership check above all run BEFORE this "already cancelled"
  // success, so nobody but the event's own organizer is ever told it
  // succeeded. Moving the shortcut above them would answer "cancelled" to
  // anyone who asks. Tested in ai-authorization.integration.test.ts.
  if (event.status === 'CANCELLED') {
    return ok({ eventId: event.id, status: 'CANCELLED' as const, guestsNotified: 0 })
  }
  if (!canTransition(event.status, 'CANCELLED')) {
    return fail('ILLEGAL_TRANSITION', 'Only a published event can be cancelled. Delete a draft instead.')
  }

  return runCommand({
    name: 'cancelEvent',
    input,
    ctx,
    eventId: event.id,
    execute: async (tx) => {
      // The seating lock: no RSVP can land between the cancellation and the
      // list of guests it notifies.
      const locked = await lockEventForSeating(tx, event.id)
      if (!locked) return fail<CancelEventResult>('NOT_FOUND', 'That event no longer exists.')
      if (locked.status === 'CANCELLED') {
        return ok({ eventId: event.id, status: 'CANCELLED' as const, guestsNotified: 0 })
      }
      if (!canTransition(locked.status, 'CANCELLED')) {
        return fail<CancelEventResult>('ILLEGAL_TRANSITION', 'Only a published event can be cancelled. Delete a draft instead.')
      }

      await tx.daaliEvent.update({
        where: { id: event.id },
        data: { status: 'CANCELLED', cancelledAt: ctx.now ?? new Date() },
      })

      const guests = await tx.daaliRegistration.findMany({
        where: { eventId: event.id, status: 'CONFIRMED' },
        select: { id: true, eventPersonId: true },
      })
      for (const g of guests) {
        await enqueueNotification(tx, {
          notificationType: 'EVENT_CANCELLED',
          eventPersonId: g.eventPersonId,
          registrationId: g.id,
          subjectId: g.id,
        })
      }
      return ok({ eventId: event.id, status: 'CANCELLED' as const, guestsNotified: guests.length })
    },
  })
}
