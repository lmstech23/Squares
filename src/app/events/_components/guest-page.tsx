import { DaaliMark } from './chrome'
import { GUEST_TYPE, type GuestPageView } from '@/lib/events/guestPage'

/**
 * THE GUEST PAGE RENDERER - M1a Milestone 1 (§12.114 item 3; §12.116; §12.120).
 *
 * One component for the editor's live preview (desktop), the full-screen phone
 * preview and, when E1 lands, the Publish step and the published page. It
 * draws what `guestPageView` decided; it decides nothing itself.
 *
 *   desktop  two columns (§12.67): details on the left - name, date and time,
 *            venue and address, the RSVP and sections box, "About this event"
 *            - and the flyer large on the right, staying in view.
 *   phone    one column, flyer first, the same contents.
 *
 * Event name is the only heavy line; date and time in regular weight; venue in
 * medium bold with the address in grey beneath; "About this event" text in
 * softer grey with more line spacing (§12.67). "Continue" is pinned at the
 * bottom with no white strip (§12.62), and a small wordmark sits at the foot.
 *
 * INERT IN A PREVIEW. Every quantity control and "Continue" are drawn, not
 * wired: nothing in a preview submits anything. Reserving and buying are E2
 * and the payments decision (§12.127).
 */
export function GuestPage({
  view,
  layout,
}: {
  view: GuestPageView
  layout: 'desktop' | 'phone'
}) {
  const t = view.theme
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
        boxShadow: '0 18px 44px rgba(15,20,25,0.16)', background: '#FFFFFF',
      }}
    />
  ) : null

  const details = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: desktop ? 26 : 20, minWidth: 0 }}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {view.title ? (
          <h1
            style={{
              margin: `0 0 ${type.titleToDate}px`, fontFamily: view.titleFont.family, fontWeight: view.titleFont.weight,
              fontSize: type.title.size, lineHeight: type.title.lineHeight, letterSpacing: '-0.02em', color: t.ink,
              overflowWrap: 'anywhere',
            }}
          >
            {view.title}
          </h1>
        ) : null}
        {view.when ? <p style={{ margin: `0 0 ${type.dateToVenue}px`, fontSize: type.date, color: t.ink }}>{view.when}</p> : null}
        {view.venueName || view.venueAddress ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: type.venueToAddress }}>
            {view.venueName ? <span style={{ fontSize: type.venue, fontWeight: 600, color: t.ink }}>{view.venueName}</span> : null}
            {view.venueAddress ? <span style={{ fontSize: type.address, color: t.muted }}>{view.venueAddress}</span> : null}
          </div>
        ) : null}
      </div>

      {view.tickets === 'FREE' || view.ticketTypes.length || view.sections.length || view.vipPackages.length ? (
        <>
          <hr style={{ margin: 0, border: 'none', borderTop: `1px solid ${t.edge}` }} />

          <div
            style={{
              background: t.card, border: `1px solid ${t.edge}`, borderRadius: 16, padding: '6px 20px',
              display: 'flex', flexDirection: 'column',
            }}
          >
            {/* TICKETS ONLY WHEN IT IS ON (§12.124 T2). Free: the RSVP row.
                Not free: one row per complete ticket type, as section 3.2 and
                section 4 describe (§12.127 item 1). */}
            {view.tickets === 'FREE' ? <Row title="RSVP" sub="Free" theme={t} right={<Stepper theme={t} count={1} />} /> : null}
            {view.ticketTypes.map((k, i) => (
              <Row key={`t${i}`} title={k.name} sub={k.price} theme={t} right={<Stepper theme={t} count={0} />} ruled={i > 0} />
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
        </>
      ) : null}

      {view.about ? (
        <>
          <hr style={{ margin: 0, border: 'none', borderTop: `1px solid ${t.edge}` }} />
          <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: type.aboutHeading, fontWeight: 600, color: t.ink }}>About this event</h2>
            <p style={{ margin: 0, fontSize: type.about.size, lineHeight: type.about.lineHeight, color: t.muted, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
              {view.about}
            </p>
          </section>
        </>
      ) : null}

      {view.additionalInfo ? (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: type.aboutHeading, fontWeight: 600, color: t.ink }}>Additional Info</h2>
          <p style={{ margin: 0, fontSize: type.about.size, lineHeight: type.about.lineHeight, color: t.muted, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
            {view.additionalInfo}
          </p>
        </section>
      ) : null}
    </div>
  )

  return (
    <div style={{ background: t.bg, color: t.ink, minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          flex: 1, width: '100%', maxWidth: desktop ? 1200 : 480, margin: '0 auto', boxSizing: 'border-box',
          padding: desktop ? `${type.padTop}px 48px 24px` : `${type.padTop}px 16px 24px`,
          display: desktop ? 'grid' : 'flex',
          gridTemplateColumns: desktop ? 'minmax(0, 1fr) minmax(0, 0.8fr)' : undefined,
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
            {flyer}
            {details}
          </>
        )}
      </div>

      {/* "CONTINUE", pinned, on the page background with the soft fade and
          no white strip (§12.62, §12.67). Drawn, not wired, in a preview. */}
      <div
        style={{
          position: 'sticky', bottom: 0, padding: '18px 16px 14px',
          background: `linear-gradient(to bottom, transparent, ${t.bg} 45%)`,
          display: 'flex', justifyContent: 'center',
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: '100%', maxWidth: 440, height: 56, borderRadius: 999, background: t.primary, color: t.primaryInk,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 700,
            boxShadow: '0 10px 28px rgba(29,78,216,0.22)',
          }}
        >
          Continue
        </span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0 18px' }}>
        <DaaliMark size={16} />
      </div>
    </div>
  )
}

function Heading({ children, theme, first = false }: { children: string; theme: GuestPageView['theme']; first?: boolean }) {
  return (
    <span
      style={{
        // The first thing in the box has no rule above it (§12.124 T2: the
        // RSVP row that used to sit above it is there only when Tickets is).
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
  /** A rule above: between rows of one group, as the approved page draws it. */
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
  const btn: React.CSSProperties = {
    width: 44, height: 44, borderRadius: 999, border: `1.5px solid ${theme.edge === '#E2E0DA' ? '#C9C6BE' : theme.edge}`,
    background: '#FFFFFF', color: '#0F1419', fontSize: 20, fontWeight: 600,
    display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box',
  }
  return (
    <span aria-hidden="true" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={btn}>−</span>
      <span style={{ minWidth: 22, textAlign: 'center', fontSize: 18, fontWeight: 600 }}>{count}</span>
      <span style={btn}>+</span>
    </span>
  )
}
