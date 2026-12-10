import { prisma } from '@/lib/prisma'
import { hashToken } from '@/lib/accessToken'

/**
 * THE PRIVATE RSVP LINK IS THE CREDENTIAL (§12.51 ruling 2). A guest's token,
 * from their confirmation email or screen, to the person it belongs to and that
 * person's latest registration for the event. Null for an unknown or revoked
 * token: nothing about who exists is said either way.
 */
export async function rsvpForToken(token: string) {
  if (!token || token.length > 200) return null
  const row = await prisma.daaliEventPersonAccessToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { eventPersonId: true, revokedAt: true },
  })
  if (!row || row.revokedAt) return null
  const person = await prisma.daaliEventPerson.findUnique({
    where: { id: row.eventPersonId },
    select: {
      id: true, name: true, email: true, eventId: true,
      registrations: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { id: true, status: true, partySize: true, cancelledAt: true },
      },
    },
  })
  if (!person) return null
  return { person, registration: person.registrations[0] ?? null }
}
