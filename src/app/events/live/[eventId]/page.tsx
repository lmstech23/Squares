import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { loadPublicEvent } from '@/lib/events/publicEvent'
import { BLUE, CARD, DaaliMark, EDGE, EventsShell, INK, MUTED } from '../../_components/chrome'
import { CopyLink } from '../../_components/copy-link'
import { otherSeriesDates } from '@/db/eventSeries'
import { liveScreen } from '@/lib/events/liveScreen'

export const metadata: Metadata = { title: 'Your event is live! · Daali' }
export const dynamic = 'force-dynamic'

/**
 * "YOUR EVENT IS LIVE!" - E1-6, §3.9, to your-event-is-live-desktop (§12.59):
 * at the left the green check, the heading, "Event link" with the address and
 * "Copy link" (-> "Copied"), and "View event page" and "View guest list" side
 * by side; at the right a card with the whole flyer, the event name, date and
 * place. On a phone the same, in one column (the phone board was not drawn;
 * §12.129 detail 5). The owner only; anyone else gets not found.
 * A repeating event: the series address and the series page (liveScreen).
 */
export default async function LivePage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params
  const organizer = await currentOrganizer()
  const ev = await loadPublicEvent(eventId)
  const screen = liveScreen(ev, organizer?.userId ?? null)
  if (!ev || !screen) notFound()
  const moreDates = screen.showMoreDates ? await otherSeriesDates(eventId) : 0

  const pill = {
    height: 56, padding: '0 30px', borderRadius: 999, fontSize: 17, fontWeight: 700, textDecoration: 'none',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  } as const

  return (
    <EventsShell>
      <main className="live-grid" style={{ minHeight: '86vh', boxSizing: 'border-box', padding: 'clamp(28px, 6vw, 96px)', display: 'grid', alignItems: 'center', gap: 'clamp(28px, 6vw, 140px)' }}>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 22, minWidth: 0 }}>
          <span aria-hidden="true" style={{ width: 64, height: 64, borderRadius: 999, background: '#DDF3E3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#0B5D2A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
          <h1 style={{ margin: 0, fontSize: 'clamp(40px, 4.4vw, 60px)', lineHeight: 1.02, fontWeight: 800, letterSpacing: '-0.04em' }}>Your event is live!</h1>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span style={{ fontSize: 15, fontWeight: 700 }}>Event link</span>
            <div style={{ background: CARD, border: `1px solid ${EDGE}`, borderRadius: 18, padding: '10px 10px 10px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ fontSize: 19, color: INK, overflowWrap: 'anywhere' }}>daali.app/{screen.address}</span>
              <CopyLink path={`/${screen.address}`} />
            </div>
            {moreDates > 0 ? (
              <span data-series-more style={{ fontSize: 15, color: MUTED }}>
                {moreDates} more {moreDates === 1 ? 'date is' : 'dates are'} live, each with its own link.
              </span>
            ) : null}
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <Link href={`/${screen.address}`} style={{ ...pill, background: BLUE, color: '#FFFFFF' }}>View event page</Link>
            {screen.guestsHref ? (
              <Link href={screen.guestsHref} style={{ ...pill, background: CARD, color: INK, border: `1.5px solid ${INK}` }}>View guest list</Link>
            ) : null}
          </div>
        </section>
        <aside style={{ background: CARD, border: `1px solid ${EDGE}`, borderRadius: 28, padding: 28, display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          {ev.coverImageUrl ? (
            <div style={{ background: '#F3F2EE', borderRadius: 16, display: 'flex', justifyContent: 'center' }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the host's own flyer, whole (§4) */}
              <img src={ev.coverImageUrl} alt="Event flyer" style={{ display: 'block', maxWidth: '100%', maxHeight: 420, objectFit: 'contain' }} />
            </div>
          ) : null}
          <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.02em', overflowWrap: 'anywhere' }}>{ev.title}</span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 17, color: MUTED }}>
            {ev.whenLine ? <span>{ev.whenLine}</span> : null}
            {ev.whereLine ? <span>{ev.whereLine}</span> : null}
          </span>
        </aside>
      </main>
      <footer style={{ padding: '12px 20px 36px', display: 'flex', justifyContent: 'center' }}>
        <DaaliMark size={22} />
      </footer>
    </EventsShell>
  )
}
