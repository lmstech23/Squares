'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { createRequestKeyHolder } from '@/lib/events/requestKey'
import { classifyCreate } from '@/lib/events/saveOutcome'
import { COULD_NOT_START, REPLACE_CONFIRM } from '@/lib/events/startNewEvent'
import { BLUE, CARD, EDGE, INK, MUTED, SURFACE } from './_components/chrome'

/**
 * The landing page's one entry path, and the two states around it -
 * M1a slice B (review sheet Boards 1 and 2; addendum 12.52 rulings 4, 5 and 9).
 *
 * WHAT THE CTA DOES IN SLICE B. It creates an empty FLYER draft and opens the
 * editor. The file picker, the upload and the reading are slice D's (12.52,
 * ruling 4: "The upload CTA may create an empty FLYER draft for internal
 * Slice B testing"), so between B and D the button starts an event without
 * taking a file. Nothing is deployed before the guest experience is complete
 * (12.51, ruling 5), so that state is never customer-facing.
 *
 * THE REQUEST KEY IS THE RECOVERY CREDENTIAL (ruling 9). It is minted here,
 * kept in memory for the attempt, re-sent on a retry, and retired only once the
 * draft has been confirmed reachable - see `requestKey.ts` for why none of that
 * may be relaxed.
 *
 * "SUCCESS BUT NO ACCESS" IS A REAL ANSWER. A2 issues the draft cookie only if
 * the derived token actually opens the draft it returned, so a 201 can arrive
 * with no usable cookie - and a client cannot read an HttpOnly cookie to find
 * out. So a create is not believed until a read of that draft succeeds; a 404
 * means the reply was a replay this browser cannot use, and the approved
 * restart is to discard the key and create again, once.
 */

const btn = {
  height: 52, borderRadius: 999, border: 'none', background: BLUE, color: '#FFFFFF',
  font: 'inherit', fontSize: 16, fontWeight: 700, width: '100%', cursor: 'pointer',
} as const

type Phase = 'idle' | 'starting' | 'confirm' | 'limit' | 'failed'

export function LandingStart({
  signedIn,
  continueTo,
  confirmBeforeReplace,
}: {
  signedIn: boolean
  continueTo: { href: string; label: string } | null
  confirmBeforeReplace: boolean
}) {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('idle')
  const keys = useRef(createRequestKeyHolder())
  const dialog = useRef<HTMLDivElement | null>(null)

  /**
   * THE CONFIRMATION HAS NO DISMISS CONTROL (12.53, ruling 5). "Never mind" was
   * removed, so the two approved actions are the only buttons on it - and
   * dismissing is Escape or a tap outside the card, which is what the mockup's
   * other dialogs do. Either way the draft is preserved: nothing is replaced
   * until "Start new event".
   *
   * FOCUS STAYS INSIDE WHILE IT IS OPEN. Without the trap, tabbing walks into
   * the page behind a modal that covers it - and the first thing back there is
   * the CTA that opened the dialog.
   */
  useEffect(() => {
    if (phase !== 'confirm') return
    const card = dialog.current
    const focusable = () =>
      Array.from(card?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? [])

    focusable()[0]?.focus()

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setPhase('idle')
        return
      }
      if (e.key !== 'Tab') return
      const items = focusable()
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      const inside = card?.contains(document.activeElement)
      if (e.shiftKey && (!inside || document.activeElement === first)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [phase])

  /**
   * One create attempt.
   *
   *   'open'    the draft exists AND this browser can open it
   *   'stop'    a refusal the organizer has been told about (limit, failure)
   *   'restart' the reply was a replay this browser cannot use: the key has
   *             been discarded and creating again is the approved recovery
   */
  async function attempt(): Promise<
    { kind: 'open'; draftId: string } | { kind: 'stop' } | { kind: 'restart' }
  > {
    const res = await fetch('/api/events/drafts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': keys.current.current() },
      body: '{}',
    })
    const body = await res.json().catch(() => null)
    const outcome = classifyCreate(res.status, body)

    if (outcome.kind === 'LIMIT') {
      setPhase('limit')
      return { kind: 'stop' }
    }
    if (outcome.kind !== 'CREATED') {
      setPhase('failed')
      return { kind: 'stop' }
    }

    // CONFIRM ACCESS BEFORE BELIEVING IT (ruling 9).
    const check = await fetch(`/api/events/drafts/${outcome.draftId}`, { method: 'GET' })
    if (check.ok) return { kind: 'open', draftId: outcome.draftId }

    keys.current.retire()
    return { kind: 'restart' }
  }

  async function start() {
    setPhase('starting')
    try {
      const first = await attempt()
      if (first.kind === 'open') {
        keys.current.retire()
        router.push(`/events/drafts/${first.draftId}`)
        return
      }
      if (first.kind === 'stop') return

      // ONE re-attempt, with a new key. Not a loop: a second unreachable reply
      // is a state the organizer should be told about, not something to keep
      // grinding against.
      const second = await attempt()
      if (second.kind === 'open') {
        keys.current.retire()
        router.push(`/events/drafts/${second.draftId}`)
        return
      }
      if (second.kind === 'restart') setPhase('failed')
    } catch {
      setPhase('failed')
    }
  }

  function onUpload() {
    if (confirmBeforeReplace) {
      setPhase('confirm')
      return
    }
    void start()
  }

  return (
    <>
      <section style={{ padding: '20px 20px 36px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: MUTED }}>
          FROM FLYER TO LIVE LINK
        </span>
        <h1 style={{ margin: 0, fontSize: 40, lineHeight: 1.05, fontWeight: 800, letterSpacing: '-0.03em' }}>
          Turn your flyer into an event page.
        </h1>
        <p style={{ margin: 0, fontSize: 17, lineHeight: 1.5, color: MUTED }}>
          Upload your flyer. Daali fills in the details. Review your page and publish when you&rsquo;re ready.
        </p>

        <FlyerToPage />

        {/* BOARD 1. "Continue your draft", with the name under it. */}
        {continueTo ? (
          <Link
            href={continueTo.href}
            style={{
              background: CARD, border: `1px solid ${EDGE}`, borderRadius: 14, padding: 16,
              display: 'flex', flexDirection: 'column', gap: 4, textDecoration: 'none', color: INK,
              minHeight: 44,
            }}
          >
            <span style={{ fontSize: 16, fontWeight: 800 }}>Continue your draft</span>
            <span style={{ fontSize: 14, color: MUTED }}>{continueTo.label}</span>
          </Link>
        ) : null}

        {/* BOARD 2, in place of the upload button. */}
        {phase === 'limit' ? (
          <div
            role="status"
            style={{
              background: CARD, border: `1px solid ${EDGE}`, borderRadius: 14, padding: 18,
              display: 'flex', flexDirection: 'column', gap: 10,
            }}
          >
            <span style={{ fontSize: 17, fontWeight: 800 }}>You can&rsquo;t start another event right now.</span>
            <span style={{ fontSize: 15, lineHeight: 1.5, color: MUTED }}>
              Too many new events have been started from this network today. Sign in to start another, or try again tomorrow.
            </span>
            <Link
              href="/sign-in?next=%2Fevents"
              style={{
                ...btn, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                textDecoration: 'none', marginTop: 4,
              }}
            >
              Sign in
            </Link>
          </div>
        ) : (
          <>
            <button type="button" onClick={onUpload} disabled={phase === 'starting'} style={btn}>
              {phase === 'starting' ? 'Starting…' : 'Upload your flyer'}
            </button>
            <span style={{ alignSelf: 'center', marginTop: -8, fontSize: 14, color: MUTED }}>
              JPG or PNG · up to 10 MB
            </span>
          </>
        )}

        {phase === 'failed' ? (
          <span role="alert" style={{ fontSize: 15, color: INK }}>
            {COULD_NOT_START}
          </span>
        ) : null}
      </section>

      {/* "How do you want to start?" - one card in M1a (§8, 12.52 ruling 4). */}
      <section style={{ background: CARD, padding: '36px 20px 44px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <h2 style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>
          How do you want to start?
        </h2>
        <button
          type="button"
          onClick={onUpload}
          disabled={phase === 'starting' || phase === 'limit'}
          style={{
            textAlign: 'left', background: SURFACE, border: `1px solid ${EDGE}`, borderRadius: 14,
            padding: 22, font: 'inherit', color: INK, display: 'flex', flexDirection: 'column', gap: 10,
            cursor: 'pointer',
          }}
        >
          <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" />
          </svg>
          <span style={{ fontSize: 20, fontWeight: 700 }}>Upload a flyer</span>
          <span style={{ fontSize: 15, lineHeight: 1.5, color: MUTED }}>
            Daali reads the event details and creates a draft event.
          </span>
          <span style={{ fontSize: 13, fontWeight: 600, color: MUTED }}>JPG or PNG · up to 10 MB</span>
        </button>
      </section>

      {/* 12.52 ruling 5. The wording is fixed in startNewEvent.ts. */}
      {phase === 'confirm' ? (
        <div
          role="dialog"
          aria-label={REPLACE_CONFIRM.title}
          aria-modal="true"
          // A tap outside the card dismisses and keeps the draft (ruling 5).
          // `currentTarget` only: a click that started on the card is not one.
          onClick={(e) => {
            if (e.target === e.currentTarget) setPhase('idle')
          }}
          style={{
            position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(15, 20, 25, 0.6)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, overflowY: 'auto',
          }}
        >
          <div
            ref={dialog}
            style={{
              background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: 22,
              width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 12,
            }}
          >
            <h2 style={{ margin: 0, fontSize: 24, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.02em' }}>
              {REPLACE_CONFIRM.title}
            </h2>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: MUTED }}>{REPLACE_CONFIRM.body}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
              {continueTo ? (
                <Link
                  href={continueTo.href}
                  style={{
                    height: 48, borderRadius: 12, border: `2px solid ${INK}`, background: CARD, color: INK,
                    fontSize: 15, fontWeight: 700, display: 'inline-flex', alignItems: 'center',
                    justifyContent: 'center', textDecoration: 'none',
                  }}
                >
                  {REPLACE_CONFIRM.keep}
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => void start()}
                style={{ ...btn, height: 48, borderRadius: 12 }}
              >
                {REPLACE_CONFIRM.replace}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

/**
 * The approved hero illustration: a flyer, an arrow, the event page it becomes
 * (12.53, ruling 2 - restore).
 *
 * It is the one thing on the landing page that explains the product without a
 * sentence, and it was dropped from the first implementation.
 *
 * NO PHOTOGRAPH. The mockup fills both panels with a sample flyer image served
 * from its own blob store, which is not an asset this repository has and not
 * one this slice is authorized to add. The flyer panel therefore uses the
 * mockup's OWN flyer placeholder - the same warm gradient and image mark it
 * shows wherever a flyer has not been read yet - so the layout, typography,
 * colors and spacing are the approved ones and nothing new was designed. The
 * real cover lands with the upload slice, which is where flyers come from.
 *
 * ONE LABEL FOR ASSISTIVE TECHNOLOGY. The panels read as a picture, not as an
 * event: a screen reader announcing "Sat, Dec 12 · 2 PM" from a decorative
 * sample would be announcing an event that does not exist.
 */
function FlyerToPage() {
  return (
    <div
      role="img"
      aria-label="A flyer becomes a Daali event page with the date, the place, and buttons to RSVP or reserve a section."
      style={{
        marginTop: 8, background: CARD, border: `1px solid ${EDGE}`, borderRadius: 14, padding: 16,
        display: 'flex', alignItems: 'center', gap: 12,
      }}
    >
      <div aria-hidden="true" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div
          style={{
            aspectRatio: '4 / 5', borderRadius: 8,
            background: 'linear-gradient(160deg, #FCE8CF, #F5C39A 55%, #EBA57A)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#13202C" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M3 16l5-5 4 4 3-3 6 6" />
            <circle cx="8.5" cy="9" r="1.4" />
          </svg>
        </div>
        <span style={{ fontSize: 12, fontWeight: 600, color: MUTED, textAlign: 'center' }}>Your flyer</span>
      </div>

      <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}>
        <path d="M4 12h15M13 6l6 6-6 6" />
      </svg>

      <div
        aria-hidden="true"
        style={{
          flex: 1, minWidth: 0, border: `2px solid ${INK}`, borderRadius: 16, padding: 8,
          background: CARD, display: 'flex', flexDirection: 'column', gap: 6,
        }}
      >
        <div
          style={{
            height: 72, borderRadius: 8,
            background: 'linear-gradient(160deg, #FCE8CF, #F5C39A 55%, #EBA57A)',
          }}
        />
        <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.2 }}>Skyline All-White Day Party</span>
        <span style={{ fontSize: 11, color: MUTED }}>Sat, Dec 12 · 2 PM</span>
        <span style={{ fontSize: 11, color: MUTED }}>Atlanta, GA</span>
        <span
          style={{
            alignSelf: 'flex-start', fontSize: 11, fontWeight: 700, background: BLUE, color: '#FFFFFF',
            padding: '4px 8px', borderRadius: 999,
          }}
        >
          RSVP
        </span>
        <span
          style={{
            alignSelf: 'flex-start', fontSize: 11, fontWeight: 700, background: CARD, color: INK,
            border: `1.5px solid ${INK}`, padding: '3px 8px', borderRadius: 999,
          }}
        >
          Reserve a section
        </span>
      </div>
    </div>
  )
}
