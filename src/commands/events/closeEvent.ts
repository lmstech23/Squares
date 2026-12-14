import { prisma } from '@/lib/prisma'
import { runCommand } from '@/lib/commands/runCommand'
import { requireOrganizer, requireOwnership, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { canTransition } from '@/domain/eventStatus'

export type CloseEventInput = { eventId: string }
export type CloseEventResult = { eventId: string; status: 'CLOSED' }

export const closeEvent: Command<CloseEventInput, CloseEventResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<CloseEventResult>('closeEvent', ctx.actor)
  if (refused) return refused
  const denied = requireOrganizer<CloseEventResult>(ctx.actor)
  if (denied) return denied

  const event = await prisma.daaliEvent.findUnique({
    where: { id: input.eventId },
    select: { id: true, organizerUserId: true, status: true },
  })
  if (!event) return fail('NOT_FOUND', 'That event no longer exists.')

  const notYours = requireOwnership<CloseEventResult>(ctx.actor, event)
  if (notYours) return notYours

  if (event.status === 'CLOSED') return ok({ eventId: event.id, status: 'CLOSED' as const })

  if (!canTransition(event.status, 'CLOSED')) {
    // CLOSING IS NOT CANCELLING (T1): a cancelled event stays cancelled.
    return fail(
      'ILLEGAL_TRANSITION',
      event.status === 'CANCELLED' ? 'This event is cancelled.' : 'Only a published event can be closed.',
    )
  }

  return runCommand({
    name: 'closeEvent',
    input,
    ctx,
    eventId: event.id,
    execute: async (tx) => {
      await tx.daaliEvent.update({ where: { id: event.id }, data: { status: 'CLOSED' } })
      return ok({ eventId: event.id, status: 'CLOSED' as const })
    },
  })
}
