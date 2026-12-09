import { eventPatchBody, sectionsFromFields, ticketTypesFromFields, vipPackagesFromFields, type EditorFields } from './editorFields'
import type { SaveHalf } from './savePlan'

/**
 * Leaving the editor for the landing page - M1a slice B, 12.60 ruling 5.
 *
 * THE RULE, IN DAALIYAH'S WORDS: "save auto". Leaving the editor for the
 * landing page saves the current step by itself; if that step cannot be saved,
 * the organizer is warned BEFORE they leave. Navigation back must not silently
 * discard unsaved work.
 *
 * WHAT IS DELIBERATELY NOT HERE:
 *
 *   no autosave while typing   Nothing is sent on a keystroke, a blur or a
 *                              timer. A draft is someone mid-sentence, and a
 *                              save mid-sentence is a validation error about a
 *                              field they have not finished.
 *   no save between steps      Edits stay in the editor as the organizer moves
 *                              through the rail, exactly as before. Ruled
 *                              explicitly: "do not save on step-to-step
 *                              movement".
 *   no custom tab-close dialog A page cannot show its own text there; the
 *                              browser's standard unsaved-changes prompt is
 *                              what closing, reloading and the back button
 *                              get, and only when something is unsaved.
 *
 * WHY THE WARNING COMES FROM THE ATTEMPT, NOT FROM A LOCAL GUESS. Whether a
 * step can be saved is the server's answer - it holds the immutability rules,
 * the capacity floor and the overnight arithmetic. Re-deciding that here would
 * put a second copy of those rules in the browser to drift against the first,
 * and would warn about a step that would in fact have saved. So the editor
 * tries the save it would have made anyway, and the warning is what the result
 * means. Nothing is lost by trying: a save that succeeds is the save the
 * ruling asked for.
 *
 * PURE. No fetch, no React, no DOM - the component is left holding the click.
 */

/** What a click on the wordmark should do before the browser goes anywhere. */
export type LeaveAction = 'LEAVE' | 'SAVE_FIRST'

/** What the attempted save means for that click. */
export type LeaveResult = 'LEAVE' | 'WARN'

/**
 * THE WARNING IS ONE SLIM LINE (12.61, item 2), not the card this started as.
 *
 * The card was never in a mockup: it was a tall outlined box with two
 * full-size buttons, and the second blue button competed with "Save and
 * continue" for the eye on a screen that is meant to have one. The approved
 * line is the message, a small red mark, and two text links - so the form
 * below it barely moves when it appears.
 *
 * THE MESSAGE IS THE WHOLE TEXT. The explanatory second sentence is gone; the
 * two links say what the choices are, which is what the sentence was for.
 */
export const LEAVE_WARNING_TITLE = 'Your changes weren’t saved.'
/** Saves the step again, in place. The line goes when the save lands. */
export const LEAVE_WARNING_RETRY = 'Try again'
export const LEAVE_WARNING_LEAVE = 'Leave without saving'

/**
 * Does the editor hold anything the server does not?
 *
 * It asks the SAVE PAYLOADS, not the form state, because that is what "unsaved"
 * means on the wire: `eventPatchBody` already answers with only the scalars
 * that differ from what the event holds, and `sectionsFromFields` normalises
 * the rows the same way the save does. Typing a title and deleting it again is
 * not an edit; nor is "1" in the quantity a new row was born with.
 */
export function hasUnsavedEdits(fields: EditorFields, saved: EditorFields): boolean {
  if (Object.keys(eventPatchBody(fields, saved)).length > 0) return true
  return (
    JSON.stringify(sectionsFromFields(fields)) !== JSON.stringify(sectionsFromFields(saved)) ||
    JSON.stringify(vipPackagesFromFields(fields)) !== JSON.stringify(vipPackagesFromFields(saved)) ||
    // Ticket types (§12.127), normalised as the save sends them.
    JSON.stringify(ticketTypesFromFields(fields)) !== JSON.stringify(ticketTypesFromFields(saved)) ||
    // "Sections & VIP" switched on or off, entries or not, is an edit.
    fields.sectionsOn !== saved.sectionsOn ||
    // Light / Dark chosen (§12.134).
    fields.pageLook !== saved.pageLook
  )
}

/**
 * Leaving for the landing page. With nothing unsaved there is nothing to save,
 * so no request is made and the organizer is not delayed by one.
 */
export function planLeave(args: { dirty: boolean }): LeaveAction {
  return args.dirty ? 'SAVE_FIRST' : 'LEAVE'
}

/**
 * The save the leave triggered, read as a decision.
 *
 * `skipped` is not a failure - it is the half that had nothing to send, which
 * is the ordinary shape of a details-only or sections-only change. Only a half
 * that was attempted AND refused holds the organizer back, because only then
 * is something still unsaved.
 */
export function leaveAfterSave(halves: { details: SaveHalf; sections: SaveHalf }): LeaveResult {
  return halves.details === 'failed' || halves.sections === 'failed' ? 'WARN' : 'LEAVE'
}

/**
 * "Try again" (12.61, item 2): the same save, made again from the step the
 * organizer is still on.
 *
 * IT DOES NOT THEN LEAVE. The ruling says it saves "in place" and the line
 * disappears once the save succeeds - so a retry that works returns the
 * organizer to an ordinary editor on the step they were on, with their work
 * saved, rather than carrying out a departure they asked for before they knew
 * it would fail. Leaving is still one link away.
 */
export function warningAfterRetry(halves: { details: SaveHalf; sections: SaveHalf }): 'DISMISS' | 'KEEP' {
  return leaveAfterSave(halves) === 'LEAVE' ? 'DISMISS' : 'KEEP'
}

/**
 * Whether to arm the browser's own unsaved-changes prompt (tab close, reload,
 * the back button).
 *
 * `leaving` is what keeps it from asking twice. Once the organizer has read the
 * warning and chosen to leave anyway, the question has been answered; firing
 * the browser's prompt on the way out would be the same question in different
 * words, and the answer they already gave would not be remembered.
 */
export function shouldPromptOnUnload(args: { dirty: boolean; leaving: boolean }): boolean {
  return args.dirty && !args.leaving
}
