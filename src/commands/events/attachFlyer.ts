import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { lockDraft, mayAccess, isExpired } from '@/db/eventDrafts'
import { rollBackReadAttempt, addSpendMicros, hashSubject } from '@/db/flyerReadQuota'
import type { QuotaRefusal } from '@/domain/flyer/quota'
import { INSTALLATION_SUBJECT, subjectsFor } from './beginFlyerRead'
import {
  applyPlan,
  applyReading,
  parseFieldOrigins,
  planReplacement,
  type FieldOrigins,
  type ReadableField,
  type ReadingValues,
} from '@/domain/flyer/provenance'
import { planEditorValues, type DatePopulation } from '@/domain/flyer/readingPlan'
import { shouldSetZoneFromCity, zoneForCity } from '@/domain/flyer/cityZone'
import type { FlyerExtraction } from '@/domain/flyer/readingPlan'

/**
 * What a reading does once it has happened - M1a slice D1, narrowed under
 * §12.89 item b.
 *
 * THE SECOND OF TWO COMMANDS. `beginFlyerRead` runs first: it locks the draft,
 * patches the cover, checks the ceiling, counts the attempt, applies the three
 * limits and RESERVES the money. The reader runs between them. This command
 * then reconciles the reservation to what the reading actually cost and does
 * the merge.
 *
 * WHY THE SPLIT, in one line: a reader that bills must have its money reserved
 * before the call, and the transaction must not be held open across it. The
 * reasoning is in `beginFlyerRead`.
 *
 * THE ORDER HERE, and each step is a ruling:
 *
 *   1. lock the draft                 saves and uploads still serialize
 *   2. reconcile the reservation      §12.75 - reserve before, correct after
 *   3. merge, or hold for Yes/No      §12.72, §12.79
 *
 * DALI'S OWN FAILURE ROLLS THE COUNT BACK (§12.7). A reader that errored or
 * returned nothing has not consumed anybody's allowance, and its reservation is
 * released in full. A reading the organizer DECLINES has consumed one (§12.75)
 * - which is why the count is written before the reader and nothing refunds it
 * afterwards.
 *
 * THE COVER IS ALREADY SET by the time this runs, which is what makes "your
 * flyer is saved" true on every path through here, including the failures.
 */

export type AttachFlyerInput = {
  draftId: string
  anonTokenHash?: string | null
  /** The flyer, already checked, stored and attached by `beginFlyerRead`. */
  flyer: { flyerId: string; publicPath: string }
  /** The reading, or null if the reader could not read it at all. */
  reading: {
    extraction: FlyerExtraction
    /**
     * What the reading actually cost, in micros, from the reader's own token
     * counts. Zero for the stand-in, which bills nothing.
     */
    actualMicros: number
  } | null
  /**
   * What `beginFlyerRead` wrote to the ledger before the call. The correction
   * is `actualMicros - reservedMicros`, so this must be the number that command
   * returned and not a recomputed estimate.
   */
  reservedMicros: number
  /** The network address, already hashed by the route. Never raw here. */
  ipHash: string
  /** The anonymous session's token hash, when there is no signed-in organizer. */
  sessionHash: string | null
  /**
   * True when this flyer replaces one already on the draft - "Scan different
   * flyer" (12.72). The merge is then a PLAN awaiting Yes or No, not a write.
   */
  replacing: boolean
}

export type AttachFlyerResult = {
  draftId: string
  flyerId: string
  /** The one permanent address. */
  coverImageUrl: string
  /**
   * Always null here. A limit refusal happens in `beginFlyerRead`, before a
   * reading exists; the field stays so the route's response shape, which the
   * editor reads, is one object with one set of keys on every path.
   */
  refusal: QuotaRefusal | null
  /** True when the reader could not read the flyer at all - the "Oops..." page. */
  unreadable: boolean
  /** Fields written now. Empty when a Yes/No is pending or nothing was read. */
  applied: ReadingValues
  /**
   * The replacement plan, when one is pending. The editor shows the approved
   * confirmation box and calls back with Yes or No.
   */
  pending: {
    replace: ReadingValues
    clear: ReadableField[]
    keep: ReadableField[]
  } | null
  /** Why the date field is empty, for the record. NEVER SHOWN (12.79). */
  datePopulation: DatePopulation | null
}

export const attachFlyer: Command<AttachFlyerInput, AttachFlyerResult> = (input, ctx) =>
  runCommand({
    name: 'events.attachFlyer',
    input,
    ctx,
    execute: async (tx) => {
      const now = ctx.now ?? new Date()
      const userId = effectiveUserId(ctx.actor)

      // 1. THE LOCK FIRST. The cover is already set; this serializes the merge
      // against a concurrent save of the same draft.
      const draft = await lockDraft(tx, input.draftId)
      if (!draft) return fail('NOT_FOUND', 'That draft no longer exists.')
      if (!mayAccess(draft, { userId, tokenHash: input.anonTokenHash ?? null })) {
        return fail('FORBIDDEN', 'That draft belongs to someone else.')
      }
      if (isExpired(draft, now)) {
        return fail('NOT_FOUND', 'That draft has expired.')
      }
      if (draft.eventId) {
        return fail('DRAFT_CONVERTED', 'That draft is now an event.', { eventId: draft.eventId })
      }

      const base: AttachFlyerResult = {
        draftId: draft.id,
        flyerId: input.flyer.flyerId,
        coverImageUrl: input.flyer.publicPath,
        refusal: null,
        unreadable: false,
        applied: {},
        pending: null,
        datePopulation: null,
      }

      const installationHash = hashSubject('INSTALLATION', INSTALLATION_SUBJECT)
      const subjects = subjectsFor({
        userId,
        sessionHash: input.sessionHash,
        draftId: draft.id,
        ipHash: input.ipHash,
      })

      // 2a. THE READER FAILED, AND THAT IS DAALI'S FAILURE (§12.7). The count
      // goes back and the whole reservation is released - an organizer must not
      // pay, in money or in allowance, for a reading that did not happen.
      if (!input.reading) {
        await rollBackReadAttempt(tx, subjects, now)
        if (input.reservedMicros > 0) {
          await addSpendMicros(tx, installationHash, -input.reservedMicros, now)
        }
        return ok({ ...base, unreadable: true })
      }

      // 2b. RECONCILE to what the reading actually cost. The reservation was
      // written before the call; this is the difference, in either direction.
      const correction = input.reading.actualMicros - input.reservedMicros
      if (correction !== 0) {
        await addSpendMicros(tx, installationHash, correction, now)
      }

      // 3. The reading, and what it may touch.
      const planned = planEditorValues(input.reading.extraction)
      const origins = parseFieldOrigins(draft.fieldOrigins)

      if (input.replacing) {
        // A PLAN, NOT A WRITE. 12.72's Yes/No has to state the consequences
        // before the organizer agrees to them.
        const plan = planReplacement(origins, currentValues(draft), planned.values)
        return ok({
          ...base,
          pending: { replace: plan.replace, clear: plan.clear, keep: plan.keep },
          datePopulation: planned.date,
        })
      }

      const first = applyReading(origins, planned.values)
      await writeValues(tx, draft.id, first.values, first.origins, now, zoneFrom(input.reading.extraction, draft))
      return ok({ ...base, applied: first.values, datePopulation: planned.date })
    },
  })

/** The draft's current values, in the same shape the merge works in. */
function currentValues(draft: {
  title: string | null
  startsAt: Date | null
  endsAt: Date | null
  venueName: string | null
  venueAddress: string | null
  additionalInfo: string | null
}): ReadingValues {
  return {
    title: draft.title,
    startsAt: draft.startsAt ? draft.startsAt.toISOString() : null,
    endsAt: draft.endsAt ? draft.endsAt.toISOString() : null,
    venueName: draft.venueName,
    venueAddress: draft.venueAddress,
    additionalInfo: draft.additionalInfo,
  }
}

/**
 * Write the merged values and the origins together, in one statement.
 *
 * TOGETHER IS THE POINT. A value written without its origin is a value the next
 * reading would treat as the organizer's, or worse as the flyer's; they are one
 * fact and they are stored in one update.
 */
/**
 * The zone the flyer's city implies, or null - §12.3, and the promise
 * `timezoneChoices.ts` makes that "city resolution, when it lands, is the
 * other AUTO writer".
 *
 * WITHOUT THIS THE DATE NEVER REACHES THE ORGANIZER. The editor renders the
 * date and times in the EVENT'S zone, so a draft with a stored `startsAt` and
 * no zone shows three empty boxes - the flyer was read correctly and the host
 * sees nothing.
 *
 * It never overrides a zone the organizer picked, and it returns null rather
 * than guessing for a city the table does not know - a flyer for Ocho Rios
 * falls through to the device zone, which is what §12.3 says should happen.
 */
function zoneFrom(
  extraction: FlyerExtraction,
  draft: { timezone: string | null; timezoneSource: 'AUTO' | 'MANUAL' | null },
): string | null {
  if (!shouldSetZoneFromCity(draft.timezone, draft.timezoneSource)) return null
  return zoneForCity(extraction.city ?? extraction.venueAddress ?? null)
}

async function writeValues(
  tx: Parameters<Parameters<typeof runCommand>[0]['execute']>[0],
  draftId: string,
  values: ReadingValues,
  origins: FieldOrigins,
  now: Date,
  zone: string | null,
): Promise<void> {
  const data: Record<string, unknown> = { fieldOrigins: origins, lastSavedAt: now }
  // AUTO, never MANUAL: a resolved zone is visible and editable, and an
  // organizer's own pick outranks it from then on.
  if (zone) {
    data.timezone = zone
    data.timezoneSource = 'AUTO'
  }
  if (Object.hasOwn(values, 'title')) data.title = values.title ?? null
  if (Object.hasOwn(values, 'venueName')) data.venueName = values.venueName ?? null
  if (Object.hasOwn(values, 'venueAddress')) data.venueAddress = values.venueAddress ?? null
  if (Object.hasOwn(values, 'additionalInfo')) data.additionalInfo = values.additionalInfo ?? null
  if (Object.hasOwn(values, 'startsAt')) {
    const raw = values.startsAt
    data.startsAt = raw ? new Date(raw) : null
  }
  if (Object.hasOwn(values, 'endsAt')) {
    const raw = values.endsAt
    data.endsAt = raw ? new Date(raw) : null
  }
  await tx.daaliEventDraft.update({ where: { id: draftId }, data })
}

/** Apply a held plan when the organizer answers Yes (12.72, 12.79). */
export function valuesForYes(plan: {
  replace: ReadingValues
  clear: ReadableField[]
  keep: ReadableField[]
}): ReadingValues {
  return applyPlan({ ...plan, origins: {} })
}
