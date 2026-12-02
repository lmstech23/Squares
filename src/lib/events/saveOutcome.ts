import type { FieldError } from '@/domain/eventValidation'

/**
 * What the editor does with a response - M1a slice B.
 *
 * ONE FUNCTION, EVERY BRANCH, UNIT-TESTED. The reason this is not a chain of
 * `if (res.status === …)` inside a component is that three of these branches
 * are the slice's actual guarantees:
 *
 *   RETARGET  a 409 DRAFT_CONVERTED carries the event id, and the editor must
 *             REPLAY THE SAME PAYLOAD against the event (12.52, ruling 2).
 *             Dropping it loses what the organizer just typed.
 *   GONE      a 404 is Board 4, never "check your connection".
 *   FAILED    transport and malformed-body failures only - Board 3's "Your
 *             changes weren't saved." A validation error is a field error, and
 *             telling someone to check their connection when their date is
 *             wrong is the kind of small lie that costs a support thread.
 *
 * PURE. Takes a status and a parsed body; no fetch, no DOM.
 */

export type SaveOutcome =
  | { kind: 'SAVED'; eventId: string | null; converted: boolean }
  | { kind: 'RETARGET'; eventId: string }
  | { kind: 'FIELD_ERRORS'; errors: FieldError[] }
  | { kind: 'GONE' }
  | { kind: 'LIMIT' }
  | { kind: 'SIGN_IN' }
  | { kind: 'FAILED' }

export type CreateOutcome =
  | { kind: 'CREATED'; draftId: string }
  | { kind: 'FIELD_ERRORS'; errors: FieldError[] }
  | { kind: 'LIMIT' }
  | { kind: 'FAILED' }

type Body = Record<string, unknown> | null | undefined

const details = (body: Body): FieldError[] => {
  const d = body?.details
  if (!Array.isArray(d)) return []
  return d.filter(
    (x): x is FieldError =>
      typeof x === 'object' && x !== null &&
      typeof (x as FieldError).field === 'string' &&
      typeof (x as FieldError).message === 'string',
  )
}

const eventIdIn = (body: Body): string | null => {
  const d = body?.details
  if (d && typeof d === 'object' && !Array.isArray(d)) {
    const id = (d as Record<string, unknown>).eventId
    if (typeof id === 'string' && id) return id
  }
  const top = body?.eventId
  return typeof top === 'string' && top ? top : null
}

export function classifySave(status: number, body: Body): SaveOutcome {
  if (status >= 200 && status < 300) {
    const id = eventIdIn(body)
    return { kind: 'SAVED', eventId: id, converted: body?.converted === true }
  }
  if (status === 401) return { kind: 'SIGN_IN' }
  if (status === 404) return { kind: 'GONE' }
  if (status === 429) return { kind: 'LIMIT' }
  if (status === 422) return { kind: 'FIELD_ERRORS', errors: details(body) }
  if (status === 409 && body?.error === 'DRAFT_CONVERTED') {
    const id = eventIdIn(body)
    // A conversion with no event id is not something to act on: retargeting
    // needs the id, so this falls back to the honest "not saved" state.
    if (id) return { kind: 'RETARGET', eventId: id }
    return { kind: 'FAILED' }
  }
  return { kind: 'FAILED' }
}

export function classifyCreate(status: number, body: Body): CreateOutcome {
  if (status >= 200 && status < 300) {
    const id = body?.draftId
    if (typeof id === 'string' && id) return { kind: 'CREATED', draftId: id }
    return { kind: 'FAILED' }
  }
  if (status === 429) return { kind: 'LIMIT' }
  if (status === 422) return { kind: 'FIELD_ERRORS', errors: details(body) }
  return { kind: 'FAILED' }
}
