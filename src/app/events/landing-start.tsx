'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { createRequestKeyHolder } from '@/lib/events/requestKey'
import { classifyCreate } from '@/lib/events/saveOutcome'
import { COULD_NOT_START, REPLACE_CONFIRM } from '@/lib/events/startNewEvent'
import { DELETE_DRAFT } from '@/lib/events/deleteDraftOption'
import { FlyerUpload, UploadHint } from './_components/flyer-upload'
import { BLUE, CANVAS, CARD, EDGE, INK, MUTED } from './_components/chrome'
import { FlyerToPageDesktop, FlyerToPagePhone } from './_components/flyer-art'
import { TrashIcon } from './_components/icons'
import { DeleteDraftDialog } from './_components/delete-draft-dialog'
import type { PublishedEventCard } from '@/lib/events/publishedEvents'

/**
 * The Events landing page's interactive half - M1a slice B, rebuilt to the
 * approved December designs by §12.59 (landing-desktop.dc.html,
 * landing-desktop-signed-in-with-draft.dc.html, landing-phone.dc.html) and
 * §12.56 to §12.58.
 *
 * TWO WAYS IN, ONE DRAFT. "Upload your flyer" starts a FLYER draft; "Build it
 * yourself" starts a MANUAL one (§12.57) and opens the same editor, which then
 * shows its "Event details" state because there is no cover. Everything after
 * the create is identical, which is why both go through one `start()`.
 *
 * Describe your event and Copy a past event are NOT built (§12.57), so nothing
 * offers them - and the card that used to ("How do you want to start?") is gone
 * with them.
 *
 * THE REQUEST KEY IS THE RECOVERY CREDENTIAL (12.52, ruling 9). It is minted
 * here, kept in memory for the attempt, re-sent on a retry, and retired only
 * once the draft has been confirmed reachable - see `requestKey.ts` for why
 * none of that may be relaxed.
 *
 * "SUCCESS BUT NO ACCESS" IS A REAL ANSWER. A2 issues the draft cookie only if
 * the derived token actually opens the draft it returned, so a 201 can arrive
 * with no usable cookie - and a client cannot read an HttpOnly cookie to find
 * out. So a create is not believed until a read of that draft succeeds; a 404
 * means the reply was a replay this browser cannot use, and the approved
 * restart is to discard the key and create again, once.
 */

type Phase = 'idle' | 'starting' | 'confirm' | 'limit' | 'failed'

/** Which button was pressed, and therefore what the draft is made from. */
type Entry = 'FLYER' | 'MANUAL'

export function LandingStart({
  continueTo,
  confirmBeforeReplace,
  keepDraftHref,
  published = [],
}: {
  /**
   * Board 1, for signed-in organizers only (§12.58).
   *
   * THERE IS NO `signedIn` PROP, deliberately. Both things that turn on being
   * signed in are decided on the server, where the session is: this card
   * (12.58) and the header's "Sign in" link, which belongs to EventsTopBar.
   * A second copy of the answer in the browser could only disagree with the
   * first.
   */
  continueTo: { href: string; label: string; draftId: string } | null
  confirmBeforeReplace: boolean
  /** Where "Continue my draft" goes, which is this browser's anonymous draft. */
  keepDraftHref: string | null
  /** The signed-in host's published events (§12.139). Empty for everyone else. */
  published?: PublishedEventCard[]
}) {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('idle')
  const [entry, setEntry] = useState<Entry>('FLYER')
  /** "Delete this draft?" from the trash can (§12.127 item 4). */
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)

  /**
   * Delete the draft on the card, once confirmed. The server decides whether
   * this organizer may (owner only, unpublished only); on success the page is
   * read again, so the card shows the next draft or goes.
   */
  async function deleteContinued(draftId: string) {
    if (deleting) return
    setDeleting(true)
    setDeleteFailed(false)
    try {
      const res = await fetch(`/api/events/drafts/${draftId}`, { method: 'DELETE' })
      if (!res.ok) {
        setDeleteFailed(true)
        return
      }
      setConfirmDelete(false)
      router.refresh()
    } catch {
      setDeleteFailed(true)
    } finally {
      setDeleting(false)
    }
  }
  const keys = useRef(createRequestKeyHolder())
  const dialog = useRef<HTMLDivElement | null>(null)

  /**
   * THE CONFIRMATION HAS NO DISMISS CONTROL (12.53, ruling 5). The two approved
   * actions are the only buttons on it, and dismissing is Escape or a tap
   * outside the card. Either way the draft is preserved: nothing is replaced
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
  async function attempt(
    source: Entry,
  ): Promise<{ kind: 'open'; draftId: string } | { kind: 'stop' } | { kind: 'restart' }> {
    const res = await fetch('/api/events/drafts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': keys.current.current() },
      body: JSON.stringify({ source }),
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

    // CONFIRM ACCESS BEFORE BELIEVING IT (12.52, ruling 9).
    const check = await fetch(`/api/events/drafts/${outcome.draftId}`, { method: 'GET' })
    if (check.ok) return { kind: 'open', draftId: outcome.draftId }

    keys.current.retire()
    return { kind: 'restart' }
  }

  async function start(source: Entry) {
    setPhase('starting')
    try {
      const first = await attempt(source)
      if (first.kind === 'open') {
        keys.current.retire()
        router.push(`/events/drafts/${first.draftId}`)
        return
      }
      if (first.kind === 'stop') return

      // ONE re-attempt, with a new key. Not a loop: a second unreachable reply
      // is a state the organizer should be told about, not something to keep
      // grinding against.
      const second = await attempt(source)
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

  /**
   * Create a FLYER draft and hand its id back, WITHOUT navigating - slice D1.
   *
   * It reuses `attempt` unchanged, so draft creation keeps its idempotency key,
   * its access confirmation (12.52 ruling 9) and its one re-attempt. The only
   * difference from `start` is that the caller routes afterwards, because the
   * upload has to finish first: landing on the editor before the flyer is
   * attached would show the organizer an empty draft and then change it under
   * them.
   */
  async function startFlyerDraftForUpload(): Promise<string | null> {
    setPhase('starting')
    try {
      const first = await attempt('FLYER')
      if (first.kind === 'open') {
        keys.current.retire()
        return first.draftId
      }
      if (first.kind === 'stop') return null

      const second = await attempt('FLYER')
      if (second.kind === 'open') {
        keys.current.retire()
        return second.draftId
      }
      setPhase('failed')
      return null
    } catch {
      setPhase('failed')
      return null
    }
  }

  /**
   * Where a finished upload lands - slice D1.
   *
   * THE OUTCOME TRAVELS IN THE ADDRESS because the upload route already knows
   * it, and the editor reads it once and clears it. The alternative - having
   * the editor ask the server again - would mean a second request whose answer
   * could differ from the one that produced this redirect.
   *
   * A FIRST upload never carries a pending plan: the draft was empty, so there
   * is nothing to lose and nothing to confirm (12.72). Only "Scan different
   * flyer" does, and that happens inside the editor.
   */
  function editorHrefFor(result: {
    draftId: string
    unreadable: boolean
    refusal?: { kind: string } | null
  }): string {
    if (result.unreadable) return `/events/unreadable/${result.draftId}`
    const base = `/events/drafts/${result.draftId}`
    if (result.refusal?.kind === 'DAILY_SCANS' || result.refusal?.kind === 'SPEND_CEILING') {
      return `${base}?notice=${result.refusal.kind}`
    }
    return base
  }

  /** Both entry points go through here, so the protection cannot be skipped. */
  function begin(source: Entry) {
    setEntry(source)
    if (confirmBeforeReplace) {
      setPhase('confirm')
      return
    }
    void start(source)
  }

  const busy = phase === 'starting'

  return (
    <>
      <section
        className="lp-hero"
        style={{ maxWidth: CANVAS, width: '100%', boxSizing: 'border-box', margin: '0 auto' }}
      >
        <div className="lp-text" style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'clamp(18px, 2vw, 28px)' }}>
          <span style={{ fontSize: 'clamp(12px, 1vw, 14px)', fontWeight: 700, letterSpacing: '0.1em', color: MUTED }}>
            FROM FLYER TO LIVE LINK
          </span>
          <h1 style={{ margin: 0, fontSize: 'clamp(38px, 4vw, 58px)', lineHeight: 1.04, fontWeight: 800, letterSpacing: '-0.03em', textWrap: 'balance' }}>
            Turn your flyer into an event page.
          </h1>
          <p style={{ margin: 0, maxWidth: 540, fontSize: 'clamp(17px, 1.5vw, 21px)', lineHeight: 1.5, color: MUTED }}>
            Upload your flyer. Daali fills in the details. Review your page and publish when you&rsquo;re ready.
          </p>
        </div>

        <div className="lp-illus" style={{ minWidth: 0 }}>
          <FlyerToPageDesktop />
          <FlyerToPagePhone />
        </div>

        <div className="lp-cta" style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* BOARD 2, in place of the CTA: the creation limit. */}
          {phase === 'limit' ? (
            <div
              role="status"
              style={{
                maxWidth: 528, background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16,
                padding: 22, display: 'flex', flexDirection: 'column', gap: 10,
              }}
            >
              <span style={{ fontSize: 'clamp(17px, 1.4vw, 20px)', fontWeight: 800 }}>
                You can&rsquo;t start another event right now.
              </span>
              <span style={{ fontSize: 'clamp(15px, 1.2vw, 17px)', lineHeight: 1.5, color: MUTED }}>
                Too many new events have been started from this network today. Sign in to start another, or try again tomorrow.
              </span>
              <Link
                href="/sign-in?next=%2Fevents"
                style={{
                  height: 60, borderRadius: 999, background: BLUE, color: '#FFFFFF', fontSize: 17,
                  fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  textDecoration: 'none', marginTop: 4,
                }}
              >
                Sign in
              </Link>
            </div>
          ) : (
            <div style={{ maxWidth: 528, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              {/* SLICE D1: the button opens the browser's own file picker, and
                  the draft is created only once a file has been chosen - so a
                  visitor who opens the picker and cancels has not started a
                  draft, and has not spent one of their three readings. The
                  replacement confirmation in `confirmBeforeReplace` still runs
                  first, through `begin`, because that protection must not be
                  skippable (12.52 ruling 5). */}
              <FlyerUpload
                createDraft={startFlyerDraftForUpload}
                onAttached={(result) => router.push(editorHrefFor(result))}
              >
                {(openPicker, uploading) => (
                  <button
                    type="button"
                    onClick={() => (confirmBeforeReplace ? begin('FLYER') : openPicker())}
                    disabled={busy || uploading}
                    style={{
                      width: '100%', height: 'clamp(52px, 4.7vw, 68px)', borderRadius: 999, border: 'none',
                      background: BLUE, color: '#FFFFFF', font: 'inherit',
                      fontSize: 'clamp(16px, 1.3vw, 19px)', fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    {/* THE BUTTON KEEPS ITS LABEL (12.83). The approved
                        uploading screen takes over the whole page, so there
                        is nothing behind it to relabel - and "Starting…" was
                        describing a wait the organizer can no longer see. */}
                    {'Upload your flyer'}
                  </button>
                )}
              </FlyerUpload>
              <UploadHint />
              {/* §12.57. The same editor, opened blank. */}
              <button
                type="button"
                onClick={() => begin('MANUAL')}
                disabled={busy}
                style={{
                  minHeight: 44, border: 'none', background: 'transparent', padding: '0 8px',
                  font: 'inherit', fontSize: 'clamp(15px, 1.2vw, 17px)', fontWeight: 700,
                  color: BLUE, cursor: 'pointer',
                }}
              >
                {busy && entry === 'MANUAL' ? 'Starting…' : 'Build it yourself →'}
              </button>
            </div>
          )}

          {/* BOARD 1. Signed-in organizers only (§12.58). */}
          {continueTo ? (
            /* THE TRASH CAN ABOVE THE ARROW (§12.127 item 4). The card is
               still one link to the draft; the trash can is a button beside
               it, not inside it, and asks before anything is deleted. */
            <div
              style={{
                maxWidth: 484, background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16,
                padding: '12px 14px 12px 22px', display: 'flex', alignItems: 'center', gap: 12, color: INK,
              }}
            >
              <Link
                href={continueTo.href}
                style={{
                  flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4, padding: '6px 0',
                  textDecoration: 'none', color: INK,
                }}
              >
                <span style={{ fontSize: 17, fontWeight: 800 }}>Continue your draft</span>
                <span style={{ fontSize: 15, color: MUTED }}>{continueTo.label}</span>
              </Link>
              <span style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                <button
                  type="button"
                  aria-label={DELETE_DRAFT.TRASH_LABEL}
                  onClick={() => {
                    setDeleteFailed(false)
                    setConfirmDelete(true)
                  }}
                  style={{
                    width: 44, height: 40, border: 'none', borderRadius: 10, background: 'transparent',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                  }}
                >
                  <TrashIcon size={19} color={MUTED} />
                </button>
                <Link
                  href={continueTo.href}
                  aria-hidden="true"
                  tabIndex={-1}
                  style={{ width: 44, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 12h15M13 6l6 6-6 6" />
                  </svg>
                </Link>
              </span>
            </div>
          ) : null}
          {/* YOUR PUBLISHED EVENTS (§12.139): the style of "Continue your
              draft" - flyer, name, date - each one link to the event's own
              page, where "View guest list" is. Signed-in hosts only. */}
          {published.length ? (
            <section aria-labelledby="your-events" style={{ maxWidth: 484, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h2 id="your-events" style={{ margin: '6px 0 0', fontSize: 15, fontWeight: 800, color: MUTED }}>
                Your published events
              </h2>
              {published.map((ev) => (
                <Link
                  key={ev.eventId}
                  href={ev.href}
                  style={{
                    background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16,
                    padding: '12px 14px 12px 12px', display: 'flex', alignItems: 'center', gap: 14,
                    color: INK, textDecoration: 'none',
                  }}
                >
                  {ev.flyerUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ev.flyerUrl}
                      alt=""
                      style={{ flex: 'none', width: 52, height: 64, objectFit: 'cover', borderRadius: 8, border: `1px solid ${EDGE}` }}
                    />
                  ) : (
                    <span aria-hidden="true" style={{ flex: 'none', width: 52, height: 64, borderRadius: 8, background: EDGE }} />
                  )}
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={{ fontSize: 17, fontWeight: 800, overflowWrap: 'anywhere' }}>{ev.name}</span>
                    {ev.dateLine ? <span style={{ fontSize: 15, color: MUTED }}>{ev.dateLine}</span> : null}
                  </span>
                  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', margin: '0 11px' }}>
                    <path d="M4 12h15M13 6l6 6-6 6" />
                  </svg>
                </Link>
              ))}
            </section>
          ) : null}
          {confirmDelete && continueTo ? (
            <DeleteDraftDialog
              busy={deleting}
              failed={deleteFailed}
              onConfirm={() => void deleteContinued(continueTo.draftId)}
              onCancel={() => {
                setConfirmDelete(false)
                setDeleteFailed(false)
              }}
            />
          ) : null}

          {phase === 'failed' ? (
            <span role="alert" style={{ fontSize: 'clamp(15px, 1.2vw, 17px)', color: INK }}>
              {COULD_NOT_START}
            </span>
          ) : null}
        </div>
      </section>

      {/* HOW IT WORKS (§12.59). Three steps, numbered. */}
      <section style={{ background: CARD, borderTop: `1px solid ${EDGE}` }}>
        <div
          className="lp-how"
          style={{
            maxWidth: CANVAS, boxSizing: 'border-box', margin: '0 auto',
            display: 'flex', flexDirection: 'column', gap: 'clamp(22px, 3.9vw, 56px)',
          }}
        >
          <h2 style={{ margin: 0, fontSize: 'clamp(28px, 3.35vw, 48px)', lineHeight: 1.05, fontWeight: 800, letterSpacing: '-0.03em' }}>
            How it works
          </h2>
          <div className="lp-steps">
            <HowStep n={1} title="Upload your flyer" body="Daali reads the details and builds your draft page in seconds." />
            <HowStep n={2} title="Review and edit" body="Make any tweaks and approve the details." />
            <HowStep n={3} title="Publish and Share" body="Share your new link anywhere." />
          </div>
        </div>
      </section>

      {/* 12.52 ruling 5. The wording is fixed in startNewEvent.ts. */}
      {phase === 'confirm' ? (
        <div
          role="dialog"
          aria-label={REPLACE_CONFIRM.title}
          aria-modal="true"
          // A tap outside the card dismisses and keeps the draft (12.53, r5).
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
              {/* Unchanged by §12.58: the dialog's "Continue my draft" is how an
                  anonymous organizer keeps the draft they already have, and it
                  is the only place the landing page offers it to them. */}
              {keepDraftHref ? (
                <Link
                  href={keepDraftHref}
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
                onClick={() => void start(entry)}
                style={{
                  height: 48, borderRadius: 12, border: 'none', background: BLUE, color: '#FFFFFF',
                  font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer',
                }}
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

function HowStep({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <div className="lp-step">
      <span
        aria-hidden="true"
        style={{
          flex: 'none', width: 'clamp(36px, 3vw, 44px)', height: 'clamp(36px, 3vw, 44px)',
          borderRadius: 999, border: `1.5px solid ${INK}`, display: 'flex', alignItems: 'center',
          justifyContent: 'center', fontSize: 'clamp(15px, 1.2vw, 17px)', fontWeight: 800,
        }}
      >
        {n}
      </span>
      <span className="lp-step-text">
        <span className="lp-step-title" style={{ fontSize: 'clamp(18px, 1.7vw, 24px)', fontWeight: 800, letterSpacing: '-0.02em' }}>
          {title}
        </span>
        <span style={{ fontSize: 'clamp(15px, 1.2vw, 17px)', lineHeight: 1.5, color: MUTED }}>{body}</span>
      </span>
    </div>
  )
}
