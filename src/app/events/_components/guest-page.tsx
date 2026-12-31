import { DaaliMark } from './chrome'
import { GUEST_TYPE, type GuestPageView } from '@/lib/events/guestPage'
import { ALL_DATES, EVENTS_HOME, MY_EVENTS } from '@/lib/events/eventOptions'

/**
 * THE GUEST PAGE RENDERER - one component for the editor's live preview, the
 * full-screen phone preview and, when E1 lands, the Publish step and the
 * published page. It draws what `guestPageView` decided; it decides nothing.
 *
 * THE LOOK OF HER PICTURES (§12.133), IN LIGHT OR DARK (§12.134). The same
 * layout and parts in both: the host's name and the share button; the event
 * name large in the host's title font; the date with its icon and the time with
 * its zone beneath; the venue with a pin and the address beneath; the RSVP, ticket, section and VIP box; "About this event";
 * "Additional information"; "Location" with "Get directions"; the flyer at the
 * right (desktop) or first (phone); the RSVP button fixed at the bottom and in
 * view throughout; "Powered by Daali".
 *
 * THE GLOW is the flyer's own colours (§12.133), drawn as background layers at
 * the top of the page - dark glow in the dark look, a soft tint in the light
 * one - and the host's page colours when there is no flyer.
 *
 * HELD, NOT DRAWN (§12.133 item 2): the verified badge, the bookmark, "guests
 * going" with initials, the embedded map, and Additional Info as titled cards.
 *
 * INERT IN A PREVIEW. Every control is drawn, not wired: nothing in a preview
 * submits or navigates. ON THE PUBLISHED PAGE (E1-4, E2) the caller passes
 * `live`: the RSVP quantity, the fixed bar's real button, the working share
 * button and "Get directions", and - for the signed-in owner only - "View
 * guest list" (§4, §12.6 P-1). Buying stays out: no payments in M1a.
 */
export type LiveParts = {
  /** The RSVP row's quantity control, wired. */
  rsvpStepper?: React.ReactNode
  /** What the fixed bar holds in place of the drawn button. */
  bar?: React.ReactNode
  /** The owner's "‹ My events", first in the row (§12.244; server-checked by the caller). */
  myEventsLink?: string | null
  /**
   * "‹ All dates" on a date of a series (R2-5; §12.250), for everyone: first
   * in a guest's row, after "‹ My events" in the host's. Null on a single
   * event, whose row is exactly as §12.244 built it.
   */
  allDatesLink?: string | null
  /** The owner's "View guest list" (server-checked by the caller). */
  ownerLink?: string | null
  /** The owner's "Edit event", beside "View guest list" (§12.143). */
  editLink?: string | null
  onShare?: () => void
  /**
   * THE EVENT IS CANCELLED (§12.166 item 2, §12.167): no RSVP, ticket,
   * section or VIP rows with quantity buttons - only the flyer, the details
   * and "This event is cancelled.".
   */
  cancelled?: boolean
}

export function GuestPage({
  view,
  layout,
  live,
  seriesDate = false,
}: {
  view: GuestPageView
  layout: 'desktop' | 'phone'
  live?: LiveParts
  /** A date of a series, in the editor's preview: "‹ All dates" drawn, not linked (R2-5). */
  seriesDate?: boolean
}) {
  const t = view.theme
  const dark = t.look === 'DARK'
  const desktop = layout === 'desktop'
  const type = GUEST_TYPE[layout]

  const flyer = view.cover ? (
    // eslint-disable-next-line @next/next/no-img-element -- the host's own flyer, served by /f/<id>; never cropped (§4, F7)
    <img
      src={view.cover.url}
      alt="Event flyer"
      width={view.cover.width ?? undefined}
      height={view.cover.height ?? undefined}
      style={{
        display: 'block', width: '100%', height: 'auto', borderRadius: 18,
        boxShadow: dark ? '0 24px 60px rgba(0,0,0,0.55)' : '0 18px 44px rgba(15,20,25,0.16)',
        border: dark ? '1px solid rgba(255,255,255,0.08)' : 'none',
        background: dark ? '#000000' : '#FFFFFF',
      }}
    />
  ) : null

  const rule = <hr style={{ margin: 0, border: 'none', borderTop: `1px solid ${t.edge}` }} />
  const h2: React.CSSProperties = { margin: 0, fontSize: type.aboutHeading, fontWeight: 700, color: t.ink }
  const body: React.CSSProperties = {
    margin: 0, fontSize: type.about.size, lineHeight: type.about.lineHeight, color: t.muted,
    whiteSpace: 'pre-line', overflowWrap: 'anywhere',
  }

  // The host's name. Share is no longer an icon-only circle here: it is a
  // labelled button in the row below, for everyone (§12.232, §12.233).
  const header = view.hostName ? (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 40 }}>
      {view.hostName ? (
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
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
        </span>
      ) : (
        <span />
      )}
    </div>
  ) : null

  // THE DAALI WORDMARK (§12.242, §12.244; V8HomeHost): the existing mark at
  // the top left, above the row, for host and guests alike - white on Dark,
  // ink on Light - leading to the Events home page. Drawn, not linked, in a
  // preview, like every other control there.
  const wordmark = live ? (
    <a data-page-wordmark href={EVENTS_HOME} style={{ display: 'inline-flex', alignSelf: 'flex-start', textDecoration: 'none' }}>
      <DaaliMark size={24} inverse={dark} />
    </a>
  ) : (
    <span data-page-wordmark style={{ display: 'inline-flex', alignSelf: 'flex-start' }}>
      <DaaliMark size={24} inverse={dark} />
    </span>
  )

  // SHARE (§12.232, §12.233; V7ShareHost, V7ShareGuest): the existing share
  // icon and "Share", in the page's Button colour (§12.256, every page), after
  // the owner's "View guest list" and "Edit event" - or alone, for guests.
  // What it does is unchanged. Drawn, not wired, in a preview.
  const shareStyle: React.CSSProperties = {
    font: 'inherit', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, color: t.primaryInk,
    background: t.primary, border: `1px solid ${t.primary}`, borderRadius: 999, padding: '8px 14px',
    lineHeight: 'normal', cursor: live?.onShare ? 'pointer' : 'default',
  }
  const shareButton = live?.onShare ? (
    <button type="button" data-share-button onClick={live.onShare} style={shareStyle}>
      <ShareIcon />
      Share
    </button>
  ) : (
    <span data-share-button style={shareStyle}>
      <ShareIcon />
      Share
    </span>
  )

  const facts = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {view.dateLine || view.timeLine ? (
        <Fact theme={t} icon={<CalendarIcon />} main={view.dateLine ?? view.timeLine ?? ''} sub={view.dateLine ? view.timeLine : null} size={type.date} />
      ) : null}
      {view.venueName || view.venueAddress ? (
        <Fact theme={t} icon={<PinIcon />} main={view.venueName ?? view.venueAddress ?? ''} sub={view.venueName ? view.venueAddress : null} size={type.venue} />
      ) : null}
    </div>
  )

  const box =
    !live?.cancelled &&
    (view.tickets === 'FREE' || view.ticketTypes.length || view.sections.length || view.vipPackages.length) ? (
      <div
        style={{
          background: t.card, border: `1px solid ${t.edge}`, borderRadius: 16, padding: '6px 20px',
          display: 'flex', flexDirection: 'column',
        }}
      >
        {view.tickets === 'FREE' ? (
          <Row title="RSVP" sub="Free" theme={t} right={live?.rsvpStepper ?? <Stepper theme={t} count={1} />} />
        ) : null}
        {view.ticketTypes.map((k, i) => (
          <Row key={`t${i}`} title={k.name} sub={k.price} theme={t} right={live ? null : <Stepper theme={t} count={0} />} ruled={i > 0} />
        ))}
        {view.sections.length ? (
          <>
            <Heading theme={t} first={view.tickets !== 'FREE' && !view.ticketTypes.length}>SECTIONS</Heading>
            {view.sections.map((s, i) => (
              <Row key={`s${i}`} title={s.label} sub={s.price} theme={t} right={<Stepper theme={t} count={0} />} ruled={i > 0} />
            ))}
          </>
        ) : null}
        {view.vipPackages.length ? (
          <>
            <Heading theme={t} first={view.tickets !== 'FREE' && !view.ticketTypes.length && !view.sections.length}>VIP PACKAGES</Heading>
            {view.vipPackages.map((v, i) => (
              <Row key={`v${i}`} title={v.name} sub={v.price} note={v.description} theme={t} right={<Stepper theme={t} count={0} />} ruled={i > 0} />
            ))}
          </>
        ) : null}
      </div>
    ) : null

  const details = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: desktop ? 28 : 22, minWidth: 0 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: desktop ? 24 : 18 }}>
        {desktop ? wordmark : null}
        {header}
        {/* One row: the owner's links, then Share; it wraps on a phone. */}
        <div data-page-actions style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {[
              { href: live?.myEventsLink, label: MY_EVENTS },
              { href: live?.allDatesLink, label: ALL_DATES },
              { href: live?.ownerLink, label: 'View guest list' },
              { href: live?.editLink, label: 'Edit event' },
            ].map((l) =>
              !live && seriesDate && l.label === ALL_DATES ? (
                <span
                  key={l.label}
                  data-all-dates
                  style={{
                    fontSize: 14, fontWeight: 700, color: dark ? '#7EA6FF' : '#1D4ED8',
                    border: `1px solid ${t.edge}`, background: t.card, borderRadius: 999, padding: '8px 14px',
                  }}
                >
                  {l.label}
                </span>
              ) : l.href ? (
                <a
                  key={l.label}
                  href={l.href}
                  style={{
                    fontSize: 14, fontWeight: 700, color: dark ? '#7EA6FF' : '#1D4ED8',
                    textDecoration: 'none', border: `1px solid ${t.edge}`, background: t.card, borderRadius: 999, padding: '8px 14px',
                  }}
                >
                  {l.label}
                </a>
              ) : null,
            )}
            {shareButton}
        </div>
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
        {facts}
      </div>

      {box ? (
        <>
          {rule}
          {box}
        </>
      ) : null}

      {view.about ? (
        <>
          {rule}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={h2}>About this event</h2>
            <p style={body}>{view.about}</p>
          </section>
        </>
      ) : null}

      {view.additionalInfo ? (
        <>
          {rule}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={h2}>Additional information</h2>
            <div style={{ background: t.card, border: `1px solid ${t.edge}`, borderRadius: 14, padding: '14px 16px' }}>
              <p style={body}>{view.additionalInfo}</p>
            </div>
          </section>
        </>
      ) : null}

      {view.venueName || view.venueAddress ? (
        <>
          {rule}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
              <h2 style={h2}>Location</h2>
              {view.directionsUrl && live ? (
                <a
                  href={view.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 15, fontWeight: 600, color: dark ? '#7EA6FF' : '#1D4ED8', display: 'flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                >
                  Get directions <ArrowIcon />
                </a>
              ) : view.directionsUrl ? (
                <span style={{ fontSize: 15, fontWeight: 600, color: dark ? '#7EA6FF' : '#1D4ED8', display: 'flex', alignItems: 'center', gap: 4 }}>
                  Get directions <ArrowIcon />
                </span>
              ) : null}
            </div>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {view.venueName ? <span style={{ fontSize: 17, fontWeight: 700, color: t.ink, overflowWrap: 'anywhere' }}>{view.venueName}</span> : null}
              {view.venueAddress ? <span style={{ fontSize: 15, color: t.muted, overflowWrap: 'anywhere' }}>{view.venueAddress}</span> : null}
            </span>
          </section>
        </>
      ) : null}
    </div>
  )

  return (
    <div
      data-look={t.look}
      style={{
        backgroundColor: t.bg,
        backgroundImage: t.glow,
        backgroundRepeat: 'no-repeat',
        backgroundSize: `100% ${desktop ? 1000 : 820}px`,
        color: t.ink, minHeight: '100%', display: 'flex', flexDirection: 'column',
        // THE BACKGROUND FILLS THE WINDOW on a short page (§12.166 item 3,
        // §12.167): inside the live page's full-height column this grows to
        // the bottom of the window, so no white band shows under the content.
        flex: '1 0 auto',
      }}
    >
      <div
        style={{
          flex: 1, width: '100%', maxWidth: desktop ? 1200 : 480, margin: '0 auto', boxSizing: 'border-box',
          padding: desktop ? `${type.padTop - 16}px 48px 24px` : `${type.padTop}px 16px 24px`,
          display: desktop ? 'grid' : 'flex',
          gridTemplateColumns: desktop ? 'minmax(0, 1fr) minmax(0, 0.72fr)' : undefined,
          gap: desktop ? 72 : 22, alignItems: 'start', flexDirection: desktop ? undefined : 'column',
        }}
      >
        {desktop ? (
          <>
            {details}
            {flyer ? <div style={{ position: 'sticky', top: 32 }}>{flyer}</div> : <div />}
          </>
        ) : (
          <>
            {wordmark}
            {flyer}
            {details}
          </>
        )}
      </div>

      {/* THE RSVP BUTTON, FIXED AT THE BOTTOM AND IN VIEW AT ALL TIMES
          (§12.133), on a fade into the page - no strip. Drawn, not wired. */}
      <div
        style={{
          position: 'sticky', bottom: 0, padding: '22px 16px 10px',
          background: `linear-gradient(to bottom, ${t.bg}00, ${t.bg} 50%)`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
        }}
      >
        {live ? (
          live.bar ?? null
        ) : view.tickets === null ? (
          // PART A (§12.162 to §12.165): an event with no RSVP or tickets
          // shows no button - the preview draws what guests will see.
          null
        ) : (
          <span
            aria-hidden="true"
            style={{
              width: '100%', maxWidth: 440, height: 56, borderRadius: 999, background: t.primary, color: t.primaryInk,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 700,
              boxShadow: dark ? '0 12px 32px rgba(0,0,0,0.5)' : '0 10px 28px rgba(29,78,216,0.22)',
            }}
          >
            {view.rsvpLabel}
          </span>
        )}
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: t.muted }}>
          Powered by <DaaliMark size={14} inverse={dark} />
        </span>
      </div>
    </div>
  )
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

function Fact({
  theme, icon, main, sub, size,
}: {
  theme: GuestPageView['theme']
  icon: React.ReactNode
  main: string
  sub: string | null
  size: number
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
      <span
        aria-hidden="true"
        style={{
          flex: 'none', width: 40, height: 40, borderRadius: 12, background: theme.card, border: `1px solid ${theme.edge}`,
          color: theme.ink, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >
        {icon}
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, paddingTop: 1 }}>
        <span style={{ fontSize: size - 2, fontWeight: 700, color: theme.ink, overflowWrap: 'anywhere' }}>{main}</span>
        {sub ? <span style={{ fontSize: 15, color: theme.muted, overflowWrap: 'anywhere' }}>{sub}</span> : null}
      </span>
    </div>
  )
}

function Heading({ children, theme, first = false }: { children: string; theme: GuestPageView['theme']; first?: boolean }) {
  return (
    <span
      style={{
        padding: '16px 0 10px', borderTop: first ? 'none' : `1px solid ${theme.edge}`, borderBottom: `1px solid ${theme.edge}`,
        fontSize: 12, fontWeight: 800, letterSpacing: '0.08em', color: theme.muted,
      }}
    >
      {children}
    </span>
  )
}

function Row({
  title, sub, note, right, theme, ruled = false,
}: {
  title: string
  sub: string
  note?: string | null
  right: React.ReactNode
  theme: GuestPageView['theme']
  ruled?: boolean
}) {
  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, padding: '16px 0',
        borderTop: ruled ? `1px solid ${theme.edge}` : 'none',
      }}
    >
      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
        <span style={{ fontSize: 18, fontWeight: 600, color: theme.ink, overflowWrap: 'anywhere' }}>{title}</span>
        {sub ? <span style={{ fontSize: 15, color: theme.muted }}>{sub}</span> : null}
        {note ? (
          <span style={{ fontSize: 14, lineHeight: 1.5, color: theme.muted, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{note}</span>
        ) : null}
      </span>
      {right}
    </div>
  )
}

/** A quantity control, drawn only (§4; the approved guest page). */
function Stepper({ theme, count }: { theme: GuestPageView['theme']; count: number }) {
  const dark = theme.look === 'DARK'
  const btn: React.CSSProperties = {
    width: 44, height: 44, borderRadius: 999, boxSizing: 'border-box',
    border: `1.5px solid ${dark ? 'rgba(255,255,255,0.28)' : '#C9C6BE'}`,
    background: dark ? 'rgba(255,255,255,0.08)' : '#FFFFFF', color: dark ? '#F5F5F7' : '#0F1419',
    fontSize: 20, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center',
  }
  return (
    <span aria-hidden="true" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={btn}>−</span>
      <span style={{ minWidth: 22, textAlign: 'center', fontSize: 18, fontWeight: 600, color: theme.ink }}>{count}</span>
      <span style={btn}>+</span>
    </span>
  )
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" {...stroke}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  )
}

function PinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" {...stroke}>
      <path d="M12 21s-6.5-6.1-6.5-11.2A6.5 6.5 0 0 1 18.5 9.8C18.5 14.9 12 21 12 21z" />
      <circle cx="12" cy="9.8" r="2.4" />
    </svg>
  )
}

function ShareIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" {...stroke}>
      <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 13v5.5A2 2 0 0 0 7 20.5h10a2 2 0 0 0 2-2V13" />
    </svg>
  )
}

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" {...stroke}>
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  )
}
