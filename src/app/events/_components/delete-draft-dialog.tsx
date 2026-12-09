'use client'

import { useEffect, useRef } from 'react'
import { BLUE, CARD, EDGE, INK, MUTED } from './chrome'
import { DELETE_DRAFT } from '@/lib/events/deleteDraftOption'

const WARN_INK = '#8A2A12'

/**
 * "Delete this draft?" (§12.124 T3; the wording kept by §12.127 small detail 5).
 * Shared by the editor's bottom bar and the landing page's trash can. Daali's existing
 * dialog: the landing page's dimmed backdrop and white card, and the two
 * buttons of "Remove Sections & VIP?". Escape and a tap outside keep the
 * draft.
 */
export function DeleteDraftDialog({
  busy, failed, onConfirm, onCancel,
}: {
  busy: boolean
  failed: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const keep = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    keep.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-draft-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel()
      }}
      style={{
        position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(15, 20, 25, 0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, overflowY: 'auto',
      }}
    >
      <div
        style={{
          background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: 22,
          width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 12, boxSizing: 'border-box',
        }}
      >
        <h2 id="delete-draft-heading" style={{ margin: 0, fontSize: 24, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.02em', color: INK }}>
          {DELETE_DRAFT.HEADING}
        </h2>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: MUTED }}>{DELETE_DRAFT.LINE}</p>
        {failed ? (
          <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 700, color: WARN_INK }}>{DELETE_DRAFT.FAILED}</p>
        ) : null}
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            style={{ flex: 1, height: 48, borderRadius: 12, border: 'none', background: BLUE, color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 700, cursor: busy ? 'default' : 'pointer' }}
          >
            {DELETE_DRAFT.CONFIRM}
          </button>
          <button
            type="button"
            ref={keep}
            onClick={onCancel}
            disabled={busy}
            style={{ flex: 1, height: 48, borderRadius: 12, border: `2px solid ${INK}`, background: CARD, color: INK, font: 'inherit', fontSize: 15, fontWeight: 700, cursor: busy ? 'default' : 'pointer' }}
          >
            {DELETE_DRAFT.CANCEL}
          </button>
        </div>
      </div>
    </div>
  )
}
