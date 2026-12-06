import type { FieldError } from '@/domain/eventValidation'
import type { EditorFields } from './editorFields'

/**
 * Two editor decisions, as plain functions - M1a slice D1, after §12.87.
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
 * WHAT MUST BE FILLED IN BEFORE "SAVE AND CONTINUE" - §12.87 finding 4.
 *
 * It went through with nothing entered. These three are now required on the
 * first step:
 *
 *     event name, date, start time
 *
 * and venue and address stay optional.
 *
 * THIS SET IS THE DESIGN SESSION'S PROPOSAL, NOT A RULING. §12.87 records it
 * as "proposed by the design session and not yet confirmed by her". It is
 * built this way so it can be tried, and it is one list in one place so
 * changing it is changing this array.
 *
 * ONLY THE FIRST STEP. The later steps have their own rules, and nothing here
 * should block an organizer who has already passed this one.
 */
export const REQUIRED_ON_DETAILS = [
  { field: 'title', message: 'Add an event name.' },
  { field: 'date', message: 'Add a date.' },
  { field: 'start', message: 'Add a start time.' },
] as const

export function missingRequired(fields: EditorFields, step: string): FieldError[] {
  if (step !== 'details') return []
  return REQUIRED_ON_DETAILS.filter(
    (r) => !String(fields[r.field as 'title' | 'date' | 'start'] ?? '').trim(),
  ).map((r) => ({ field: r.field, message: r.message }))
}

/**
 * The field to put the cursor in: the FIRST one missing, in the order they
 * appear on screen.
 *
 * Moving focus matters more than the messages do. A line under a field the
 * organizer has scrolled past is a line they will not see, and on a phone the
 * required fields can easily be off-screen when the button is pressed.
 */
export function firstMissingField(errors: FieldError[]): string | null {
  for (const r of REQUIRED_ON_DETAILS) {
    if (errors.some((e) => e.field === r.field)) return r.field
  }
  return errors[0]?.field ?? null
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
