/**
 * Everything that must happen BEFORE a flyer is read - M1a slice D1, split out
 * and extended under §12.89 item b.
 *
 * WHY THIS IS A SEPARATE COMMAND. In D1 the reader cost nothing, so the whole
 * sequence - cover, ceiling, count, limits, read, merge - could sit in one
 * transaction with the reading already done by the time the command ran. A
 * reader that bills cannot work that way:
 *
 *   - the money has to be RESERVED before the call, or two uploads arriving in
 *     the same second both read a spend under $5 and both spend;
 *   - the limits have to be decided before the call, or a reading an organizer
 *     was never allowed to make has already been paid for;
 *   - and the transaction must NOT be open across the call, because that holds
 *     a lock on the draft row and a pooled connection for the length of a
 *     network round trip.
 *
 * So the order is now: this command, then the reader, then `attachFlyer`.
 *
 * THE SEQUENCE INSIDE IS UNCHANGED AND STILL A RULING:
 *
 *   1. lock the draft            saves, claims and uploads serialize
 *   2. patch the cover           §12.73/§12.74 - "your flyer is saved"
 *   3. the spending ceiling      $5 a day, NO exemption, ever (§12.75)
 *   4. count the reading         before the reader, so No cannot refund it
 *   5. the three limits          §12.7
 *   6. reserve the money         what §12.89 item b adds
 *
 * ONE DECISION PATH FOR BOTH READERS. The stand-in reserves nothing because it
 * costs nothing, and takes every other step identically. Two paths - one
 * "cheap", one "billing" - is how the limits would drift apart, and the
 * limits are the part that must not drift.
 *
 * A REFUSAL IS NOT AN ERROR. The draft is fine and the flyer is attached, so a
 * refusal comes back as data with the approved reason, exactly as in D1.
 */

import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { lockDraft, mayAccess, isExpired } from '@/db/eventDrafts'
import {
  addSpendMicros,
  countReadAttempt,
  hashSubject,
  rollBackReadAttempt,
  spentTodayMicros,
  type CountedSubject,
} from '@/db/flyerReadQuota'
import { decide, isScanExempt, type QuotaRefusal } from '@/domain/flyer/quota'
import { eventReplacementRefusal, lockEventForFlyer } from '@/db/eventFlyerTarget'
import { pageLookTablesReady } from '@/db/pageLooks'
import { isPalette, type FlyerPalette } from '@/domain/flyer/palette'

export type BeginFlyerReadInput = {
  draftId: string
  anonTokenHash?: string | null
  /** The flyer, already checked and stored by the route. */
  flyer: {
    flyerId: string
    storagePath: string
    publicPath: string
    width: number
    height: number
  }
  /**
   * What this reading will be charged if it happens, in micros. Zero for the
   * stand-in, which bills nothing, and the configured model's reservation for
   * the real reader.
   */
  reserveMicros: number
  /** The network address, already hashed by the route. Never raw here. */
  ipHash: string
  /** The anonymous session's token hash, when there is no signed-in organizer. */
  sessionHash: string | null
  /**
   * True for "Upload new flyer" (§12.108). The cover is then NOT patched here:
   * it changes only together with the details the organizer confirms (H-021),
   * so a declined, cancelled, refused or failed reading leaves the draft and
   * its cover exactly as they were.
   */
  replacing?: boolean
  /**
   * The flyer's own colours (§12.133, §12.134), worked out by the route from
   * the uploaded bytes, or null when they could not be. Kept by THIS command,
   * in its transaction (§12.169 decision 1) - never by the route.
   */
  palette?: FlyerPalette | null
}

/** A flyer id as the route mints it: 32 hex characters. */
const FLYER_ID = /^[a-f0-9]{32}$/

export type BeginFlyerReadResult = {
  draftId: string
  flyerId: string
  /** The one permanent address. */
  coverImageUrl: string
  /** Set when a limit stopped the reading. The flyer is still attached. */
  refusal: QuotaRefusal | null
  /**
   * What was written to the ledger before the call, in micros. The caller
   * reconciles against exactly this number, so a changed price or model
   * between the two calls cannot make the correction wrong.
   */
  reservedMicros: number
}

/** The installation is one row a day; its subject string is a constant. */
export const INSTALLATION_SUBJECT = 'daali'

/**
 * The subjects one reading counts against.
 *
 * COMPUTED FROM THE INPUTS, IN ONE PLACE, so this command and `attachFlyer`
 * cannot disagree about which rows to roll back. The route never supplies them
 * and could not be trusted to.
 */
export function subjectsFor(input: {
  userId: string | null
  sessionHash: string | null
  draftId: string
  ipHash: string
}): CountedSubject[] {
  const kind = input.userId ? 'ORGANIZER' : 'ANON_SESSION'
  return [
    {
      kind,
      hash: hashSubject(kind, input.userId ?? input.sessionHash ?? input.draftId),
    },
    { kind: 'IP', hash: hashSubject('IP', input.ipHash) },
  ]
}

export const beginFlyerRead: Command<BeginFlyerReadInput, BeginFlyerReadResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<BeginFlyerReadResult>('events.beginFlyerRead', ctx.actor)
  if (refused) return refused
  return runCommand({
    name: 'events.beginFlyerRead',
    input,
    ctx,
    execute: async (tx) => {
      const now = ctx.now ?? new Date()
      const userId = effectiveUserId(ctx.actor)

      // 1. THE LOCK FIRST, before anything is read or decided.
      const draft = await lockDraft(tx, input.draftId)
      if (!draft) return fail('NOT_FOUND', 'That draft no longer exists.')
      if (!mayAccess(draft, { userId, tokenHash: input.anonTokenHash ?? null })) {
        return fail('FORBIDDEN', 'That draft belongs to someone else.')
      }
      if (isExpired(draft, now)) return fail('NOT_FOUND', 'That draft has expired.')
      if (draft.eventId) {
        // A CONVERTED DRAFT takes a REPLACEMENT flyer only, onto its event, and
        // only while that event is unpublished and the caller owns it (§12.111
        // R8, §12.116 ruling 4). Nothing is written to the event here: the
        // cover waits for the organizer's answer, as on a draft (H-021).
        if (!input.replacing) {
          return fail('DRAFT_CONVERTED', 'That draft is now an event.', { eventId: draft.eventId })
        }
        const event = await lockEventForFlyer(tx, draft.eventId)
        const refused = eventReplacementRefusal<BeginFlyerReadResult>(event, userId)
        if (refused) return refused
      }

      // 1b. THE FLYER'S OWN COLOURS (§12.133, §12.134), now in the upload's own
      // command (§12.169 decision 1): written only once the caller is known to
      // be allowed, and in this transaction. Never in the way - no colours, a
      // malformed set, or a database without the table, and nothing is written.
      // A repeat for the same flyer changes nothing (the colours come from the
      // image, which never changes under a flyer id).
      if (
        input.palette &&
        FLYER_ID.test(input.flyer.flyerId) &&
        isPalette(input.palette) &&
        (await pageLookTablesReady(tx))
      ) {
        await tx.daaliFlyerPalette.upsert({
          where: { flyerId: input.flyer.flyerId },
          create: { flyerId: input.flyer.flyerId, colors: input.palette.colors, dark: input.palette.dark },
          update: {},
        })
      }

      // 2. THE COVER, BEFORE ANY READING. Every path below keeps the flyer.
      // NOT FOR "Upload new flyer" (§12.108, H-021): there the cover waits for
      // the organizer's answer and is applied with the details, never alone.
      if (!input.replacing) await tx.daaliEventDraft.update({
        where: { id: draft.id },
        data: {
          coverFlyerId: input.flyer.flyerId,
          coverStoragePath: input.flyer.storagePath,
          coverImageUrl: input.flyer.publicPath,
          coverImageWidth: input.flyer.width,
          coverImageHeight: input.flyer.height,
          coverSource: 'FLYER',
          lastSavedAt: now,
        },
      })

      const base = {
        draftId: draft.id,
        flyerId: input.flyer.flyerId,
        coverImageUrl: input.flyer.publicPath,
      }

      const installationHash = hashSubject('INSTALLATION', INSTALLATION_SUBJECT)

      // 3. THE CEILING. Read before anything is counted, and never exempt.
      const spent = await spentTodayMicros(tx, installationHash, now)

      // 4. COUNT THE ATTEMPT, before the reader is called.
      const subjects = subjectsFor({
        userId,
        sessionHash: input.sessionHash,
        draftId: draft.id,
        ipHash: input.ipHash,
      })
      const counts = await countReadAttempt(tx, subjects, now)

      // 5. THE DECISION, over the counts just written.
      const kind = userId ? 'ORGANIZER' : 'ANON_SESSION'
      const verdict = decide({
        spentMicros: spent,
        estimateMicros: input.reserveMicros,
        subject: { kind, count: counts[kind] ?? 0 },
        ip: { count: counts.IP ?? 0 },
        exempt: isScanExempt(userId),
      })

      if (!verdict.allowed) {
        // A CEILING REFUSAL IS DAALI'S OWN FAILURE (§12.7), so the attempt is
        // rolled back. A per-subject refusal is NOT: the organizer has used
        // their allowance, and the committed count is what keeps it used.
        if (verdict.refusal.kind === 'SPEND_CEILING') {
          await rollBackReadAttempt(tx, subjects, now)
        }
        return ok({ ...base, refusal: verdict.refusal, reservedMicros: 0 })
      }

      // 6. RESERVE. Written before the call returns, so a second upload
      // arriving meanwhile sees the money as already committed.
      if (input.reserveMicros > 0) {
        await addSpendMicros(tx, installationHash, input.reserveMicros, now)
      }

      return ok({ ...base, refusal: null, reservedMicros: Math.max(input.reserveMicros, 0) })
    },
  })
}
