import { BLUE, CARD, EDGE, FONT_SERIF, INK, MUTED } from './chrome'

/**
 * The landing page's illustration: a flyer, an arrow, the event page it becomes
 * (§12.59; landing-desktop.dc.html and landing-phone.dc.html).
 *
 * TWO BOARDS, TWO TREATMENTS. The desktop design is a large white card with the
 * flyer tilted and shadowed under a Playfair caption; the phone design is the
 * small bordered card the mockup already had. They are different enough that
 * scaling one into the other would match neither, so both are built and the
 * 859px breakpoint picks - the same breakpoint as every other Events screen.
 *
 * THE IMAGERY IS THE APPROVED SKYLINE ALL-WHITE DAY PARTY SET (12.60 ruling 3),
 * supplied by Daaliyah to the designs folder and copied into `public/events/`.
 * TWO FILES FOR TWO SLOTS: the designs crop ONE canvas blob two ways - 4/5 for
 * the flyer, 5/3 at `center 70%` for the event page - and Daaliyah supplied a
 * portrait and a landscape frame of the same party, which is what ruling 3's
 * "flyer AND corresponding event-page imagery" asks for. Each goes to the slot
 * whose shape it already is, so neither is cropped past what the design crops.
 *
 * THEY ARE RESAMPLED, NOT RECOMPOSED. The flyer renders at most 240px wide and
 * the event page at most 250px, so the originals (896x1200 and 1376x768, 1.4 MB
 * together) are stored at 600 and 760 wide - still over 2x the largest box on a
 * 2x screen - and the proportions, which ruling 3 says to preserve, are the
 * originals' untouched. `FlyerFace` falls back to the mockup's own placeholder
 * if either constant is ever set back to null.
 *
 * ONE LABEL FOR ASSISTIVE TECHNOLOGY, and the panels hidden from it: a screen
 * reader announcing "Sat, Dec 12 · 2 PM" from a decorative sample would be
 * announcing an event that does not exist.
 */

/** The flyer itself: the 4/5 slot on both boards. */
export const SKYLINE_FLYER: string | null = '/events/skyline-flyer.jpg'
/** What the event page it becomes shows: the 5/3 slot on both boards. */
export const SKYLINE_COVER: string | null = '/events/skyline-event-cover.jpg'

const LABEL =
  'A flyer becomes a Daali event page with the date, the place, and buttons to RSVP or reserve a section.'

const PLACEHOLDER = 'linear-gradient(160deg, #FCE8CF, #F5C39A 55%, #EBA57A)'

function FlyerFace({ src, style }: { src: string | null; style: React.CSSProperties }) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" style={{ display: 'block', objectFit: 'cover', ...style }} />
    )
  }
  return (
    <div
      style={{
        background: PLACEHOLDER, display: 'flex', alignItems: 'center', justifyContent: 'center',
        ...style,
      }}
    >
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#13202C" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M3 16l5-5 4 4 3-3 6 6" />
        <circle cx="8.5" cy="9" r="1.4" />
      </svg>
    </div>
  )
}

const Arrow = ({ size }: { size: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </svg>
)

/** 1440: the large card, with the tilted flyer and its Playfair caption. */
export function FlyerToPageDesktop() {
  return (
    <div
      className="desk-only"
      role="img"
      aria-label={LABEL}
      style={{
        boxSizing: 'border-box', minWidth: 0, background: CARD, border: `1px solid ${EDGE}`,
        borderRadius: 28, padding: 'clamp(20px, 3.9vw, 56px) clamp(16px, 2.8vw, 40px)',
        alignItems: 'center', justifyContent: 'center', gap: 'clamp(12px, 2vw, 28px)',
      }}
    >
      <div aria-hidden="true" style={{ flex: '1 1 0', maxWidth: 240, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            position: 'relative', borderRadius: 14, overflow: 'hidden',
            boxShadow: '0 18px 40px rgba(15, 20, 25, 0.18)', transform: 'rotate(-2deg)',
          }}
        >
          <FlyerFace src={SKYLINE_FLYER} style={{ width: '100%', aspectRatio: '4 / 5' }} />
          <div
            style={{
              position: 'absolute', left: 0, right: 0, bottom: 0, padding: '28% 7% 6%',
              background: 'linear-gradient(rgba(15, 20, 25, 0), rgba(15, 20, 25, 0.72))',
              color: '#FFFFFF', fontFamily: FONT_SERIF, fontWeight: 700, letterSpacing: 0,
              display: 'flex', flexDirection: 'column', gap: 2,
            }}
          >
            <span style={{ fontSize: 'clamp(9px, 1.05vw, 15px)', lineHeight: 1.2, whiteSpace: 'nowrap' }}>Sat, Dec 12 · 2 PM</span>
            <span style={{ fontSize: 'clamp(8px, 0.9vw, 13px)', lineHeight: 1.2, whiteSpace: 'nowrap' }}>Atlanta, GA</span>
          </div>
        </div>
        <span style={{ fontSize: 14, fontWeight: 600, color: MUTED, textAlign: 'center' }}>Your flyer</span>
      </div>

      <Arrow size={40} />

      <div
        aria-hidden="true"
        style={{
          flex: '1.04 1 0', maxWidth: 250, minWidth: 0, border: `2.5px solid ${INK}`,
          borderRadius: 30, padding: 12, background: CARD, display: 'flex', flexDirection: 'column',
          gap: 8, boxShadow: '0 18px 40px rgba(15, 20, 25, 0.12)',
        }}
      >
        <FlyerFace src={SKYLINE_COVER} style={{ width: '100%', aspectRatio: '5 / 3', objectPosition: 'center 70%', borderRadius: 18 }} />
        <span style={{ fontSize: 'clamp(13px, 1.25vw, 18px)', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.02em', padding: '4px 4px 0' }}>
          Skyline All-White Day Party
        </span>
        <span style={{ fontSize: 13, color: MUTED, padding: '0 4px' }}>Sat, Dec 12 · 2 PM</span>
        <span style={{ fontSize: 13, color: MUTED, padding: '0 4px' }}>Atlanta, GA</span>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, padding: '6px 4px 8px' }}>
          <span style={{ fontSize: 'clamp(11px, 0.9vw, 13px)', fontWeight: 700, background: BLUE, color: '#FFFFFF', padding: '7px 14px', borderRadius: 999 }}>
            RSVP
          </span>
          <span style={{ fontSize: 'clamp(11px, 0.9vw, 13px)', fontWeight: 700, color: INK, border: `1.5px solid ${INK}`, padding: '6px 13px', borderRadius: 999, whiteSpace: 'nowrap' }}>
            Reserve a section
          </span>
        </div>
      </div>
    </div>
  )
}

/** 390: the small bordered card. */
export function FlyerToPagePhone() {
  return (
    <div
      className="mob-only"
      role="img"
      aria-label={LABEL}
      style={{
        background: CARD, border: `1px solid ${EDGE}`, borderRadius: 14, padding: 16,
        alignItems: 'center', gap: 12,
      }}
    >
      <div aria-hidden="true" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <FlyerFace src={SKYLINE_FLYER} style={{ width: '100%', aspectRatio: '4 / 5', borderRadius: 8 }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: MUTED, textAlign: 'center' }}>Your flyer</span>
      </div>

      <Arrow size={28} />

      <div
        aria-hidden="true"
        style={{
          flex: 1, minWidth: 0, border: `2px solid ${INK}`, borderRadius: 16, padding: 8,
          background: CARD, display: 'flex', flexDirection: 'column', gap: 6,
        }}
      >
        <FlyerFace src={SKYLINE_COVER} style={{ width: '100%', height: 72, objectPosition: 'center 70%', borderRadius: 8 }} />
        <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.2 }}>Skyline All-White Day Party</span>
        <span style={{ fontSize: 11, color: MUTED }}>Sat, Dec 12 · 2 PM</span>
        <span style={{ fontSize: 11, color: MUTED }}>Atlanta, GA</span>
        <span style={{ alignSelf: 'flex-start', fontSize: 11, fontWeight: 700, background: BLUE, color: '#FFFFFF', padding: '4px 8px', borderRadius: 999 }}>
          RSVP
        </span>
        <span style={{ alignSelf: 'flex-start', fontSize: 11, fontWeight: 700, background: CARD, color: INK, border: `1.5px solid ${INK}`, padding: '3px 8px', borderRadius: 999 }}>
          Reserve a section
        </span>
      </div>
    </div>
  )
}
