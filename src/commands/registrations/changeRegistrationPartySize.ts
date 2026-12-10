import { runCommand } from '@/lib/commands/runCommand'
import { actorStamp } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { changesClosed } from '@/domain/rsvpCutoff'
import { lockEventForSeating, seatsTaken, seatsRemaining } from '@/db/capacity'
import { MAX_PARTY } from './registerForEvent'

/**
 * CHANGE A FREE RSVP'S QUANTITY IN PLACE - §12.50 ruling 2, §12.51 ruling 1
 * (Board 7, screen A "Save changes").
 *
 * AUTHORIZED BY THE PRIVATE LINK ONLY: the caller resolves the guest's token to
 * `ctx.actor.eventPersonId`, and the registration must be that person's own.
 * There is no email path here (§12.51 ruling 2).
 *
 * REUSES THE ENGINE, NOT A NEW ONE: the event row lock, seats derived from
 * confirmed registrations, the PARTY_SIZE_CHANGED audit row. An increase must
 * fit in what is left; a decrease releases spots at once. A refusal writes
 * nothing, so a failed change leaves the original RSVP exactly as it was.
 * Closed at the event's start (CHANGES_CLOSED). No email (§12.51 ruling 4).
 */

export type ChangePartySizeInput = { registrationId: string; partySize: number }
export type ChangePartySizeResult = { registrationId: string; partySize: number; seatsRemaining: number | null }

export const changeRegistrationPartySize: Command<ChangePartySizeInput, ChangePartySizeResult> = async (input, ctx) => {
  if (!Number.isInteger(input.partySize) || input.partySize < 1 || input.partySize > MAX_PARTY) {
    return fail('VALIDATION_FAILED', `Party size must be between 1 and ${MAX_PARTY}.`, [{ field: 'partySize', message: 'Invalid.' }])
  }
  const personId = ctx.actor.eventPersonId
  if (!personId) return fail('FORBIDDEN', 'You cannot change this RSVP.')
  const now = ctx.now ?? new Date()

  return runCommand({
    name: 'changeRegistrationPartySize',
    input,
    ctx,
    execute: async (tx) => {
      const reg = await tx.daaliRegistration.findUnique({
        where: { id: input.registrationId },
        select: { id: true, eventId: true, eventPersonId: true, status: true, partySize: true },
      })
      if (!reg || reg.eventPersonId !== personId) return fail<ChangePartySizeResult>('FORBIDDEN', 'You cannot change this RSVP.')

      const event = await lockEventForSeating(tx, reg.eventId)
      if (!event) return fail<ChangePartySizeResult>('NOT_FOUND', 'That event no longer exists.')
      if (changesClosed(event.startsAt, now)) return fail<ChangePartySizeResult>('CHANGES_CLOSED', 'Changes are closed.')
      // Re-read under the lock: a cancellation may have landed meanwhile.
      const live = await tx.daaliRegistration.findUnique({ where: { id: reg.id }, select: { status: true, partySize: true } })
      if (!live || live.status !== 'CONFIRMED') return fail<ChangePartySizeResult>('CONFLICT', 'Your RSVP is cancelled.')

      const taken = await seatsTaken(tx, event.id)
      const delta = input.partySize - live.partySize
      if (delta === 0) {
        return ok({ registrationId: reg.id, partySize: live.partySize, seatsRemaining: seatsRemaining(event.capacity, taken) })
      }
      if (event.capacity !== null && delta > 0 && taken + delta > event.capacity) {
        // "Only N spots left.": what this guest could have in all.
        const left = seatsRemaining(event.capacity, taken) ?? 0
        return fail<ChangePartySizeResult>('CONFLICT', 'There are not enough seats left for that party size.', {
          seatsRemaining: left,
          mostForYou: live.partySize + left,
        })
      }

      const stamp = actorStamp(ctx.actor)
      await tx.daaliRegistration.update({ where: { id: reg.id }, data: { partySize: input.partySize } })
      await tx.daaliRegistrationLog.create({
        data: {
          registrationId: reg.id,
          eventId: event.id,
          eventPersonId: reg.eventPersonId,
          action: 'PARTY_SIZE_CHANGED',
          fromPartySize: live.partySize,
          toPartySize: input.partySize,
          ...stamp,
        },
      })
      return ok({ registrationId: reg.id, partySize: input.partySize, seatsRemaining: seatsRemaining(event.capacity, taken + delta) })
    },
  })
}
