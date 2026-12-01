import { validateEventDraft, type FieldError } from './eventValidation'

/**
 * Is this draft ready to become an event? - M1a slice A2.
 *
 * "COMPLETE" MEANS THE THREE COLUMNS `daali_events` REQUIRES: a title, a start
 * and a time zone. Nothing more. Publishing demands more than this
 * (`validateForPublish`, the publish checklist in addendum 3.8), and a draft
 * that converts is still a DRAFT event - it is not live, and the organizer goes
 * on editing it.
 *
 * The event is created at the first complete save THAT HAS AN AUTHENTICATED
 * OWNER (12.2 E-1 as refined by 12.42, ruling 2). This function answers only
 * the "complete" half; the caller holds the owner.
 *
 * PURE. No Prisma, no Next, no clock.
 */

export type DraftScalars = {
  title: string | null
  startsAt: Date | null
  timezone: string | null
  endsAt?: Date | null
  capacity?: number | null
}

export type DraftReadiness =
  | { complete: true }
  | { complete: false; missing: FieldError[] }

export function draftReadiness(draft: DraftScalars): DraftReadiness {
  const missing: FieldError[] = []

  if (!draft.title || !draft.title.trim()) {
    missing.push({ field: 'title', message: 'An event needs a name.' })
  }
  if (!draft.startsAt) {
    missing.push({ field: 'startsAt', message: 'An event needs a date and start time.' })
  }
  if (!draft.timezone || !draft.timezone.trim()) {
    missing.push({ field: 'timezone', message: 'An event needs a time zone.' })
  }

  // The same validator the event uses, so a draft cannot be "complete" here and
  // rejected one statement later by the event's own rules.
  if (!missing.length) {
    const errors = validateEventDraft({
      title: draft.title!,
      startsAt: draft.startsAt!,
      timezone: draft.timezone!,
      endsAt: draft.endsAt ?? null,
      capacity: draft.capacity ?? null,
    })
    if (errors.length) return { complete: false, missing: errors }
  }

  return missing.length ? { complete: false, missing } : { complete: true }
}
