/**
 * "Delete" for a draft - §12.124 T3, placed by §12.127 item 4.
 *
 * WHERE: a trash can on the landing page's "Continue your draft" card, above
 * the arrow; and "Delete" in the editor's bottom bar with "Back" and "Save and
 * continue". The left-column link is gone.
 *
 * THE WORDING is the confirmation the design session kept (§12.127 small
 * detail 5), unless Daaliyah changes it.
 *
 * WHEN IT IS OFFERED: to a signed-in organizer, on any draft they own that is
 * not published - whether or not it has become an event underneath (§12.127
 * small detail 6). The server is what enforces it (`deleteDraft`: owner only,
 * unpublished only). An anonymous draft has no account to own it and expires
 * on its own (12.5 C-7), so it is not offered.
 *
 * PURE.
 */
export const DELETE_DRAFT = {
  /** The bottom bar's button, and the trash can's accessible name. */
  BUTTON: 'Delete',
  TRASH_LABEL: 'Delete this draft',
  HEADING: 'Delete this draft?',
  LINE: 'This can’t be undone. The draft and its flyer will be removed.',
  CONFIRM: 'Delete draft',
  CANCEL: 'Keep it',
  FAILED: 'This draft couldn’t be deleted. Try again.',
} as const

/** The editor offers Delete to a signed-in organizer's unpublished draft. */
export function canOfferDelete(o: { signedIn: boolean }): boolean {
  return o.signedIn
}
