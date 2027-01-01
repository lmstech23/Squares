'use client'

import { useEffect, useRef, useState } from 'react'
import { BLUE, CARD, DaaliMark, INK, MUTED, PAGE } from './chrome'
import { UPLOAD_MESSAGES } from '@/domain/flyer/messages'
import { readingHighlights, type ReadingHighlight } from '@/lib/events/flyerSummary'
import { deviceZone } from '@/domain/timezoneChoices'
import {
  afterReading,
  overlayShown,
  READING_HEADING,
  READING_LINES,
  READING_SUPPORT,
  readingLinesShown,
  type Phase,
} from '@/lib/events/uploadPhases'

/**
 * Choosing a flyer and sending it - M1a slice D1.
 *
 * THE FILE PICKER IS THE BROWSER'S OWN. `accept` is set to the three types
 * Daali takes plus `.jfif`, which only FILTERS what the picker offers - it is
 * not a check. The check is the server reading the file's own bytes, and the
 * same answers are mirrored here only so an obviously wrong file is refused
 * without a round trip. THE SERVER IS AUTHORITATIVE; this is a courtesy.
 *
 * THE UPLOAD-IN-PROGRESS SCREEN IS TWO LINES, approved in 12.73/12.74:
 * "Uploading your flyer…" then "Reading the flyer…". They are separate because
 * they are different waits - a slow network and a slow reading - and a single
 * spinner would tell the organizer nothing about which.
 *
 * EVERY REFUSAL USES ITS OWN APPROVED SENTENCE (12.78), from
 * `UPLOAD_MESSAGES`. None of them is written here.
 */

// The phases and the H-019 hand-over live in a plain module so they can be
// proved without a browser.

export type FlyerUploadProps = {
  /** Created just before the upload, by the caller that owns draft creation. */
  createDraft: () => Promise<string | null>
  /**
   * The attach result, WHOLE. The landing page needs only the id and whether
   * the flyer was unreadable; the editor needs the new cover address, the
   * refusal and the held plan too - so this passes everything the route
   * returned rather than a narrowed pair that the next caller would have to
   * widen again.
   */
  onAttached: (result: {
    draftId: string
    unreadable: boolean
    coverImageUrl?: string
    refusal?: { kind: 'DAILY_SCANS' | 'SPEND_CEILING' } | null
    pending?: import('./flyer-notice').PendingReplacement | null
  }) => void
  /** True when this replaces a flyer already on the draft (12.72). */
  replacing?: boolean
  /**
   * A PUBLISHED event (§12.264): the new flyer replaces the PICTURE ONLY. It
   * goes to /api/events/<id>/flyer: nothing is read, no AI call is made, and
   * no "Overwrite existing details?" follows.
   */
  liveEventId?: string
  draftId?: string
  children: (open: () => void, busy: boolean) => React.ReactNode
}


/** The picker's filter. NOT a check - the bytes decide, on the server. */
export const ACCEPT = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp,.jfif'

/** The same three signatures the server checks, for an instant refusal only. */
async function looksAcceptable(file: File): Promise<string | null> {
  if (file.size > 10 * 1024 * 1024) return UPLOAD_MESSAGES.TOO_LARGE
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  const is = (sig: number[], at = 0) => sig.every((b, i) => head[at + i] === b)
  const text = (at: number, n: number) =>
    String.fromCharCode(...Array.from(head.slice(at, at + n)))
  const jpeg = is([0xff, 0xd8, 0xff])
  const png = is([0x89, 0x50, 0x4e, 0x47])
  const webp = text(0, 4) === 'RIFF' && text(8, 4) === 'WEBP'
  if (!jpeg && !png && !webp) return UPLOAD_MESSAGES.WRONG_TYPE
  return null
}

export function FlyerUpload({
  createDraft,
  onAttached,
  replacing = false,
  draftId,
  liveEventId,
  children,
}: FlyerUploadProps) {
  const input = useRef<HTMLInputElement | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [message, setMessage] = useState<string | null>(null)
  /**
   * THE FLYER THE ORGANIZER JUST CHOSE, as an object URL - the approved
   * uploading screen shows it (12.74, 12.83). It is the local file, not a
   * fetch: the flyer has not been stored yet, so there is nothing to fetch.
   */
  const [preview, setPreview] = useState<string | null>(null)
  /**
   * WHAT THE READING RETURNED, for the approved "Reading the flyer…" screen
   * (12.59, required by 12.84). Empty until the response arrives: with one
   * request every detail becomes known at once, so the ticked list fills in
   * one go and is then held briefly before the editor opens.
   */
  const [highlights, setHighlights] = useState<ReadingHighlight[]>([])
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  async function send(file: File) {
    setMessage(null)

    const quick = await looksAcceptable(file)
    if (quick) {
      setMessage(quick)
      setPhase('refused')
      return
    }

    setPreview(URL.createObjectURL(file))
    setPhase('uploading')
    if (liveEventId) {
      try {
        const form = new FormData()
        form.set('file', file)
        const res = await fetch(`/api/events/${liveEventId}/flyer`, { method: 'POST', body: form })
        const body = await res.json().catch(() => null)
        if (!res.ok) {
          setMessage(typeof body?.message === 'string' ? body.message : UPLOAD_MESSAGES.UNREADABLE)
          setPhase('refused')
          return
        }
        setPhase('idle')
        onAttached({ draftId: draftId ?? '', unreadable: false, coverImageUrl: body?.coverImageUrl, pending: null, refusal: null })
      } catch {
        setMessage(UPLOAD_MESSAGES.UNREADABLE)
        setPhase('refused')
      }
      return
    }
    try {
      const id = draftId ?? (await createDraft())
      if (!id) {
        setMessage(UPLOAD_MESSAGES.UNREADABLE)
        setPhase('refused')
        return
      }

      const form = new FormData()
      form.set('draftId', id)
      form.set('file', file)
      if (replacing) form.set('replacing', 'true')
      // The organizer's device zone (§12.3): the fallback the server uses when
      // the flyer's own location gives no zone (§12.106).
      const zone = deviceZone()
      if (zone) form.set('deviceZone', zone)

      setPhase('reading')
      const res = await fetch('/api/events/flyers', { method: 'POST', body: form })
      const body = await res.json().catch(() => null)

      if (!res.ok) {
        // The server's message is one of the approved five. It is shown as
        // sent rather than re-derived here, so the two cannot drift.
        setMessage(
          typeof body?.message === 'string' ? body.message : UPLOAD_MESSAGES.UNREADABLE,
        )
        setPhase('refused')
        return
      }

      // WHAT THE READING RETURNED, wherever it is carried. A first upload
      // applies its values immediately (`applied`); "Upload new flyer"
      // HOLDS them for "Overwrite existing details?" (`pending.values`) and
      // applies nothing yet.
      // The screen states what was read either way - a rescan that showed no
      // details would be claiming the reading found nothing when it had just
      // found everything.
      // `applied` is always PRESENT and is EMPTY for a replacement, so `??`
      // would never fall through to the held plan - the emptiness has to be
      // tested, not the nullishness.
      const applied = body?.applied ?? {}
      const source = Object.keys(applied).length > 0 ? applied : (body?.pending?.values ?? {})
      const found = readingHighlights(source)
      const outcome = { ...(body ?? {}), draftId: id, unreadable: Boolean(body?.unreadable) }

      // A NEW FLYER THAT COULD NOT BE READ (§12.108 item 5). The draft and its
      // cover were left as they were; the organizer stays in the editor and
      // is told, in the approved sentence, rather than being sent to the
      // unreadable page about a flyer that is not on the draft.
      if (replacing && outcome.unreadable) {
        setMessage(UPLOAD_MESSAGES.UNREADABLE)
        setPhase('refused')
        return
      }

      // NOTHING TO SHOW, NOTHING TO HOLD - or the details, briefly. The board
      // exists so the organizer sees what was pulled out before the form
      // opens; a screen that flashed past would be the same as not having it.
      setHighlights(found)
      afterReading({
        found: found.length,
        stays: replacing,
        deliver: () => onAttached(outcome),
        setPhase,
        schedule: (fn, ms) => window.setTimeout(fn, ms),
      })
    } catch {
      setMessage(UPLOAD_MESSAGES.UNREADABLE)
      setPhase('refused')
    }
  }

  const busy = overlayShown(phase)

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          // Reset, so choosing the same file twice fires again - which is
          // exactly what someone retrying after a refusal does.
          e.target.value = ''
          if (file) void send(file)
        }}
      />

      {children(() => input.current?.click(), busy)}

      {/* THE APPROVED FULL SCREEN (12.74, corrected by 12.83). Not a chip
          under the button: the whole page becomes the wait, with the flyer
          the organizer just chose beside it. Rendered here, fixed over
          everything, so the caller does not have to make room for it. */}
      {busy && <UploadingScreen phase={phase} preview={preview} highlights={highlights} />}

      {phase === 'refused' && message && (
        <p
          role="alert"
          style={{
            marginTop: 12, fontSize: 15, color: INK, background: '#FDF3F2',
            border: '1px solid #E8C4BE', borderRadius: 12, padding: '12px 14px',
          }}
        >
          {message}
        </p>
      )}
    </>
  )
}

/**
 * "Uploading your flyer…" - the approved full screen.
 *
 * THE FLYER ON THE LEFT, THE WORDS ON THE RIGHT at 1440; stacked at 390, flyer
 * first. One headline, one sub-line, one slim progress bar, and the wordmark
 * at the foot - the board has no header, no navigation and nothing else.
 *
 * THE BAR IS INDETERMINATE AND HONEST ABOUT IT. Daali cannot know how far
 * along a reading is, so the fill advances on a fixed curve that slows as it
 * goes and never reaches the end. A bar that claimed 90% and then waited would
 * be a worse lie than a bar that simply moves.
 */
function UploadingScreen({
  phase,
  preview,
  highlights,
}: {
  phase: Phase
  preview: string | null
  highlights: ReadingHighlight[]
}) {
  const [progress, setProgress] = useState(8)
  useEffect(() => {
    const id = setInterval(() => {
      // Asymptotic: each tick closes a fraction of what is left, so it slows
      // down and stops short rather than completing on a guess.
      setProgress((p) => p + Math.max(0.4, (92 - p) * 0.06))
    }, 180)
    return () => clearInterval(id)
  }, [])

  const reading = phase !== 'uploading'

  // THE LINES WHILE READING (§12.136): counted from when reading began, one
  // joining the last every few seconds. Time passing is all this measures.
  const [readingFor, setReadingFor] = useState(0)
  useEffect(() => {
    if (phase !== 'reading') return
    const started = Date.now()
    setReadingFor(0)
    const id = setInterval(() => setReadingFor(Date.now() - started), 250)
    return () => clearInterval(id)
  }, [phase])
  const linesShown = readingLinesShown(readingFor)

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed', inset: 0, zIndex: 50, background: PAGE,
        display: 'flex', flexDirection: 'column',
        padding: 'clamp(20px, 5vw, 64px)', overflow: 'auto',
      }}
    >
      <div
        className="uploading-row"
        style={{
          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
          gap: 'clamp(28px, 7vw, 110px)', width: '100%', maxWidth: 1180,
          margin: '0 auto', flexWrap: 'wrap',
        }}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- an object URL
          // for a file that is still being uploaded; there is nothing for an
          // image loader to fetch.
          <img
            src={preview}
            alt=""
            style={{
              display: 'block', width: 'clamp(240px, 32vw, 390px)', height: 'auto',
              maxHeight: '62vh', objectFit: 'contain', borderRadius: 18,
              boxShadow: '0 22px 55px rgba(15,20,25,0.16)', background: CARD,
              transform: 'rotate(-1.2deg)',
            }}
          />
        ) : null}

        <div style={{ flex: '1 1 320px', minWidth: 260, maxWidth: 560 }}>
          <h1
            style={{
              margin: '0 0 12px', fontSize: 'clamp(34px, 4.4vw, 58px)', lineHeight: 1.04,
              fontWeight: 800, letterSpacing: '-0.03em', color: INK,
            }}
          >
            {reading ? READING_HEADING : 'Uploading your flyer…'}
          </h1>
          <p style={{ margin: '0 0 26px', fontSize: 'clamp(16px, 1.3vw, 19px)', color: MUTED }}>
            {/* THE SUPPORTING TEXT WHILE READING (§12.136). */}
            {reading ? READING_SUPPORT : 'This takes a few seconds.'}
          </p>

          {phase === 'reading' ? (
            /* WHAT DAALI IS DOING (§12.136, H-001). Never an empty box: the
               first line is there from the moment reading starts. No line is
               ticked or marked finished - nothing here is measured. */
            <ul
              style={{
                listStyle: 'none', margin: 0, background: CARD, borderRadius: 16,
                padding: '10px 22px', boxShadow: '0 10px 34px rgba(15,20,25,0.07)',
              }}
            >
              {READING_LINES.slice(0, linesShown).map((line, i) => {
                const current = i === linesShown - 1
                return (
                  <li
                    key={line}
                    className="reading-line"
                    style={{
                      display: 'flex', gap: 14, alignItems: 'center', padding: '14px 0',
                      borderBottom: i < linesShown - 1 ? '1px solid #EFEDE8' : 'none',
                      fontSize: 'clamp(16px, 1.3vw, 18px)', lineHeight: 1.35,
                      fontWeight: current ? 700 : 500, color: current ? INK : MUTED,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className={current ? 'reading-dot' : undefined}
                      style={{
                        flex: 'none', width: 10, height: 10, borderRadius: 99,
                        background: current ? BLUE : 'transparent',
                        border: current ? 'none' : `2px solid ${MUTED}`,
                        boxSizing: 'border-box',
                      }}
                    />
                    {line}
                  </li>
                )
              })}
              <style>{`
                .reading-line { animation: reading-in .45s ease-out both; }
                .reading-dot { animation: reading-pulse 1.2s ease-in-out infinite; }
                @keyframes reading-in { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
                @keyframes reading-pulse { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
                @media (prefers-reduced-motion: reduce) { .reading-line, .reading-dot { animation: none } }
              `}</style>
            </ul>
          ) : reading ? (
            /* THE TICKED LIST (12.84). Only what the reading returned - a
               detail that was not read is not listed, because a row with
               nothing in it would claim Daali found something. */
            <div
              style={{
                background: CARD, borderRadius: 16, padding: '8px 22px',
                boxShadow: '0 10px 34px rgba(15,20,25,0.07)',
              }}
            >
              {highlights.map((row, i) => (
                <div
                  key={row.label}
                  style={{
                    display: 'flex', gap: 16, alignItems: 'flex-start', padding: '16px 0',
                    borderBottom: i < highlights.length - 1 ? '1px solid #EFEDE8' : 'none',
                  }}
                >
                  <Tick />
                  <div>
                    <div style={{ fontSize: 14, color: MUTED, marginBottom: 2 }}>{row.label}</div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: INK, lineHeight: 1.3 }}>
                      {row.value}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              aria-hidden="true"
              style={{ height: 7, borderRadius: 99, background: '#DFDDD6', overflow: 'hidden' }}
            >
              <div
                style={{
                  height: '100%', width: `${Math.min(progress, 92)}%`, background: BLUE,
                  borderRadius: 99, transition: 'width 0.18s linear',
                }}
              />
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 24 }}>
        <DaaliMark size={22} />
      </div>
    </div>
  )
}

/** The board's green tick. */
function Tick() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      style={{ flex: 'none', width: 22, height: 22, marginTop: 6 }}
      fill="none"
      stroke="#0F5C4D"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m4 12.5 5.2 5.2L20 7" />
    </svg>
  )
}

/** The hint under the button. The approved sentence, from one place (12.78). */
export function UploadHint() {
  return (
    <span style={{ fontSize: 'clamp(14px, 1.1vw, 15px)', color: MUTED }}>
      {UPLOAD_MESSAGES.HINT}
    </span>
  )
}
