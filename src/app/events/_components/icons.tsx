/**
 * Small line icons for the editor and the landing page (§12.127 items 3 and
 * 4). Drawn inline, decorative only: every control that carries one also has
 * words or an accessible name of its own.
 */

/** The trash can, as the mockup draws it. */
export function TrashIcon({ size = 18, color = '#0F1419' }: { size?: number; color?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  )
}

/** An eye: "View original flyer" (daali-ref-flyer-buttons-option1.png). */
export function EyeIcon({ size = 16, color = '#0F1419' }: { size?: number; color?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

/** An upload arrow: "Upload new flyer" (daali-ref-flyer-buttons-option1.png). */
export function UploadIcon({ size = 16, color = '#1D4ED8' }: { size?: number; color?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 15V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
    </svg>
  )
}
