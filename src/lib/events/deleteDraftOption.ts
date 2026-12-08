/**
 * "Delete draft" - §12.124 T3. PROPOSED WORDING, NOT YET APPROVED: shown to
 * Daaliyah in the captures, and changed here, in one place, when she rules.
 *
 * WHERE: the editor's left column, under "Add to your page", as a quiet text
 * link in the style of "Leave without saving" - so "Save and continue" stays
 * the only blue button on the screen until the host asks to delete.
 *
 * WHEN IT IS OFFERED: to a signed-in organizer, on a draft that has not
 * become an event. The server is what enforces it (`deleteDraft`: the row's
 * own owner, else NOT_FOUND); this only decides whether to show the link. An
 * anonymous draft is not offered it - it has no account to own it, and it
 * expires on its own (12.5 C-7). A converted draft is an event, which this
 * slice does not delete.
 *
 * THE CONFIRMATION, because deletion cannot be undone: Daali's existing
 * dialog (the dimmed backdrop and white card of the landing page's
 * replace-draft dialog), the heading, one line, and the two buttons of the
 * existing "Remove Sections & VIP?" confirmation - the action, and "Keep it".
 *
 * PURE.
 */
export const DELETE_DRAFT = {
  LINK: 'Delete draft',
  HEADING: 'Delete this draft?',
  LINE: 'This can’t be undone. The draft and its flyer will be removed.',
  CONFIRM: 'Delete draft',
  CANCEL: 'Keep it',
  FAILED: 'This draft couldn’t be deleted. Try again.',
} as const

export function canOfferDelete(o: { signedIn: boolean; eventId: string | null }): boolean {
  return o.signedIn && o.eventId === null
}
