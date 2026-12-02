'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { createRequestKeyHolder } from '@/lib/events/requestKey'
import { classifyCreate } from '@/lib/events/saveOutcome'
import { COULD_NOT_START } from '@/lib/events/startNewEvent'
import { BLUE, CARD, EDGE, INK, MUTED } from '../../_components/chrome'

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
    <section style={{ padding: '24px 20px 40px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        style={{
          background: CARD, border: `1px solid ${EDGE}`, borderRadius: 14, padding: 22,
          display: 'flex', flexDirection: 'column', gap: 10,
        }}
      >
        <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.02em' }}>
          This draft is no longer available.
        </h1>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: MUTED }}>
          Drafts are kept for 7 days unless you sign in.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
          <button
            type="button"
            onClick={() => void startNew()}
            disabled={busy}
            style={{
              height: 48, borderRadius: 12, border: 'none', background: BLUE, color: '#FFFFFF',
              font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer',
            }}
          >
            {busy ? 'Starting…' : 'Start a new event'}
          </button>
          <Link
            href="/sign-in?next=%2Fevents"
            style={{
              height: 48, borderRadius: 12, border: `2px solid ${INK}`, background: CARD, color: INK,
              fontSize: 15, fontWeight: 700, display: 'inline-flex', alignItems: 'center',
              justifyContent: 'center', textDecoration: 'none',
            }}
          >
            Sign in
          </Link>
        </div>
        {failed ? (
          <span role="alert" style={{ fontSize: 14, color: INK }}>
            {COULD_NOT_START}
          </span>
        ) : null}
      </div>
    </section>
  )
}
