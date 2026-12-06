'use client'

import { useRef, useState } from 'react'
import { BLUE, CARD, EDGE, INK, MUTED } from './chrome'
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

  async function send(file: File) {
    setMessage(null)

    const quick = await looksAcceptable(file)
    if (quick) {
      setMessage(quick)
      setPhase('refused')
      return
    }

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

      {busy && (
        <div
          role="status"
          aria-live="polite"
          style={{
            marginTop: 14, padding: '14px 16px', background: CARD,
            border: `1px solid ${EDGE}`, borderRadius: 12, display: 'flex',
            alignItems: 'center', gap: 12,
          }}
        >
          <Spinner />
          <span style={{ fontSize: 15, color: INK }}>
            {phase === 'uploading' ? 'Uploading your flyer…' : 'Reading the flyer…'}
          </span>
        </div>
      )}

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

/** A plain CSS spinner: no dependency, and it respects reduced motion. */
function Spinner() {
  return (
    <span
      aria-hidden="true"
      style={{
        width: 18, height: 18, flex: 'none', borderRadius: '50%',
        border: `2px solid ${EDGE}`, borderTopColor: BLUE,
        animation: 'daali-spin 0.8s linear infinite',
      }}
    />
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
