import { eventsFontVariables } from './fonts'
import './events.css'

/**
 * The Events segment's layout - M1a slice B, §12.56 ruling 2.
 *
 * It exists to do two things on EVERY Events page, which is what the ruling
 * asks for, rather than on whichever page remembered to:
 *
 *   - declare the three approved typefaces, so nothing falls back;
 *   - carry the one stylesheet these screens need, for the rules an inline
 *     style attribute cannot express (the 859px breakpoint and the grids).
 *
 * It adds no markup of its own beyond the element the font variables are
 * scoped to. The page background, the shell and the chrome stay where they
 * were, in `_components/chrome.tsx`.
 */
export default function EventsLayout({ children }: { children: React.ReactNode }) {
  return <div className={eventsFontVariables}>{children}</div>
}
