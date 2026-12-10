'use client'

import { useState } from 'react'
import { DaaliMark, FONT } from './chrome'
import type { GuestPageView } from '@/lib/events/guestPage'

/**
 * BOARD 7 - "Change or cancel a free RSVP", approved in §12.50, with the
 * quantity changed in place (ruling 2) and a cutoff at the event's start
 * (ruling 1). Reached only by the private link (§12.51 ruling 2).
 *
 *   A  "Your RSVP": the event and "RSVP × 2 · Free" with "Confirmed", "How
 *      many?" with minus and plus, the cutoff line, "Save changes", "Cancel
 *      RSVP", "Back to event"
 *   B  "Your RSVP is updated." with the new quantity, the cutoff line, "Back to event"
 *      "Only 1 spot left." when an increase does not fit; nothing is saved
 *   C  "Cancel your RSVP?" "Your 2 spots will be released and may be taken by
 *      someone else." "Cancel RSVP" / "Keep my RSVP"
 *   D  "Your RSVP is cancelled." with "Cancelled", "RSVP again", "Back to
 *      event" - also when the link is opened again
 *   E  "Changes are closed." with "Confirmed", "Changes and cancellations for
 *      this event closed [cutoff]." and "Back to event" only
 *   F  T1 (§12.158): the host does not allow guest changes - "Your RSVP",
 *      read-only, with no controls and no cutoff line; "Back to event" only.
 *      The server refuses changes too; this is not the only guard.
 *   G  T1: the event is cancelled - "This event is cancelled." and "Back to
 *      event" only.
 *
 * In the event's own guest-page look (Light or Dark), centred.
 */

type Screen = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'

export function ManageRsvp({
  token, view, title, whenLine, whereLine, cutoff, eventHref, initial, partySize: startSize, most,
}: {
  token: string
  view: GuestPageView
  title: string
  whenLine: string
  whereLine: string
  cutoff: string
  eventHref: string
  initial: 'A' | 'D' | 'E' | 'F' | 'G'
  partySize: number
  /** The most this guest can have: their own spots plus what is left, at most 20. */
  most: number
}) {
  const t = view.theme
  const dark = t.look === 'DARK'
  const [screen, setScreen] = useState<Screen>(initial)
  const [saved, setSaved] = useState(startSize)
  const [qty, setQty] = useState(startSize)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function post(path: string, body?: unknown) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify(body ?? {}),
    })
    return { res, body: await res.json().catch(() => null) }
  }

  async function saveChanges() {
    if (busy) return
    setProblem(null)
    if (qty === saved) return setScreen('B')
    setBusy(true)
    try {
      const { res, body } = await post(`/api/rsvp/${encodeURIComponent(token)}`, { partySize: qty })
      if (res.ok) {
        setSaved(body.partySize)
        setScreen('B')
        return
      }
      if (body?.error === 'CHANGES_CLOSED') return setScreen('E')
      if (body?.error === 'CHANGES_NOT_ALLOWED') return setScreen('F')
      if (body?.error === 'EVENT_CANCELLED') return setScreen('G')
      const left = body?.details?.seatsRemaining
      if (typeof left === 'number') return setProblem(`Only ${left} ${left === 1 ? 'spot' : 'spots'} left.`)
      setProblem(typeof body?.message === 'string' ? body.message : 'Check your connection and try again.')
    } catch {
      setProblem('Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    if (busy) return
    setBusy(true)
    setProblem(null)
    try {
      const { res, body } = await post(`/api/rsvp/${encodeURIComponent(token)}/cancel`)
      if (res.ok) return setScreen('D')
      if (body?.error === 'CHANGES_CLOSED') return setScreen('E')
      if (body?.error === 'CHANGES_NOT_ALLOWED') return setScreen('F')
      if (body?.error === 'EVENT_CANCELLED') return setScreen('G')
      setProblem(typeof body?.message === 'string' ? body.message : 'Check your connection and try again.')
      setScreen('A')
    } catch {
      setProblem('Check your connection and try again.')
      setScreen('A')
    } finally {
      setBusy(false)
    }
  }

  const card: React.CSSProperties = { background: t.card, border: `1px solid ${t.edge}`, borderRadius: 16, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 6 }
  const primary: React.CSSProperties = {
    height: 56, borderRadius: 12, border: 'none', background: t.primary, color: t.primaryInk, font: 'inherit',
    fontSize: 17, fontWeight: 700, cursor: 'pointer', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
  }
  const secondary: React.CSSProperties = { ...primary, background: 'transparent', color: t.ink, border: `2px solid ${dark ? 'rgba(255,255,255,0.5)' : '#0F1419'}` }
  const danger: React.CSSProperties = { ...secondary, color: dark ? '#FFB4A8' : '#B4261A', border: `2px solid ${dark ? '#FFB4A8' : '#B4261A'}` }
  const h1: React.CSSProperties = { margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em' }
  const muted: React.CSSProperties = { margin: 0, fontSize: 15, lineHeight: 1.5, color: t.muted }

  const statusPill = (s: 'Confirmed' | 'Cancelled') => (
    <span
      style={{
        padding: '4px 10px', borderRadius: 999, fontSize: 13, fontWeight: 700,
        background: s === 'Confirmed' ? '#CFEBD6' : '#DAD8D2', color: s === 'Confirmed' ? '#0B5D2A' : '#2B323B',
      }}
    >
      {s}
    </span>
  )
  const eventCard = (n: number, s: 'Confirmed' | 'Cancelled') => (
    <div style={card}>
      <span style={{ fontSize: 18, fontWeight: 800, color: t.ink, overflowWrap: 'anywhere' }}>{title}</span>
      {whenLine ? <span style={{ fontSize: 15, color: t.muted }}>{whenLine}</span> : null}
      {whereLine ? <span style={{ fontSize: 15, color: t.muted }}>{whereLine}</span> : null}
      <span style={{ marginTop: 6, paddingTop: 12, borderTop: `1px solid ${t.edge}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: t.ink }}>RSVP × {n} · Free</span>
        {statusPill(s)}
      </span>
    </div>
  )
  const back = <a href={eventHref} style={secondary}>Back to event</a>
  const until = <p style={muted}>You can change or cancel until {cutoff}.</p>
  const round = (label: string, disabled: boolean, onClick: () => void, text: string) => (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{
        width: 48, height: 48, borderRadius: 999, padding: 0, font: 'inherit', fontSize: 22, fontWeight: 600,
        border: `1.5px solid ${dark ? 'rgba(255,255,255,0.28)' : '#C9C6BE'}`, background: dark ? 'rgba(255,255,255,0.08)' : '#FFFFFF',
        color: t.ink, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.45 : 1,
      }}
    >
      {text}
    </button>
  )

  return (
    <div
      data-look={t.look}
      style={{
        fontFamily: FONT, letterSpacing: '-0.01em', minHeight: '100vh', backgroundColor: t.bg, backgroundImage: t.glow, backgroundRepeat: 'no-repeat', backgroundSize: '100% 820px', color: t.ink, display: 'flex', flexDirection: 'column' }}
    >
      <main style={{ flex: 1, width: '100%', maxWidth: 520, margin: '0 auto', boxSizing: 'border-box', padding: '40px 18px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {screen === 'A' ? (
          <>
            <h1 style={h1}>Your RSVP</h1>
            {eventCard(saved, 'Confirmed')}
            <div style={{ ...card, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 16, fontWeight: 700 }}>How many?</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                {round('One fewer', qty <= 1, () => setQty((q) => Math.max(1, q - 1)), '−')}
                <span aria-live="polite" style={{ minWidth: 24, textAlign: 'center', fontSize: 20, fontWeight: 700 }}>{qty}</span>
                {round('One more', qty >= most, () => setQty((q) => Math.min(most, q + 1)), '+')}
              </span>
            </div>
            {until}
            {problem ? <p role="alert" style={{ margin: 0, fontSize: 15, fontWeight: 700, color: dark ? '#FFB4A8' : '#8A2A12' }}>{problem}</p> : null}
            <button type="button" onClick={() => void saveChanges()} disabled={busy} style={primary}>{busy ? 'Saving…' : 'Save changes'}</button>
            <button type="button" onClick={() => { setProblem(null); setScreen('C') }} style={danger}>Cancel RSVP</button>
            {back}
          </>
        ) : null}

        {screen === 'B' ? (
          <>
            <h1 role="status" style={h1}>Your RSVP is updated.</h1>
            {eventCard(saved, 'Confirmed')}
            {until}
            {back}
          </>
        ) : null}

        {screen === 'C' ? (
          <>
            <h1 style={h1}>Cancel your RSVP?</h1>
            <p style={muted}>Your {saved} {saved === 1 ? 'spot' : 'spots'} will be released and may be taken by someone else.</p>
            <button type="button" onClick={() => void cancel()} disabled={busy} style={danger}>{busy ? 'Cancelling…' : 'Cancel RSVP'}</button>
            <button type="button" onClick={() => setScreen('A')} style={secondary}>Keep my RSVP</button>
          </>
        ) : null}

        {screen === 'D' ? (
          <>
            <h1 role="status" style={h1}>Your RSVP is cancelled.</h1>
            {eventCard(saved, 'Cancelled')}
            <a href={eventHref} style={primary}>RSVP again</a>
            {back}
          </>
        ) : null}

        {screen === 'F' ? (
          <>
            <h1 style={h1}>Your RSVP</h1>
            {eventCard(saved, 'Confirmed')}
            {back}
          </>
        ) : null}

        {screen === 'G' ? (
          <>
            <h1 role="status" style={h1}>This event is cancelled.</h1>
            {eventCard(saved, 'Cancelled')}
            {back}
          </>
        ) : null}

        {screen === 'E' ? (
          <>
            <h1 style={h1}>Changes are closed.</h1>
            {eventCard(saved, 'Confirmed')}
            <p style={muted}>Changes and cancellations for this event closed {cutoff}.</p>
            {back}
          </>
        ) : null}
      </main>
      <footer style={{ padding: '20px 0 28px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, fontSize: 12, color: t.muted }}>
        Powered by <DaaliMark size={14} inverse={dark} />
      </footer>
    </div>
  )
}
