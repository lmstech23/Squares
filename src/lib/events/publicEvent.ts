import { prisma } from '@/lib/prisma'
import { findEventWithSectionsForPublicPage } from '@/db/eventEditor'
import { readEventTicketTypes } from '@/db/ticketTypes'
import { readGuestChangesAllowed, readTicketsSetting } from '@/db/ticketSettings'
import { readPageLookChoice } from '@/db/pageLooks'
import { seatsRemaining } from '@/db/capacity'
import { changesClosed } from '@/domain/rsvpCutoff'
import { fieldsFrom, type EditorFields } from './editorFields'
import { loadedFromEvent } from './loadDraft'
import { effectiveLook, guestPageView, type GuestPageView } from './guestPage'
import { cutoffText } from './rsvpText'
import { seriesOfEvent } from '@/db/seriesPage'

/**
 * ONE PUBLISHED EVENT, AS GUESTS SEE IT (E1-4, E2). The same renderer and the
 * same view the editor's preview uses (C-7), built from what is stored: the
 * event, its sections and VIP packages, its own draft row's Tickets setting
 * and ticket types, its Light / Dark choice and its flyer's colours.
 *
 * THE RSVP STATE:
 *   OPEN    free RSVP, published, before the start, spots left
 *   FULL    free RSVP, but no spot left
 *   CLOSED  at or after the start (§12.51 ruling 3), or the event is closed
 *   NONE    nothing to RSVP to here: Tickets is off, or the tickets are paid
 *           (no payments in M1a)
 *   CANCELLED  the event will not happen (T1). Shown whatever the Tickets
 *           setting, and never as "closed".
 */

export type RsvpState = 'OPEN' | 'FULL' | 'CLOSED' | 'NONE' | 'CANCELLED'

export type PublicEvent = {
  id: string
  slug: string | null
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED'
  organizerUserId: string
  /** The editor's draft row, when the event has one (events made before the editor do not). */
  draftId: string | null
  title: string
  startsAt: Date
  endsAt: Date | null
  timezone: string
  capacity: number | null
  coverImageUrl: string | null
  displayPath: string | null
  /** A date of a series (R2): its series' address, for "‹ All dates". Null otherwise. */
  seriesAddress: string | null
  /** A date of a series (R2): the series. Null for a single event. */
  seriesId: string | null
  fields: EditorFields
  view: GuestPageView
  rsvp: RsvpState
  /** Spots left; null when uncapped. */
  seatsLeft: number | null
  /** "Saturday, December 19, 2026 · 7:00 PM – 11:00 PM ET" */
  whenLine: string
  /** "The Loft, 310 Peters St SW, Atlanta, GA" */
  whereLine: string
  /** The cutoff, in the event's local date, time and zone (§12.50 ruling 3). */
  cutoff: string
  /** The host's "Guests can change or cancel their RSVP" (§12.158). */
  guestChangesAllowed: boolean
}

export async function loadPublicEvent(eventId: string, now: Date = new Date()): Promise<PublicEvent | null> {
  const found = await findEventWithSectionsForPublicPage(eventId)
  if (!found) return null
  const e = found.event
  const row = await prisma.daaliEvent.findUnique({
    where: { id: eventId },
    select: { slug: true, organizerUserId: true, draft: { select: { id: true, details: true } } },
  })
  if (!row) return null
  const draftId = row.draft?.id ?? null
  const details = row.draft?.details ?? null
  const stored = draftId ? await readTicketsSetting(draftId, details, e.capacity) : null
  const loaded = loadedFromEvent(e, found.sections, found.vipPackages, details, await readEventTicketTypes(e.id, details), stored)
  const fields = { ...fieldsFrom(loaded), pageLook: draftId ? await readPageLookChoice(draftId) : null }

  // THE FLYER NO LONGER COLOURS THE PAGE (R2, §12.250; scope 4.1, 5.1): the
  // look is the host's choice, else Light. The picture itself stays.
  const cover = e.coverImageUrl ? { url: e.coverImageUrl, width: e.coverImageWidth, height: e.coverImageHeight } : null
  const hostName =
    (await prisma.organizerProfile.findUnique({ where: { userId: row.organizerUserId }, select: { displayName: true } }))
      ?.displayName ?? null
  const view = guestPageView(fields, {
    cover,
    additionalOn: fields.additionalInfo.trim() !== '',
    look: effectiveLook(fields.pageLook),
    hostName,
  })

  const path = await prisma.daaliVanityPath.findFirst({
    where: { daaliEventId: e.id, status: 'ACTIVE' },
    select: { displayPath: true },
  })

  const series = await seriesOfEvent(e.id)

  const taken = await prisma.daaliRegistration.aggregate({
    where: { eventId: e.id, status: 'CONFIRMED' },
    _sum: { partySize: true },
  })
  const seatsLeft = seatsRemaining(e.capacity, taken._sum.partySize ?? 0)
  let rsvp: RsvpState = 'NONE'
  if (e.status === 'CANCELLED') rsvp = 'CANCELLED'
  else if (view.tickets === 'FREE') {
    if (e.status !== 'PUBLISHED' || changesClosed(e.startsAt, now)) rsvp = 'CLOSED'
    else if (seatsLeft !== null && seatsLeft <= 0) rsvp = 'FULL'
    else rsvp = 'OPEN'
  }

  return {
    id: e.id,
    slug: row.slug,
    status: e.status,
    organizerUserId: row.organizerUserId,
    draftId,
    title: e.title,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    timezone: e.timezone,
    capacity: e.capacity,
    coverImageUrl: e.coverImageUrl,
    displayPath: path?.displayPath ?? null,
    seriesAddress: series?.displayPath ?? null,
    seriesId: series?.seriesId ?? null,
    fields,
    view,
    rsvp,
    seatsLeft,
    whenLine: [view.dateLine, view.timeLine].filter(Boolean).join(' · '),
    whereLine: [view.venueName, view.venueAddress].filter(Boolean).join(', '),
    cutoff: cutoffText(e.startsAt, e.timezone),
    guestChangesAllowed: await readGuestChangesAllowed(draftId, details),
  }
}
