import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { lockDraft, mayAccess, isExpired } from '@/db/eventDrafts'
import { syncTicketSetting } from './_shared/ticketSetting'
import { rollBackReadAttempt, addSpendMicros, hashSubject } from '@/db/flyerReadQuota'
import type { QuotaRefusal } from '@/domain/flyer/quota'
import { INSTALLATION_SUBJECT, subjectsFor } from './beginFlyerRead'
import {
  applyPlan,
  applyReading,
  parseFieldOrigins,
  type FieldOrigins,
  type ReadableField,
  type ReadingValues,
} from '@/domain/flyer/provenance'
import { planEditorValues, todayIn, type DatePopulation } from '@/domain/flyer/readingPlan'
import { shouldSetZoneFromCity, zoneForReading } from '@/domain/flyer/cityZone'
import type { FlyerExtraction } from '@/domain/flyer/readingPlan'
import { parseZoned } from '@/lib/zoned-time'
import { isKnownZone } from '@/domain/timezoneChoices'
import {
  DRAFT_DETAILS_VERSION,
  keptTimesFrom,
  startDateFrom,
  ticketsStepFrom,
  validateDraftDetails,
  withTicketsStep,
  withTicketTypes,
  ticketTypesFrom,
  type DraftDetails,
} from '@/domain/draftDetails'
import { Prisma } from '@prisma/client'
import { detectSectionsAndVip, type DetectedSectionsAndVip } from '@/domain/flyer/sectionDetection'
import { admissionTicketTypes, detectAdmission, type DetectedAdmission } from '@/domain/flyer/admissionDetection'
import type { RawExtraction } from '@/domain/flyer/extraction'
import { eventReplacementRefusal, lockEventForFlyer } from '@/db/eventFlyerTarget'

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
 * flyer is saved" true on every path through here, including the failures -
 * EXCEPT for "Upload new flyer" (§12.108, H-021). There the draft and its
 * cover are left exactly as they were, and `confirmFlyerReplacement` applies
 * the new cover together with the details the organizer confirms.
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
  /**
   * The organizer's device zone, as their browser reported it with the upload
   * (§12.3: the fallback when the flyer's location gives none). Null when the
   * browser could not say. Validated here against the known zones; anything
   * else is treated as absent.
   */
  deviceZone?: string | null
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
   * The held reading, when "Upload new flyer" is awaiting the organizer's
   * answer (§12.108). NOTHING HAS BEEN WRITTEN, not even the cover: the
   * answer goes to `confirmFlyerReplacement`, which applies the cover and the
   * details together.
   */
  pending: PendingReplacementResult | null
  /** Why the date field is empty, for the record. NEVER SHOWN (12.79). */
  datePopulation: DatePopulation | null
}

export type PendingReplacementResult = {
  /** The held flyer. Stored, attached to nothing until confirmed. */
  flyerId: string
  /** Everything the new flyer gave, in editor terms. */
  values: ReadingValues
  /**
   * The zone the new flyer's own location gives (city, then address, then the
   * device - §12.3, §12.106), or null. Applied only on confirmation.
   */
  zone: string | null
  /**
   * Sections & VIP the new flyer indicates (§12.118-§12.120), applied only
   * when the organizer answers Yes to "Overwrite existing details?" (§12.125),
   * as the clean slate's step. No leaves them as they are.
   */
  detected: DetectedSectionsAndVip
  /**
   * Tickets as the new flyer states it (§12.124 T2): on only when it
   * explicitly mentions tickets, free admission or RSVP. Applied only on Yes.
   */
  admission: DetectedAdmission
}

export const attachFlyer: Command<AttachFlyerInput, AttachFlyerResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<AttachFlyerResult>('events.attachFlyer', ctx.actor)
  if (refused) return refused
  return runCommand({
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
      // A converted draft: a replacement onto its unpublished event only
      // (§12.116 ruling 4). The plan is computed from the EVENT, which is
      // authoritative once it exists.
      const event = draft.eventId ? await lockEventForFlyer(tx, draft.eventId) : null
      if (draft.eventId) {
        if (!input.replacing) {
          return fail('DRAFT_CONVERTED', 'That draft is now an event.', { eventId: draft.eventId })
        }
        const refused = eventReplacementRefusal<AttachFlyerResult>(event, userId)
        if (refused) return refused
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
      const device =
        input.deviceZone && isKnownZone(input.deviceZone) ? input.deviceZone : null
      // A DATE WITH NO YEAR (§12.130) takes its year from the day of the upload,
      // in the event's zone: the flyer's location, else the draft's, else the
      // organizer's device.
      const uploadDay = todayIn(
        zoneForReading(input.reading.extraction, device)?.zone ?? draft.timezone ?? device,
        now,
      )
      const planned = planEditorValues(input.reading.extraction, { today: uploadDay })
      const detected = detectSectionsAndVip(input.reading.extraction as RawExtraction)
      const admission = detectAdmission(input.reading.extraction as RawExtraction)
      const origins = parseFieldOrigins(event ? event.fieldOrigins : draft.fieldOrigins)

      if (input.replacing) {
        // HELD, NOT WRITTEN (§12.108, §12.125). "Overwrite existing
        // details?" is asked first - in every case, whatever is on the draft -
        // and the answer is applied by `confirmFlyerReplacement`.
        return ok({
          ...base,
          pending: {
            flyerId: input.flyer.flyerId,
            values: planned.values,
            zone: zoneForReading(input.reading.extraction, device)?.zone ?? null,
            detected,
            admission,
          },
          datePopulation: planned.date,
        })
      }

      const first = applyReading(origins, planned.values)
      const resolved = zoneFrom(input.reading.extraction, draft, device)
      await writeValues(tx, draft, first.values, first.origins, now, resolved)
      // SECTIONS & VIP FROM THE FLYER (§12.118, §12.119, §12.120). Added to the
      // steps when the flyer indicates them; entries only where the flyer is
      // clear. Never over what the organizer already has.
      await applyDetectedToDraft(tx, draft.id, detected, 'add-if-empty')
      // TICKETS FROM THE FLYER (§12.124 T2): added only when the flyer
      // explicitly mentions tickets, free admission or RSVP; never over a
      // Tickets step the draft already has.
      await applyAdmissionToDraft(tx, draft.id, admission, 'add-if-absent')
      return ok({ ...base, applied: first.values, datePopulation: planned.date })
    },
  })
}

/** The draft's current values, in the same shape the merge works in. */
export function currentValues(draft: {
  title: string | null
  startsAt: Date | null
  endsAt: Date | null
  venueName: string | null
  venueAddress: string | null
  description?: string | null
  additionalInfo: string | null
  details: unknown
}): ReadingValues {
  return {
    title: draft.title,
    // A date kept without a start time (§12.106), or a time kept without a
    // date (§12.130), is a start that is present.
    startsAt: draft.startsAt ? draft.startsAt.toISOString() : keptStart(draft.details),
    endsAt: draft.endsAt ? draft.endsAt.toISOString() : keptEnd(draft.details),
    venueName: draft.venueName,
    venueAddress: draft.venueAddress,
    description: draft.description ?? null,
    additionalInfo: draft.additionalInfo,
  }
}

function keptStart(details: unknown): string | null {
  const date = startDateFrom(details)
  const { startTime } = keptTimesFrom(details)
  if (date && startTime) return `${date}T${startTime}`
  return date ?? (startTime ? `T${startTime}` : null)
}

function keptEnd(details: unknown): string | null {
  const { endTime } = keptTimesFrom(details)
  return endTime ? `T${endTime}` : null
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
  deviceZone: string | null,
): string | null {
  if (!shouldSetZoneFromCity(draft.timezone, draft.timezoneSource)) return null
  // City, then address, then device (§12.3, §12.106) - see `zoneForReading`.
  return zoneForReading(extraction, deviceZone)?.zone ?? null
}

export async function writeValues(
  tx: Parameters<Parameters<typeof runCommand>[0]['execute']>[0],
  draft: { id: string; timezone: string | null; details: unknown },
  values: ReadingValues,
  origins: FieldOrigins,
  now: Date,
  zone: string | null,
  /**
   * Further columns written IN THE SAME STATEMENT - the confirmed cover, and
   * the clean slate's emptied fields (§12.108 items 3 and 6). One update, so a
   * draft can never hold one flyer's cover with another flyer's details.
   */
  extra: Record<string, unknown> = {},
): Promise<void> {
  const draftId = draft.id
  const data: Record<string, unknown> = { ...extra, fieldOrigins: origins, lastSavedAt: now }
  // AUTO, never MANUAL: a resolved zone is visible and editable, and an
  // organizer's own pick outranks it from then on.
  if (zone) {
    data.timezone = zone
    data.timezoneSource = 'AUTO'
  }
  if (Object.hasOwn(values, 'title')) data.title = values.title ?? null
  if (Object.hasOwn(values, 'venueName')) data.venueName = values.venueName ?? null
  if (Object.hasOwn(values, 'venueAddress')) data.venueAddress = values.venueAddress ?? null
  if (Object.hasOwn(values, 'description')) data.description = values.description ?? null
  if (Object.hasOwn(values, 'additionalInfo')) data.additionalInfo = values.additionalInfo ?? null

  // THE WALL CLOCK IS RESOLVED IN THE EVENT'S ZONE (H-012; CLAUDE.md: never
  // `new Date(localString)`). It used to be parsed in the SERVER's zone, which
  // was right on this machine only because it happens to be on New York time;
  // on Vercel, which is UTC, an 11 AM Georgia start would have been stored as
  // 6 AM. The zone is the one just resolved, else the draft's own.
  const eventZone = zone ?? draft.timezone
  const instant = (wall: string): Date | null =>
    eventZone ? parseZoned(wall, eventZone, 'earlier') : null

  // What `details` keeps beside the instants: a date with no start time
  // (§12.106) and times with no date (§12.130). `undefined` = untouched.
  const kept: KeptChange = {}
  if (Object.hasOwn(values, 'startsAt')) {
    const raw = values.startsAt
    kept.startDate = null
    kept.startTime = null
    if (!raw) {
      data.startsAt = null
    } else if (DATE_ONLY.test(raw)) {
      // A DATE WITH NO USABLE START TIME (§12.106). Kept, never midnight.
      data.startsAt = null
      kept.startDate = raw
    } else if (TIME_ONLY.test(raw)) {
      // A TIME WITH NO DATE (§12.130). Kept until a date arrives.
      data.startsAt = null
      kept.startTime = raw.slice(1)
    } else {
      const at = instant(raw)
      data.startsAt = at
      // No zone to place the time in at all - the browser reported none and
      // the flyer's location gave none. The date AND the time are still kept
      // (§12.106, §12.130: do not discard valid information).
      if (!at) {
        kept.startDate = raw.slice(0, 10)
        kept.startTime = raw.slice(11)
      }
    }
  }
  if (Object.hasOwn(values, 'endsAt')) {
    const raw = values.endsAt
    kept.endTime = null
    if (!raw || DATE_ONLY.test(raw)) {
      data.endsAt = null
    } else if (TIME_ONLY.test(raw)) {
      data.endsAt = null
      kept.endTime = raw.slice(1)
    } else {
      const at = instant(raw)
      data.endsAt = at
      if (!at) kept.endTime = raw.slice(11)
    }
  }
  const details = withKept(draft.details, kept)
  if (details !== undefined) {
    data.details = details === null ? Prisma.DbNull : (details as Prisma.InputJsonValue)
    data.detailsVersion = DRAFT_DETAILS_VERSION
  }
  await tx.daaliEventDraft.update({ where: { id: draftId }, data })
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

const TIME_ONLY = /^T\d{2}:\d{2}$/

type KeptChange = { startDate?: string | null; startTime?: string | null; endTime?: string | null }

/**
 * The draft's details document with the kept date and times set or removed,
 * keeping everything else in it. `undefined` when nothing would change, so an
 * untouched document is not rewritten.
 */
function withKept(details: unknown, change: KeptChange): DraftDetails | null | undefined {
  const current: Required<KeptChange> = { startDate: startDateFrom(details), ...keptTimesFrom(details) }
  const keys = (Object.keys(change) as (keyof KeptChange)[]).filter(
    (k) => change[k] !== undefined && change[k] !== current[k],
  )
  if (keys.length === 0) return undefined
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, details ?? null)
  const existing = checked.ok ? checked.details : null
  const sections = existing ? existing.sections : []
  // Everything else in the document - "Sections & VIP" switched on, VIP
  // packages, tickets - is kept as it was; only the kept keys change here.
  const next: DraftDetails = { ...(existing ?? { sections }), sections }
  for (const k of keys) {
    const v = change[k]
    if (v) next[k] = v
    else delete next[k]
  }
  const onlySections =
    Object.keys(next).length === 1 && next.sections.length === 0
  // An empty sections list is kept as it was: it means "every section was
  // removed", which is not the same as no document (draftDetails.ts).
  return !existing && onlySections ? null : next
}

/** Apply a held plan when the organizer answers Yes (12.72, 12.79). */
export function valuesForYes(plan: {
  replace: ReadingValues
  clear: ReadableField[]
  keep: ReadableField[]
}): ReadingValues {
  return applyPlan({ ...plan, origins: {} })
}

/**
 * Put flyer-detected Sections & VIP onto a DRAFT's details document.
 *
 *   add-if-empty  a first reading, or "Preserve custom details": the step is
 *                 switched on; detected entries are added only when the draft
 *                 holds no section or VIP package already, so nothing the
 *                 organizer entered is touched.
 *   replace       "Replace existing details": the clean slate's step is the
 *                 new flyer's - its entries, or none.
 *
 * Nothing is written when the flyer indicates nothing and the mode keeps
 * what is there.
 */
export async function applyDetectedToDraft(
  tx: Parameters<Parameters<typeof runCommand>[0]['execute']>[0],
  draftId: string,
  detected: DetectedSectionsAndVip,
  mode: 'add-if-empty' | 'replace',
): Promise<void> {
  // Nothing indicated: a first reading or Preserve keeps what is there, and
  // Replace has already written its clean slate (no Sections & VIP).
  if (!detected.on) return
  const row = await tx.daaliEventDraft.findUniqueOrThrow({ where: { id: draftId }, select: { details: true } })
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, row.details ?? null)
  const current: DraftDetails = checked.ok && checked.details ? checked.details : { sections: [] }
  const hasEntries = current.sections.length > 0 || (current.vipPackages?.length ?? 0) > 0

  const next: DraftDetails = { ...current }
  if (mode === 'replace') {
    next.sections = detected.sections
    if (detected.vipPackages.length) next.vipPackages = detected.vipPackages
    else delete next.vipPackages
    if (detected.on) next.sectionsOn = true
    else delete next.sectionsOn
  } else {
    next.sectionsOn = true
    if (!hasEntries) {
      next.sections = detected.sections
      if (detected.vipPackages.length) next.vipPackages = detected.vipPackages
    }
  }
  const valid = validateDraftDetails(DRAFT_DETAILS_VERSION, next)
  if (!valid.ok) return
  await tx.daaliEventDraft.update({
    where: { id: draftId },
    data: { details: valid.details as Prisma.InputJsonValue, detailsVersion: DRAFT_DETAILS_VERSION },
  })
}

/**
 * Put flyer-detected Tickets (§12.124 T2) onto a DRAFT's details document.
 *
 *   add-if-absent  a first reading: the step is added when the flyer mentions
 *                  admission and the draft has no Tickets step yet.
 *   replace        Yes to "Overwrite existing details?" (§12.125): the clean
 *                  slate's Tickets step is the new flyer's - on, free or not,
 *                  or off.
 *
 * `draftId` may be a converted event's own draft row, which is where an
 * event's Tickets step is kept.
 */
export async function applyAdmissionToDraft(
  tx: Parameters<Parameters<typeof runCommand>[0]['execute']>[0],
  draftId: string,
  admission: DetectedAdmission,
  mode: 'add-if-absent' | 'replace',
): Promise<void> {
  if (mode === 'add-if-absent' && !admission.on) return
  const row = await tx.daaliEventDraft.findUniqueOrThrow({ where: { id: draftId }, select: { details: true, capacity: true } })
  if (mode === 'add-if-absent' && ticketsStepFrom(row.details, row.capacity).on) return
  let details = withTicketsStep(row.details, admission)
  // PRINTED TICKET PRICES (§12.127): on a first reading only into a draft
  // that has none; on Yes, the new flyer's replace whatever was there.
  const printed = admissionTicketTypes(admission)
  if (mode === 'replace' || ticketTypesFrom(row.details).length === 0) {
    if (mode === 'replace' || printed.length) details = withTicketTypes(details, printed)
  }
  await tx.daaliEventDraft.update({
    where: { id: draftId },
    data: {
      details: details === null ? Prisma.DbNull : (details as Prisma.InputJsonValue),
      detailsVersion: DRAFT_DETAILS_VERSION,
    },
  })
  // THE TICKETS SETTING'S OWN ROW (§12.129), skipped until its migration.
  await syncTicketSetting(tx, draftId)
}
