'use client'

import { useState } from 'react'
import { CARD, EDGE, INK, MUTED } from './chrome'

/**
 * CLOSING AND CANCELLING ARE TWO DIFFERENT THINGS (T1, §12.155 item 2,
 * acceptance test D9), so they are two buttons, each with its own question
 * and its own words:
 *
 *   Close RSVPs   "registration is over" - the event still happens; nothing
 *                 is sent to guests. Only while the event is published.
 *   Cancel event  "this event will not happen" - final; every guest who
 *                 RSVP'd is emailed. While published or closed.
 *
 * Owner only: rendered on the owner's guest list, and both routes check the
 * owner again on the server.
 */
export function EventActions({ eventId, status }: { eventId: string; status: 'PUBLISHED' | 'CLOSED' | 'CANCELLED' }) {
  const [asking, setAsking] = useState<'close' | 'cancel' | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  if (status === 'CANCELLED') return null

  async function act(what: 'close' | 'cancel') {
    if (busy) return
    setBusy(true)
    setProblem(null)
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/${what}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: '{}',
      })
      if (res.ok) return window.location.reload()
      const body = await res.json().catch(() => null)
      setProblem(typeof body?.message === 'string' ? body.message : 'Check your connection and try again.')
    } catch {
      setProblem('Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const outline: React.CSSProperties = {
    height: 44, padding: '0 16px', borderRadius: 999, border: `1.5px solid ${INK}`, background: CARD, color: INK,
    font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer',
  }
  const danger: React.CSSProperties = { ...outline, border: '1.5px solid #B4261A', color: '#B4261A' }
  const solidDanger: React.CSSProperties = { ...danger, background: '#B4261A', color: '#FFFFFF' }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {status === 'PUBLISHED' ? (
          <button type="button" onClick={() => { setProblem(null); setAsking('close') }} style={outline}>Close RSVPs</button>
        ) : null}
        <button type="button" onClick={() => { setProblem(null); setAsking('cancel') }} style={danger}>Cancel event</button>
      </div>
      {asking ? (
        <div role="dialog" aria-label={asking === 'close' ? 'Close RSVPs?' : 'Cancel this event?'}
          style={{ background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 560 }}>
          <span style={{ fontSize: 17, fontWeight: 800 }}>{asking === 'close' ? 'Close RSVPs?' : 'Cancel this event?'}</span>
          <span style={{ fontSize: 15, lineHeight: 1.5, color: MUTED }}>
            {asking === 'close'
              ? 'No one new can RSVP. Your guests keep their RSVPs and are not emailed. The event still happens.'
              : 'Your event page will say the event is cancelled, and every guest who RSVP’d is emailed. This can’t be undone.'}
          </span>
          {problem ? <span role="alert" style={{ fontSize: 14, fontWeight: 700, color: '#8A2A12' }}>{problem}</span> : null}
          <span style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" disabled={busy} onClick={() => void act(asking)} style={asking === 'close' ? { ...outline, background: INK, color: '#FFFFFF' } : solidDanger}>
              {busy ? (asking === 'close' ? 'Closing…' : 'Cancelling…') : asking === 'close' ? 'Close RSVPs' : 'Cancel event'}
            </button>
            <button type="button" onClick={() => setAsking(null)} style={outline}>{asking === 'close' ? 'Keep RSVPs open' : 'Keep event'}</button>
          </span>
        </div>
      ) : null}
    </div>
  )
}
