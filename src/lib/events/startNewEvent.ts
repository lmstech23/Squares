/**
 * Starting a new event over an existing draft - M1a slice B (addendum 12.52,
 * ruling 5).
 *
 * THE RULE. An anonymous draft that holds saved work is never silently
 * discarded. Pressing the landing page's upload CTA asks first:
 *
 *   "Start a new event?"
 *   "You have an unfinished event. Starting a new one will replace your
 *    current draft."
 *   [ Continue my draft ]  [ Start new event ]
 *
 * Dismissing it preserves the draft; "Start new event" goes through A2's
 * existing safe replacement - the create route is handed the cookie's token
 * hash as `replaceTokenHash` and replaces the old row inside the same
 * transaction (12.41, ruling 4), so there is never a moment with two drafts or
 * none.
 *
 * SIGNED-IN ORGANIZERS ARE NOT ASKED, because nothing is replaced: A2's create
 * route passes `replaceTokenHash` only for an anonymous caller, so a signed-in
 * organizer simply gains another draft and keeps the ones they have.
 *
 * "SAVED WORK" IS READ GENEROUSLY. `lastSavedAt` is the honest signal - A2 sets
 * it on every successful save - but any field holding content counts too. The
 * asymmetry is deliberate: one extra confirmation costs a tap, and a missed one
 * costs an organizer's event.
 *
 * PURE. No Prisma, no Next, no clock.
 */

export type DraftSnapshot = {
  lastSavedAt: Date | string | null
  title?: string | null
  startsAt?: Date | string | null
  venueName?: string | null
  venueAddress?: string | null
  description?: string | null
  additionalInfo?: string | null
  capacity?: number | null
  details?: unknown
}

const filled = (v: string | null | undefined) => typeof v === 'string' && v.trim() !== ''

export function hasSavedWork(draft: DraftSnapshot | null | undefined): boolean {
  if (!draft) return false
  if (draft.lastSavedAt) return true
  if (filled(draft.title) || filled(draft.venueName) || filled(draft.venueAddress)) return true
  if (filled(draft.description) || filled(draft.additionalInfo)) return true
  if (draft.startsAt) return true
  if (draft.capacity !== null && draft.capacity !== undefined) return true

  const d = draft.details
  if (d && typeof d === 'object' && !Array.isArray(d)) {
    const sections = (d as Record<string, unknown>).sections
    if (Array.isArray(sections) && sections.length > 0) return true
  }
  return false
}

/**
 * Does the CTA need the confirmation first?
 *
 * `signedIn` is part of the question, not a caller's optimisation: a signed-in
 * organizer's create replaces nothing, so asking would describe a loss that
 * cannot happen.
 */
export function needsReplacementConfirmation(
  opts: { signedIn: boolean; draft: DraftSnapshot | null | undefined },
): boolean {
  if (opts.signedIn) return false
  return hasSavedWork(opts.draft)
}

/**
 * The approved wording, in one place so a screen cannot paraphrase it.
 *
 * NO DISMISS CONTROL (12.53, ruling 5). "Never mind" was removed and the two
 * approved actions are the whole dialog; dismissing is Escape or a tap outside
 * the card, and it preserves the draft.
 */
export const REPLACE_CONFIRM = {
  title: 'Start a new event?',
  body: 'You have an unfinished event. Starting a new one will replace your current draft.',
  keep: 'Continue my draft',
  replace: 'Start new event',
} as const

/**
 * A create that did not happen, in the organizer's words (12.53, ruling 5).
 *
 * It replaces "That didn't work. Check your connection and try again."
 * EVERYWHERE it appeared, the missing-draft page included - two screens saying
 * different things about the same failure is how copy drifts.
 */
export const COULD_NOT_START = "We couldn't start your event. Please try again."
