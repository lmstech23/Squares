'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { accountInitial } from '@/domain/accountInitial'
import { CARD, EDGE, INK, MUTED } from './chrome'

/**
 * The account circle and its menu - M1a slice B, §12.66.
 *
 * WHERE "Sign in" SITS FOR A SIGNED-OUT VISITOR, a signed-in organizer sees a
 * small dark circle with their initial. Selecting it opens a small menu under
 * it: their email in small grey text, a thin line, then "Sign out". Nothing
 * else is in it in M1a - "My events" joins it when that screen exists.
 *
 * THE VALUES ARE THE MOCKUPS', read out of signed-in-desktop-1440-menu-open.png
 * pixel by pixel rather than matched by eye: a 40px circle in #13202C at the
 * desktop gutter, 36px on the phone; a 266px card, white on a 1px #E2E0DA
 * border with a soft shadow, right-aligned under the circle; the email at 13px
 * in #3B4450; a 1px #EFEDE8 rule; "Sign out" at 15px in #0F1419.
 *
 * IT IS A MENU, SO IT BEHAVES LIKE ONE. Escape closes it and returns focus to
 * the circle; a click outside closes it; opening it moves focus to the first
 * item, so a keyboard reaches "Sign out" without a mouse. `aria-haspopup` and
 * `aria-expanded` say what it is and whether it is open.
 *
 * SIGNING OUT USES THE APP'S OWN SIGN-OUT - `supabase.auth.signOut()`, the same
 * call the host app's sign-out link makes - and then lands on the signed-out
 * landing page. `window.location.assign` rather than a router push, because
 * every cached server render in this tab belongs to the person who just left.
 *
 * `onBeforeSignOut` IS THE EDITOR'S HOOK. The editor hands one in so that
 * signing out saves the step first and warns if it cannot (§12.60); answering
 * false calls the sign-out off. The landing page passes none, because there is
 * nothing there to lose.
 */

/**
 * The app's own sign-out, then the signed-out landing page (§12.66).
 *
 * Exported because two places perform it: this menu, and the editor's
 * "Leave without saving" when the warning was raised by a sign-out.
 */
export async function signOutAndLandOnEvents(): Promise<void> {
  await createClient().auth.signOut()
  window.location.assign('/events')
}

export function AccountMenu({
  email,
  size = 40,
  onBeforeSignOut,
}: {
  email: string | null
  /** 40 on the desktop bar, 36 in the phone header - the mockups' sizes. */
  size?: number
  onBeforeSignOut?: () => Promise<boolean>
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const wrap = useRef<HTMLDivElement | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const firstItem = useRef<HTMLAnchorElement | null>(null)

  const initial = accountInitial(email)

  function close(focusTrigger = false) {
    setOpen(false)
    if (focusTrigger) trigger.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close(true)
      }
    }
    // `mousedown`, not `click`: a click that starts outside and ends inside
    // should still close it, and the menu should be gone before whatever was
    // clicked reacts.
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) close()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [open])

  useEffect(() => {
    if (open) firstItem.current?.focus()
  }, [open])

  async function signOut() {
    if (busy) return
    setBusy(true)
    try {
      if (onBeforeSignOut && !(await onBeforeSignOut())) {
        // The editor refused: something is unsaved and it has said so. Leave
        // the organizer where their work is.
        setBusy(false)
        close()
        return
      }
      await signOutAndLandOnEvents()
    } catch {
      setBusy(false)
    }
  }

  return (
    <div ref={wrap} style={{ position: 'relative', display: 'inline-flex', flex: 'none' }}>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={email ? `Account: ${email}` : 'Account'}
        style={{
          width: size, height: size, borderRadius: '50%', border: 'none',
          background: '#13202C', color: '#FFFFFF', font: 'inherit',
          fontSize: Math.round(size * 0.4), fontWeight: 700, lineHeight: 1,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', padding: 0,
        }}
      >
        {initial ?? (
          // No email - an organizer who signed in by phone. A neutral mark
          // rather than a letter that would be someone else's.
          <svg aria-hidden="true" width={Math.round(size * 0.45)} height={Math.round(size * 0.45)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        )}
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Account"
          style={{
            position: 'absolute', top: `calc(100% + 10px)`, right: 0, zIndex: 60,
            width: 266, boxSizing: 'border-box', background: CARD,
            border: `1px solid ${EDGE}`, borderRadius: 14,
            boxShadow: '0 10px 24px rgba(15, 20, 25, 0.10)',
            padding: '12px 0', textAlign: 'left',
          }}
        >
          <span
            style={{
              display: 'block', padding: '0 20px 12px', fontSize: 13,
              lineHeight: 1.4, color: MUTED, wordBreak: 'break-all',
            }}
          >
            {email ?? 'Signed in'}
          </span>
          <span aria-hidden="true" style={{ display: 'block', height: 1, background: '#EFEDE8' }} />
          {/* MY EVENTS (§12.142, §12.143; reference picture 1): under the
              email, above "Sign out". A plain link, so leaving the editor with
              something unsaved still raises the browser's own prompt. */}
          <a
            ref={firstItem}
            role="menuitem"
            href="/events/mine"
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px 14px 20px',
              fontSize: 15, fontWeight: 600, color: INK, textDecoration: 'none',
            }}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
              <path d="M3.5 9.5h17M8 3v4M16 3v4" />
            </svg>
            <span style={{ flex: 1 }}>My Events</span>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </a>
          <span aria-hidden="true" style={{ display: 'block', height: 1, background: '#EFEDE8' }} />
          <button
            type="button"
            role="menuitem"
            onClick={() => void signOut()}
            disabled={busy}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left',
              padding: '14px 20px 2px', border: 'none', background: 'transparent',
              font: 'inherit', fontSize: 15, fontWeight: 600, color: INK,
              cursor: busy ? 'default' : 'pointer',
            }}
          >
            {/* The leaving icon of reference picture 1 (§12.143). */}
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10M15 8l4 4-4 4M19 12H9" />
            </svg>
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      ) : null}
    </div>
  )
}
