import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import {
  isDraftEntryPath, UNSUPPORTED_ENTRY_PATH, type DraftEntryPath,
} from '@/domain/draftEntry'
import { fail, ok, type Command, type CommandResult } from '@/lib/commands/types'
import { draftLifetime } from '@/domain/draftToken'
import { countAnonDraftCreate, anonDraftLimit } from '@/db/anonDraftQuota'

/**
 * Start a draft - M1a slice A2.
 *
 * NO SIGN-IN REQUIRED, and none offered as a condition: sign-in is required
 * only to publish (addendum 3.8, 12.11). An anonymous create stores the SHA-256
 * of a token the route puts in one HttpOnly cookie; the token itself never
 * reaches this layer or the database.
 *
 * TWO ENTRY PATHS ARE OPEN: FLYER and, since §12.57, MANUAL - "Build it
 * yourself", the same draft with no flyer. The enum has carried all three
 * since A2 precisely so that opening one would be an addition rather than a
 * rewrite (12.42, ruling 4), so this needed no migration. DESCRIBED is still
 * refused by the server because it is not built. Correcting an uploaded
 * flyer's details by hand happens inside the Flyer-to-Event experience and is
 * not a separate entry path.
 *
 * REPLACEMENT IS CREATE-THEN-DISCARD (12.41, ruling 4). Starting again from the
 * landing page gives a CLEAN draft - no title, date, venue, sections, styling
 * or cover carried over - and the previous unclaimed anonymous draft is deleted
 * only after the new row exists, in the same transaction. A failure anywhere
 * rolls back and the organizer still has what they had. A CLAIMED draft is
 * never discarded: a signed-in organizer may hold several (12.5, C-7).
 */

export type CreateDraftInput = {
  /**
   * How the organizer started. FLYER is "Upload your flyer"; MANUAL is "Build
   * it yourself" (§12.57), which opens the same editor with nothing in it.
   * DESCRIBED - "Describe your event" - is not built and is still refused.
   */
  source: DraftEntryPath
  /** SHA-256 of the new browser token. Required for an anonymous create. */
  anonTokenHash?: string | null
  /** SHA-256 of the token the browser already had, when replacing. */
  replaceTokenHash?: string | null
  /** HMAC of the caller's address. Required for an anonymous create. */
  ipHash?: string | null
  /** SHA-256 of the request key. What IDENTIFIES this request - see below. */
  requestKeyDigest?: string | null
}

export type CreateDraftResult = {
  draftId: string
  claimed: boolean
  expiresAt: string | null
  maxAgeSeconds: number | null
  replacedPrevious: boolean
}

/** Thrown so the transaction rolls back; converted to a result by the catch. */
class CreateDraftRollback extends Error {
  result: CommandResult<CreateDraftResult>

  constructor(result: CommandResult<CreateDraftResult>) {
    super('createDraft: rolling back')
    this.name = 'CreateDraftRollback'
    this.result = result
  }
}

export const createDraft: Command<CreateDraftInput, CreateDraftResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<CreateDraftResult>('createDraft', ctx.actor)
  if (refused) return refused
  // M1a accepts the two entry paths the landing page offers (§12.57). Checked
  // before anything opens a transaction.
  //
  // NO MIGRATION WAS NEEDED FOR THIS. `daali_event_draft_source` was created
  // with FLYER, DESCRIBED and MANUAL in A2's migration, so MANUAL is already a
  // value the column accepts; what refused it was this guard and the route's.
  if (!isDraftEntryPath(input.source)) {
    return fail('VALIDATION_FAILED', UNSUPPORTED_ENTRY_PATH, [
      { field: 'source', message: 'Unsupported entry path.' },
    ])
  }

  const userId = effectiveUserId(ctx.actor)
  const now = ctx.now ?? new Date()

  if (!userId && !input.anonTokenHash) {
    return fail('VALIDATION_FAILED', 'A draft needs either a signed-in organizer or a browser token.')
  }

  try {
    return await runCommand({
      name: 'createDraft',
      /**
       * WHAT IDENTIFIES THIS REQUEST, AND WHAT MERELY TRAVELS WITH IT
       * (12.44, ruling 1).
       *
       * `runCommand` hashes this object and refuses a retry whose hash differs
       * from the first attempt's - that is how it catches "same key, different
       * data". So only the things that make this request THIS request belong
       * here: the entry path and the digest of the request key.
       *
       * THE ADDRESS HASH IS DELIBERATELY ABSENT. It changes when a phone leaves
       * Wi-Fi for cellular, and including it turned the retry that idempotency
       * exists to serve into a 409. The quota still counts by address inside
       * `execute`; the retry no longer depends on where the organizer is
       * standing.
       *
       * The token hash is absent for the same reason: it is DERIVED from the
       * key, so the key's digest already pins it, and a browser that retries
       * with the same key gets the same token either way.
       */
      input: { source: input.source, requestKeyDigest: input.requestKeyDigest ?? null },
      ctx,
      execute: async (tx) => {
        // THE LIMIT, FIRST, AND ONLY FOR AN UNAUTHENTICATED CALLER. Signed-in
        // organizers are exempt (12.42, ruling 1). Nothing is written before
        // this, so a refusal commits nothing of its own.
        if (!userId) {
          if (!input.ipHash) {
            throw new CreateDraftRollback(
              fail<CreateDraftResult>('INTERNAL', 'Could not start a draft just now.'),
            )
          }
          const quota = await countAnonDraftCreate(tx, input.ipHash, now, anonDraftLimit())
          if (!quota.allowed) {
            // THROWN: the increment above must roll back, and `runCommand`
            // commits a RETURNED failure (open engineering item 1).
            throw new CreateDraftRollback(
              fail<CreateDraftResult>(
                'RATE_LIMITED',
                'Too many drafts have been started from this network today.',
                { limit: quota.limit },
              ),
            )
          }
        }

        const life = userId ? null : draftLifetime(now)

        const created = await tx.daaliEventDraft.create({
          data: {
            source: input.source,
            ownerUserId: userId ?? null,
            anonTokenHash: userId ? null : input.anonTokenHash!,
            claimedAt: userId ? now : null,
            expiresAt: life ? life.expiresAt : null,
            detailsVersion: 1,
          },
          select: { id: true },
        })

        // DISCARD AFTER THE NEW ROW EXISTS, never before, and only an
        // unclaimed anonymous row. A claimed draft belongs to an account and is
        // left alone (12.41, ruling 4).
        let replacedPrevious = false
        if (input.replaceTokenHash && input.replaceTokenHash !== input.anonTokenHash) {
          const removed = await tx.$executeRaw`
            DELETE FROM daali_event_drafts
             WHERE "anonTokenHash" = ${input.replaceTokenHash}
               AND "ownerUserId" IS NULL
               AND "eventId" IS NULL`
          replacedPrevious = removed > 0
        }

        return ok({
          draftId: created.id,
          claimed: Boolean(userId),
          expiresAt: life ? life.expiresAt.toISOString() : null,
          maxAgeSeconds: life ? life.maxAgeSeconds : null,
          replacedPrevious,
        })
      },
    })
  } catch (e) {
    if (e instanceof CreateDraftRollback) return e.result
    throw e
  }
}
