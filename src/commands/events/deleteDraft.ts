import { runCommand } from '@/lib/commands/runCommand'
import { requireOrganizer, effectiveUserId } from '@/lib/commands/authorize'
import { fail, ok, type Command, type CommandResult } from '@/lib/commands/types'
import { lockDraft, isExpired } from '@/db/eventDrafts'

/**
 * Delete an unfinished draft - M1a slice A2 (addendum 12.5 C-7, 12.6).
 *
 * SIGNED-IN DRAFTS DO NOT EXPIRE, so the organizer needs a way to be rid of
 * one. That is what this is, and it is owner-only.
 *
 * A HARD DELETE, not a flag. There is no soft-delete column: a flagged row
 * would need a second reaper, and A2's cleanup is scoped to expired anonymous
 * rows only (12.42, ruling 7).
 *
 * A CONVERTED DRAFT IS NOT DELETED HERE. It is the provenance of a real event
 * and the row that stops a second event being made from the same draft (12.41,
 * ruling 3); it goes when its event goes, by the cascade in the migration. The
 * event-delete command for the host area's trash can is a later slice's, and
 * this command points at it rather than quietly doing half of it.
 */

export type DeleteDraftInput = { draftId: string }
export type DeleteDraftResult = { draftId: string; deleted: boolean }

class DeleteDraftRollback extends Error {
  result: CommandResult<DeleteDraftResult>

  constructor(result: CommandResult<DeleteDraftResult>) {
    super('deleteDraft: rolling back')
    this.name = 'DeleteDraftRollback'
    this.result = result
  }
}

export const deleteDraft: Command<DeleteDraftInput, DeleteDraftResult> = async (input, ctx) => {
  const denied = requireOrganizer<DeleteDraftResult>(ctx.actor)
  if (denied) return denied

  const userId = effectiveUserId(ctx.actor)!
  const now = ctx.now ?? new Date()

  try {
    return await runCommand({
      name: 'deleteDraft',
      input,
      ctx,
      execute: async (tx) => {
        const row = await lockDraft(tx, input.draftId)

        if (!row || isExpired(row, now) || row.ownerUserId !== userId) {
          throw new DeleteDraftRollback(
            fail<DeleteDraftResult>('NOT_FOUND', 'That draft is no longer available.'),
          )
        }

        if (row.eventId) {
          throw new DeleteDraftRollback(
            fail<DeleteDraftResult>(
              'ILLEGAL_TRANSITION',
              'This draft is already an event. Delete the event instead.',
              { eventId: row.eventId },
            ),
          )
        }

        await tx.daaliEventDraft.delete({ where: { id: row.id } })
        return ok<DeleteDraftResult>({ draftId: row.id, deleted: true })
      },
    })
  } catch (e) {
    if (e instanceof DeleteDraftRollback) return e.result
    throw e
  }
}
