import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { draftTokenFromCookies } from '@/lib/events/draftSession'
import { hashDraftToken } from '@/domain/draftToken'
import { findAuthorizedDraft } from '@/db/eventDrafts'
import { UPLOAD_MESSAGES } from '@/domain/flyer/messages'
import {
  BLUE, CARD, INK, MUTED, PAGE, DaaliMark,
} from '../../_components/chrome'

export const metadata: Metadata = { title: 'Something went wrong · Daali' }

/**
 * "Oops...Something went wrong." - the unreadable-flyer page. M1a slice D1, to
 * the approved board `unreadable-flyer-desktop` (§12.59, §2.1), corrected by
 * §12.83.
 *
 * THE FLYER IS STILL HERE, which is why this is a page and not an error toast:
 * the upload succeeded, the cover is set, and only the reading failed. The
 * board says so in one line - "Your flyer was uploaded, but Daali couldn't read
 * the event details."
 *
 * §12.83 CORRECTED THREE THINGS. The headline is LARGE and the icon sits to
 * its left, not a small heading under a page header. The line above is the
 * board's, not "Daali couldn't open that file. Try another image." - that one
 * belongs under the upload button, for a file that will not open, which is a
 * different failure: there the file was broken, here the file was fine and the
 * READING failed. And the hint beneath carries the §12.78 wording.
 *
 * NO PAGE HEADER. The board has none: the whole screen is this one message,
 * with the wordmark at the foot.
 *
 * IT IS AUTHORIZED LIKE ANY DRAFT PAGE. A stranger with the address gets the
 * draft's own not-found, never someone else's flyer.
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
    <div
      style={{
        minHeight: '100vh', background: PAGE, color: INK,
        fontFamily: "var(--font-inter-tight), 'Inter Tight', Inter, system-ui, sans-serif",
        letterSpacing: '-0.01em', display: 'flex', flexDirection: 'column',
        padding: 'clamp(20px, 5vw, 64px)',
      }}
    >
      <main
        className="unreadable-row"
        style={{
          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
          gap: 'clamp(28px, 7vw, 110px)', width: '100%', maxWidth: 1180,
          margin: '0 auto', flexWrap: 'wrap',
        }}
      >
        {/* The flyer at the left, not tilted, as the board has it. */}
        {flyerHref ? (
          // eslint-disable-next-line @next/next/no-img-element -- the one
          // permanent flyer address authorises per request; next/image would
          // proxy it through a loader that does not carry the caller's cookie,
          // so a private flyer would 404.
          <img
            src={flyerHref}
            alt="The flyer you uploaded"
            style={{
              display: 'block', width: 'clamp(240px, 32vw, 390px)', height: 'auto',
              maxHeight: '62vh', objectFit: 'contain', borderRadius: 18,
              boxShadow: '0 22px 55px rgba(15,20,25,0.16)', background: CARD,
            }}
          />
        ) : null}

        <div style={{ flex: '1 1 340px', minWidth: 260, maxWidth: 620 }}>
          <div style={{ display: 'flex', gap: 'clamp(12px, 1.4vw, 20px)', alignItems: 'flex-start' }}>
            <BrokenImageMark />
            <h1
              style={{
                margin: '0 0 16px', fontSize: 'clamp(34px, 4.4vw, 58px)', lineHeight: 1.04,
                fontWeight: 800, letterSpacing: '-0.03em', color: INK,
              }}
            >
              Oops...Something went wrong.
            </h1>
          </div>

          {/* THE BOARD'S LINE (§12.83). */}
          <p style={{ margin: '0 0 26px', fontSize: 'clamp(16px, 1.3vw, 19px)', lineHeight: 1.5, color: MUTED }}>
            Your flyer was uploaded, but Daali couldn&rsquo;t read the event details.
          </p>

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 16 }}>
            <Link
              href={`/events/drafts/${draftId}?upload=1`}
              style={{
                minHeight: 54, display: 'inline-flex', alignItems: 'center', padding: '0 30px',
                borderRadius: 999, background: BLUE, color: '#fff', fontSize: 17,
                fontWeight: 700, textDecoration: 'none',
              }}
            >
              Upload a different image
            </Link>
            <Link
              href={`/events/drafts/${draftId}`}
              style={{
                minHeight: 54, display: 'inline-flex', alignItems: 'center', padding: '0 30px',
                borderRadius: 999, border: `1.5px solid ${INK}`, background: CARD, color: INK,
                fontSize: 17, fontWeight: 700, textDecoration: 'none',
              }}
            >
              Enter details manually
            </Link>
          </div>

          {/* The §12.78 wording, from the one place that holds it. */}
          <p style={{ margin: 0, fontSize: 15, color: MUTED }}>{UPLOAD_MESSAGES.HINT}</p>
        </div>
      </main>

      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 24 }}>
        <DaaliMark size={22} />
      </div>
    </div>
  )
}

/** The board's broken-image glyph: a rounded square, outlined. */
function BrokenImageMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      style={{ flex: 'none', width: 'clamp(30px, 3.1vw, 42px)', height: 'auto', marginTop: 'clamp(4px, 0.7vw, 10px)' }}
      fill="none"
      stroke={INK}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2.6" y="3.6" width="18.8" height="16.8" rx="3.4" />
      <path d="M2.8 15.2 7 11.3l3.1 2.9" />
      <path d="M13.2 16.6 16 13.8l5 4.3" />
      <path d="m9.6 7.4 1.9 1.6-1.9 1.6" />
    </svg>
  )
}
