import { runCommand } from '@/lib/commands/runCommand'
import { actorStamp, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { acceptsRegistrations } from '@/domain/eventStatus'
import { isPlausibleEmail, resolveIdentityKey } from '@/domain/identity'
import { changesClosed, RSVPS_CLOSED } from '@/domain/rsvpCutoff'
import { resolveEventPerson } from '@/db/eventPerson'
import { lockEventForSeating, seatsTaken, seatsRemaining } from '@/db/capacity'
import { readTicketsSetting } from '@/db/ticketSettings'
import { enqueueNotification } from '@/notifications/enqueue'

/**
 * A GUEST'S FIRST RSVP - the public guest page (E2-1).
 *
 * THREE CHANGES FROM THE PHASE 0B COMMAND (§12.51, §12.129 item 4, G-46):
 *
 *  1. AN EMAIL ALONE CHANGES NOTHING (§12.51 ruling 2). An email that already
 *     holds a live RSVP for this event is refused with ALREADY_REGISTERED and
 *     nothing is written. Changing or cancelling is done with the private link
 *     (`changeRegistrationPartySize`, `cancelRegistration`). A guest whose RSVP
 *     was cancelled may RSVP again. A repeated submission with the same
 *     Idempotency-Key still replays the stored answer (`runCommand`).
 *
 *  2. NEW RSVPs CLOSE AT THE EVENT'S START (§12.51 ruling 3), checked inside the
 *     transaction after the event lock: CHANGES_CLOSED, "RSVPs are closed.".
 *
 *  3. G-46 FIXED: A REFUSAL WRITES NOTHING. The person row used to be created
 *     before the capacity check, and the command runner commits whatever was
 *     written before a returned failure, so a guest refused at capacity was
 *     left behind (confirmed by rsvp-g46.integration.test.ts). Every check now
 *     runs before the first write; nothing after the first write refuses.
 *
 * Free RSVP only (§12.50 ruling 4): an event whose own Tickets setting is paid
 * or off does not take RSVPs. An event with no draft row (the Phase 0B create
 * path) keeps the old reading of its capacity.
 */

export type RegisterForEventInput = {
  eventId: string
  name: string
  email: string
  phone?: string | null
  partySize: number
  note?: string | null
}

export type RegisterForEventResult = {
  registrationId: string
  eventPersonId: string
  partySize: number
  seatsRemaining: number | null
  /** Always false now: an existing RSVP is never changed here (§12.51 ruling 2). */
  updated: boolean
  /** enqueued inside the transaction; delivered after commit by the route */
  deliveryId: string | null
}

export const MAX_PARTY = 20

export const registerForEvent: Command<RegisterForEventInput, RegisterForEventResult> =
  async (input, ctx) => {
    const refused = refuseUnlessAiAllowed<RegisterForEventResult>('registerForEvent', ctx.actor)
    if (refused) return refused
    if (!input.name?.trim()) return fail('VALIDATION_FAILED', 'Please add your name.', [{ field: 'name', message: 'Required.' }])
    if (!isPlausibleEmail(input.email ?? '')) return fail('VALIDATION_FAILED', 'Please add a valid email.', [{ field: 'email', message: 'Required.' }])
    if (!Number.isInteger(input.partySize) || input.partySize < 1 || input.partySize > MAX_PARTY) {
      return fail('VALIDATION_FAILED', `Party size must be between 1 and ${MAX_PARTY}.`, [{ field: 'partySize', message: 'Invalid.' }])
    }
    const now = ctx.now ?? new Date()

    return runCommand({
        name: 'registerForEvent',
        input,
        ctx,
        eventId: input.eventId,
        execute: async (tx) => {
          // ---- every check, before anything is written ----
          const event = await lockEventForSeating(tx, input.eventId)
          if (!event) return fail<RegisterForEventResult>('NOT_FOUND', 'That event no longer exists.')

          if (!acceptsRegistrations(event.status)) {
            return fail<RegisterForEventResult>('CONFLICT', 'This event is not accepting RSVPs.')
          }
          if (changesClosed(event.startsAt, now)) {
            return fail<RegisterForEventResult>('CHANGES_CLOSED', RSVPS_CLOSED)
          }

          const own = await tx.daaliEventDraft.findUnique({
            where: { eventId: event.id },
            select: { id: true, details: true },
          })
          if (own) {
            const tickets = await readTicketsSetting(own.id, own.details, event.capacity, tx)
            if (!tickets.on || !tickets.free) {
              return fail<RegisterForEventResult>('CONFLICT', 'This event is not accepting RSVPs.')
            }
          }

          const known = await tx.daaliEventPerson.findUnique({
            where: { eventId_identityKey: { eventId: event.id, identityKey: resolveIdentityKey(input.email) } },
            select: { id: true },
          })
          if (known) {
            const live = await tx.daaliRegistration.findFirst({
              where: { eventId: event.id, eventPersonId: known.id, status: 'CONFIRMED' },
              select: { id: true },
            })
            if (live) {
              return fail<RegisterForEventResult>('ALREADY_REGISTERED', 'You’re already on the list.')
            }
          }

          const taken = await seatsTaken(tx, event.id)
          if (event.capacity !== null && taken + input.partySize > event.capacity) {
            return fail<RegisterForEventResult>(
              'CONFLICT',
              'There are not enough seats left for that party size.',
              { seatsRemaining: seatsRemaining(event.capacity, taken) },
            )
          }

          // ---- the writes ----
          const person = await resolveEventPerson(tx, event.id, input)
          const stamp = actorStamp(ctx.actor)

          const row = await tx.daaliRegistration.create({
            data: {
              eventId: event.id,
              eventPersonId: person.id,
              partySize: input.partySize,
              note: input.note?.trim() || null,
              status: 'CONFIRMED',
              actorKind: stamp.actorKind,
              actorUserId: stamp.actorUserId,
              actorEventPersonId: stamp.actorEventPersonId ?? person.id,
              planExecutionId: stamp.planExecutionId,
            },
            select: { id: true },
          })

          await tx.daaliRegistrationLog.create({
            data: {
              registrationId: row.id,
              eventId: event.id,
              eventPersonId: person.id,
              action: 'CREATED',
              fromPartySize: null,
              toPartySize: input.partySize,
              ...stamp,
              actorEventPersonId: stamp.actorEventPersonId ?? person.id,
            },
          })

          const deliveryId = await enqueueNotification(tx, {
            notificationType: 'RSVP_CONFIRMED',
            eventPersonId: person.id,
            registrationId: row.id,
            subjectId: row.id,
          })

          return ok({
            registrationId: row.id,
            eventPersonId: person.id,
            partySize: input.partySize,
            seatsRemaining: seatsRemaining(event.capacity, taken + input.partySize),
            updated: false,
            deliveryId,
          })
        },
      })
  }
