import {
  READABLE_FIELDS,
  isReadableField,
  type FieldOrigins,
  type ReadableField,
  type ReadingValues,
} from './provenance'

/**
 * "Upload new flyer" - what the organizer's answer does (§12.125, which
 * supersedes §12.108 and §12.109 here).
 *
 * THE PRINCIPLE: a host who uploads the wrong flyer is never required to
 * restart event creation, and a host may change the flyer without changing the
 * details. One prompt, "Overwrite existing details?", in every case:
 *
 *   REPLACE   Yes - the clean slate WITHIN the draft (built for the retired
 *             "Replace existing details"): every piece of previous event
 *             information is removed, the new flyer's details are applied,
 *             and the flyer picture changes, together.
 *   KEEP      No - only the flyer picture changes. The details are kept
 *             exactly as they are.
 *
 * Closing the prompt without answering sends nothing and changes nothing.
 *
 * PAGE STYLE IS NOT EVENT INFORMATION HERE: neither answer touches it.
 */

export type ReplacementChoice = 'REPLACE' | 'KEEP'

export function isReplacementChoice(v: unknown): v is ReplacementChoice {
  return v === 'REPLACE' || v === 'KEEP'
}

const present = (v: unknown) =>
  v !== null && v !== undefined && !(typeof v === 'string' && v.trim() === '')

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

/**
 * `YYYY-MM-DD`, `YYYY-MM-DDTHH:mm`, or `THH:mm` (a time with no date, §12.130),
 * as `planEditorValues` writes them.
 */
const WALL_CLOCK = /^(\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?|T\d{2}:\d{2})$/
