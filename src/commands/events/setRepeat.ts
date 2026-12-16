import { Prisma } from '@prisma/client'
import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { lockDraft, mayAccess, isExpired } from '@/db/eventDrafts'
import { DRAFT_DETAILS_VERSION, validateDraftDetails, withRepeat, type DraftRepeat } from '@/domain/draftDetails'

/**
 * "DOES THIS EVENT REPEAT?" - THE HOST'S CHOICE, SAVED (R1; §12.153-§12.155,
 * §12.187; R1-SCOPE 3.1).
 *
 * Writes one thing: the `repeat` key of the draft's details document, or
 * removes it ("Does not repeat"). Nothing is created until publish
 * (events.publishSeries); before that the choice is kept in the draft with no
 * migration, as the approved plan says.
 *
 * NEVER FOR AI ("Daaliyah, §12.187"). A command of its own rather than a new
 * field on updateEvent, which is allowed for AI with approval: adding the
 * repeat to it would quietly widen what an AI may do (R1-SCOPE 3.1).
 *
 * THREE-PART REVIEW (§12.174):
 *   - Authorization: exactly the rule every draft save uses (events.setPageLook
 *     is the model) - a draft before sign-in through its own browser token's
 *     hash, a signed-in owner by user id, a converted draft's event only by its
 *     owner; anything else is "That draft is no longer available." Refused once
 *     the event is published. Every check comes before the one write.
 *   - Idempotency: it SETS the value, so the same request twice leaves the
 *     same state; a keyed request is recorded by runCommand, and the same key
 *     with a different input is refused, as for every command.
 *   - Actor attribution: the actor is checked (an AI is refused first) and NOT
 *     stored - the command execution record has no actor column and runCommand
 *     does not save it; the details document has no actor field. The same as
 *     every draft save today (R1-SCOPE 3.5, corrected under §12.187).
 */

export type SetRepeatInput = {
  draftId: string
  /** SHA-256 of the browser token. A HASH, never the token. */
  anonTokenHash?: string | null
  /** The choice, or null for "Does not repeat". */
  repeat: unknown
}
export type SetRepeatResult = { repeat: DraftRepeat | null }

const GONE = 'That draft is no longer available.'
const PUBLISHED = 'The repeat can’t be changed after publishing.'

export const setRepeat: Command<SetRepeatInput, SetRepeatResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<SetRepeatResult>('events.setRepeat', ctx.actor)
  if (refused) return refused

  // The shape first, before any transaction: the same strict reader every
  // details save goes through.
  let repeat: DraftRepeat | null = null
  if (input.repeat !== null && input.repeat !== undefined) {
    const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, { sections: [], repeat: input.repeat })
    if (!checked.ok) return fail<SetRepeatResult>('VALIDATION_FAILED', 'Check the repeat choice.', checked.errors)
    repeat = checked.details?.repeat ?? null
  }

  const userId = effectiveUserId(ctx.actor)
  const now = ctx.now ?? new Date()
  return runCommand({
    name: 'events.setRepeat',
    input,
    ctx,
    execute: async (tx) => {
      const draft = await lockDraft(tx, input.draftId)
      if (!draft || isExpired(draft, now) || !mayAccess(draft, { userId, tokenHash: input.anonTokenHash ?? null })) {
        return fail<SetRepeatResult>('NOT_FOUND', GONE)
      }
      if (draft.eventId) {
        const event = await tx.daaliEvent.findFirst({
          where: { id: draft.eventId, organizerUserId: userId ?? '' },
          select: { id: true, status: true, seriesId: true },
        })
        if (!userId || !event) return fail<SetRepeatResult>('NOT_FOUND', GONE)
        if (event.status !== 'DRAFT' || event.seriesId !== null) return fail<SetRepeatResult>('CONFLICT', PUBLISHED)
      }
      const details = withRepeat(draft.details, repeat)
      await tx.daaliEventDraft.update({
        where: { id: draft.id },
        data: {
          details: details === null ? Prisma.DbNull : (details as Prisma.InputJsonValue),
          detailsVersion: DRAFT_DETAILS_VERSION,
        },
      })
      return ok({ repeat })
    },
  })
}
