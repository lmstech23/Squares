import { runCommand } from '@/lib/commands/runCommand'
import { requireOrganizer, effectiveUserId, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command, type CommandResult } from '@/lib/commands/types'
import { lockDraft, isExpired } from '@/db/eventDrafts'
import { prisma } from '@/lib/prisma'
import { flyerStore, storagePathIsSafe } from '@/lib/flyer/storage'
import { pageLookTablesReady } from '@/db/pageLooks'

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
 * THE STORED FLYER IMAGE GOES WITH IT (§12.124 T3: "Deleting removes the
 * draft and its stored flyer image"). Removed AFTER the row's transaction
 * commits, so a failed delete never leaves a draft pointing at a missing
 * file; and only when no other draft or event refers to the same file. Only
 * the draft's own current flyer is removed: older replaced flyers are the
 * deferred orphan clean-up (H-018), which is not authorized.
 *
 * OWNER-ONLY, ON THE SERVER: a signed-in organizer, and the row's own
 * `ownerUserId`. Anyone else - another organizer, an anonymous visitor -
 * gets the same NOT_FOUND as a draft that does not exist.
 *
 * WHATEVER THE RECORD UNDERNEATH (§12.127 small detail 6; §12.116 ruling 4).
 * A draft that has become an event but is not published is still the
 * organizer's draft: deleting it deletes the event, and the draft row,
 * sections, VIP packages and ticket types go with it by cascade. Refused
 * (ILLEGAL_TRANSITION) once the event is published, or when anything outside
 * the organizer's own work depends on it - a registration or a page address.
 */

export type DeleteDraftInput = { draftId: string }
export type DeleteDraftResult = {
  draftId: string
  deleted: boolean
  /** The draft's stored flyer image was removed (false when it had none). */
  imageRemoved?: boolean
}

class DeleteDraftRollback extends Error {
  result: CommandResult<DeleteDraftResult>

  constructor(result: CommandResult<DeleteDraftResult>) {
    super('deleteDraft: rolling back')
    this.name = 'DeleteDraftRollback'
    this.result = result
  }
}

export const deleteDraft: Command<DeleteDraftInput, DeleteDraftResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<DeleteDraftResult>('deleteDraft', ctx.actor)
  if (refused) return refused
  const denied = requireOrganizer<DeleteDraftResult>(ctx.actor)
  if (denied) return denied

  const userId = effectiveUserId(ctx.actor)!
  const now = ctx.now ?? new Date()

  let storagePath = null as string | null
  let eventStoragePath = null as string | null
  let result: CommandResult<DeleteDraftResult>
  try {
    result = await runCommand({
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
          // WHATEVER THE RECORD UNDERNEATH (§12.127 small detail 6, with
          // §12.116 ruling 4): a draft that has become an event is still the
          // organizer's draft until it is published. Owner only, unpublished
          // only, and never an event any guest or address depends on.
          const event = await tx.daaliEvent.findUnique({
            where: { id: row.eventId },
            select: { id: true, organizerUserId: true, status: true, publishedAt: true, coverStoragePath: true },
          })
          if (!event || event.organizerUserId !== userId) {
            throw new DeleteDraftRollback(
              fail<DeleteDraftResult>('NOT_FOUND', 'That draft is no longer available.'),
            )
          }
          const dependents =
            (await tx.daaliRegistration.count({ where: { eventId: event.id } })) +
            (await tx.daaliVanityPath.count({ where: { daaliEventId: event.id } }))
          if (event.status !== 'DRAFT' || event.publishedAt !== null || dependents > 0) {
            throw new DeleteDraftRollback(
              fail<DeleteDraftResult>(
                'ILLEGAL_TRANSITION',
                'This event has been published and can’t be deleted here.',
                { eventId: event.id },
              ),
            )
          }
          const stored = await tx.daaliEventDraft.findUnique({
            where: { id: row.id },
            select: { coverStoragePath: true },
          })
          storagePath = stored?.coverStoragePath ?? null
          eventStoragePath = event.coverStoragePath
          // The draft row, sections, VIP packages and ticket types go with it
          // (ON DELETE CASCADE).
          await tx.daaliEvent.delete({ where: { id: event.id } })
          return ok<DeleteDraftResult>({ draftId: row.id, deleted: true })
        }

        const stored = await tx.daaliEventDraft.findUnique({
          where: { id: row.id },
          select: { coverStoragePath: true },
        })
        storagePath = stored?.coverStoragePath ?? null
        await tx.daaliEventDraft.delete({ where: { id: row.id } })
        return ok<DeleteDraftResult>({ draftId: row.id, deleted: true })
      },
    })
  } catch (e) {
    if (e instanceof DeleteDraftRollback) return e.result
    throw e
  }

  const paths = [...new Set([storagePath, eventStoragePath].filter((p): p is string => Boolean(p)))]
  if (!result.ok || paths.length === 0) return result
  let removed = false
  for (const path of paths) removed = (await removeImage(path)) || removed
  return ok<DeleteDraftResult>({ ...result.data, imageRemoved: removed })
}

/**
 * Remove a deleted draft's flyer file, unless something still refers to it.
 * A failure to remove is reported as `false`, not thrown: the draft is
 * already gone, and an organizer must not be told a delete failed when it
 * did not.
 */
async function removeImage(path: string): Promise<boolean> {
  if (!storagePathIsSafe(path)) return false
  const stillUsed =
    (await prisma.daaliEventDraft.count({ where: { coverStoragePath: path } })) +
    (await prisma.daaliEvent.count({ where: { coverStoragePath: path } }))
  if (stillUsed > 0) return false
  try {
    await flyerStore().remove(path)
  } catch {
    return false
  }
  // The flyer's colours go with the flyer (§12.133). Best effort: the image
  // is already gone, and a leftover row names nothing anyone can see.
  const flyerId = /^flyers\/([a-f0-9]{32})\.[a-z]+$/.exec(path)?.[1]
  if (flyerId && (await pageLookTablesReady().catch(() => false))) {
    await prisma.daaliFlyerPalette.deleteMany({ where: { flyerId } }).catch(() => {})
  }
  return true
}
