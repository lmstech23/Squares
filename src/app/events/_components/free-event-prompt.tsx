'use client'

import { useEffect, useRef } from 'react'
import { BLUE, CARD, EDGE, INK } from './chrome'
import { FREE_EVENT_PROMPT } from '@/lib/events/freeEventPrompt'

/**
 * "Is this a free event?" - §12.124 T2. A small, centred pop-up: the question
 * and "Yes" and "No", nothing else - no supporting text, no icons, no
 * configuration fields. In Daali's existing dialog style (the dimmed backdrop,
 * the white card with a 16px radius, 48px buttons), as compact as
 * "Overwrite existing details?" (§12.125).
 *
 * Escape and a tap outside the card close it without an answer and add
 * nothing; the question comes back the next time the last step is saved with
 * no Tickets step.
 */
export function FreeEventPrompt({
  onYes,
  onNo,
  onClose,
}: {
  onYes: () => void
  onNo: () => void
  onClose: () => void
}) {
  const yes = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    yes.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="free-event-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      style={{
        position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(15, 20, 25, 0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, overflowY: 'auto',
      }}
    >
      <div
        style={{
          background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: 22,
          width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 18,
          boxSizing: 'border-box',
        }}
      >
        <h2
          id="free-event-heading"
          style={{ margin: 0, fontSize: 22, lineHeight: 1.2, fontWeight: 800, letterSpacing: '-0.02em', color: INK }}
        >
          {FREE_EVENT_PROMPT.HEADING}
        </h2>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            ref={yes}
            onClick={onYes}
            style={{
              flex: 1, height: 48, borderRadius: 12, border: 'none', background: BLUE, color: '#FFFFFF',
              font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer',
            }}
          >
            {FREE_EVENT_PROMPT.YES}
          </button>
          <button
            type="button"
            onClick={onNo}
            style={{
              flex: 1, height: 48, borderRadius: 12, border: `2px solid ${INK}`, background: CARD, color: INK,
              font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer',
            }}
          >
            {FREE_EVENT_PROMPT.NO}
          </button>
        </div>
      </div>
    </div>
  )
}
