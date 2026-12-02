import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { currentOrganizerUserId } from '@/lib/commands/organizerActor'
import { draftTokenFromCookies } from '@/lib/events/draftSession'
import { hashDraftToken } from '@/domain/draftToken'
import { findDraftByToken, type DraftRow } from '@/db/eventDrafts'
import { findUnfinishedForOwner } from '@/db/eventEditor'
import {
  chooseUnfinished, continueHref, continueLabel, type UnfinishedWork,
} from '@/lib/events/unfinishedWork'
import { hasSavedWork } from '@/lib/events/startNewEvent'
import { EventsShell, EventsHeader, EventsFooter } from './_components/chrome'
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
 * TWO SOURCES OF UNFINISHED WORK, UNIONED:
 *   - the owner's own drafts and converted-but-unpublished events (12.52,
 *     ruling 2), and
 *   - the anonymous draft this browser's cookie points at, which is offered
 *     whether or not someone is signed in: an organizer who signs in on another
 *     tab still has the cookie, and the draft is claimed when they open the
 *     editor (A2's state-driven claim hook).
 *
 * ONLY THE FLYER PATH. Describe your event, Build it yourself and Copy a past
 * event are later milestones (§8, 12.52 ruling 4), so no card offers them.
 */
export default async function EventsLandingPage() {
  const now = new Date()
  const store = await cookies()
  const token = draftTokenFromCookies(store)
  const userId = await currentOrganizerUserId()

  const work: UnfinishedWork[] = userId ? await findUnfinishedForOwner(userId, now) : []

  let cookieDraft: DraftRow | null = null
  if (token) {
    cookieDraft = await findDraftByToken(hashDraftToken(token), now)
    if (cookieDraft && !work.some((w) => w.draftId === cookieDraft!.id)) {
      work.push({
        draftId: cookieDraft.id,
        eventId: cookieDraft.eventId,
        title: cookieDraft.title,
        touchedAt: cookieDraft.lastSavedAt ?? cookieDraft.updatedAt,
        createdAt: cookieDraft.createdAt,
      })
    }
  }

  const chosen = chooseUnfinished(work)

  return (
    <EventsShell>
      <EventsHeader signedIn={Boolean(userId)} next="/events" />
      <LandingStart
        signedIn={Boolean(userId)}
        continueTo={chosen ? { href: continueHref(chosen), label: continueLabel(chosen) } : null}
        /**
         * The confirmation is for an ANONYMOUS draft that holds saved work
         * (12.52, ruling 5). A signed-in organizer replaces nothing, so they
         * are not asked - and the decision is made here, server-side, because
         * only the server can see the draft behind the cookie.
         */
        confirmBeforeReplace={!userId && hasSavedWork(cookieDraft)}
      />
      <EventsFooter />
    </EventsShell>
  )
}
