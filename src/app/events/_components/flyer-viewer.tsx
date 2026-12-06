'use client'

import { useEffect, useRef } from 'react'

/**
 * "View original flyer", full-screen over the editor - M1a slice D1, to the
 * approved mockup (§12.69, corrected by §12.83).
 *
 * FULL-SCREEN, NOT INLINE. The build showed the flyer above the form with a
 * "Hide original flyer" link; §12.83 corrected both. A flyer is tall, and
 * inlining it pushes the form the organizer is checking off the screen -
 * which is the opposite of what looking at the flyer is for.
 *
 * IT IS A DIALOG AND BEHAVES LIKE ONE:
 *
 *   - `role="dialog"` with `aria-modal`, so a screen reader stops at it;
 *   - Escape closes it, and so does a click on the backdrop;
 *   - focus moves into it on open and RETURNS TO THE LINK on close (§12.83),
 *     so a keyboard user is not dropped at the top of the document;
 *   - focus is kept inside while it is open, because a dialog that lets Tab
 *     wander into the form behind it is a dialog in appearance only;
 *   - the page behind does not scroll.
 */
export function FlyerViewer({
  src,
  onClose,
  returnFocusTo,
}: {
  src: string
  onClose: () => void
  /** The control that opened it. Focus goes back here (§12.83). */
  returnFocusTo?: React.RefObject<HTMLElement | null>
}) {
  const panel = useRef<HTMLDivElement | null>(null)
  const closeButton = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeButton.current?.focus()

    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab') return
      // Keep focus inside. There are only two focusable controls here, so the
      // trap is a wrap between them rather than a general implementation.
      const focusable = panel.current?.querySelectorAll<HTMLElement>('button, a[href]')
      if (!focusable || focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = overflow
      // BACK TO THE LINK (§12.83), falling back to whatever had focus before.
      const target = returnFocusTo?.current ?? previous
      target?.focus?.()
    }
  }, [onClose, returnFocusTo])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your flyer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      style={{
        position: 'fixed', inset: 0, zIndex: 60,
        background: 'rgba(15, 20, 25, 0.86)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 'clamp(16px, 4vw, 48px)',
      }}
    >
      {/* A COLUMN THAT ACTUALLY SHRINKS. `minHeight: 0` is load-bearing: a flex
          item will not shrink below its content's natural size without it, so
          a tall flyer kept its full height and the close button was pushed
          over the bottom of the image instead of sitting under it. That is the
          fault 12.85 asked to be checked on the phone, and it was real. */}
      <div
        ref={panel}
        style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
          maxHeight: '100%', minHeight: 0, maxWidth: '100%',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the flyer
            address authorises per request; next/image would proxy it through a
            loader that does not carry the caller's cookie, so a private flyer
            would 404. */}
        <img
          src={src}
          alt="The flyer you uploaded"
          style={{
            display: 'block', maxWidth: '100%', maxHeight: '100%',
            width: 'auto', height: 'auto', minHeight: 0, flex: '0 1 auto',
            objectFit: 'contain', borderRadius: 14,
            boxShadow: '0 24px 70px rgba(0,0,0,0.45)', background: '#fff',
          }}
        />
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          style={{
            // SOLID, NOT AN OUTLINE. Over a dark flyer an outlined control is
            // nearly invisible; this one has to be found at a glance on a
            // phone. `flex: none` keeps it out of the shrinking above.
            flex: 'none', minHeight: 48, minWidth: 136, padding: '0 30px',
            borderRadius: 999, border: 'none', background: '#FFFFFF',
            color: '#0F1419', font: 'inherit', fontSize: 16, fontWeight: 700,
            cursor: 'pointer', boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
          }}
        >
          Close
        </button>
      </div>
    </div>
  )
}
