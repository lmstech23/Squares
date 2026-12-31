import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { lockDraft, mayAccess, isExpired } from '@/db/eventDrafts'
import { pageLookTablesReady, type PageLook } from '@/db/pageLooks'
import { SERIES_STYLE_MESSAGE } from './updateEvent'

/**
 * THE HOST'S LIGHT / DARK CHOICE (§12.134), AS A COMMAND (§12.169 decision 1).
 *
 * It used to be written by its route directly, outside the command layer - the
 * one write the architecture guard investigation (§12.168) found that an
 * agent could not make through the command boundary. Now the route calls this,
 * like every other save: the owner check is here, the request's idempotency
 * key makes a repeat safe, a keyed request leaves its command execution
 * record, and the actor is the one the route resolved.
 *
 * WHAT THE SCREEN SEES IS UNCHANGED. The editor still saves the choice the
 * moment it is clicked; the route still answers 404 for a draft that is not
 * the caller's (never 403 - "that draft exists but is not yours" is not
 * something to tell), 503 while the table is missing, and the look on success.
 *
 *   - A draft before sign-in is authorized by its browser token, as every
 *     draft save is (A2); a signed-in owner by their user id.
 *   - A converted draft's event must be the caller's own.
 *   - Only a choice the host made: Daali never writes one on its own
 *     (§12.134 item 3).
 *   - A date of a series is refused (R2, §12.252; scope 5.5, 6.1): a series
 *     has one page style, set for every date by events.setSeriesPageStyle.
 *
 * Every check comes before the one write, because runCommand commits whatever
 * was written when a command returns a failure.
 */

export type SetPageLookInput = {
  draftId: string
  /** SHA-256 of the browser token. A HASH, never the token. */
  anonTokenHash?: string | null
  look: PageLook
}

export type SetPageLookResult = {
  pageLook: PageLook
  /** False while the table does not exist yet: nothing was written. */
  kept: boolean
}

const GONE = 'That draft is no longer available.'

export const setPageLook: Command<SetPageLookInput, SetPageLookResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<SetPageLookResult>('events.setPageLook', ctx.actor)
  if (refused) return refused
  if (input.look !== 'LIGHT' && input.look !== 'DARK') {
    return fail('VALIDATION_FAILED', 'Choose Light or Dark.', [{ field: 'pageLook', message: 'Choose Light or Dark.' }])
  }
  const userId = effectiveUserId(ctx.actor)
  const now = ctx.now ?? new Date()

  return runCommand({
    name: 'events.setPageLook',
    input,
    ctx,
    execute: async (tx) => {
      const draft = await lockDraft(tx, input.draftId)
      if (!draft || isExpired(draft, now) || !mayAccess(draft, { userId, tokenHash: input.anonTokenHash ?? null })) {
        return fail<SetPageLookResult>('NOT_FOUND', GONE)
      }
      if (draft.eventId) {
        const event = await tx.daaliEvent.findFirst({
          where: { id: draft.eventId, organizerUserId: userId ?? '' },
          select: { id: true, seriesId: true },
        })
        if (!userId || !event) return fail<SetPageLookResult>('NOT_FOUND', GONE)
        if (event.seriesId) {
          return fail<SetPageLookResult>('VALIDATION_FAILED', SERIES_STYLE_MESSAGE, [{ field: 'pageLook', message: SERIES_STYLE_MESSAGE }])
        }
      }

      if (!(await pageLookTablesReady(tx))) return ok({ pageLook: input.look, kept: false })

      await tx.daaliPageLookChoice.upsert({
        where: { draftId: draft.id },
        create: { draftId: draft.id, look: input.look },
        update: { look: input.look },
      })
      return ok({ pageLook: input.look, kept: true })
    },
  })
}
