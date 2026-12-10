import { cancelEvent } from '@/commands/events'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { toResponse, unauthenticated, idempotencyKeyFrom } from '@/lib/httpResult'
import { kickQueue } from '@/notifications/kick'

/** "Cancel event" (T1). Not "Close RSVPs", which is /close. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await humanOrganizerActor()
  if (!actor) return unauthenticated()

  const { id } = await params
  const result = await cancelEvent({ eventId: id }, { actor, idempotencyKey: idempotencyKeyFrom(req) })
  // The cancellation emails were queued with it; they go out after the response.
  if (result.ok) kickQueue()
  return toResponse(result)
}
