'use client'

import { useEffect, useRef, useState } from 'react'
import { BLUE, CARD, DaaliMark, INK, MUTED, PAGE } from './chrome'
import { UPLOAD_MESSAGES } from '@/domain/flyer/messages'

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

type Phase = 'idle' | 'uploading' | 'reading' | 'refused'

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
    pending?: { replace: Record<string, string | null | undefined>; clear: string[]; keep: string[] } | null
  }) => void
  /** True when this replaces a flyer already on the draft (12.72). */
  replacing?: boolean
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

      onAttached({
        ...(body ?? {}),
        draftId: id,
        unreadable: Boolean(body?.unreadable),
      })
    } catch {
      setMessage(UPLOAD_MESSAGES.UNREADABLE)
      setPhase('refused')
    }
  }

  const busy = phase === 'uploading' || phase === 'reading'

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
      {busy && <UploadingScreen phase={phase} preview={preview} />}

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
function UploadingScreen({ phase, preview }: { phase: Phase; preview: string | null }) {
  const [progress, setProgress] = useState(8)
  useEffect(() => {
    const id = setInterval(() => {
      // Asymptotic: each tick closes a fraction of what is left, so it slows
      // down and stops short rather than completing on a guess.
      setProgress((p) => p + Math.max(0.4, (92 - p) * 0.06))
    }, 180)
    return () => clearInterval(id)
  }, [])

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
            {phase === 'uploading' ? 'Uploading your flyer…' : 'Reading the flyer…'}
          </h1>
          <p style={{ margin: '0 0 30px', fontSize: 'clamp(16px, 1.3vw, 19px)', color: MUTED }}>
            This takes a few seconds.
          </p>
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
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 24 }}>
        <DaaliMark size={22} />
      </div>
    </div>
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
