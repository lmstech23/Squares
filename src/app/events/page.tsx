import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { draftTokenFromCookies } from '@/lib/events/draftSession'
import { hashDraftToken } from '@/domain/draftToken'
import { findDraftByToken, type DraftRow } from '@/db/eventDrafts'
import { findOwnedEvents } from '@/db/myEvents'
import { myEvents, recentEvent, type OwnedRow } from '@/lib/events/myEvents'
import { hasSavedWork } from '@/lib/events/startNewEvent'
import { EventsShell, EventsTopBar } from './_components/chrome'
import { LandingStart } from './landing-start'

export const metadata: Metadata = { title: 'Turn your flyer into an event page · Daali' }

/**
 * The Events landing page - M1a slice B (addendum §2, 12.49 rulings 1 and 2,
 * 12.52 rulings 4 and 5; review sheet Boards 1 and 2).
 *
 * IT READS AND NEVER WRITES. 12.49 ruling 1 requires that returning to this
 * page not discard an anonymous draft, and the structural way to guarantee that
 * is for the page to have no write in it at all. The draft is replaced only by
 * the CTA, through A2's existing safe replacement, and only after the
 * confirmation in 12.52 ruling 5.
 *
 * "CONTINUE YOUR DRAFT" IS FOR SIGNED-IN ORGANIZERS ONLY (§12.58). An
 * anonymous visitor does not see the card at all. The cookie's draft is still
 * read, because it is what the replacement confirmation is about and what its
 * "Continue my draft" action opens - but it is offered there, at the moment
 * something would replace it, and nowhere else.
 *
 * FOR A SIGNED-IN ORGANIZER THE TWO SOURCES ARE UNIONED:
 *   - their own drafts and converted-but-unpublished events (12.52, ruling 2),
 *     and
 *   - the anonymous draft this browser's cookie points at, because an organizer
 *     who signed in on another tab still has the cookie, and the draft is
 *     claimed when they open the editor (A2's state-driven claim hook).
 *
 * "RECENT EVENT" (§12.142, plan accepted §12.143). A signed-in host sees at
 * most ONE card: the most recently changed thing they own, draft or
 * published, with "View all events" to My Events. It replaces "Continue your
 * draft" and the §12.139 list, so the page stays about creating. No events,
 * no section.
 *
 * TWO ENTRY PATHS. "Upload your flyer" and "Build it yourself" (§12.57).
 * Describe your event and Copy a past event are not built, so nothing offers
 * them.
 */
export default async function EventsLandingPage() {
  const now = new Date()
  const store = await cookies()
  const token = draftTokenFromCookies(store)
  // The ORGANIZER, not just their id: §12.66's account menu shows the address
  // they signed in with, and the server is where the session can be read.
  const organizer = await currentOrganizer()
  const userId = organizer?.userId ?? null

  const owned: OwnedRow[] = userId ? await findOwnedEvents(userId, now) : []

  let cookieDraft: DraftRow | null = null
  if (token) {
    cookieDraft = await findDraftByToken(hashDraftToken(token), now)
    // THE COOKIE'S DRAFT STILL COUNTS, as it did for "Continue your draft": an
    // organizer who signed in on another tab has it, and it is claimed when
    // they open the editor.
    if (userId && cookieDraft && !cookieDraft.eventId && !owned.some((o) => o.draftId === cookieDraft!.id)) {
      owned.push({
        draftId: cookieDraft.id,
        eventId: null,
        title: cookieDraft.title,
        startsAt: cookieDraft.startsAt,
        timezone: cookieDraft.timezone,
        coverImageUrl: cookieDraft.coverImageUrl,
        status: null,
        publishedAt: null,
        displayPath: null,
        touchedAt: cookieDraft.lastSavedAt ?? cookieDraft.updatedAt,
        createdAt: cookieDraft.createdAt,
      })
    }
  }

  const recent = userId ? recentEvent(myEvents(owned, now)) : null

  return (
    <EventsShell>
      <EventsTopBar signedIn={Boolean(userId)} next="/events" email={organizer?.email ?? null} />
      <LandingStart
        recent={recent}
        /**
         * The confirmation is for an ANONYMOUS draft that holds saved work
         * (12.52, ruling 5). A signed-in organizer replaces nothing, so they
         * are not asked - and the decision is made here, server-side, because
         * only the server can see the draft behind the cookie.
         */
        confirmBeforeReplace={!userId && hasSavedWork(cookieDraft)}
        keepDraftHref={cookieDraft ? `/events/drafts/${cookieDraft.id}` : null}
      />
      {/* No wordmark at the foot of THIS page (§12.59): it opens with one in
          the header bar, and the design ends on "How it works". */}
    </EventsShell>
  )
}
