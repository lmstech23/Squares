'use client'

import { useState } from 'react'
import { DaaliMark, FONT } from './chrome'
import { GUEST_TYPE, type GuestPageView } from '@/lib/events/guestPage'
import { EVENTS_HOME, MY_EVENTS } from '@/lib/events/eventOptions'
import { NO_UPCOMING, type SeriesPageData, type SeriesRow } from '@/lib/events/seriesPage'

/**
 * THE SERIES PAGE (R2; §12.250, §12.252; pictures R2-1 to R2-4, R2-6, R2-7).
 *
 * What a repeating event's address opens, in one centred column, desktop and
 * phone alike: the host, the title in the host's font, the schedule line, the
 * venue line and the buttons; "Dates", one box with a row per upcoming date;
 * "About this event"; "Location"; "Powered by Daali". In the host's page
 * colours - the same theme the dates' pages use - with no glow and no flyer
 * picture. It draws what `seriesPageData` decided; it decides nothing.
 *
 * A guest picks a date: each row's "RSVP" opens that date's page. The host
 * sees "‹ My events" and "Share", and on each date "N going" and "View guest
 * list". No fixed RSVP button; no "Edit event" until R5.
 */
export type SeriesPageProps = {
  /** The first date's page view: the host, title, font, about, venue and theme. */
  view: GuestPageView
  data: SeriesPageData
  /** The signed-in owner: the host view (server-checked by the caller). */
  host: boolean
  /** "/<address>", for Share. */
  sharePath: string
}

export function SeriesPage(props: SeriesPageProps) {
  const [shared, setShared] = useState(false)
  async function share() {
    const url = `${window.location.origin}${props.sharePath}`
    try {
      if (navigator.share) {
        await navigator.share({ title: props.view.title ?? '', url })
        return
      }
      await navigator.clipboard.writeText(url)
      setShared(true)
      window.setTimeout(() => setShared(false), 2000)
    } catch {
      // A dismissed share sheet is not a failure.
    }
  }
  return (
    <div style={{ fontFamily: FONT, letterSpacing: '-0.01em', minHeight: '100vh', backgroundColor: props.view.theme.bg }}>
      <div className="desk-only" style={{ flexDirection: 'column', minHeight: '100vh' }}>
        <SeriesBody {...props} layout="desktop" onShare={() => void share()} shared={shared} />
      </div>
      <div className="mob-only" style={{ flexDirection: 'column', minHeight: '100vh' }}>
        <SeriesBody {...props} layout="phone" onShare={() => void share()} shared={shared} />
      </div>
    </div>
  )
}

export function SeriesBody({
  view, data, host, layout, onShare, shared = false,
}: SeriesPageProps & { layout: 'desktop' | 'phone'; onShare?: () => void; shared?: boolean }) {
  const t = view.theme
  const dark = t.look === 'DARK'
  const desktop = layout === 'desktop'
  const type = GUEST_TYPE[layout]
  const [all, setAll] = useState(false)
  const rows = all ? data.rows : data.rows.slice(0, data.firstShown)

  const h2: React.CSSProperties = { margin: 0, fontSize: type.aboutHeading, fontWeight: 700, color: t.ink }
  const link: React.CSSProperties = { fontSize: 15, fontWeight: 700, color: t.primary, textDecoration: 'none' }

  return (
    <div
      data-series-page
      data-look={t.look}
      style={{
        backgroundColor: t.bg, color: t.ink, minHeight: '100%', display: 'flex', flexDirection: 'column', flex: '1 0 auto',
      }}
    >
      <div
        style={{
          flex: 1, width: '100%', maxWidth: desktop ? 1200 : 480, margin: '0 auto', boxSizing: 'border-box',
          padding: desktop ? '40px 48px 24px' : '16px 16px 24px', display: 'flex', flexDirection: 'column',
        }}
      >
        <a data-page-wordmark href={EVENTS_HOME} style={{ display: 'inline-flex', alignSelf: 'flex-start', textDecoration: 'none' }}>
          <DaaliMark size={24} inverse={dark} />
        </a>
        <div
          style={{
            width: '100%', maxWidth: 760, margin: desktop ? '8px auto 0' : '20px auto 0',
            display: 'flex', flexDirection: 'column', gap: desktop ? 36 : 28,
          }}
        >
          {/* THE HEADER, centred. */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 16 }}>
            {view.hostName ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  aria-hidden="true"
                  style={{
                    flex: 'none', width: 36, height: 36, borderRadius: 999, display: 'flex', alignItems: 'center',
                    justifyContent: 'center', fontSize: 13, fontWeight: 800, letterSpacing: '0.02em',
                    background: t.card, border: `1px solid ${t.edge}`, color: t.ink,
                  }}
                >
                  {initials(view.hostName)}
                </span>
                <span style={{ fontSize: 15, fontWeight: 700, color: t.ink, overflowWrap: 'anywhere' }}>{view.hostName}</span>
              </div>
            ) : null}
            {view.title ? (
              <h1
                style={{
                  margin: 0, fontFamily: view.titleFont.family, fontWeight: view.titleFont.weight,
                  fontSize: type.title.size, lineHeight: type.title.lineHeight, letterSpacing: '-0.02em', color: t.ink,
                  overflowWrap: 'anywhere',
                }}
              >
                {view.title}
              </h1>
            ) : null}
            {data.scheduleLine || data.venueLine ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {data.scheduleLine ? (
                  <span data-schedule-line style={{ fontSize: desktop ? 19 : 17, fontWeight: 700, color: t.ink }}>{data.scheduleLine}</span>
                ) : null}
                {data.venueLine ? (
                  <span style={{ fontSize: desktop ? 16 : 15, color: t.muted, overflowWrap: 'anywhere' }}>{data.venueLine}</span>
                ) : null}
              </div>
            ) : null}
            <div data-page-actions style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
              {host && data.buttons.includes('MY_EVENTS') ? (
                <a
                  href={EVENTS_HOME}
                  style={{
                    fontSize: 14, fontWeight: 700, color: t.primary, textDecoration: 'none',
                    border: `1px solid ${t.edge}`, background: t.card, borderRadius: 999, padding: '8px 14px',
                  }}
                >
                  {MY_EVENTS}
                </a>
              ) : null}
              <button
                type="button"
                data-share-button
                onClick={onShare}
                style={{
                  font: 'inherit', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700,
                  color: t.primaryInk, background: t.primary, border: `1px solid ${t.primary}`, borderRadius: 999,
                  padding: '8px 14px', lineHeight: 'normal', cursor: onShare ? 'pointer' : 'default',
                }}
              >
                <ShareIcon />
                Share
              </button>
            </div>
            {shared ? <span role="status" style={{ fontSize: 13, color: t.muted }}>Link copied</span> : null}
          </div>

          {/* DATES: one box, a row per upcoming date. */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ ...h2, textAlign: 'center' }}>Dates</h2>
            <div
              data-dates
              style={{
                background: t.card, border: `1px solid ${t.edge}`, borderRadius: 16, padding: '4px 20px',
                display: 'flex', flexDirection: 'column',
              }}
            >
              {rows.length ? (
                rows.map((r, i) => <DateRow key={r.eventId} row={r} host={host} theme={t} ruled={i > 0} />)
              ) : (
                <span style={{ padding: '18px 0', fontSize: 16, color: t.muted, textAlign: 'center' }}>{NO_UPCOMING}</span>
              )}
            </div>
            {data.showAll && !all ? (
              <button
                type="button"
                data-show-all
                onClick={() => setAll(true)}
                style={{ ...link, alignSelf: 'center', border: 'none', background: 'transparent', font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer', padding: 0 }}
              >
                {data.showAll}
              </button>
            ) : null}
          </section>

          {view.about ? (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h2 style={h2}>About this event</h2>
              <p style={{ margin: 0, fontSize: type.about.size, lineHeight: type.about.lineHeight, color: t.muted, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
                {view.about}
              </p>
            </section>
          ) : null}

          {view.venueName || view.venueAddress ? (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                <h2 style={h2}>Location</h2>
                {view.directionsUrl ? (
                  <a href={view.directionsUrl} target="_blank" rel="noopener noreferrer" style={{ ...link, fontWeight: 600 }}>
                    Get directions →
                  </a>
                ) : null}
              </div>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {view.venueName ? <span style={{ fontSize: 17, fontWeight: 700, color: t.ink, overflowWrap: 'anywhere' }}>{view.venueName}</span> : null}
                {view.venueAddress ? <span style={{ fontSize: 15, color: t.muted, overflowWrap: 'anywhere' }}>{view.venueAddress}</span> : null}
              </span>
            </section>
          ) : null}
        </div>
      </div>
      <div style={{ padding: '22px 16px 14px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, fontSize: 12, color: t.muted }}>
        Powered by <DaaliMark size={14} inverse={dark} />
      </div>
    </div>
  )
}

function DateRow({ row, host, theme: t, ruled }: { row: SeriesRow; host: boolean; theme: GuestPageView['theme']; ruled: boolean }) {
  const pill: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: 44, borderRadius: 999,
    fontSize: 15, fontWeight: 700, textDecoration: 'none', boxSizing: 'border-box',
  }
  return (
    <div
      data-date-row
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 0',
        borderTop: ruled ? `1px solid ${t.edge}` : 'none',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
        <span
          aria-hidden="true"
          style={{
            flex: 'none', width: 60, height: 60, borderRadius: 12, background: t.bg, border: `1px solid ${t.edge}`,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
          }}
        >
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', color: t.muted }}>{row.tileMonth}</span>
          <span style={{ fontSize: 22, lineHeight: 1, fontWeight: 800, color: t.ink }}>{row.tileDay}</span>
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
          <span style={{ fontSize: 17, fontWeight: 700, color: t.ink }}>{row.dayLine}</span>
          <span style={{ fontSize: 15, color: t.muted }}>{row.timeLine}</span>
        </span>
      </span>
      {host ? (
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3, flex: 'none' }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: t.ink }}>{row.going}</span>
          <a href={row.guestsHref} style={{ fontSize: 15, fontWeight: 700, color: t.primary, textDecoration: 'none' }}>View guest list</a>
        </span>
      ) : row.state === 'OPEN' ? (
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flex: 'none' }}>
          <a href={row.href} style={{ ...pill, padding: '0 24px', background: t.primary, color: t.primaryInk }}>{row.rsvpLabel}</a>
          {row.spotsLeft ? <span style={{ fontSize: 13, color: t.muted }}>{row.spotsLeft}</span> : null}
        </span>
      ) : (
        <span style={{ ...pill, flex: 'none', padding: '0 20px', border: `1px solid ${t.edge}`, color: t.muted }}>
          {row.state === 'FULL' ? 'Full' : 'Closed'}
        </span>
      )}
    </div>
  )
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

function ShareIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" {...stroke}>
      <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 13v5.5A2 2 0 0 0 7 20.5h10a2 2 0 0 0 2-2V13" />
    </svg>
  )
}
