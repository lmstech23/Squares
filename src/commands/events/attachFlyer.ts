import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { lockDraft, mayAccess, isExpired } from '@/db/eventDrafts'
import {
  countReadAttempt,
  rollBackReadAttempt,
  spentTodayMicros,
  addSpendMicros,
  hashSubject,
  type CountedSubject,
} from '@/db/flyerReadQuota'
import { decide, isScanExempt, type QuotaRefusal } from '@/domain/flyer/quota'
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
 * Attach an uploaded flyer to a draft, and read it - M1a slice D1.
 *
 * THE COVER IS PATCHED BEFORE ANY READING IS ATTEMPTED, and that ordering is
 * the whole reason every failure path below still leaves the organizer with
 * their flyer on the page. Both approved limit lines say "your flyer is saved";
 * this is what makes that true rather than a hope.
 *
 * THE ORDER, and each step is a ruling:
 *
 *   1. lock the draft                 saves, claims and uploads serialize
 *   2. patch the cover                12.73/12.74 - "your flyer is saved"
 *   3. the spending ceiling           no exemption, ever (12.75)
 *   4. count the reading              before the reader, so No cannot refund it
 *   5. the three limits               12.7
 *   6. read
 *   7. merge, or hold for Yes/No      12.72, 12.79
 *
 * A REFUSAL AT 3 OR 5 KEEPS THE FLYER AND RETURNS A REASON. It is not an
 * error for the organizer: the draft is fine, the cover is set, and the editor
 * shows the approved line. So those come back as data, not as a failed command.
 *
 * DALI'S OWN FAILURE ROLLS THE COUNT BACK (12.7). A reader that errors or
 * returns nothing has not consumed anybody's allowance. A reading the organizer
 * DECLINES has (12.75) - which is why step 4 runs before step 6 and nothing
 * refunds it afterwards.
 */

export type AttachFlyerInput = {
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
  /** The reading, or null if the reader could not read it at all. */
  reading: { extraction: FlyerExtraction; estimateMicros: number; actualMicros: number } | null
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
  /** Set when a limit stopped the reading. The flyer is still attached. */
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

/** The installation is one row a day; its subject string is a constant. */
export const INSTALLATION_SUBJECT = 'daali'

export const attachFlyer: Command<AttachFlyerInput, AttachFlyerResult> = (input, ctx) =>
  runCommand({
    name: 'events.attachFlyer',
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
      if (isExpired(draft, now)) {
        return fail('NOT_FOUND', 'That draft has expired.')
      }
      if (draft.eventId) {
        return fail('DRAFT_CONVERTED', 'That draft is now an event.', { eventId: draft.eventId })
      }

      // 2. THE COVER, BEFORE ANY READING. Every path below keeps the flyer.
      await tx.daaliEventDraft.update({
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

      // The reader found nothing to read, or there was no reading to do.
      if (!input.reading) return ok({ ...base, unreadable: true })

      const installationHash = hashSubject('INSTALLATION', INSTALLATION_SUBJECT)

      // 3. THE CEILING. Checked before anything is counted, and never exempt.
      const spent = await spentTodayMicros(tx, installationHash, now)

      // 4. COUNT THE ATTEMPT, before the reading is used.
      const subjects: CountedSubject[] = [
        {
          kind: userId ? 'ORGANIZER' : 'ANON_SESSION',
          hash: hashSubject(
            userId ? 'ORGANIZER' : 'ANON_SESSION',
            userId ?? input.sessionHash ?? draft.id,
          ),
        },
        { kind: 'IP', hash: hashSubject('IP', input.ipHash) },
      ]
      const counts = await countReadAttempt(tx, subjects, now)

      // 5. THE DECISION, over the counts just written.
      const verdict = decide({
        spentMicros: spent,
        estimateMicros: input.reading.estimateMicros,
        subject: {
          kind: userId ? 'ORGANIZER' : 'ANON_SESSION',
          count: counts[userId ? 'ORGANIZER' : 'ANON_SESSION'] ?? 0,
        },
        ip: { count: counts.IP ?? 0 },
        exempt: isScanExempt(userId),
      })

      if (!verdict.allowed) {
        // A CEILING REFUSAL IS DAALI'S OWN FAILURE (12.7), so the attempt is
        // rolled back. A per-subject refusal is NOT: the organizer has used
        // their allowance, and the committed count is what keeps it used.
        if (verdict.refusal.kind === 'SPEND_CEILING') {
          await rollBackReadAttempt(tx, subjects, now)
        }
        return ok({ ...base, refusal: verdict.refusal })
      }

      // Reserve, then reconcile to the real cost. Both are no-ops for the
      // stand-in reader, which reports no usage and costs nothing.
      if (input.reading.estimateMicros > 0) {
        await addSpendMicros(tx, installationHash, input.reading.estimateMicros, now)
      }
      const correction = input.reading.actualMicros - input.reading.estimateMicros
      if (correction !== 0) {
        await addSpendMicros(tx, installationHash, correction, now)
      }

      // 6 and 7. The reading, and what it may touch.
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
