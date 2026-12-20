import { Prisma } from '@prisma/client'
import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { lockDraft, mayAccess, isExpired } from '@/db/eventDrafts'
import { DRAFT_DETAILS_VERSION, validateDraftDetails, withSchedule } from '@/domain/draftDetails'
import type { DraftSchedule } from '@/domain/scheduling/schedule'

/**
 * THE SCHEDULING STEP'S CHOICE, SAVED (G7; SCHEDULING-INTERFACE.md; scope §2.7).
 *
 * Writes one thing: the `schedule` key of the draft's details document, or
 * removes it (no schedule, or "One time"). R1's `repeat` key is removed in the
 * same write: a draft holds one or the other. Nothing is created until publish
 * (events.publishSeries); the event's own date and times are saved by the
 * editor's ordinary details save, from the schedule's first session.
 *
 * NEVER FOR AI: the same choice as events.setRepeat ("Daaliyah, §12.187"), in
 * its scheduling shape. A command of its own for the same reason: updateDraft
 * and updateEvent are allowed for AI with approval, and adding the schedule to
 * them would quietly widen what an AI may do.
 *
 * THREE-PART REVIEW (§12.174), exactly events.setRepeat's:
 *   - Authorization: a draft before sign-in through its own browser token's
 *     hash, a signed-in owner by user id, a converted draft's event only by its
 *     owner; anything else is "That draft is no longer available." Refused once
 *     the event is published. Every check comes before the one write.
 *   - Idempotency: it SETS the value, so the same request twice leaves the
 *     same state; a keyed request is recorded by runCommand.
 *   - Actor attribution: the actor is checked (an AI is refused first) and NOT
 *     stored, as for every draft save today (R1-SCOPE 3.5).
 */

export type SetScheduleInput = {
  draftId: string
  /** SHA-256 of the browser token. A HASH, never the token. */
  anonTokenHash?: string | null
  /** The schedule, or null for none. */
  schedule: unknown
}
export type SetScheduleResult = { schedule: DraftSchedule | null }

const GONE = 'That draft is no longer available.'
const PUBLISHED = 'The schedule can’t be changed after publishing.'

export const setSchedule: Command<SetScheduleInput, SetScheduleResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<SetScheduleResult>('events.setSchedule', ctx.actor)
  if (refused) return refused

  // The shape first, before any transaction: the same strict reader every
  // details save goes through.
  let schedule: DraftSchedule | null = null
  if (input.schedule !== null && input.schedule !== undefined) {
    const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, { sections: [], schedule: input.schedule })
    if (!checked.ok) return fail<SetScheduleResult>('VALIDATION_FAILED', 'Check the schedule.', checked.errors)
    schedule = checked.details?.schedule ?? null
  }

  const userId = effectiveUserId(ctx.actor)
  const now = ctx.now ?? new Date()
  return runCommand({
    name: 'events.setSchedule',
    input,
    ctx,
    execute: async (tx) => {
      const draft = await lockDraft(tx, input.draftId)
      if (!draft || isExpired(draft, now) || !mayAccess(draft, { userId, tokenHash: input.anonTokenHash ?? null })) {
        return fail<SetScheduleResult>('NOT_FOUND', GONE)
      }
      if (draft.eventId) {
        const event = await tx.daaliEvent.findFirst({
          where: { id: draft.eventId, organizerUserId: userId ?? '' },
          select: { id: true, status: true, seriesId: true },
        })
        if (!userId || !event) return fail<SetScheduleResult>('NOT_FOUND', GONE)
        if (event.status !== 'DRAFT' || event.seriesId !== null) return fail<SetScheduleResult>('CONFLICT', PUBLISHED)
      }
      const details = withSchedule(draft.details, schedule)
      await tx.daaliEventDraft.update({
        where: { id: draft.id },
        data: {
          details: details === null ? Prisma.DbNull : (details as Prisma.InputJsonValue),
          detailsVersion: DRAFT_DETAILS_VERSION,
        },
      })
      return ok({ schedule })
    },
  })
}
