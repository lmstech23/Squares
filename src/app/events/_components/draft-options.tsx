'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CARD, EDGE, INK, MUTED } from './chrome'
import { EVENT_OPTIONS } from '@/lib/events/eventOptions'

/**
 * "DRAFT OPTIONS" - §12.129 item 2, to daali-ref-draft-options-remove-section.png
 * and daali-ref-draft-options-menu.png.
 *
 * At the top right of the editor: a pill, "··· Draft options". Open, a small
 * card: "EVENT DRAFT" over the event's name, then "Start over" with "Discard
 * draft & upload a new flyer". It replaces Delete in the bottom bar (§12.127
 * item 4). No "Draft saved" tag (her words: "Draft saved isn't neccesary").
 *
 * "Start over" asks first, with the existing short confirmation (§12.129
 * detail 1); the caller owns that and what follows it.
 *
 * "EVENT OPTIONS" (§12.230, §12.231, §12.233; V6CancelMenu): the same pill and
 * card on a published or closed event - "PUBLISHED EVENT" over the name, then
 * "Cancel event" alone in the existing danger red, with no line under it.
 */

export const DRAFT_OPTIONS = {
  BUTTON: 'Draft options',
  LABEL: 'EVENT DRAFT',
  UNTITLED: 'Untitled event',
  START_OVER: 'Start over',
  START_OVER_LINE: 'Discard draft & upload a new flyer',
} as const

export function DraftOptions({ name, onStartOver }: { name: string; onStartOver: () => void }) {
  return (
    <OptionsMenu button={DRAFT_OPTIONS.BUTTON} label={DRAFT_OPTIONS.LABEL} name={name.trim() || DRAFT_OPTIONS.UNTITLED}
      item={(close) => (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close()
              onStartOver()
            }}
            style={{
              width: '100%', display: 'flex', gap: 10, alignItems: 'flex-start', textAlign: 'left',
              padding: '12px 16px', border: 'none', background: 'transparent', font: 'inherit', cursor: 'pointer',
            }}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#C0261C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', marginTop: 2 }}>
              <path d="M3 12a9 9 0 1 0 3-6.7" />
              <path d="M3 4v5h5" />
            </svg>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 15, fontWeight: 700, color: '#C0261C' }}>{DRAFT_OPTIONS.START_OVER}</span>
              <span style={{ fontSize: 13, color: MUTED }}>{DRAFT_OPTIONS.START_OVER_LINE}</span>
            </span>
          </button>
      )} />
  )
}

/** The guest list's danger red for "Cancel event" (event-actions.tsx). */
const DANGER = '#B4261A'

export function EventOptions({ name, onCancelEvent }: { name: string; onCancelEvent: () => void }) {
  return (
    <OptionsMenu button={EVENT_OPTIONS.BUTTON} label={EVENT_OPTIONS.LABEL} name={name.trim() || EVENT_OPTIONS.UNTITLED}
      item={(close) => (
        <button
          type="button"
          role="menuitem"
          data-event-option="cancel"
          onClick={() => {
            close()
            onCancelEvent()
          }}
          style={{
            width: '100%', display: 'flex', textAlign: 'left', padding: '12px 16px', border: 'none',
            background: 'transparent', font: 'inherit', cursor: 'pointer', fontSize: 15, fontWeight: 700, color: DANGER,
          }}
        >
          {EVENT_OPTIONS.CANCEL}
        </button>
      )} />
  )
}

function OptionsMenu({ button: buttonText, label, name, item }: { button: string; label: string; name: string; item: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement | null>(null)
  const button = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={box} style={{ position: 'relative' }}>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        style={{
          minHeight: 40, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 16px',
          borderRadius: 999, border: `1px solid ${EDGE}`, background: CARD, color: INK, font: 'inherit',
          fontSize: 14, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap',
        }}
      >
        <span aria-hidden="true" style={{ letterSpacing: 1, fontWeight: 800, color: MUTED }}>···</span>
        {buttonText}
      </button>
      {open ? (
        <div
          role="menu"
          aria-label={buttonText}
          style={{
            position: 'absolute', right: 0, top: 'calc(100% + 8px)', zIndex: 30, minWidth: 260, maxWidth: 320,
            background: CARD, border: `1px solid ${EDGE}`, borderRadius: 14,
            boxShadow: '0 16px 40px rgba(15,20,25,0.14)', overflow: 'hidden',
          }}
        >
          <div style={{ padding: '12px 16px 10px', borderBottom: `1px solid ${EDGE}` }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: '#8A8F98' }}>{label}</div>
            <div style={{ fontSize: 15, fontWeight: 600, color: INK, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {name}
            </div>
          </div>
          {item(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  )
}
