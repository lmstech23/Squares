import { replaceEventSections } from '@/commands/events'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { toResponse, unauthenticated, idempotencyKeyFrom } from '@/lib/httpResult'
import { readJsonBody } from '@/lib/events/requestBody'

/**
 * PUT /api/events/<id>/sections - the Sections & VIP step on a converted event.
 * M1a slice B (addendum 12.52, ruling 3).
 *
 * PUT, NOT PATCH, because the body IS the step: the whole list the organizer
 * has in front of them, replacing whatever is stored. The command explains why
 * a whole-list replace is correct in M1a and why it must be reassessed before
 * paid section reservations.
 *
 * ORGANIZER ONLY. Sections belong to an event, and an event has one owner;
 * there is no token path here as there is for drafts.
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await humanOrganizerActor()
  if (!actor) return unauthenticated()

  const { id } = await params

  const read = await readJsonBody(req)
  if (!read.ok) return read.response

  // An absent `sections` key is an empty list: removing every section is a real
  // edit (3.3 - the organizer may also remove the step), and it must not be
  // mistaken for "leave them alone".
  const result = await replaceEventSections(
    {
      eventId: id,
      sections: read.body.sections ?? [],
      vipPackages: read.body.vipPackages ?? [],
      // The Tickets step's ticket types (§12.127). Absent: left as they are.
      ...(read.body.ticketTypes !== undefined ? { ticketTypes: read.body.ticketTypes } : {}),
      // "Sections & VIP" chosen, kept for the next edit (Jan 1). Absent: left as it is.
      ...(typeof read.body.sectionsOn === 'boolean' ? { sectionsOn: read.body.sectionsOn } : {}),
    },
    { actor, idempotencyKey: idempotencyKeyFrom(req) },
  )

  return toResponse(result)
}
