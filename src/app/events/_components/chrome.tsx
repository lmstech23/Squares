import Link from 'next/link'
import { AccountMenu } from './account-menu'

/**
 * The Events pages' shell - M1a slice B, widened for desktop by §12.56 and
 * §12.59.
 *
 * THE COLOURS AND SIZES ARE THE APPROVED SOURCES', taken from
 * daali-flyer-mockup-source-CURRENT-nov29.html and the December desktop
 * designs: page #F3F2EE, ink #0F1419, cards #FFFFFF on #E2E0DA, the blue
 * #1D4ED8, 'Inter Tight' with a -0.01em tracking. They are written inline, as
 * both sources write them, so the screens stay comparable to the design line by
 * line rather than being re-derived through a utility scale that would quietly
 * round them.
 *
 * The rest of this app is a dark surface; the Events pages are not. Nothing
 * here touches `globals.css`.
 *
 * THE WORDMARK is the mockup's own SVG, used as the placeholder §8 item 7 calls
 * for. It is at the bottom of every Events page EXCEPT the landing page, which
 * §12.59 removes it from: that page already opens with it in the header bar,
 * and the design ends on "How it works".
 */

export const INK = '#0F1419'
export const MUTED = '#3B4450'
export const PAGE = '#F3F2EE'
export const CARD = '#FFFFFF'
export const EDGE = '#E2E0DA'
export const FIELD_EDGE = '#C9C6BE'
export const BLUE = '#1D4ED8'
export const SURFACE = '#F5F4F0'

/**
 * The families, loaded by the Events layout (§12.56 ruling 2). The variable
 * comes first and the stack behind it is what shows for the few milliseconds
 * before the file arrives.
 */
export const FONT = "var(--font-inter-tight), 'Inter Tight', Inter, system-ui, sans-serif"
export const FONT_DISPLAY = "var(--font-outfit), Outfit, 'Inter Tight', sans-serif"
export const FONT_SERIF = "var(--font-playfair), 'Playfair Display', Georgia, serif"

/** The design's horizontal page padding: 20px on a phone, 96px at 1440. */
export const GUTTER = 'clamp(20px, 6.67vw, 96px)'
/** The widest the design lets content run. */
export const CANVAS = 1440
/**
 * The editor's own width (§12.55, and `wrapMax` in the approved mockup).
 *
 * The mockup sets ONE page width per screen, and the draft screen's is
 * 1240px centred - `max-width: {{ wrapMax }}; margin: 0 auto` around the whole
 * editor, the sticky bottom bar included. Left at the 1440 canvas the three
 * columns stretch to the viewport and the step rail ends up 17px from the
 * screen edge, which is not what the screen was drawn as.
 */
export const EDITOR_CANVAS = 1240

/**
 * The Daali wordmark: the custom "D", then "aal", then an "i" whose dot is a
 * slash (§12.73, "Option A, more slant"; built now as its own change by §12.74).
 *
 * THE SLASH IS NOT A CHARACTER. No font Daali uses has this glyph, so the
 * letter is the DOTLESS i (U+0131) and the slash is drawn over it: a solid
 * parallelogram in the wordmark's own colour, leaning right. Every number here
 * is the approved source's, in `em` so one component serves 18, 24 and 32px
 * alike - `daali-wordmark-slash-i-SOURCE.html`, the row labelled
 * "Approved (12.73)":
 *
 *     width .115em   height .2em   bottom .655em
 *     translateX(-30%) skewX(-36deg)
 *
 * `bottom` is measured from the span's baseline box, which is what leaves the
 * clear gap over the stem; `translateX(-30%)` rather than -50% is what centres
 * the stroke AFTER the skew has leaned it.
 *
 * THE "D" AND "aal" ARE UNCHANGED (§12.73). The mark is announced as "Daali"
 * from `aria-label`, so the dotless i is never read aloud as one.
 *
 * `inverse`: light, for a dark background (the dark guest page, §12.134).
 */
export function DaaliMark({ size = 24, inverse = false }: { size?: number; inverse?: boolean }) {
  return (
    <span
      role="img"
      aria-label="Daali"
      style={{
        flex: 'none', display: 'inline-flex', alignItems: 'baseline',
        fontFamily: FONT_DISPLAY,
        fontSize: size, lineHeight: 1, fontWeight: 600, letterSpacing: 0, color: inverse ? '#F5F5F7' : '#13202C',
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 69 72" fill="currentColor" style={{ height: '0.71em', width: 'auto', marginRight: '0.05em' }}>
        <path d="M15 0H33A36 36 0 0 1 33 72H0V63L15 57H33A21 21 0 0 0 33 15H15Z" />
        <path d="M0 0H15V52L0 58Z" />
      </svg>
      <span aria-hidden="true">aal</span>
      <span aria-hidden="true" style={{ position: 'relative', display: 'inline-block' }}>
        {'ı'}
        <span
          style={{
            position: 'absolute', left: '50%', bottom: '0.655em', display: 'block',
            width: '0.115em', height: '0.2em', background: 'currentColor',
            transform: 'translateX(-30%) skewX(-36deg)',
          }}
        />
      </span>
    </span>
  )
}

/**
 * The page background and type.
 *
 * `maxWidth` is the content width. The editor and the landing page run to the
 * full canvas and manage their own gutters; nothing is centred at 480px any
 * more, which is what made every desktop screen a phone screen with margins.
 */
export function EventsShell({
  children,
  maxWidth = CANVAS,
}: {
  children: React.ReactNode
  maxWidth?: number
}) {
  return (
    <div style={{ minHeight: '100vh', background: PAGE, color: INK, fontFamily: FONT, letterSpacing: '-0.01em' }}>
      <div style={{ margin: '0 auto', width: '100%', maxWidth }}>{children}</div>
    </div>
  )
}

/**
 * The landing page's header: the wordmark at 32px on the page's own
 * background - no white bar and no line under it (§12.150 item 1, removing the
 * bar landing-desktop.dc.html drew),
 * and "Sign in" as an outlined pill (landing-desktop.dc.html). Below 859px it
 * is the phone header the mockup already had - no bar, a 24px mark, and a plain
 * text link - so the two designs meet at the same breakpoint as everything
 * else.
 *
 * A SIGNED-IN ORGANIZER SEES NO LINK, which is the only difference between the
 * two approved desktop boards.
 */
export function EventsTopBar({
  signedIn,
  next,
  email = null,
}: {
  signedIn: boolean
  next: string
  /** The signed-in organizer's address, for the account menu (§12.66). */
  email?: string | null
}) {
  return (
    <>
      <header
        className="desk-only"
        style={{ width: '100%' }}
      >
        {/* `width: 100%` is load-bearing: the bar is a flex container, so
            without it this row shrinks to its content and the wordmark and
            Sign in end up side by side in the middle of the page. */}
        <div
          style={{
            width: '100%', maxWidth: CANVAS, boxSizing: 'border-box', margin: '0 auto',
            padding: `0 ${GUTTER}`, height: 88, display: 'flex', alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <DaaliMark size={32} />
          {/* THE SAME SLOT, TWO STATES (§12.66): the outlined "Sign in" pill
              for a visitor, the account circle for an organizer. */}
          {signedIn ? (
            <AccountMenu email={email} size={40} />
          ) : (
            <Link
              href={`/sign-in?next=${encodeURIComponent(next)}`}
              style={{
                minHeight: 44, display: 'inline-flex', alignItems: 'center', padding: '0 22px',
                border: `1.5px solid ${INK}`, borderRadius: 999, fontSize: 16, fontWeight: 600,
                color: INK, textDecoration: 'none',
              }}
            >
              Sign in
            </Link>
          )}
        </div>
      </header>
      <header
        className="mob-only"
        style={{ padding: '16px 20px', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
      >
        <DaaliMark />
        {signedIn ? (
          <AccountMenu email={email} size={36} />
        ) : (
          <Link
            href={`/sign-in?next=${encodeURIComponent(next)}`}
            style={{
              minHeight: 44, display: 'inline-flex', alignItems: 'center', padding: '0 10px',
              fontSize: 14, fontWeight: 500, color: INK, textDecoration: 'none',
            }}
          >
            Sign in
          </Link>
        )}
      </header>
    </>
  )
}

/**
 * The editor's header: the phone treatment at every width - the mockup's, kept
 * on desktop and phone by 12.60 ruling 5, where the approved mockup's editor
 * had no header at all.
 *
 * `onHome` MAKES THE WORDMARK THE WAY BACK. It is the only route from the
 * editor to the landing page, which is why ruling 5 is about it: leaving saves
 * the step first, and warns if it cannot. It stays a real link - a middle click
 * or a modifier click opens the landing page in a new tab and leaves the editor
 * where it is, which discards nothing. Without the prop the mark is not a link,
 * because on the landing page it would lead to the page it is already on.
 */
export function EventsHeader({
  signedIn,
  next,
  onHome,
  email = null,
  onBeforeSignOut,
  extra = null,
}: {
  signedIn: boolean
  next: string
  onHome?: (e: React.MouseEvent<HTMLAnchorElement>) => void
  /** The signed-in organizer's address, for the account menu (§12.66). */
  email?: string | null
  /** The editor's save-first gate on signing out (§12.60, as read by §12.66). */
  onBeforeSignOut?: () => Promise<boolean>
  /** Beside the account control, at the right: the editor's "Draft options" (§12.129). */
  extra?: React.ReactNode
}) {
  return (
    <header style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      {onHome ? (
        <Link href="/events" onClick={onHome} style={{ textDecoration: 'none', display: 'inline-flex', minHeight: 44, alignItems: 'center' }}>
          <DaaliMark />
        </Link>
      ) : (
        <DaaliMark />
      )}
      <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      {extra}
      {signedIn ? (
        <AccountMenu email={email} size={36} onBeforeSignOut={onBeforeSignOut} />
      ) : (
        <Link
          href={`/sign-in?next=${encodeURIComponent(next)}`}
          style={{
            minHeight: 44, display: 'inline-flex', alignItems: 'center', padding: '0 10px',
            fontSize: 14, fontWeight: 500, color: INK, textDecoration: 'none',
          }}
        >
          Sign in
        </Link>
      )}
      </span>
    </header>
  )
}

/** The mark at the bottom of every Events page but the landing page. */
export function EventsFooter() {
  return (
    <footer style={{ padding: '28px 20px 36px', display: 'flex', justifyContent: 'center' }}>
      <DaaliMark size={18} />
    </footer>
  )
}
