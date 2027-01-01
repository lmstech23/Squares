import { fail, type ActorContext, type CommandResult } from './types'

/**
 * [ActorContext is audit and authorization, not a second code path.]
 *
 * `kind` reaches exactly two places: this file, and the actor stamp on log rows.
 * If 'AGENT' ever appears inside src/domain/, the separation has failed.
 */

/** The user whose authority is being exercised, human or agent alike. */
export function effectiveUserId(actor: ActorContext): string | null {
  if (actor.kind === 'AGENT') return actor.onBehalfOfUserId ?? null
  return actor.userId ?? null
}

export function requireOrganizer<T>(
  actor: ActorContext,
): CommandResult<T> | null {
  if (actor.kind === 'AGENT' && !actor.onBehalfOfUserId) {
    return fail<T>('FORBIDDEN', 'An agent must act on behalf of an organizer.')
  }
  if (!effectiveUserId(actor)) {
    return fail<T>('UNAUTHENTICATED', 'Sign in to continue.')
  }
  return null
}

export function requireOwnership<T>(
  actor: ActorContext,
  event: { organizerUserId: string },
): CommandResult<T> | null {
  const uid = effectiveUserId(actor)
  if (!uid || uid !== event.organizerUserId) {
    return fail<T>('FORBIDDEN', 'This event belongs to someone else.')
  }
  return null
}

/** Written onto every log row a command already writes. No separate audit table. */
export function actorStamp(actor: ActorContext) {
  return {
    actorKind: actor.kind,
    actorUserId: effectiveUserId(actor),
    actorEventPersonId: actor.eventPersonId ?? null,
    planExecutionId: actor.planExecutionId ?? null,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// AI PERMISSION: who may run each command when the actor is Daali (§12.176,
// §12.177). DEFAULT DENY: an AGENT actor may run a command only if it is listed
// here as ALLOWED_WITH_APPROVAL. A command that is missing from this table, or
// marked NEVER, refuses an AGENT actor - even one acting on behalf of the
// event's own organizer. Human actors are not affected by anything here.
//
// Every Daali Events command has an entry, with its source quoted. A static
// test (ai-permissions.test.ts) fails when a command has no entry, when an
// entry names no command, or when a command does not call
// `refuseUnlessAiAllowed` as its FIRST statement - before any read, lock,
// idempotency replay or execution record.
//
// Reclassifying any command needs a quoted source and Daaliyah's decision.
// ─────────────────────────────────────────────────────────────────────────────

export type AiPermission = 'ALLOWED_WITH_APPROVAL' | 'NEVER'

const PFS = 'Product Flow Spec (docs/daali-product-flow-spec.md)'
const NOT_COVERED = 'Daaliyah, §12.177: not covered by the approved documents; denied by default'

export const AI_PERMISSIONS: Readonly<Record<string, { permission: AiPermission; source: string }>> = {
  // ── Allowed with approval (5) ──────────────────────────────────────────────
  createEvent: {
    permission: 'ALLOWED_WITH_APPROVAL',
    source: `${PFS}: "createEvent | Event Review → Create event | Approved plan → Review → Create event"; "Create an Event, Fundraiser or Raffle | Only by executing an approved plan | Required"`,
  },
  updateEvent: {
    permission: 'ALLOWED_WITH_APPROVAL',
    source: `${PFS}: "updateEvent | Edit event, Overview → Edit details | Approved change proposal"; "Change request on an existing item | Propose the exact change | Required; then the normal command runs"`,
  },
  addSlot: {
    permission: 'ALLOWED_WITH_APPROVAL',
    source: `${PFS}: "Add, edit, remove, open/close slot | Manage volunteers | Approved proposal (after the draft exists)"`,
  },
  removeSlot: {
    permission: 'ALLOWED_WITH_APPROVAL',
    source: `${PFS}: "Add, edit, remove, open/close slot | Manage volunteers | Approved proposal (after the draft exists)"`,
  },
  setSheetOpen: {
    permission: 'ALLOWED_WITH_APPROVAL',
    source: `${PFS}: "Add, edit, remove, open/close slot | Manage volunteers | Approved proposal (after the draft exists)"`,
  },

  // ── Never (9) ──────────────────────────────────────────────────────────────
  publishEvent: {
    permission: 'NEVER',
    source: `${PFS}: "publishEvent | Draft workspace → Publish event | Never; organizer only"; "Publish, close or cancel anything | Never | Organizer action only"; flyer handoff §5 rule 8: "AI never publishes."; vanity-path addendum §5: "It never claims or changes one by itself."`,
  },
  closeEvent: {
    permission: 'NEVER',
    source: `${PFS}: "closeEvent | Live workspace → ••• → Close event | Never"; "Publish, close or cancel anything | Never | Organizer action only"`,
  },
  cancelEvent: {
    permission: 'NEVER',
    source: `${PFS}: "Publish, close or cancel anything | Never | Organizer action only"`,
  },
  deleteDraft: {
    permission: 'NEVER',
    source: 'Daaliyah, §12.176 decision 1: "Add deleting an event draft to the Never for AI list."',
  },
  registerForEvent: {
    permission: 'NEVER',
    source: `${PFS}: "registerForEvent | Public RSVP form | Never"; "RSVP or sign up on someone's behalf | Never | Not allowed"`,
  },
  changeRegistrationPartySize: {
    permission: 'NEVER',
    source: `Daaliyah, §12.176 decision 1: "Explicitly prohibit AI from changing, cancelling or removing a guest's RSVP."; ${PFS}: "RSVP or sign up on someone's behalf | Never | Not allowed"`,
  },
  cancelRegistration: {
    permission: 'NEVER',
    source: `${PFS}: "Organizer remove registration | View guests → remove | Never"; "Cancel registration / sign-up | Guest's emailed manage link | Never"; Daaliyah, §12.176 decision 1`,
  },
  claimSlot: {
    permission: 'NEVER',
    source: `${PFS}: "claimSlot | Public inline Sign up / I'll bring this | Never"; "RSVP or sign up on someone's behalf | Never | Not allowed"`,
  },
  cancelClaim: {
    permission: 'NEVER',
    source: `${PFS}: "Cancel registration / sign-up | Guest's emailed manage link | Never"`,
  },

  // ── Not covered by the approved documents: never (8) ───────────────────────
  createDraft: { permission: 'NEVER', source: NOT_COVERED },
  updateDraft: { permission: 'NEVER', source: NOT_COVERED },
  claimDraft: { permission: 'NEVER', source: NOT_COVERED },
  'events.setPageLook': { permission: 'NEVER', source: NOT_COVERED },
  replaceEventSections: { permission: 'NEVER', source: NOT_COVERED },
  'events.beginFlyerRead': { permission: 'NEVER', source: NOT_COVERED },
  'events.attachFlyer': { permission: 'NEVER', source: NOT_COVERED },
  'events.confirmFlyerReplacement': { permission: 'NEVER', source: NOT_COVERED },

  // ── R1, repeating events: never (2) ─────────────────────────────────────────
  'events.publishSeries': {
    permission: 'NEVER',
    source: `${PFS}: "publishEvent | Draft workspace → Publish event | Never; organizer only"; "Publish, close or cancel anything | Never | Organizer action only"; flyer handoff §5 rule 8: "AI never publishes."; vanity-path addendum §5: "It never claims or changes one by itself."`,
  },
  'events.setRepeat': { permission: 'NEVER', source: 'Daaliyah, §12.187: "events.setRepeat is NEVER for AI."' },

  // ── Scheduling G7: never (1) ────────────────────────────────────────────────
  // The scheduling step's save is the same choice as events.setRepeat, in its
  // new shape (SCHEDULING-INTERFACE.md), so it carries the same classification.
  'events.setSchedule': {
    permission: 'NEVER',
    source: 'Daaliyah, §12.187: "events.setRepeat is NEVER for AI." events.setSchedule saves the same choice in its scheduling shape (G7), so it is never for AI as well.',
  },

  // ── R2, the series page: never (1) ─────────────────────────────────────────
  'events.setSeriesPageStyle': {
    permission: 'NEVER',
    source: '§12.252 RULED (her acceptance of SCHEDULING-R2-SCOPE.md 6.1): "events.setSeriesPageStyle is NEVER for AI". Not covered by an approved document, denied by default as §12.177, like events.setPageLook.',
  },
  'events.addSeriesDates': {
    permission: 'NEVER',
    source: 'Proposed NEVER for her yes (Jan 1 round, under §12.262): "Add more dates" creates dates, as publishing does ("Publish, close or cancel anything | Never | Organizer action only"). Not covered by an approved document, denied by default as §12.177.',
  },
  'events.restoreSeriesDate': {
    permission: 'NEVER',
    source: 'Proposed NEVER for her yes (Jan 1 round, under §12.262): "Restore this date" creates a date and needs an explicit organizer action (SCHEDULING-SCOPE.md 2.7.3 guarantee 5). Not covered by an approved document, denied by default as §12.177.',
  },
  'events.replaceLiveFlyer': {
    permission: 'NEVER',
    source: 'Proposed NEVER for her yes (Jan 1 round, under §12.264): the picture on a published page, like events.confirmFlyerReplacement. Not covered by an approved document, denied by default as §12.177.',
  },
}

/**
 * The FIRST statement of every Events command. Refuses an AGENT actor unless
 * the command is classified ALLOWED_WITH_APPROVAL; returns null for a human,
 * whose authorization the command goes on to check exactly as before.
 */
export function refuseUnlessAiAllowed<T>(commandName: string, actor: ActorContext): CommandResult<T> | null {
  if (actor.kind !== 'AGENT') return null
  if (AI_PERMISSIONS[commandName]?.permission === 'ALLOWED_WITH_APPROVAL') return null
  return fail<T>('FORBIDDEN', "Daali can't do this. Only a person can.")
}
