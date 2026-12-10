import { prisma } from '@/lib/prisma'
import { deliverNotification, requeueForResend } from '@/notifications/deliver'
import { currentOrganizerUserId } from '@/lib/commands/organizerActor'
import { NextResponse } from 'next/server'
import { unauthenticated } from '@/lib/httpResult'

/**
 * Manual resend (0D.0), kept in T1 beside the queue's own retries: a failed or
 * waiting delivery becomes due now and is sent through the same lease, so it
 * can never go out twice.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await currentOrganizerUserId()
  if (!userId) return unauthenticated()

  const { id } = await params
  const delivery = await prisma.daaliNotificationDelivery.findUnique({
    where: { id },
    select: { id: true, registration: { select: { event: { select: { organizerUserId: true } } } } },
  })
  if (!delivery) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
  if (delivery.registration?.event.organizerUserId !== userId) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })
  }

  await requeueForResend(delivery.id)
  await deliverNotification(delivery.id)

  const after = await prisma.daaliNotificationDelivery.findUnique({
    where: { id }, select: { status: true, lastError: true, attempts: true },
  })
  return NextResponse.json(after)
}
