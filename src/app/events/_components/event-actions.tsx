'use client'

import { useEffect, useRef, useState } from 'react'
import { CARD, EDGE, INK, MUTED } from './chrome'
import { CANCEL_EVENT } from '@/lib/events/eventOptions'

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
 *
 * "Cancel event" is also offered from "Edit event" (§12.230, §12.233):
 * `CancelEventDialog` below, the same question, words and buttons, over the
 * editor's dimmed backdrop (V6CancelConfirm).
 */
const OUTLINE: React.CSSProperties = {
  height: 44, padding: '0 16px', borderRadius: 999, border: `1.5px solid ${INK}`, background: CARD, color: INK,
  font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer',
}
const DANGER: React.CSSProperties = { ...OUTLINE, border: '1.5px solid #B4261A', color: '#B4261A' }
const SOLID_DANGER: React.CSSProperties = { ...DANGER, background: '#B4261A', color: '#FFFFFF' }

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

  const outline = OUTLINE
  const solidDanger = SOLID_DANGER

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {status === 'PUBLISHED' ? (
          <button type="button" onClick={() => { setProblem(null); setAsking('close') }} style={outline}>Close RSVPs</button>
        ) : null}
        <button type="button" onClick={() => { setProblem(null); setAsking('cancel') }} style={DANGER}>Cancel event</button>
      </div>
      {asking ? (
        <div role="dialog" aria-label={asking === 'close' ? 'Close RSVPs?' : CANCEL_EVENT.HEADING}
          style={{ background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 560 }}>
          <span style={{ fontSize: 17, fontWeight: 800 }}>{asking === 'close' ? 'Close RSVPs?' : CANCEL_EVENT.HEADING}</span>
          <span style={{ fontSize: 15, lineHeight: 1.5, color: MUTED }}>
            {asking === 'close'
              ? 'No one new can RSVP. Your guests keep their RSVPs and are not emailed. The event still happens.'
              : CANCEL_EVENT.LINE}
          </span>
          {problem ? <span role="alert" style={{ fontSize: 14, fontWeight: 700, color: '#8A2A12' }}>{problem}</span> : null}
          <span style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" disabled={busy} onClick={() => void act(asking)} style={asking === 'close' ? { ...outline, background: INK, color: '#FFFFFF' } : solidDanger}>
              {busy ? (asking === 'close' ? 'Closing…' : CANCEL_EVENT.BUSY) : asking === 'close' ? 'Close RSVPs' : CANCEL_EVENT.CONFIRM}
            </button>
            <button type="button" onClick={() => setAsking(null)} style={outline}>{asking === 'close' ? 'Keep RSVPs open' : CANCEL_EVENT.KEEP}</button>
          </span>
        </div>
      ) : null}
    </div>
  )
}

/**
 * "Cancel this event?" from "Edit event" (§12.230, §12.233; V6CancelConfirm):
 * the guest list's question, words and buttons, over the editor's existing
 * dimmed backdrop (delete-draft-dialog.tsx). It calls the same route and
 * command as the guest list; on success the caller takes the host to the
 * event page. Escape and a tap outside keep the event.
 */
export function CancelEventDialog({ eventId, onCancelled, onKeep }: { eventId: string; onCancelled: () => void; onKeep: () => void }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const keep = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    keep.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onKeep()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onKeep])

  async function cancel() {
    if (busy) return
    setBusy(true)
    setProblem(null)
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: '{}',
      })
      if (res.ok) return onCancelled()
      const body = await res.json().catch(() => null)
      setProblem(typeof body?.message === 'string' ? body.message : CANCEL_EVENT.FAILED)
      setBusy(false)
    } catch {
      setProblem(CANCEL_EVENT.FAILED)
      setBusy(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={CANCEL_EVENT.HEADING}
      data-cancel-event-dialog
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onKeep()
      }}
      style={{
        position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(15, 20, 25, 0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, overflowY: 'auto',
      }}
    >
      <div style={{ background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: 560, boxSizing: 'border-box' }}>
        <span style={{ fontSize: 17, fontWeight: 800 }}>{CANCEL_EVENT.HEADING}</span>
        <span style={{ fontSize: 15, lineHeight: 1.5, color: MUTED }}>{CANCEL_EVENT.LINE}</span>
        {problem ? <span role="alert" style={{ fontSize: 14, fontWeight: 700, color: '#8A2A12' }}>{problem}</span> : null}
        <span style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" disabled={busy} onClick={() => void cancel()} style={SOLID_DANGER}>
            {busy ? CANCEL_EVENT.BUSY : CANCEL_EVENT.CONFIRM}
          </button>
          <button type="button" ref={keep} disabled={busy} onClick={onKeep} style={OUTLINE}>{CANCEL_EVENT.KEEP}</button>
        </span>
      </div>
    </div>
  )
}
