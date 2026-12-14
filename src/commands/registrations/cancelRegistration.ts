import { prisma } from '@/lib/prisma'
import { runCommand } from '@/lib/commands/runCommand'
import { actorStamp, effectiveUserId, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { lockEventForSeating } from '@/db/capacity'
import { changesClosed } from '@/domain/rsvpCutoff'
import { guestChangesAllowedForEvent } from '@/db/ticketSettings'
import { enqueueNotification } from '@/notifications/enqueue'

export type CancelRegistrationInput = { registrationId: string }
export type CancelRegistrationResult = { registrationId: string; status: 'CANCELLED'; seatsFreed: number }

/**
 * One command for both cancellers. The participant cancels their own; the
 * organizer removes someone. Authorization differs, the domain operation does not
 * — and the actor stamp is what tells them apart afterwards.
 *
 * T1 (§12.155, §12.158, §12.165):
 *  - A GUEST may cancel only when the host allows it ("Guests can change or
 *    cancel their RSVP"); otherwise CHANGES_NOT_ALLOWED, refused on the server.
 *    The host can always remove a guest.
 *  - Nothing changes on a CANCELLED event (EVENT_CANCELLED).
 *  - The guest's own cancellation queues RSVP_CANCELLED; the host's removal
 *    queues RSVP_REMOVED. Same transaction; sent after the response.
 */
export const cancelRegistration: Command<CancelRegistrationInput, CancelRegistrationResult> =
  async (input, ctx) => {
    const refused = refuseUnlessAiAllowed<CancelRegistrationResult>('cancelRegistration', ctx.actor)
    if (refused) return refused
    const reg = await prisma.daaliRegistration.findUnique({
      where: { id: input.registrationId },
      select: {
        id: true, status: true, partySize: true, eventPersonId: true,
        event: { select: { id: true, organizerUserId: true } },
      },
    })
    if (!reg) return fail('NOT_FOUND', 'That RSVP no longer exists.')

    const isOwnRegistration = ctx.actor.eventPersonId === reg.eventPersonId
    const isOrganizer = effectiveUserId(ctx.actor) === reg.event.organizerUserId
    if (!isOwnRegistration && !isOrganizer) {
      return fail('FORBIDDEN', 'You cannot change this RSVP.')
    }

    if (reg.status === 'CANCELLED') {
      return ok({ registrationId: reg.id, status: 'CANCELLED' as const, seatsFreed: 0 })
    }

    return runCommand({
      name: 'cancelRegistration',
      input,
      ctx,
      eventId: reg.event.id,
      execute: async (tx) => {
        // THE CUTOFF, FOR GUESTS ONLY (§12.50 ruling 1, §12.51 ruling 3): at or
        // after the event's start a guest can no longer cancel. Organizers
        // keep guest-list management after the start. Checked under the event
        // lock, and re-read there so a second cancel finds the first.
        const event = await lockEventForSeating(tx, reg.event.id)
        if (!event) return fail<CancelRegistrationResult>('NOT_FOUND', 'That event no longer exists.')
        if (event.status === 'CANCELLED') {
          return fail<CancelRegistrationResult>('EVENT_CANCELLED', 'This event is cancelled.')
        }
        if (isOwnRegistration && !isOrganizer && !(await guestChangesAllowedForEvent(event.id, tx))) {
          return fail<CancelRegistrationResult>('CHANGES_NOT_ALLOWED', 'The host has not allowed changes to RSVPs for this event.')
        }
        if (isOwnRegistration && !isOrganizer && changesClosed(event.startsAt, ctx.now ?? new Date())) {
          return fail<CancelRegistrationResult>('CHANGES_CLOSED', 'Changes are closed.')
        }
        const live = await tx.daaliRegistration.findUnique({ where: { id: reg.id }, select: { status: true } })
        if (live?.status === 'CANCELLED') {
          return ok({ registrationId: reg.id, status: 'CANCELLED' as const, seatsFreed: 0 })
        }
        const stamp = actorStamp(ctx.actor)
        await tx.daaliRegistration.update({
          where: { id: reg.id },
          data: {
            status: 'CANCELLED',
            cancelledAt: ctx.now ?? new Date(),
            cancelledByKind: stamp.actorKind,
            cancelledByUserId: stamp.actorUserId,
            cancelledByEventPersonId: stamp.actorEventPersonId,
            cancelledByPlanId: stamp.planExecutionId,
          },
        })
        await tx.daaliRegistrationLog.create({
          data: {
            registrationId: reg.id,
            eventId: reg.event.id,
            eventPersonId: reg.eventPersonId,
            action: isOwnRegistration ? 'CANCELLED' : 'ORGANIZER_REMOVED',
            fromPartySize: reg.partySize,
            toPartySize: 0,
            ...stamp,
          },
        })

        // The guest's own cancellation, or the host's removal: one email each.
        await enqueueNotification(tx, {
          notificationType: isOwnRegistration ? 'RSVP_CANCELLED' : 'RSVP_REMOVED',
          eventPersonId: reg.eventPersonId,
          registrationId: reg.id,
          subjectId: reg.id,
        })

        // Seats free automatically: the count derives from CONFIRMED rows.
        // There is no counter to decrement.
        return ok({ registrationId: reg.id, status: 'CANCELLED' as const, seatsFreed: reg.partySize })
      },
    })
  }
