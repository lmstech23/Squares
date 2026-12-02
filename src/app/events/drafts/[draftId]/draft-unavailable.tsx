'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { createRequestKeyHolder } from '@/lib/events/requestKey'
import { classifyCreate } from '@/lib/events/saveOutcome'
import { COULD_NOT_START } from '@/lib/events/startNewEvent'
import { BLUE, CARD, GUTTER, INK, MUTED } from '../../_components/chrome'

/**
 * Board 4 - "This draft is no longer available." M1a slice B.
 *
 * ONE PAGE FOR THREE CAUSES: expired, deleted, or belonging to someone else
 * (12.50). The API already collapses all three into a 404 that discloses
 * nothing, and this screen says the same thing in the organizer's words -
 * never the API's (12.52, ruling 8: "Board 4 uses approved customer-facing
 * wording, without exposing internal API errors").
 *
 * The seven days is true as written: it is `draftLifetime`, and it applies to
 * anonymous drafts only (12.4) - signing in is exactly what removes it.
 *
 * "Start a new event" mints a FRESH request key. This screen is also where the
 * "created but unreachable" recovery of ruling 9 ends up, and that case is
 * precisely one where the old key must not be reused.
 *
 * THE DESKTOP LAYOUT IS missing-draft-desktop.dc.html (§12.59): one centred
 * column on the page background - no card - with the torn-page mark above it
 * and the two actions side by side as pills. The phone keeps what it had, as
 * the ruling says, through the same clamps the rest of the Events pages use.
 */
export function DraftUnavailable() {
  const router = useRouter()
  const keys = useRef(createRequestKeyHolder())
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function startNew() {
    setBusy(true)
    setFailed(false)
    try {
      const res = await fetch('/api/events/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': keys.current.current() },
        body: '{}',
      })
      const body = await res.json().catch(() => null)
      const outcome = classifyCreate(res.status, body)
      if (outcome.kind !== 'CREATED') {
        setFailed(true)
        return
      }
      const check = await fetch(`/api/events/drafts/${outcome.draftId}`, { method: 'GET' })
      if (!check.ok) {
        keys.current.retire()
        setFailed(true)
        return
      }
      keys.current.retire()
      router.push(`/events/drafts/${outcome.draftId}`)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      style={{
        boxSizing: 'border-box', minHeight: 'calc(100vh - 150px)',
        padding: `clamp(40px, 6.67vw, 96px) ${GUTTER} 40px`,
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: '100%', maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column',
          alignItems: 'center', textAlign: 'center', gap: 'clamp(14px, 1.8vw, 22px)',
        }}
      >
        <svg
          aria-hidden="true" width="clamp(48, 5vw, 64)" height="64" viewBox="0 0 24 24" fill="none"
          stroke={INK} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
          style={{ width: 'clamp(48px, 5vw, 64px)', height: 'auto' }}
        >
          <path d="M6 3h8l4 4v14H6z" />
          <path d="M14 3v4h4" />
          <path d="M10 12l4 4M14 12l-4 4" />
        </svg>
        <h1
          style={{
            margin: 0, fontSize: 'clamp(26px, 4vw, 58px)', lineHeight: 1.04, fontWeight: 800,
            letterSpacing: '-0.03em', textWrap: 'balance',
          }}
        >
          This draft is no longer available.
        </h1>
        <p style={{ margin: 0, fontSize: 'clamp(15px, 1.5vw, 21px)', lineHeight: 1.5, color: MUTED }}>
          Drafts are kept for 7 days unless you sign in.
        </p>
        {/* Two pills side by side at desktop, sized to their words as the
            design draws them; stacked and full width on a phone, which is what
            that screen already did. */}
        <div className="dp-actions">
          <button
            type="button"
            onClick={() => void startNew()}
            disabled={busy}
            className="dp-action"
            style={{
              height: 'clamp(48px, 4.2vw, 60px)', padding: '0 34px', borderRadius: 999,
              border: 'none', background: BLUE, color: '#FFFFFF', font: 'inherit',
              fontSize: 'clamp(15px, 1.2vw, 17px)', fontWeight: 700, cursor: 'pointer',
            }}
          >
            {busy ? 'Starting…' : 'Start a new event'}
          </button>
          <Link
            href="/sign-in?next=%2Fevents"
            className="dp-action"
            style={{
              height: 'clamp(48px, 4.2vw, 60px)', padding: '0 34px', borderRadius: 999,
              border: `1.5px solid ${INK}`, background: CARD, color: INK,
              fontSize: 'clamp(15px, 1.2vw, 17px)', fontWeight: 700, display: 'inline-flex',
              alignItems: 'center', justifyContent: 'center', textDecoration: 'none',
            }}
          >
            Sign in
          </Link>
        </div>
        {failed ? (
          <span role="alert" style={{ fontSize: 'clamp(14px, 1.2vw, 17px)', color: INK }}>
            {COULD_NOT_START}
          </span>
        ) : null}
      </div>
    </section>
  )
}
