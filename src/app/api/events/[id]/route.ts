import { NextResponse } from 'next/server'
import { updateEvent } from '@/commands/events'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { toResponse, unauthenticated, idempotencyKeyFrom } from '@/lib/httpResult'
import { readJsonBody } from '@/lib/events/requestBody'
import { kickQueue } from '@/notifications/kick'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await humanOrganizerActor()
  if (!actor) return unauthenticated()

  const { id } = await params

  // READ THE BODY THROUGH THE BOUNDED READER (M1a slice B). This route is the
  // editor's save path for every change after the draft converts, so the three
  // guarantees A2 established for the draft route apply here for the same
  // reasons: a body too large is refused before it is parsed, and one that
  // cannot be parsed or cannot be READ is a 400 that changes nothing, rather
  // than an exception that reaches the organizer as a 500 (12.44 ruling 4,
  // 12.45).
  const read = await readJsonBody(req)
  if (!read.ok) return read.response
  const body = read.body

  const patch: Record<string, unknown> = {}
  if ('title' in body) patch.title = String(body.title)
  if ('description' in body) patch.description = body.description ?? null
  if ('startsAt' in body) patch.startsAt = new Date(String(body.startsAt))
  if ('endsAt' in body) patch.endsAt = body.endsAt ? new Date(String(body.endsAt)) : null
  if ('timezone' in body) patch.timezone = String(body.timezone)
  if ('venueName' in body) patch.venueName = body.venueName ?? null
  if ('venueAddress' in body) patch.venueAddress = body.venueAddress ?? null
  if ('capacity' in body) patch.capacity = body.capacity === '' || body.capacity == null ? null : Number(body.capacity)

  // M1a slice B (12.52, ruling 3): the presentation fields the editor keeps
  // editing after conversion. Unknown values are refused by the command's
  // validator as field errors, never passed to Prisma as an enum it would
  // reject with a raw error.
  if ('additionalInfo' in body) patch.additionalInfo = body.additionalInfo ?? null
  if ('titleFont' in body) patch.titleFont = body.titleFont
  if ('pageTheme' in body) patch.pageTheme = body.pageTheme
  if ('pageCustomColor' in body) patch.pageCustomColor = body.pageCustomColor ?? null
  // R2 (scope 4.1): the rest of "Choose your own".
  if ('pageBackgroundColor' in body) patch.pageBackgroundColor = body.pageBackgroundColor ?? null
  if ('pageBoxColor' in body) patch.pageBoxColor = body.pageBoxColor ?? null
  if ('pageTextColor' in body) patch.pageTextColor = body.pageTextColor ?? null
  if ('timezoneSource' in body) patch.timezoneSource = body.timezoneSource
  // THE TICKETS STEP (§12.124 T2): `{ on, free }`, two booleans and nothing
  // else. The event has no column for it; the command keeps it on the event's
  // own draft row.
  if ('tickets' in body) {
    const t = body.tickets as Record<string, unknown> | null
    if (
      !t || typeof t !== 'object' || Array.isArray(t) || typeof t.on !== 'boolean' || typeof t.free !== 'boolean' ||
      Object.keys(t).some((k) => k !== 'on' && k !== 'free')
    ) {
      return NextResponse.json(
        { error: 'VALIDATION_FAILED', message: 'Check the highlighted fields.', details: [{ field: 'tickets', message: 'Tickets is not recognised.' }] },
        { status: 422 },
      )
    }
    patch.tickets = { on: t.on, free: t.on && t.free }
  }
  // "GET DIRECTIONS" SWITCHED OFF (§12.150 item 2): a boolean, kept on the
  // event's own draft row like the Tickets step.
  // "ADDITIONAL INFO" CHOSEN WITH NO TEXT YET (§12.264 item C): a boolean,
  // kept on the event's own draft row. Anything else is left out.
  if (typeof body.additionalOn === 'boolean') patch.additionalOn = body.additionalOn
  if ('directionsOff' in body) {
    if (typeof body.directionsOff !== 'boolean') {
      return NextResponse.json(
        { error: 'VALIDATION_FAILED', message: 'Check the highlighted fields.', details: [{ field: 'directionsOff', message: 'Directions setting is not recognised.' }] },
        { status: 422 },
      )
    }
    patch.directionsOff = body.directionsOff
  }
  // "GUESTS CAN CHANGE OR CANCEL THEIR RSVP" (§12.158; T1): a boolean, kept on
  // the event's own draft row and its typed Tickets setting.
  if ('guestChangesAllowed' in body) {
    if (typeof body.guestChangesAllowed !== 'boolean') {
      return NextResponse.json(
        { error: 'VALIDATION_FAILED', message: 'Check the highlighted fields.', details: [{ field: 'guestChangesAllowed', message: 'This setting is not recognised.' }] },
        { status: 422 },
      )
    }
    patch.guestChangesAllowed = body.guestChangesAllowed
  }

  const result = await updateEvent(
    { eventId: id, patch },
    { actor, idempotencyKey: idempotencyKeyFrom(req) },
  )

  // A material change queued its emails with the save; they go out after the response.
  if (result.ok) kickQueue()
  return toResponse(result)
}
