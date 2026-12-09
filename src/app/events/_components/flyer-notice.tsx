'use client'

import { useEffect, useRef } from 'react'
import { BLUE, CARD, EDGE, INK } from './chrome'
import { OVERWRITE_DETAILS, limitLineParts } from '@/domain/flyer/messages'

/**
 * What the editor shows above the step title after a flyer arrives - M1a slice
 * D1.
 *
 * TWO NOTICES, AND NO MORE. 12.79 removed two others outright: a date with no
 * year and a flyer with more than one date leave the date field empty and SAY
 * NOTHING. There is no component for either, which is the structural way to
 * be sure neither can appear.
 *
 *   - the daily reading limit (12.73 wording, 12.74 layout)
 *   - the spending ceiling     (the same layout, its own line)
 *
 * AND ONE PROMPT: "Overwrite existing details?" (§12.125), on every "Upload
 * new flyer". It retired "Use these details from your new flyer?" and the
 * two-choice "Import details from the new flyer?".
 *
 * THE TWO LIMIT NOTICES SHARE ONE LAYOUT, as 12.74 ruled: no separate page, the
 * editor opens with empty fields, one calm blue line above the step title with
 * a small "i" mark, and "View original flyer" under the title. They differ only
 * in their sentence.
 */

/** The calm blue line. One layout, used by both limits (12.74). */
export function FlyerLimitNotice({ kind }: { kind: 'DAILY_SCANS' | 'SPEND_CEILING' }) {
  // WHERE THE BOLD STOPS IS NOT THE SAME IN BOTH LINES (12.85). See
  // LIMIT_BOLD_LEAD: the scan-limit board bolds up to the em dash, the
  // cannot-read board bolds only the first sentence.
  const { bold, rest } = limitLineParts(kind)

  return (
    <div
      role="status"
      style={{
        display: 'flex', gap: 13, alignItems: 'flex-start',
        padding: '16px 18px', marginBottom: 26,
        background: '#E7EEFD', border: 'none', borderRadius: 14,
      }}
    >
      <InfoMark />
      {/* THE LINE ALONE (12.83). "View original flyer" belongs under the step
          title, where the approved board puts it, and appears ONCE. */}
      <p style={{ margin: 0, fontSize: 16.5, lineHeight: 1.42, color: INK }}>
        <strong style={{ fontWeight: 800 }}>{bold}</strong>
        {rest}
      </p>
    </div>
  )
}

/** The small "i" the approved layout calls for. */
function InfoMark() {
  return (
    <span
      aria-hidden="true"
      style={{
        flex: 'none', width: 24, height: 24, marginTop: 1, borderRadius: '50%',
        background: BLUE, color: '#fff', fontSize: 14, fontWeight: 700,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        fontStyle: 'italic',
      }}
    >
      i
    </span>
  )
}

export type PendingReplacement = {
  /** The held flyer (§12.108). Not on the draft until the organizer answers. */
  flyerId: string
  /** Everything the new flyer gave. */
  values?: Record<string, string | null | undefined>
  /** The zone the new flyer's location gives, or null. */
  zone?: string | null
  /** Sections & VIP the new flyer indicated (§12.118-§12.120), sent back as given. */
  detected?: { on: boolean; sections: unknown[]; vipPackages: unknown[] } | null
  /** Tickets as the new flyer stated it (§12.124 T2), sent back as given. */
  admission?: { on: boolean; free: boolean; ticketTypes?: { name: string | null; priceCents: number }[] } | null
}

/**
 * "Overwrite existing details?" - the ONE prompt on "Upload new flyer"
 * (§12.125), in every case. It retires "Use these details from your new
 * flyer?" and the two-choice "Import details from the new flyer?".
 *
 * THE HEADING AND TWO ANSWERS, NOTHING ELSE: no "We found" line and no
 * supporting text. In Daali's existing dialog style, compact - the landing
 * page's replace-draft dialog: the dimmed backdrop, the white card with a 16px
 * radius and 22px of padding, the 800-weight heading, 48px buttons.
 *
 *   Yes   the new flyer's details overwrite the existing details and the
 *         flyer picture changes, together.
 *   No    only the flyer picture changes.
 *
 * Escape and a tap outside the card CLOSE IT WITHOUT AN ANSWER, which changes
 * nothing - not the details and not the picture.
 */
export function OverwriteDetailsPrompt({
  onYes,
  onNo,
  onClose,
  busy = false,
}: {
  onYes: () => void
  onNo: () => void
  onClose: () => void
  busy?: boolean
}) {
  const yes = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    yes.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="overwrite-details-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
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
          id="overwrite-details-heading"
          style={{ margin: 0, fontSize: 22, lineHeight: 1.2, fontWeight: 800, letterSpacing: '-0.02em', color: INK }}
        >
          {OVERWRITE_DETAILS.HEADING}
        </h2>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            ref={yes}
            onClick={onYes}
            disabled={busy}
            style={{
              flex: 1, height: 48, borderRadius: 12, border: 'none', background: BLUE, color: '#FFFFFF',
              font: 'inherit', fontSize: 15, fontWeight: 700, cursor: busy ? 'default' : 'pointer',
            }}
          >
            {OVERWRITE_DETAILS.YES}
          </button>
          <button
            type="button"
            onClick={onNo}
            disabled={busy}
            style={{
              flex: 1, height: 48, borderRadius: 12, border: `2px solid ${INK}`, background: CARD, color: INK,
              font: 'inherit', fontSize: 15, fontWeight: 700, cursor: busy ? 'default' : 'pointer',
            }}
          >
            {OVERWRITE_DETAILS.NO}
          </button>
        </div>
      </div>
    </div>
  )
}
