import { NextResponse } from 'next/server'
import { changeRegistrationPartySize } from '@/commands/registrations'
import { toResponse, idempotencyKeyFrom } from '@/lib/httpResult'
import { kickQueue } from '@/notifications/kick'
import { rsvpForToken } from '@/lib/rsvpToken'

/** Board 7 "Save changes": change a free RSVP's quantity with the private link (E2-4). */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const found = await rsvpForToken(token)
  if (!found?.registration) return NextResponse.json({ error: 'NOT_FOUND', message: 'This RSVP link is not valid.' }, { status: 404 })
  const body = (await req.json().catch(() => ({}))) as { partySize?: unknown }
  const result = await changeRegistrationPartySize(
    { registrationId: found.registration.id, partySize: Number(body.partySize) },
    { actor: { kind: 'HUMAN', eventPersonId: found.person.id }, idempotencyKey: idempotencyKeyFrom(req) },
  )
  // Its email is queued with the change and sent after the response (T1).
  if (result.ok) kickQueue()
  return toResponse(result)
}
