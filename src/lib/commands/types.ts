/**
 * The command boundary. The organizer UI calls these. Daali will call the same
 * ones. There is no second path and no privileged persistence escape hatch.
 */

export type ActorContext = {
  kind: 'HUMAN' | 'AGENT'
  /** organizer identity, when a human organizer is acting */
  userId?: string
  /** public participant, when a human participant is acting (0B onward) */
  eventPersonId?: string
  /** REQUIRED when kind === 'AGENT'. Whose authority is being exercised */
  onBehalfOfUserId?: string
  /** set when kind === 'AGENT'. Null otherwise. Phase 2 joins on this */
  planExecutionId?: string
}

export type CommandCtx = {
  actor: ActorContext
  idempotencyKey?: string
  /** injectable clock. tests need it, and so will plan replay */
  now?: Date
}

export type CommandErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_FAILED'
  | 'ILLEGAL_TRANSITION'
  | 'FIELD_IMMUTABLE'
  | 'IDEMPOTENCY_KEY_CONFLICT'
  | 'CONFLICT'
  // Page addresses (Rev 4). Three distinct reasons, because the Publish step
  // has to say WHICH: a typo, a reserved word, and somebody already has it are
  // three different things for the organizer to do something about.
  | 'VANITY_PATH_INVALID'
  | 'VANITY_PATH_RESERVED'
  | 'VANITY_PATH_TAKEN'
  // Drafts before sign-in (slice A2). A save that arrives after the draft has
  // become an event is not an error in the organizer's work: the editor has to
  // be told WHERE that work now lives, so it can write it to the event instead
  // of dropping it (12.41, ruling 2).
  | 'DRAFT_CONVERTED'
  // An unauthenticated caller has started too many drafts from one network
  // today (12.42, ruling 5). Separate from the flyer scan limits in 12.7.
  | 'RATE_LIMITED'
  // Free RSVPs (E2). A guest whose email already holds a live RSVP is not
  // allowed to change it from the public page (§12.51 ruling 2): the private
  // link is the credential. Guest changes, cancellations and new RSVPs close at
  // the event's start (§12.50 ruling 1, §12.51 ruling 3).
  | 'ALREADY_REGISTERED'
  | 'CHANGES_CLOSED'
  // T1 (§12.158): the host has switched off "Guests can change or cancel their
  // RSVP". Refused on the server, not only hidden on screen.
  | 'CHANGES_NOT_ALLOWED'
  // T1: nothing changes on a cancelled event - no RSVP, no guest change, no edit.
  | 'EVENT_CANCELLED'
  | 'INTERNAL'

export type CommandResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: CommandErrorCode; message: string; details?: unknown }

export const ok = <T>(data: T): CommandResult<T> => ({ ok: true, data })

export const fail = <T = never>(
  code: CommandErrorCode,
  message: string,
  details?: unknown,
): CommandResult<T> => ({ ok: false, code, message, details })

/**
 * Commands never throw for expected failures. CAPACITY_EXCEEDED and SLOT_FULL are
 * results, because Phase 2 has to branch on them without parsing stack traces.
 */
export type Command<I, O> = (input: I, ctx: CommandCtx) => Promise<CommandResult<O>>
