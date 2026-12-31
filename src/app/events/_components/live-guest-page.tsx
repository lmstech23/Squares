'use client'

import { useEffect, useRef, useState } from 'react'
import { DaaliMark, FONT } from './chrome'
import { GuestPage } from './guest-page'
import type { GuestPageView } from '@/lib/events/guestPage'
import type { RsvpState } from '@/lib/events/publicEvent'
import { seeYouThere } from '@/lib/events/rsvpText'

/**
 * THE PUBLISHED GUEST PAGE, WIRED - E1-4 and E2-1 to E2-2.
 *
 * The same renderer as the editor's preview (C-7), in the host's Light or Dark
 * look (§12.134). The address in the browser never changes (Rev 4 T11): the
 * RSVP steps are screens of this page, not other addresses.
 *
 *   page        the guest page; "RSVP — Free" fixed at the bottom (§12.133)
 *   details     "Your details": Name, Email, "RSVP × N · Free", "Confirm RSVP"
 *               (§4.1, the mockup's screen 4)
 *   done        "You're on the list!" and the rest of §4.1
 *   already     the email already holds a live RSVP (§12.51: not designed;
 *               built here, shown in the captures for her approval)
 *
 * Desktop RSVP screens are centred with the guest page (§12.59), in its look.
 */

type Screen = 'page' | 'details' | 'done' | 'already'

export type LiveEvent = {
  id: string
  title: string
  whenLine: string
  whereLine: string
  cutoff: string
  rsvp: RsvpState
  seatsLeft: number | null
  /** The host allows guests to change or cancel (§12.158). Off: no change link. */
  guestChangesAllowed: boolean
  /** The page's own address, for sharing: https://<host>/<displayPath>. */
  sharePath: string
  calendarHref: string
  googleCalendarHref: string
  /** The owner's "‹ My events", the Events home page (§12.244). */
  myEventsLink: string | null
  /** "‹ All dates" on a date of a series (R2-5), for everyone; null otherwise. */
  allDatesLink?: string | null
  ownerLink: string | null
  /** The owner's "Edit event": the existing editor (§12.143). */
  editLink: string | null
}

export const MAX_PARTY = 20

export function LiveGuestPage({ view, event }: { view: GuestPageView; event: LiveEvent }) {
  const t = view.theme
  const dark = t.look === 'DARK'
  const [screen, setScreen] = useState<Screen>('page')
  const most = Math.max(1, Math.min(MAX_PARTY, event.seatsLeft ?? MAX_PARTY))
  const [qty, setQty] = useState(1)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [done, setDone] = useState<{ partySize: number; manageUrl: string | null; name: string; email: string } | null>(null)
  const [shared, setShared] = useState(false)
  const key = useRef<string | null>(null)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  async function share() {
    const url = `${window.location.origin}${event.sharePath}`
    try {
      if (navigator.share) {
        await navigator.share({ title: event.title, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setShared(true)
      window.setTimeout(() => setShared(false), 2000)
    } catch {
      // A dismissed share sheet is not a failure.
    }
  }

  async function confirm() {
    if (sending) return
    setProblem(null)
    if (!name.trim()) return setProblem('Please add your name.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setProblem('Please add a valid email.')
    setSending(true)
    key.current ??= crypto.randomUUID()
    try {
      const res = await fetch(`/api/events/${event.id}/registrations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key.current },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), partySize: qty }),
      })
      const body = await res.json().catch(() => null)
      if (res.ok) {
        setDone({ partySize: body.partySize, manageUrl: body.manageUrl ?? null, name: name.trim(), email: email.trim() })
        setScreen('done')
        return
      }
      key.current = null
      if (body?.error === 'ALREADY_REGISTERED') return setScreen('already')
      if (body?.error === 'CHANGES_CLOSED') return setProblem('RSVPs are closed.')
      const left = body?.details?.seatsRemaining
      if (typeof left === 'number') {
        return setProblem(left === 0 ? 'This event is full.' : `Only ${left} ${left === 1 ? 'spot' : 'spots'} left.`)
      }
      setProblem(typeof body?.message === 'string' ? body.message : 'Check your connection and try again.')
    } catch {
      key.current = null
      setProblem('Check your connection and try again.')
    } finally {
      setSending(false)
    }
  }

  const stepper = (
    <span style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12 }}>
      <RoundButton theme={t} label="One fewer" disabled={qty <= 1 || event.rsvp !== 'OPEN'} onClick={() => setQty((q) => Math.max(1, q - 1))}>−</RoundButton>
      <span aria-live="polite" style={{ minWidth: 22, textAlign: 'center', fontSize: 18, fontWeight: 600, color: t.ink }}>{qty}</span>
      <RoundButton theme={t} label="One more" disabled={qty >= most || event.rsvp !== 'OPEN'} onClick={() => setQty((q) => Math.min(most, q + 1))}>+</RoundButton>
    </span>
  )

  const pill: React.CSSProperties = {
    width: '100%', maxWidth: 440, minHeight: 56, borderRadius: 999, display: 'flex', alignItems: 'center',
    justifyContent: 'center', fontSize: 17, fontWeight: 700, boxSizing: 'border-box', padding: '0 18px',
  }
  const bar =
    event.rsvp === 'OPEN' ? (
      <button
        type="button"
        onClick={() => setScreen('details')}
        style={{
          ...pill, border: 'none', cursor: 'pointer', background: t.primary, color: t.primaryInk, font: 'inherit',
          fontSize: 17, fontWeight: 700,
          boxShadow: dark ? '0 12px 32px rgba(0,0,0,0.5)' : '0 10px 28px rgba(29,78,216,0.22)',
        }}
      >
        {view.rsvpLabel}
      </button>
    ) : event.rsvp === 'CLOSED' || event.rsvp === 'FULL' ? (
      <span role="status" style={{ ...pill, background: t.card, border: `1px solid ${t.edge}`, color: t.ink }}>
        {event.rsvp === 'CLOSED' ? 'RSVPs are closed.' : 'This event is full.'}
      </span>
    ) : event.rsvp === 'CANCELLED' ? (
      // T1: "this will not happen" - never the closed sentence.
      <span role="status" style={{ ...pill, background: t.card, border: `1px solid ${dark ? '#FFB4A8' : '#E7B3BA'}`, color: dark ? '#FFB4A8' : '#A11B2B' }}>
        This event is cancelled.
      </span>
    ) : null

  const live = {
    rsvpStepper: stepper,
    bar: (
      <>
        {bar}
        {shared ? <span role="status" style={{ fontSize: 13, color: t.muted }}>Link copied</span> : null}
      </>
    ),
    myEventsLink: event.myEventsLink,
    allDatesLink: event.allDatesLink ?? null,
    ownerLink: event.ownerLink,
    editLink: event.editLink,
    onShare: () => void share(),
    // A cancelled event shows no rows with quantity buttons (§12.167).
    cancelled: event.rsvp === 'CANCELLED',
  }

  if (screen === 'page') {
    return (
      // The page's own background behind everything, so a short page never
      // shows a white band below it (§12.167), in Dark or Light.
      <div style={{ fontFamily: FONT, letterSpacing: '-0.01em', minHeight: '100vh', backgroundColor: view.theme.bg }}>
        <div className="desk-only" style={{ flexDirection: 'column', minHeight: '100vh' }}>
          <GuestPage view={view} layout="desktop" live={live} />
        </div>
        <div className="mob-only" style={{ flexDirection: 'column', minHeight: '100vh' }}>
          <GuestPage view={view} layout="phone" live={live} />
        </div>
      </div>
    )
  }

  // ---- the RSVP screens, centred, in the page's look ----
  const field: React.CSSProperties = {
    height: 52, borderRadius: 12, border: `1.5px solid ${dark ? 'rgba(255,255,255,0.22)' : '#C9C6BE'}`,
    background: dark ? 'rgba(255,255,255,0.06)' : '#FFFFFF', color: t.ink, font: 'inherit', fontSize: 16,
    padding: '0 14px', outline: 'none',
  }
  const primary: React.CSSProperties = {
    height: 56, borderRadius: 12, border: 'none', background: t.primary, color: t.primaryInk, font: 'inherit',
    fontSize: 17, fontWeight: 700, cursor: 'pointer', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
  }
  const secondary: React.CSSProperties = {
    ...primary, background: 'transparent', color: t.ink, border: `2px solid ${dark ? 'rgba(255,255,255,0.5)' : '#0F1419'}`,
  }
  const card: React.CSSProperties = { background: t.card, border: `1px solid ${t.edge}`, borderRadius: 16, padding: '16px 18px' }
  const link = { color: dark ? '#7EA6FF' : '#1D4ED8', fontWeight: 700, fontSize: 15, textDecoration: 'none' } as const

  const summary = (partySize: number) => (
    <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ fontSize: 18, fontWeight: 800, color: t.ink, overflowWrap: 'anywhere' }}>{event.title}</span>
      {event.whenLine ? <span style={{ fontSize: 15, color: t.muted }}>{event.whenLine}</span> : null}
      {event.whereLine ? <span style={{ fontSize: 15, color: t.muted }}>{event.whereLine}</span> : null}
      <span style={{ marginTop: 6, paddingTop: 12, borderTop: `1px solid ${t.edge}`, display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 700, color: t.ink }}>
        <span>RSVP × {partySize}</span>
        <span>Free</span>
      </span>
    </div>
  )

  return (
    <div
      data-look={t.look}
      style={{
        fontFamily: FONT, letterSpacing: '-0.01em',
        minHeight: '100vh', backgroundColor: t.bg, backgroundImage: t.glow, backgroundRepeat: 'no-repeat',
        backgroundSize: '100% 820px', color: t.ink, display: 'flex', flexDirection: 'column',
      }}
    >
      <main style={{ flex: 1, width: '100%', maxWidth: 520, margin: '0 auto', boxSizing: 'border-box', padding: '28px 18px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {screen === 'details' ? (
          <>
            <button type="button" onClick={() => setScreen('page')} style={{ alignSelf: 'flex-start', border: 'none', background: 'transparent', color: t.ink, font: 'inherit', fontSize: 15, fontWeight: 600, cursor: 'pointer', padding: '6px 0' }}>
              ‹ Back to event
            </button>
            <h1 style={{ margin: 0, fontSize: 32, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em' }}>Your details</h1>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 15, fontWeight: 700 }}>
              Name
              <input type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value.slice(0, 120))} style={field} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 15, fontWeight: 700 }}>
              Email
              <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value.slice(0, 254))} style={field} />
            </label>
            <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, fontSize: 15 }}>
                <span style={{ fontWeight: 700 }}>RSVP × {qty}</span>
                {stepper}
              </span>
              <span style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 10, borderTop: `1px solid ${t.edge}`, fontSize: 15, fontWeight: 700 }}>
                <span>Total</span>
                <span>Free</span>
              </span>
            </div>
            {problem ? (
              <p role="alert" style={{ margin: 0, fontSize: 15, fontWeight: 600, color: dark ? '#FFB4A8' : '#8A2A12' }}>{problem}</p>
            ) : null}
            <button type="button" onClick={() => void confirm()} disabled={sending} style={primary}>
              {sending ? 'Confirming…' : 'Confirm RSVP'}
            </button>
          </>
        ) : null}

        {screen === 'done' && done ? (
          <>
            <div role="status" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Check />
              <h1 style={{ margin: 0, fontSize: 32, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em' }}>You&rsquo;re on the list!</h1>
              <span style={{ fontSize: 16, color: t.muted }}>{seeYouThere(done.name)}</span>
            </div>
            {summary(done.partySize)}
            <span style={{ fontSize: 15, color: t.muted }}>Confirmation sent to {done.email}</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <a href={event.calendarHref} style={primary}>Add to calendar</a>
              <a href={event.googleCalendarHref} target="_blank" rel="noopener noreferrer" style={{ ...link, textAlign: 'center' }}>Google Calendar</a>
              <button type="button" onClick={() => setScreen('page')} style={secondary}>Back to event</button>
            </div>
            {/* Only when the host allows guest changes (§12.158; T1). */}
            {done.manageUrl && event.guestChangesAllowed ? (
              <a href={done.manageUrl} style={{ ...link, alignSelf: 'center' }}>Change or cancel RSVP</a>
            ) : null}
          </>
        ) : null}

        {screen === 'already' ? (
          <>
            <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em' }}>You&rsquo;re already on the list.</h1>
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: t.muted }}>
              {event.guestChangesAllowed
                ? 'This email already has an RSVP for this event. To change or cancel it, use the link in your confirmation email.'
                : 'This email already has an RSVP for this event.'}
            </p>
            <button type="button" onClick={() => setScreen('page')} style={secondary}>Back to event</button>
          </>
        ) : null}
      </main>
      <footer style={{ padding: '20px 0 28px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, fontSize: 12, color: t.muted }}>
        Powered by <DaaliMark size={14} inverse={dark} />
      </footer>
    </div>
  )
}

function RoundButton({
  theme, label, disabled, onClick, children,
}: {
  theme: GuestPageView['theme']
  label: string
  disabled: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  const dark = theme.look === 'DARK'
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{
        width: 44, height: 44, borderRadius: 999, boxSizing: 'border-box', padding: 0,
        border: `1.5px solid ${dark ? 'rgba(255,255,255,0.28)' : '#C9C6BE'}`,
        background: dark ? 'rgba(255,255,255,0.08)' : '#FFFFFF', color: dark ? '#F5F5F7' : '#0F1419',
        fontSize: 20, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.45 : 1, font: 'inherit',
      }}
    >
      {children}
    </button>
  )
}

function Check() {
  return (
    <span aria-hidden="true" style={{ width: 56, height: 56, borderRadius: 999, background: '#DDF3E3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#0B5D2A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  )
}
