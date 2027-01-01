import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { draftTokenFromCookies } from '@/lib/events/draftSession'
import { hashDraftToken } from '@/domain/draftToken'
import { findAuthorizedDraft } from '@/db/eventDrafts'
import { fieldCameFromFlyer, readingFilledSomething } from '@/lib/events/editorActions'
import { findEditableEventForOwner } from '@/db/eventEditor'
import { readEventTicketTypes } from '@/db/ticketTypes'
import { fieldsFrom, type LoadedEvent } from '@/lib/events/editorFields'
import { loadedFromDraft, loadedFromEvent } from '@/lib/events/loadDraft'
import { readFlyerPalette, readPageLookChoice } from '@/db/pageLooks'
import { readTicketsSetting } from '@/db/ticketSettings'
import { prisma } from '@/lib/prisma'
import { EventEditor } from './editor'
import { seriesAddressOf } from '@/db/seriesAddress'
import { seriesScheduleDetails } from '@/db/seriesPage'
import { editorRepeat } from '@/lib/events/addToYourPage'
import { eventPageHref, type EditorEventStatus } from '@/lib/events/eventOptions'

export const metadata: Metadata = { title: 'Your event · Daali' }

/**
 * The editor - M1a slice B (addendum 3.1, 3.2 free case, 3.3, 3.4 as limited by
 * D-8, 12.18; review sheet Boards 3 and 4).
 *
 * THE URL IS THE DRAFT'S, BEFORE AND AFTER CONVERSION (12.52, ruling 2:
 * "Preserve the existing draft URL and authorized recovery mechanism"). It is
 * the address A2 wrote into the post-auth allowlist, and it is what the sign-in
 * prompt carries as `next`.
 *
 * WHICH ROW IS AUTHORITATIVE DEPENDS ON WHETHER THE EVENT EXISTS YET - this is
 * the recovery gap ruling 2 closed:
 *
 *   before conversion   the draft row
 *   after conversion    the EVENT and its section rows. A2 never writes the
 *                       draft again, so rendering the draft's snapshot here
 *                       would show an organizer their own work as it was at
 *                       the moment of conversion and silently discard
 *                       everything since.
 *
 * AUTHORIZATION IS A `WHERE` CLAUSE, NEVER A 403. An inaccessible draft and an
 * event belonging to someone else both land on `notFound()`, which renders
 * Board 4 with a 404: one page for expired, deleted and not-yours, telling an
 * unauthorized caller nothing about what exists.
 */
export default async function DraftEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ draftId: string }>
  searchParams?: Promise<{ step?: string | string[] }>
}) {
  const { draftId } = await params
  const askedStep = (await searchParams)?.step
  const initialStep = askedStep === 'publish' ? 'publish' : null
  const now = new Date()
  const store = await cookies()
  const token = draftTokenFromCookies(store)
  const organizer = await currentOrganizer()
  const userId = organizer?.userId ?? null

  const draft = await findAuthorizedDraft(
    draftId,
    { userId, tokenHash: token ? hashDraftToken(token) : null },
    now,
  )
  if (!draft) notFound()

  let eventId: string | null = null
  let hasCover = Boolean(draft.coverImageUrl)
  let loaded: LoadedEvent
  /**
   * An event that carries its own flyer (conversions since G-41, and any
   * replacement on an unpublished event, §12.116 ruling 4) is the authority
   * for the flyer and for what the reading filled. Older events fall back to
   * the draft, as before.
   */
  let eventFlyer: string | null = null
  let eventOrigins: unknown = null
  let coverFlyerId: string | null = draft.coverFlyerId
  let ownerUserId: string | null = draft.ownerUserId
  /** Where this event is published (E1), when it is. */
  let publishedAddress: string | null = null
  /** R1: once published (a single event or any date of a series), the repeat is not offered. */
  let repeatLocked = false
  /** "Event options" once published or closed, and where cancelling lands (§12.230, §12.233). */
  let eventStatus: EditorEventStatus | null = null
  let eventSlug: string | null = null
  /** R2 (scope 5.5): a date of a series shares one page style with its series. */
  let seriesId: string | null = null

  if (draft.eventId) {
    const found = await findEditableEventForOwner(draft.eventId, userId)
    // The draft was reachable but its event is not this organizer's. Nothing to
    // show and nothing to say about it.
    if (!found) notFound()

    const e = found.event
    eventId = e.id
    hasCover = Boolean(e.coverImageUrl)
    loaded = loadedFromEvent(
      e, found.sections, found.vipPackages, draft.details, await readEventTicketTypes(e.id, draft.details),
      await readTicketsSetting(draft.id, draft.details, e.capacity),
    )
    // Every date of a series shows the flyer the host added: further dates carry
    // its picture without holding its address (§12.263).
    eventFlyer = e.coverFlyerId || (e.coverSource === 'FLYER' && e.coverImageUrl) ? e.coverImageUrl : null
    eventOrigins = e.fieldOrigins
    coverFlyerId = e.coverFlyerId ?? draft.coverFlyerId
    ownerUserId = userId
    repeatLocked = e.status !== 'DRAFT'
    eventStatus = e.status
    seriesId = (await prisma.daaliEvent.findUnique({ where: { id: e.id }, select: { seriesId: true } }))?.seriesId ?? null
    if (e.status === 'PUBLISHED' || e.status === 'CLOSED' || e.status === 'CANCELLED') {
      // A DATE OF A SERIES (R2, scope 2.5): its series' address is shown; it
      // has none of its own, and cancelling lands on its own /e/ link.
      const path = seriesId
        ? await seriesAddressOf(seriesId)
        : await prisma.daaliVanityPath.findFirst({
            where: { daaliEventId: e.id, status: 'ACTIVE' },
            select: { displayPath: true },
          })
      publishedAddress = path?.displayPath ?? null
      // Its own link, where it has no active address: where cancelling lands (§12.233).
      if (!publishedAddress || seriesId) eventSlug = (await prisma.daaliEvent.findUnique({ where: { id: e.id }, select: { slug: true } }))?.slug ?? null
    }
  } else {
    loaded = loadedFromDraft(draft, await readTicketsSetting(draft.id, draft.details, draft.capacity))
  }

  // LIGHT OR DARK (§12.134): the host's own choice when there is one; else
  // Light (R2, §12.250 - the flyer no longer sets the look).
  loaded = { ...loaded, pageLook: await readPageLookChoice(draft.id) }
  const flyerPalette = await readFlyerPalette(coverFlyerId)
  const hostName = ownerUserId
    ? ((await prisma.organizerProfile.findUnique({ where: { userId: ownerUserId }, select: { displayName: true } }))
        ?.displayName ?? null)
    : null

  const fields = fieldsFrom(loaded)
  // Any date of a series: the schedule the host chose, from the series' first date.
  const seriesDetails = seriesId ? await seriesScheduleDetails(seriesId) : null

  return (
    <EventEditor
      draftId={draft.id}
      initialEventId={eventId}
      initialFields={fields}
      signedIn={Boolean(userId)}
      email={organizer?.email ?? null}
      hasCover={hasCover}
      readingFilled={readingFilledSomething(eventOrigins ?? draft.fieldOrigins)}
      additionalFromFlyer={fieldCameFromFlyer(eventOrigins ?? draft.fieldOrigins, 'additionalInfo')}
      flyerUrl={eventFlyer ?? (draft.coverFlyerId ? draft.coverImageUrl : null)}
      hadSections={fields.sections.length > 0}
      flyerPalette={flyerPalette}
      hostName={hostName}
      publishedAddress={publishedAddress}
      initialStep={initialStep}
      initialRepeat={editorRepeat(draft.details, seriesDetails)}
      repeatLocked={repeatLocked}
      eventStatus={eventStatus}
      eventPageHref={eventPageHref({ publishedAddress: seriesId ? null : publishedAddress, slug: eventSlug })}
      seriesId={seriesId}
      /**
       * A SAVED DATE IS NEVER SHOWN BLANK (§12.105 item 2). With no zone the
       * server cannot place the stored instants on a calendar, so the editor
       * places them itself once it knows the device zone (§12.3).
       */
      storedTimes={loaded.timezone ? null : { startsAt: loaded.startsAt, endsAt: loaded.endsAt }}
      /**
       * A signed-in organizer still holding the anonymous cookie: the editor
       * calls the draft GET once on mount, and A2's state-driven hook claims
       * the draft there. That is what makes "Sign in to keep your draft"
       * true without a redirect having to carry anything.
       */
      claimOnMount={Boolean(userId) && Boolean(token) && draft.ownerUserId === null}
    />
  )
}
