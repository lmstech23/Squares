'use client'

import { useMemo, useState } from 'react'
import { CARD, EDGE, INK, MUTED } from './chrome'

/**
 * THE BASIC GUEST LIST (E2-6), in the approved layout (§12.5 C-3: the Guests
 * tab's layout, with no Overview or Recap tabs and no "Manage event" or
 * "Duplicate event" buttons). "Guest List" with "Export list"; "Registered
 * guests" and "Free RSVPs"; search; All / Free RSVP / Cancelled (§12.6 P-3);
 * rows of guest, registration, quantity and status. "Date registered" is in the
 * export only (P-2). On a phone the rows stack (not drawn; §12.129 detail 5).
 */

export type GuestListRow = { id: string; name: string; email: string; partySize: number; status: 'CONFIRMED' | 'CANCELLED' }
type Filter = 'all' | 'rsvp' | 'cancelled'

export function GuestList({
  rows, registeredGuests, freeRsvps, exportHref, canRemove = false,
}: {
  rows: GuestListRow[]
  registeredGuests: number
  freeRsvps: number
  exportHref: string
  /** T1: the host can remove a confirmed guest (not on a cancelled event). */
  canRemove?: boolean
}) {
  const [filter, setFilter] = useState<Filter>('all')
  // "Remove" asks first, in the row itself (T1; acceptance test E9).
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  async function remove(id: string) {
    if (busy) return
    setBusy(true)
    setProblem(null)
    try {
      const res = await fetch(`/api/registrations/${encodeURIComponent(id)}/cancel`, {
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
  const [q, setQ] = useState('')
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return rows.filter(
      (r) =>
        (filter === 'all' || (filter === 'rsvp' && r.status === 'CONFIRMED') || (filter === 'cancelled' && r.status === 'CANCELLED')) &&
        (!term || r.name.toLowerCase().includes(term) || r.email.toLowerCase().includes(term)),
    )
  }, [rows, filter, q])

  const stat = (icon: React.ReactNode, n: number, label: string) => (
    <span style={{ flex: '1 1 200px', background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
      <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 12, background: '#F3F2EE', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{icon}</span>
      <span style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.1 }}>{n}</span>
        <span style={{ fontSize: 14, color: MUTED }}>{label}</span>
      </span>
    </span>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 22, fontWeight: 800 }}>Guest List</span>
        <a
          href={exportHref}
          style={{
            height: 44, padding: '0 16px', borderRadius: 999, border: `1.5px solid ${INK}`, background: CARD, color: INK,
            fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none',
          }}
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M8 11l4 4 4-4M5 19h14" /></svg>
          Export list
        </a>
      </div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        {stat(<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.2" /><path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M21 20a5 5 0 0 0-4-4.9" /></svg>, registeredGuests, 'Registered guests')}
        {stat(<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>, freeRsvps, 'Free RSVPs')}
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, height: 50, padding: '0 14px', background: CARD, border: `1px solid ${EDGE}`, borderRadius: 12 }}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
        <input
          type="search"
          aria-label="Search guest name or email"
          placeholder="Search guest name or email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', font: 'inherit', fontSize: 15, background: 'transparent', color: INK }}
        />
      </label>
      <div role="group" aria-label="Filter guests" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {([['all', 'All'], ['rsvp', 'Free RSVP'], ['cancelled', 'Cancelled']] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            style={{
              height: 38, padding: '0 16px', borderRadius: 999, border: `1.5px solid ${INK}`, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer',
              background: filter === id ? INK : CARD, color: filter === id ? '#FFFFFF' : INK,
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div style={{ background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, overflow: 'hidden' }}>
        <div className="gl-row gl-head desk-only" aria-hidden="true">
          <span>Guest</span><span>Registration</span><span>Quantity</span><span>Status</span>
        </div>
        {shown.map((r, i) => (
          <div key={i} className="gl-row" style={{ borderTop: i === 0 ? 'none' : `1px solid ${EDGE}` }}>
            <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <span style={{ fontSize: 16, fontWeight: 700, overflowWrap: 'anywhere' }}>{r.name}</span>
              <span style={{ fontSize: 14, color: MUTED, overflowWrap: 'anywhere' }}>{r.email}</span>
            </span>
            <span style={{ fontSize: 15 }}>Free RSVP</span>
            <span style={{ fontSize: 15 }}>{r.partySize}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-block', padding: '4px 10px', borderRadius: 999, fontSize: 13, fontWeight: 700,
                  background: r.status === 'CONFIRMED' ? '#CFEBD6' : '#DAD8D2', color: r.status === 'CONFIRMED' ? '#0B5D2A' : '#2B323B',
                }}
              >
                {r.status === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'}
              </span>
              {canRemove && r.status === 'CONFIRMED' && confirming !== r.id ? (
                <button
                  type="button"
                  onClick={() => { setProblem(null); setConfirming(r.id) }}
                  style={{ border: 'none', background: 'none', padding: 0, font: 'inherit', fontSize: 14, fontWeight: 600, color: '#B4261A', cursor: 'pointer', textDecoration: 'underline' }}
                >
                  Remove
                </button>
              ) : null}
            </span>
            {confirming === r.id ? (
              <span className="gl-confirm" style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 14, color: INK }}>
                <span>Remove {r.name}? Their {r.partySize === 1 ? 'spot is' : `${r.partySize} spots are`} released, and they&rsquo;re emailed that their RSVP was removed.</span>
                <button type="button" disabled={busy} onClick={() => void remove(r.id)}
                  style={{ height: 36, padding: '0 14px', borderRadius: 999, border: 'none', background: '#B4261A', color: '#FFFFFF', font: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
                  {busy ? 'Removing…' : 'Remove'}
                </button>
                <button type="button" onClick={() => setConfirming(null)}
                  style={{ height: 36, padding: '0 14px', borderRadius: 999, border: `1.5px solid ${INK}`, background: CARD, color: INK, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                  Keep
                </button>
                {problem ? <span role="alert" style={{ color: '#8A2A12', fontWeight: 700 }}>{problem}</span> : null}
              </span>
            ) : null}
          </div>
        ))}
        {shown.length === 0 ? (
          <div style={{ padding: '22px 18px', fontSize: 15, color: MUTED }}>{rows.length === 0 ? 'No RSVPs yet.' : 'No guests match.'}</div>
        ) : null}
      </div>
    </div>
  )
}
