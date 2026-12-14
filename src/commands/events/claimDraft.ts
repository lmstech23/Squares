import { runCommand } from '@/lib/commands/runCommand'
import { requireOrganizer, effectiveUserId, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command, type CommandResult } from '@/lib/commands/types'
import { lockDraft, isExpired } from '@/db/eventDrafts'
import { convertLockedDraft } from './convertDraft'

/**
 * Bind an anonymous draft to the organizer who just signed in - M1a slice A2.
 *
 * THE PROMISE THIS KEEPS: "Sign in to keep your draft and access it later."
 * (addendum 12.11). Signing in must not lose the draft or restart creation.
 *
 * FOUR EFFECTS, ONE STATEMENT (12.42, ruling 5). Ownership, the retired token
 * hash, the cleared expiry and the timestamp are a single conditional UPDATE, so
 * no reader and no concurrent claim can ever see half of them. The conditions in
 * its WHERE clause are the authorization and the idempotency: a draft that is
 * already owned matches nothing.
 *
 * THE OLD COOKIE DIES HERE. `anonTokenHash` becomes NULL, and the migration's
 * CHECK forbids a row from carrying both an owner and a token hash - so a stale
 * cookie has nothing left to match, in the database rather than by convention.
 * The route clears the cookie afterwards.
 *
 * AND IT CONVERTS, IF THE DRAFT IS ALREADY COMPLETE (12.42, ruling 2). An
 * organizer who filled everything in before signing in gets their event in this
 * same request; nothing waits for another one.
 */

export type ClaimDraftInput = {
  draftId: string
  /** SHA-256 of the browser token. A HASH, never the token. */
  anonTokenHash: string
}

export type ClaimDraftResult = {
  draftId: string
  ownerUserId: string
  eventId: string | null
  converted: boolean
  alreadyClaimed: boolean
}

class ClaimDraftRollback extends Error {
  result: CommandResult<ClaimDraftResult>

  constructor(result: CommandResult<ClaimDraftResult>) {
    super('claimDraft: rolling back')
    this.name = 'ClaimDraftRollback'
    this.result = result
  }
}

export const claimDraft: Command<ClaimDraftInput, ClaimDraftResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<ClaimDraftResult>('claimDraft', ctx.actor)
  if (refused) return refused
  const denied = requireOrganizer<ClaimDraftResult>(ctx.actor)
  if (denied) return denied

  const userId = effectiveUserId(ctx.actor)!
  const now = ctx.now ?? new Date()

  try {
    return await runCommand({
      name: 'claimDraft',
      input,
      ctx,
      execute: async (tx) => {
        const row = await lockDraft(tx, input.draftId)

        if (!row) {
          throw new ClaimDraftRollback(fail<ClaimDraftResult>('NOT_FOUND', 'That draft is no longer available.'))
        }

        // EXPIRED IS GONE, cleanup or no cleanup (12.42, ruling 3). A claim must
        // not be the thing that revives it.
        if (isExpired(row, now)) {
          throw new ClaimDraftRollback(fail<ClaimDraftResult>('NOT_FOUND', 'That draft has expired.'))
        }

        // AUTHORIZATION BEFORE ANY EVENT ID IS RETURNED (12.42, ruling 2),
        // including this replay path: an already-claimed draft is this caller's
        // business only if this caller owns it.
        if (row.ownerUserId) {
          if (row.ownerUserId !== userId) {
            throw new ClaimDraftRollback(
              fail<ClaimDraftResult>('NOT_FOUND', 'That draft is no longer available.'),
            )
          }
          // Idempotent: a second tab finishing sign-in gets the same answer.
          // It may still need converting, if the first claim found it
          // incomplete and a save has completed it since.
          let eventId = row.eventId
          let converted = false
          if (!eventId) {
            const outcome = await convertLockedDraft(tx, row, now)
            if (outcome.converted) {
              eventId = outcome.eventId
              converted = true
            } else if (outcome.reason === 'ALREADY') {
              eventId = outcome.eventId
            }
          }
          return ok<ClaimDraftResult>({ draftId: row.id, ownerUserId: userId, eventId, converted, alreadyClaimed: true })
        }

        if (!row.anonTokenHash || row.anonTokenHash !== input.anonTokenHash) {
          throw new ClaimDraftRollback(
            fail<ClaimDraftResult>('NOT_FOUND', 'That draft is no longer available.'),
          )
        }

        // THE CLAIM. One statement; the WHERE clause is the race guard.
        const claimed = await tx.$executeRaw`
          UPDATE daali_event_drafts
             SET "ownerUserId"   = ${userId},
                 "anonTokenHash" = NULL,
                 "expiresAt"     = NULL,
                 "claimedAt"     = ${now},
                 "updatedAt"     = ${now}
           WHERE "id" = ${row.id}
             AND "ownerUserId" IS NULL
             AND "anonTokenHash" = ${input.anonTokenHash}`

        if (claimed !== 1) {
          // Somebody claimed it between the lock and here, which the lock makes
          // impossible - so this is a bug, not a user error. Thrown, because a
          // returned failure would commit.
          throw new ClaimDraftRollback(
            fail<ClaimDraftResult>('CONFLICT', 'That draft could not be claimed just now. Try again.'),
          )
        }

        const owned = await lockDraft(tx, row.id)
        let eventId: string | null = null
        let converted = false
        if (owned) {
          const outcome = await convertLockedDraft(tx, owned, now)
          if (outcome.converted) {
            eventId = outcome.eventId
            converted = true
          } else if (outcome.reason === 'ALREADY') {
            eventId = outcome.eventId
          }
        }

        return ok<ClaimDraftResult>({ draftId: row.id, ownerUserId: userId, eventId, converted, alreadyClaimed: false })
      },
    })
  } catch (e) {
    if (e instanceof ClaimDraftRollback) return e.result
    throw e
  }
}
