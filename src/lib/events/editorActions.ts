import type { FieldError } from '@/domain/eventValidation'
import type { EditorFields } from './editorFields'

/**
 * Editor decisions, as plain functions - M1a slice D1, after §12.87.
 *
 * WHY THEY ARE OUT HERE. Both faults Daaliyah found by hand were decisions
 * taken inside JSX: what "Back" does on the first step, and whether "Save and
 * continue" may proceed. Nothing could assert either without rendering the
 * editor, and this repository has no UI test harness (§12.52 ruling 10 did not
 * authorize one). Moved here they are ordinary functions with ordinary tests,
 * and the JSX only calls them.
 */

/**
 * WHAT "BACK" DOES - §12.87 finding 3.
 *
 * It did nothing on the first step: it stepped backwards through the editor's
 * steps, and on the first there is nowhere to step to, so it was DISABLED and
 * a click did nothing at all. Daaliyah is right that the page after an upload
 * is not an initial setup page.
 *
 * NO CONTROL ON ANY SCREEN MAY DO NOTHING. On the first step Back now leaves
 * for the main page, saving first - §12.60's leave-and-save, the same path the
 * wordmark already uses. Everywhere else it steps back as before.
 */
export type BackAction = 'leave-and-save' | 'previous-step'

export function backAction(stepIndex: number): BackAction {
  return stepIndex <= 0 ? 'leave-and-save' : 'previous-step'
}

/** Back is never disabled now: both outcomes do something. */
export function backIsEnabled(): true {
  return true
}

/**
 * WHAT MUST BE FILLED IN TO PUBLISH - §12.106, §12.116 ruling 7, §12.120.
 *
 * It used to gate "Save and continue" on the first step (§12.87 finding 4, a
 * design-session proposal). §12.116 ruling 7 removed that gate: an organizer
 * may customize the event while its details are incomplete. The same three
 * are now what PUBLISHING requires:
 *
 *     event name (at least 3 characters), date, start time
 *
 * Venue and address stay optional. This returns the fields only; the
 * approved wording is the Publish checklist's row ("Add event details - Add
 * the event name, date and start time.", §3.8) and the approved name message
 * (`NAME_TOO_SHORT`), so no unapproved sentence lives here.
 */
export const REQUIRED_TO_PUBLISH = ['title', 'date', 'start'] as const

export type RequiredToPublish = (typeof REQUIRED_TO_PUBLISH)[number]

/** The minimum event name the event validation accepts (`eventValidation.ts`). */
export const NAME_MIN = 3

export function missingToPublish(fields: EditorFields): RequiredToPublish[] {
  const out: RequiredToPublish[] = []
  if (fields.title.trim().length < NAME_MIN) out.push('title')
  if (!fields.date.trim()) out.push('date')
  if (!fields.start.trim()) out.push('start')
  return out
}

/**
 * WAS ANYTHING ACTUALLY READ FROM THE FLYER - §12.87 finding 2.
 *
 * The editor showed "Review your event page." and "Double-check what we
 * grabbed from your flyer…" over a completely empty form, because the heading
 * was chosen from whether a COVER existed. A flyer that was uploaded and could
 * not be read has a cover and nothing else, and so does one refused by a
 * limit.
 *
 * The honest question is whether a reading filled anything, and the answer is
 * already stored: a field whose origin is FLYER was put there by a reading.
 * `fieldOrigins` is written by `attachFlyer` and by nothing else.
 *
 * CHECKED ON EVERY ROUTE INTO THE EDITOR, because it is derived from the draft
 * rather than passed along by whichever screen sent the organizer here - that
 * is what made the first fix (the limit screens, §12.83) only cover one route.
 */
export function readingFilledSomething(fieldOrigins: unknown): boolean {
  if (!fieldOrigins || typeof fieldOrigins !== 'object' || Array.isArray(fieldOrigins)) return false
  return Object.values(fieldOrigins as Record<string, unknown>).some((v) => v === 'FLYER')
}

/**
 * Did the flyer write this field (its recorded origin is FLYER)? Used so the
 * step list never says "Added by you" for text that came from the flyer
 * (H-005; §12.127 small detail 4).
 */
export function fieldCameFromFlyer(fieldOrigins: unknown, field: string): boolean {
  if (!fieldOrigins || typeof fieldOrigins !== 'object' || Array.isArray(fieldOrigins)) return false
  return (fieldOrigins as Record<string, unknown>)[field] === 'FLYER'
}
