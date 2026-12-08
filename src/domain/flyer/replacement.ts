import { sectionsFrom, vipPackagesFrom } from '@/domain/draftDetails'
import {
  READABLE_FIELDS,
  isReadableField,
  parseFieldOrigins,
  type FieldOrigins,
  type ReadableField,
  type ReadingValues,
} from './provenance'

/**
 * "Upload new flyer" - what a confirmed replacement does (§12.108, wording
 * §12.109).
 *
 * THE PRINCIPLE: a host who uploads the wrong flyer is never required to
 * restart event creation. So the draft stays, and the new flyer is applied to
 * it in one of two ways:
 *
 *   REPLACE   "Replace existing details" - a clean slate WITHIN the draft.
 *             Every piece of previous event information is removed and the
 *             new flyer's details are applied. The simple confirmation ("Use
 *             these details from your new flyer?") does exactly this, because
 *             with nothing manual on the draft the two choices are the same.
 *   PRESERVE  "Preserve custom details" - what the organizer entered or edited
 *             is kept; what the previous flyer gave is replaced, or cleared
 *             when the new flyer lacks it (`planReplacement`).
 *
 * PAGE STYLE IS NOT EVENT INFORMATION HERE. Whether a clean slate also resets
 * the title font and page colors is open (§12.109 "Still open"); until it is
 * answered neither choice touches them, and neither counts them as manual.
 */

export type ReplacementChoice = 'REPLACE' | 'PRESERVE'

export function isReplacementChoice(v: unknown): v is ReplacementChoice {
  return v === 'REPLACE' || v === 'PRESERVE'
}

/** The stored draft, as much of it as the decision reads. */
export type ManualCheckDraft = {
  fieldOrigins: unknown
  title: string | null
  startsAt: Date | string | null
  endsAt: Date | string | null
  venueName: string | null
  venueAddress: string | null
  additionalInfo: string | null
  description: string | null
  capacity: number | null
  timezoneSource: 'AUTO' | 'MANUAL' | null
  details: unknown
  /**
   * For an EVENT, whose sections are rows rather than a details document
   * (§12.116 ruling 4): how many it has. Omitted for a draft.
   */
  sectionCount?: number
  /** For an EVENT: how many VIP packages it has. */
  vipCount?: number
}

const present = (v: unknown) =>
  v !== null && v !== undefined && !(typeof v === 'string' && v.trim() === '')

/**
 * Has the organizer manually added or edited information on this draft?
 * (§12.108 items 1 and 2: the simple confirmation if not, the two-choice
 * dialog if so.)
 *
 * FROM THE EXISTING FIELD ORIGINS, no new column:
 *
 *   1. any readable field the organizer edited or cleared (origin ORGANIZER);
 *   2. any readable field holding a value with NO recorded origin - the
 *      existing conservative rule treats such a value as the organizer's;
 *   3. anything a reading never writes, holding a value: description,
 *      capacity, Sections & VIP rows, and a time zone the organizer picked.
 *
 * NOT COUNTED: page style (open question, untouched), the cover, an AUTO time
 * zone, and every field whose origin is FLYER.
 *
 * Unsaved typing in the open editor is the browser's to add
 * (`unsavedContentEdits` in the editor's own module); the server cannot see it.
 */
export function hasManualContributions(draft: ManualCheckDraft): boolean {
  const origins = parseFieldOrigins(draft.fieldOrigins)
  const stored = storedReadableValues(draft)
  for (const field of READABLE_FIELDS) {
    if (origins[field] === 'ORGANIZER') return true
    if (origins[field] === undefined && present(stored[field])) return true
  }
  if (present(draft.description)) return true
  if (draft.capacity !== null && draft.capacity !== undefined) return true
  if ((draft.sectionCount ?? sectionsFrom(draft.details).length) > 0) return true
  if ((draft.vipCount ?? vipPackagesFrom(draft.details).length) > 0) return true
  if (draft.timezoneSource === 'MANUAL') return true
  return false
}

/** The six readable fields as stored, for presence checks only. */
function storedReadableValues(draft: ManualCheckDraft): ReadingValues {
  const iso = (v: Date | string | null) =>
    v === null ? null : typeof v === 'string' ? v : v.toISOString()
  // A date kept without a start time (§12.106) is a start that is present.
  const keptDate =
    draft.details && typeof draft.details === 'object' && !Array.isArray(draft.details)
      ? (draft.details as Record<string, unknown>).startDate
      : undefined
  return {
    title: draft.title,
    startsAt: iso(draft.startsAt) ?? (typeof keptDate === 'string' ? keptDate : null),
    endsAt: iso(draft.endsAt),
    venueName: draft.venueName,
    venueAddress: draft.venueAddress,
    additionalInfo: draft.additionalInfo,
  }
}

/**
 * "Replace existing details": the clean slate (§12.108 item 3).
 *
 * Every readable field takes the new flyer's value, or is emptied when the new
 * flyer lacks it - nothing from before is carried over (§12.108 item 1: "Do not
 * carry over details that are absent from the new flyer"). Origins are rebuilt
 * from nothing: FLYER for what the new flyer gave, and no entry otherwise.
 *
 * `clear` names only fields that HAD a value, so the confirmation's "Not on
 * this flyer" line lists what is actually going away.
 */
export function planCleanSlate(
  current: ReadingValues,
  reading: ReadingValues,
): { values: ReadingValues; clear: ReadableField[]; origins: FieldOrigins } {
  const values: ReadingValues = {}
  const clear: ReadableField[] = []
  const origins: FieldOrigins = {}
  for (const field of READABLE_FIELDS) {
    const fresh = reading[field]
    if (present(fresh)) {
      values[field] = fresh as string
      origins[field] = 'FLYER'
    } else {
      values[field] = null
      if (present(current[field])) clear.push(field)
    }
  }
  return { values, clear, origins }
}

/** Longest value accepted back for any one field. Generous; the editor's own limits still apply on save. */
const VALUE_MAX = 5000

/**
 * The held reading, as the browser sends it back with the organizer's answer.
 *
 * It is the reading the server itself returned a moment earlier. It is checked
 * for shape rather than trusted: only the six readable fields, strings or null,
 * and nothing long. What it can say is no more than the organizer could type
 * into their own draft - the decision of what is kept, replaced or cleared is
 * made on the server, from the draft as stored.
 */
export function readingValuesFrom(raw: unknown): ReadingValues | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null
  const out: ReadingValues = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isReadableField(key)) return null
    if (value === null || value === undefined) continue
    if (typeof value !== 'string' || value.length > VALUE_MAX) return null
    if ((key === 'startsAt' || key === 'endsAt') && !WALL_CLOCK.test(value)) return null
    out[key] = value
  }
  return out
}

/** `YYYY-MM-DD` or `YYYY-MM-DDTHH:mm`, as `planEditorValues` writes them. */
const WALL_CLOCK = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/
