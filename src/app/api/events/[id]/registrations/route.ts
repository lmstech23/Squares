import { prisma } from '@/lib/prisma'
import { registerForEvent } from '@/commands/registrations'
import { getOrCreateAccessToken } from '@/lib/accessToken'
import { kickQueue } from '@/notifications/kick'
import { toResponse, idempotencyKeyFrom } from '@/lib/httpResult'
import { NextResponse } from 'next/server'

/**
 * A guest's RSVP from the published page (E2-1).
 *
 * THE "CHANGE OR CANCEL" LINK IS BUILT FROM WHAT IS STORED (G-43): the event's
 * own slug, never a value the browser sends. It is the same link the
 * confirmation email carries (Board 6).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>

  const result = await registerForEvent(
    {
      eventId: id,
      name: String(body.name ?? ''),
      email: String(body.email ?? ''),
      phone: typeof body.phone === 'string' ? body.phone : null,
      partySize: Number(body.partySize ?? 1),
      note: typeof body.note === 'string' ? body.note : null,
    },
    { actor: { kind: 'HUMAN' }, idempotencyKey: idempotencyKeyFrom(req) },
  )

  if (!result.ok) return toResponse(result)

  const event = await prisma.daaliEvent.findUnique({ where: { id }, select: { slug: true } })
  const token = await prisma.$transaction((tx) => getOrCreateAccessToken(tx, result.data.eventPersonId))

  // QUEUED, NOT SENT HERE (T1): the confirmation goes out after the response.
  if (result.data.deliveryId) kickQueue()

  return NextResponse.json(
    { ...result.data, manageUrl: event?.slug ? `/e/${event.slug}/rsvp/${token}` : null },
    { status: 201 },
  )
}
