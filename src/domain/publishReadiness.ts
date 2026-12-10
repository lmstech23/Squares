/**
 * WHAT AN EVENT NEEDS BEFORE IT GOES LIVE - §3.8, §1.5, §12.5 (C-4, C-5),
 * §12.49 ruling 5, §12.129 item 4. Pure, so the Publish step's checklist and
 * the publish command cannot disagree.
 *
 * THE ROWS, in the approved wording and order of the mockup's notices:
 *
 *   Add event details         "Add the event name, date and start time."
 *   Set ticket prices         "Add pricing or mark as free RSVP."
 *   Configure Sections & VIP  "Add capacity and guest pricing."
 *
 * ("Save recap settings" does not exist in M1a: there is no recap gallery,
 * §12.5 C-4.)
 *
 * WHEN EACH SHOWS:
 *  - details: the name, the date or the start time is missing - or the name is
 *    shorter than 3 characters (G-44), which the row says beneath it;
 *  - tickets: Tickets is on, not free, and no ticket type is complete - OR
 *    nothing on the page lets guests take part at all (§1.5: an event needs at
 *    least one management capability; with Tickets off and no section or VIP
 *    package, there is none);
 *  - sections: the Sections & VIP step is on and is not complete - an entry
 *    started but not finished, or nothing entered at all (§12.5 C-5: a Sections
 *    step that is present must be completed or removed).
 */

export const PUBLISH_ROWS = {
  details: { title: 'Add event details', sub: 'Add the event name, date and start time.' },
  tickets: { title: 'Set ticket prices', sub: 'Add pricing or mark as free RSVP.' },
  sections: { title: 'Configure Sections & VIP', sub: 'Add capacity and guest pricing.' },
} as const

export type PublishRowId = keyof typeof PUBLISH_ROWS

/** The two approved headlines (§3.8, §12.49 ruling 5). */
export const PUBLISH_HEADLINE = { unfinished: 'Almost there!', ready: 'Your event is ready' } as const

export type PublishFacts = {
  title: string
  hasDate: boolean
  hasStartTime: boolean
  ticketsOn: boolean
  ticketsFree: boolean
  /** Ticket types complete enough to show (`ticketTypeIsComplete`). */
  completeTicketTypes: number
  sectionsOn: boolean
  /** Sections and VIP packages complete enough to show. */
  completeSectionEntries: number
  /** Section or VIP rows with something typed but not complete. */
  unfinishedSectionEntries: number
}

export const NAME_MIN = 3

export function publishRows(f: PublishFacts): PublishRowId[] {
  const rows: PublishRowId[] = []
  const name = f.title.trim()
  if (name.length < NAME_MIN || !f.hasDate || !f.hasStartTime) rows.push('details')

  const sectionsComplete =
    f.sectionsOn && f.unfinishedSectionEntries === 0 && f.completeSectionEntries > 0
  const paidWithoutPrices = f.ticketsOn && !f.ticketsFree && f.completeTicketTypes === 0
  const nothingForGuests = !f.ticketsOn && !sectionsComplete
  if (paidWithoutPrices || nothingForGuests) rows.push('tickets')

  if (f.sectionsOn && !sectionsComplete) rows.push('sections')
  return rows
}

/** The name is there but too short: said under the details row (G-44). */
export function nameTooShort(title: string): boolean {
  const name = title.trim()
  return name.length > 0 && name.length < NAME_MIN
}
