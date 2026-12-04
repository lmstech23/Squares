/**
 * What one press of "Save and continue" sends, and what the organizer is told
 * afterwards - M1a slice B, corrected by addendum 12.53 ruling 4.
 *
 * THE TWO-REQUEST ARCHITECTURE STANDS (ruling 4). Once the draft has converted,
 * the scalars are a PATCH on the event and the sections are a PUT on their own
 * route, because sections are rows and a row list is replaced, not patched. No
 * combined endpoint and no migration were authorized, and neither is needed:
 * what ruling 4 requires is that the FEEDBACK be accurate when one half lands
 * and the other does not.
 *
 * SO THE FEEDBACK IS COMPUTED, NOT GUESSED. Three things were wrong before:
 *
 *   - a failed sections PUT reported "Your changes weren't saved.", which was
 *     false - the details had just been written;
 *   - the retry re-sent the details that had already succeeded;
 *   - "Saved." was shown on the strength of one half.
 *
 * Each half therefore reports `saved`, `failed` or `skipped`, and this module
 * turns that pair into the one message the organizer sees. `skipped` is a real
 * answer and not a failure: an unchanged half has nothing to write, which is
 * also how the retry stops repeating the successful operation - the details
 * patch comes back empty (`eventPatchBody` against the saved baseline) and no
 * request is made at all.
 *
 * PURE. No fetch, no state, no DOM - so every branch below is a unit test.
 */

export type SaveRequest = 'details' | 'sections'

/** Did this half of the save land, fall over, or have nothing to do? */
export type SaveHalf = 'saved' | 'failed' | 'skipped'

/** The approved partial-failure wording (12.53, ruling 4). */
export const PARTIAL_SAVE_MESSAGE =
  "Your event details were saved, but your sections weren't. Please try again."

/**
 * Which requests this press actually needs.
 *
 * An empty patch means every scalar already matches what the event holds, so
 * there is nothing to PATCH - the press is a sections retry and sends one
 * request, not two.
 */
export function plannedRequests(args: {
  patch: Record<string, unknown>
  sectionsOwed: boolean
}): SaveRequest[] {
  const out: SaveRequest[] = []
  if (Object.keys(args.patch).length > 0) out.push('details')
  if (args.sectionsOwed) out.push('sections')
  return out
}

export type SaveFeedback = {
  kind: 'ALL_SAVED' | 'PARTIAL' | 'NONE'
  /** The message to show, or null when the kind carries its own existing one. */
  message: string | null
  /** "Saved." - only once everything pending has been saved (ruling 4). */
  showSaved: boolean
  /** Move to the next step. Never on a partial save: there is work left here. */
  advance: boolean
  /** Does the next press need to send the details again? */
  detailsOwed: boolean
}

/**
 * The pair to the message.
 *
 * `details: 'skipped'` with a failed sections half is still PARTIAL, and the
 * approved wording is still true: the details ARE saved - they were saved by
 * the press before this one, which is exactly why there was nothing to send.
 * Sections are only attempted once the details half has not failed.
 */
export function saveFeedback(details: SaveHalf, sections: SaveHalf): SaveFeedback {
  if (details === 'failed') {
    return { kind: 'NONE', message: null, showSaved: false, advance: false, detailsOwed: true }
  }
  if (sections === 'failed') {
    return {
      kind: 'PARTIAL',
      message: PARTIAL_SAVE_MESSAGE,
      showSaved: false,
      advance: false,
      detailsOwed: false,
    }
  }
  return { kind: 'ALL_SAVED', message: null, showSaved: true, advance: true, detailsOwed: false }
}
