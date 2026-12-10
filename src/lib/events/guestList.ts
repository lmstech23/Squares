import { prisma } from '@/lib/prisma'
import type { GuestRow } from './guestListCsv'

/**
 * THE OWNER'S GUEST LIST (E2-6; §12.4, §12.5 C-3, §12.6 P-1 to P-3).
 *
 * Everyone who RSVP'd, cancelled ones included, ordered by date registered.
 * The counts are §12.6 P-3 and §12.49 ruling 5: "Registered guests" is the
 * total CONFIRMED quantity; "Free RSVPs" counts confirmed registrations.
 */
export async function guestListFor(eventId: string): Promise<{ rows: (GuestRow & { id: string })[]; registeredGuests: number; freeRsvps: number }> {
  const regs = await prisma.daaliRegistration.findMany({
    where: { eventId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, partySize: true, status: true, createdAt: true, person: { select: { name: true, email: true } } },
  })
  // The id is for the host's "Remove" (T1); the export does not print it.
  const rows: (GuestRow & { id: string })[] = regs.map((r) => ({
    id: r.id,
    name: r.person.name,
    email: r.person.email,
    partySize: r.partySize,
    status: r.status,
    createdAt: r.createdAt,
  }))
  const live = rows.filter((r) => r.status === 'CONFIRMED')
  return { rows, registeredGuests: live.reduce((n, r) => n + r.partySize, 0), freeRsvps: live.length }
}

/** The event, if this organizer owns it - the server-side check of P-1. */
export async function ownedEventBySlug(slug: string, userId: string | null | undefined) {
  if (!userId) return null
  const e = await prisma.daaliEvent.findUnique({
    where: { slug },
    select: { id: true, organizerUserId: true, status: true, title: true, startsAt: true, timezone: true, venueName: true },
  })
  return e && e.organizerUserId === userId ? e : null
}
