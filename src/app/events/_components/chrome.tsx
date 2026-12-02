import Link from 'next/link'

/**
 * The Events pages' shell - M1a slice B.
 *
 * THE COLOURS AND SIZES ARE THE APPROVED MOCKUP'S, taken from
 * daali-flyer-mockup-source-CURRENT-nov29.html: page #F3F2EE, ink #0F1419,
 * cards #FFFFFF on #E2E0DA, the blue #1D4ED8, 'Inter Tight' with a -0.01em
 * tracking. They are written inline, as the mockup writes them, so the screens
 * stay comparable to it line by line rather than being re-derived through a
 * utility scale that would quietly round them.
 *
 * The rest of this app is a dark surface; the Events pages are not. Nothing
 * here touches `globals.css`.
 *
 * THE WORDMARK is the mockup's own SVG, used as the placeholder §8 item 7
 * calls for: bottom of every page, top left on the landing page only.
 */

export const INK = '#0F1419'
export const MUTED = '#3B4450'
export const PAGE = '#F3F2EE'
export const CARD = '#FFFFFF'
export const EDGE = '#E2E0DA'
export const FIELD_EDGE = '#C9C6BE'
export const BLUE = '#1D4ED8'
export const SURFACE = '#F5F4F0'

export const FONT = "'Inter Tight', Inter, system-ui, sans-serif"

export function DaaliMark({ size = 24 }: { size?: number }) {
  return (
    <span
      role="img"
      aria-label="Daali"
      style={{
        flex: 'none', display: 'inline-flex', alignItems: 'baseline',
        fontFamily: "Outfit, 'Inter Tight', sans-serif",
        fontSize: size, lineHeight: 1, fontWeight: 600, letterSpacing: 0, color: '#13202C',
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 69 72" fill="currentColor" style={{ height: '0.71em', width: 'auto', marginRight: '0.05em' }}>
        <path d="M15 0H33A36 36 0 0 1 33 72H0V63L15 57H33A21 21 0 0 0 33 15H15Z" />
        <path d="M0 0H15V52L0 58Z" />
      </svg>
      <span aria-hidden="true">aali</span>
    </span>
  )
}

/** The page background and type, shared by the landing page and the editor. */
export function EventsShell({
  children,
  maxWidth = 480,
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

/** Wordmark left, "Sign in" right (§2). Signed-in organizers see no link. */
export function EventsHeader({ signedIn, next }: { signedIn: boolean; next: string }) {
  return (
    <header style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <DaaliMark />
      {signedIn ? null : (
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
  )
}

/** The mark at the bottom of every Events page (§8 item 7, 5.3). */
export function EventsFooter() {
  return (
    <footer style={{ padding: '28px 20px 36px', display: 'flex', justifyContent: 'center' }}>
      <DaaliMark size={18} />
    </footer>
  )
}
