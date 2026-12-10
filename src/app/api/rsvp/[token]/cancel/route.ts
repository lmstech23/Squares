import { NextResponse } from 'next/server'
import { cancelRegistration } from '@/commands/registrations'
import { toResponse, idempotencyKeyFrom } from '@/lib/httpResult'
import { kickQueue } from '@/notifications/kick'
import { rsvpForToken } from '@/lib/rsvpToken'

/** Board 7 "Cancel RSVP": with the private link (E2-5). */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const found = await rsvpForToken(token)
  if (!found?.registration) return NextResponse.json({ error: 'NOT_FOUND', message: 'This RSVP link is not valid.' }, { status: 404 })
  const result = await cancelRegistration(
    { registrationId: found.registration.id },
    { actor: { kind: 'HUMAN', eventPersonId: found.person.id }, idempotencyKey: idempotencyKeyFrom(req) },
  )
  // Its email is queued with the change and sent after the response (T1).
  if (result.ok) kickQueue()
  return toResponse(result)
}
