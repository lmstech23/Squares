import { ticketRowsFor, type EditorFields } from './editorFields'

/**
 * "Is this a free event?" - §12.124 T2.
 *
 * WHEN. The host presses "Save and continue" on the LAST editing step, the
 * save lands, and no management capability is configured. Never between other
 * steps, and never when one is already configured.
 *
 * WHAT COUNTS AS A MANAGEMENT CAPABILITY IN M1a: THE TICKETS STEP, and only
 * it - free RSVP, or Tickets added without "This is a free event" ticked.
 * Specifying admission is the same thing, since admission is set on that step.
 * Sections & VIP is NOT counted: in M1a it is information only, shown to
 * guests with "Online reservations unavailable." and never reserved or sold.
 * Additional Info and the Description are text, not capabilities.
 *
 * WHAT. A small, centred pop-up: the question and "Yes" and "No". No
 * supporting text, no icons, no configuration fields.
 *
 *   Yes  Tickets is added with the free-event RSVP configuration: "This is a
 *        free event" ticked, "How many?" left blank.
 *   No   Tickets is added so the host can configure it, with "This is a free
 *        event" unticked. M1a has no paid ticket types, payments or Stripe
 *        (section 8, unchanged), so nothing more is offered there and no price
 *        or quantity is filled in.
 *
 * PURE. No React, no clock, no network.
 */
export const FREE_EVENT_PROMPT = {
  HEADING: 'Is this a free event?',
  YES: 'Yes',
  NO: 'No',
} as const

export function shouldAskIsFree(o: {
  /** The steps on the rail, in order. */
  stepIds: readonly string[]
  /** The step the host pressed "Save and continue" on. */
  current: string
  /** The save landed in full (`saveFeedback(...).advance`). */
  saved: boolean
  fields: Pick<EditorFields, 'ticketsOn'>
}): boolean {
  if (!o.saved) return false
  if (o.fields.ticketsOn) return false
  return o.stepIds.length > 0 && o.stepIds[o.stepIds.length - 1] === o.current
}

/** The form after the host's answer. Nothing is prepopulated. */
export function fieldsAfterFreeAnswer(f: EditorFields, answer: 'YES' | 'NO'): EditorFields {
  const free = answer === 'YES'
  // No: the ticket setup to complete, one blank ticket type as the approved
  // design draws it (§12.127). Nothing is filled in either way.
  return { ...f, ticketsOn: true, ticketsFree: free, capacity: '', ticketTypes: ticketRowsFor(!free, f.ticketTypes) }
}

/**
 * WHERE THE HOST GOES AFTER ANSWERING (§12.126). Yes: free RSVP is on and the
 * host stays where they are - navigation is NOT forced. No: the host is taken
 * to the Tickets page to complete the ticket configuration.
 */
export function stepAfterFreeAnswer(answer: 'YES' | 'NO'): 'tickets' | null {
  return answer === 'NO' ? 'tickets' : null
}
