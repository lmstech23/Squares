import type { EditorStepId } from './editorSteps'

/**
 * WHERE A REFUSED SAVE IS SHOWN (defect of 2026-12-10).
 *
 * "Save and continue" must never do nothing. A save the server refuses comes
 * back as field errors, and each one has to be somewhere the organizer can
 * see it: under its own field, on the step that holds that field. The editor
 * used to keep the errors and stay on the step it was on, so a refusal that
 * belonged to another step - or to a field with no message spot at all, like
 * the venue name - was stored and never shown.
 *
 * Two answers, both pure:
 *
 *   destination   the step to move to: the current one when it already shows
 *                 one of the errors, else the first step (in rail order) that
 *                 does. Never a step that is not in the rail.
 *   unplaced      every error that is NOT shown under a field on the step the
 *                 organizer will be looking at, in plain words, for the note
 *                 above the bottom bar. That note is the guarantee: whatever
 *                 the server refuses, something is on the screen.
 *
 * PURE. No React, no fetch.
 */

export type SaveFieldError = { field: string; message: string }

/** The fields the editor shows a message under, and the step that holds each. */
const SHOWN_AT: Record<string, EditorStepId> = {
  title: 'details',
  date: 'details',
  start: 'details',
  startsAt: 'details',
  endsAt: 'details',
  timezone: 'details',
  timezoneSource: 'details',
  venueName: 'details',
  venueAddress: 'details',
  description: 'details',
  capacity: 'tickets',
  additionalInfo: 'additional',
}

/** Shown in the page-style panel, which is on screen at every step. */
const ALWAYS_SHOWN = new Set(['pageLook', 'pageTheme', 'titleFont', 'pageCustomColor', 'pageBackgroundColor', 'pageBoxColor', 'pageTextColor'])

/** The step whose screen shows this error under a field, or null when none does. */
export function stepShowing(field: string): EditorStepId | null {
  if (field in SHOWN_AT) return SHOWN_AT[field]
  if (field.startsWith('details.ticketTypes')) return 'tickets'
  if (field.startsWith('details.sections') || field.startsWith('details.vipPackages')) return 'sections'
  return null
}

/** Where "Save and continue" takes the organizer after a refusal. */
export function errorDestination(
  errors: readonly SaveFieldError[],
  stepIds: readonly EditorStepId[],
  current: EditorStepId,
): EditorStepId {
  const steps = new Set(errors.map((e) => stepShowing(e.field)))
  if (steps.has(current)) return current
  return stepIds.find((id) => steps.has(id)) ?? current
}

/** The plain-words name of a field, for a refusal listed away from it. */
const LABELS: Record<string, string> = {
  title: 'Event name',
  date: 'Date',
  start: 'Start time',
  startsAt: 'Start time',
  endsAt: 'End time',
  timezone: 'Time zone',
  timezoneSource: 'Time zone',
  venueName: 'Venue name',
  venueAddress: 'Address',
  description: 'Description',
  capacity: 'How many?',
  additionalInfo: 'Additional Info',
}

function labelFor(field: string): string | null {
  if (field in LABELS) return LABELS[field]
  if (field.startsWith('details.ticketTypes')) return 'Tickets'
  if (field.startsWith('details.sections') || field.startsWith('details.vipPackages')) return 'Sections & VIP'
  if (field.startsWith('details.start') || field.startsWith('details.end')) return 'Date and time'
  return null
}

/** Every refusal not shown under a field on the step on screen, as one line each. */
export function unplacedErrors(errors: readonly SaveFieldError[], onScreen: EditorStepId): string[] {
  const lines: string[] = []
  for (const e of errors) {
    if (ALWAYS_SHOWN.has(e.field)) continue
    if (stepShowing(e.field) === onScreen) continue
    const label = labelFor(e.field)
    const line = label ? `${label}: ${e.message}` : e.message
    if (!lines.includes(line)) lines.push(line)
  }
  return lines
}
