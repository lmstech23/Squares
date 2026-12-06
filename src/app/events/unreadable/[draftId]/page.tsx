import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { draftTokenFromCookies } from '@/lib/events/draftSession'
import { hashDraftToken } from '@/domain/draftToken'
import { findAuthorizedDraft } from '@/db/eventDrafts'
import { UPLOAD_MESSAGES } from '@/domain/flyer/messages'
import { BLUE, CARD, EDGE, GUTTER, INK, MUTED } from '../../_components/chrome'
import { EventsShell, EventsFooter, EventsHeader } from '../../_components/chrome'

export const metadata: Metadata = { title: 'Something went wrong · Daali' }

/**
 * "Oops...Something went wrong." - the unreadable-flyer page. M1a slice D1,
 * to the approved desktop design (§12.59, and the 12.74 table's row for it).
 *
 * THE FLYER IS STILL HERE. That is the point of the page rather than an error
 * toast: the upload succeeded, the cover is set, and only the reading failed.
 * The approved layout puts the flyer at the left and, at the right, the
 * headline with its icon, the supporting sentence, "Upload a different image"
 * and "Enter details manually" side by side, and the file-type hint.
 *
 * REACHED ONLY WHEN THE READER COULD NOT READ THE FLYER AT ALL. A reading that
 * found little goes to the editor with blanks; this page is for `null`.
 *
 * IT IS AUTHORIZED LIKE ANY DRAFT PAGE. A stranger with the address gets the
 * draft's own not-found, not someone else's flyer.
 */
export default async function UnreadableFlyerPage({
  params,
}: {
  params: Promise<{ draftId: string }>
}) {
  const { draftId } = await params
  const organizer = await currentOrganizer()
  const token = draftTokenFromCookies(await cookies())

  const draft = await findAuthorizedDraft(
    draftId,
    { userId: organizer?.userId ?? null, tokenHash: token ? hashDraftToken(token) : null },
    new Date(),
  )
  if (!draft) notFound()

  const flyerHref = draft.coverImageUrl

  return (
    <EventsShell>
      <EventsHeader signedIn={Boolean(organizer)} next={`/events/drafts/${draftId}`} email={organizer?.email ?? null} />

      <main style={{ padding: `8px ${GUTTER} 48px` }}>
        <div
          className="unreadable-row"
          style={{ display: 'flex', gap: 'clamp(24px, 4vw, 56px)', alignItems: 'flex-start', flexWrap: 'wrap' }}
        >
          {/* The flyer, not tilted, as the approved board has it. */}
          {flyerHref ? (
            <div
              style={{
                flex: '0 1 380px', background: CARD, border: `1px solid ${EDGE}`,
                borderRadius: 16, padding: 12, maxWidth: 420,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- the one
                  permanent flyer address authorises per request; next/image
                  would proxy it through a loader that does not carry the
                  caller's cookie, so a private flyer would 404. */}
              <img
                src={flyerHref}
                alt="The flyer you uploaded"
                style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 10 }}
              />
            </div>
          ) : null}

          <div style={{ flex: '1 1 360px', minWidth: 280 }}>
            <h1
              style={{
                display: 'flex', alignItems: 'center', gap: 10, margin: '0 0 12px',
                fontSize: 'clamp(26px, 2.4vw, 34px)', lineHeight: 1.15, color: INK,
              }}
            >
              <WarningMark />
              Oops...Something went wrong.
            </h1>

            <p style={{ margin: '0 0 24px', fontSize: 17, lineHeight: 1.5, color: MUTED }}>
              {UPLOAD_MESSAGES.UNREADABLE} Your flyer is saved—you can also fill in the details
              yourself.
            </p>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
              <Link
                href={`/events/drafts/${draftId}?upload=1`}
                style={{
                  minHeight: 48, display: 'inline-flex', alignItems: 'center', padding: '0 24px',
                  borderRadius: 999, background: BLUE, color: '#fff', fontSize: 16,
                  fontWeight: 600, textDecoration: 'none',
                }}
              >
                Upload a different image
              </Link>
              <Link
                href={`/events/drafts/${draftId}`}
                style={{
                  minHeight: 48, display: 'inline-flex', alignItems: 'center', padding: '0 24px',
                  borderRadius: 999, border: `1.5px solid ${INK}`, color: INK,
                  fontSize: 16, fontWeight: 600, textDecoration: 'none',
                }}
              >
                Enter details manually
              </Link>
            </div>

            <p style={{ margin: 0, fontSize: 15, color: MUTED }}>{UPLOAD_MESSAGES.HINT}</p>
          </div>
        </div>
      </main>

      <EventsFooter />
    </EventsShell>
  )
}

function WarningMark() {
  return (
    <span
      aria-hidden="true"
      style={{
        flex: 'none', width: 32, height: 32, borderRadius: '50%', background: '#FDF3F2',
        border: '1px solid #E8C4BE', display: 'inline-flex', alignItems: 'center',
        justifyContent: 'center', fontSize: 18, fontWeight: 700, color: '#A2402F',
      }}
    >
      !
    </span>
  )
}
