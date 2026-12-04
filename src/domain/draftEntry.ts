/**
 * How an organizer starts an event - the entry paths the server accepts.
 *
 * THE COLUMN HAS CARRIED ALL THREE SINCE A2. `daali_event_draft_source` was
 * created as an enum of FLYER, DESCRIBED and MANUAL in A2's migration
 * (20261130220000), so opening one of them is an application decision and
 * needs no schema change: §12.42 ruling 4 deliberately shipped the enum whole
 * and refused the later paths in code, "so the later two are an addition
 * rather than a rewrite".
 *
 * §12.57 OPENS MANUAL - "Build it yourself", which creates the same draft with
 * no flyer and opens the same editor in its "Event details" state.
 *
 * DESCRIBED STAYS REFUSED. "Describe your event" is not built, and an entry
 * path the product cannot finish is worse than one it does not offer.
 *
 * ONE LIST, read by both the route and the command, so the two cannot drift
 * into disagreeing about what the server accepts.
 */

export const DRAFT_ENTRY_PATHS = ['FLYER', 'MANUAL'] as const

export type DraftEntryPath = (typeof DRAFT_ENTRY_PATHS)[number]

/** Every value the column can hold, including the one that is not built yet. */
export const DRAFT_SOURCES = ['FLYER', 'DESCRIBED', 'MANUAL'] as const

export function isDraftEntryPath(value: unknown): value is DraftEntryPath {
  return typeof value === 'string' && (DRAFT_ENTRY_PATHS as readonly string[]).includes(value)
}

/** The one message both layers give for a path that is not open. */
export const UNSUPPORTED_ENTRY_PATH = 'That way of starting an event is not available yet.'
