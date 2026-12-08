'use client'

import { useEffect, useRef, useState } from 'react'
import { BLUE, CARD, EDGE, INK, MUTED } from './chrome'
import { IMPORT_DETAILS_DIALOG, REPLACE_FLYER, limitLineParts } from '@/domain/flyer/messages'
import type { ReplacementChoice } from '@/domain/flyer/replacement'
import { summariseFound } from '@/lib/events/flyerSummary'

/**
 * What the editor shows above the step title after a flyer arrives - M1a slice
 * D1.
 *
 * THREE NOTICES, AND NO MORE. 12.79 removed the other two outright: a date with
 * no year and a flyer with more than one date leave the date field empty and
 * SAY NOTHING. There is no component for either, which is the structural way to
 * be sure neither can appear.
 *
 *   - the daily reading limit (12.73 wording, 12.74 layout)
 *   - the spending ceiling     (the same layout, its own line)
 *   - "Use these details from your new flyer?"  (12.79, kept as drawn;
 *     reworded by §12.108 item 1)
 *
 * AND ONE DIALOG: "Import details from the new flyer?" (§12.108 item 2,
 * wording §12.109), when the organizer has manually added or edited
 * information.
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
  /** The held flyer (§12.108). Not on the draft until confirmed. */
  flyerId?: string
  /** Everything the new flyer gave. */
  values?: Record<string, string | null | undefined>
  /** The zone the new flyer's location gives, or null. */
  zone?: string | null
  /** The organizer has manually added or edited information, as stored. */
  manual?: boolean
  /** Sections & VIP the new flyer indicated (§12.118-§12.120), sent back as given. */
  detected?: { on: boolean; sections: unknown[]; vipPackages: unknown[] } | null
  /** Fields the new reading would set. */
  replace: Record<string, string | null | undefined>
  /** Fields the old flyer gave that the new one does not. Named out loud. */
  clear: string[]
  /** Fields left alone because the organizer owns them. */
  keep: string[]
}

/** The labels the organizer sees. The column names are not shown to anyone. */
const FIELD_LABELS: Record<string, string> = {
  title: 'Event name',
  startsAt: 'Date and time',
  endsAt: 'End time',
  venueName: 'Venue',
  venueAddress: 'Address',
  additionalInfo: 'Additional info',
}

const label = (field: string) => FIELD_LABELS[field] ?? field

/**
 * "Use these details from your flyer?" - KEPT (12.79), as drawn in
 * `replace-flyer-desktop-1440.png` and `replace-flyer-phone-390.png`.
 *
 * A box above the step title: the question, a line stating what was found,
 * the "Not on this flyer" line when something would be cleared, then Yes and
 * No.
 *
 * SHOWN ONLY WHEN NOTHING ON THE DRAFT IS MANUAL (§12.108 item 1). Yes
 * replaces all previous flyer-derived information and the cover, together; No
 * changes nothing at all, not even the cover (§12.108 item 5, H-021). Either
 * way the reading has already been counted (12.75).
 */
export function UseTheseDetails({
  pending,
  onYes,
  onNo,
  busy = false,
}: {
  pending: PendingReplacement
  onYes: () => void
  onNo: () => void
  busy?: boolean
}) {
  return (
    <section
      aria-label={REPLACE_FLYER.TITLE}
      style={{
        padding: '22px 26px', marginBottom: 26, background: CARD,
        border: `1px solid ${EDGE}`, borderRadius: 16,
      }}
    >
      <h2 style={{ margin: '0 0 10px', fontSize: 21, fontWeight: 800, letterSpacing: '-0.01em', color: INK }}>
        {REPLACE_FLYER.TITLE}
      </h2>

      {/* THE VALUES, NOT THE FIELD NAMES (12.83). "We found Sat, Jan 16, 2027
          · 8 PM · The Velvet Room." - telling an organizer that a venue was
          found is not the same as showing them WHICH venue, and the second is
          what lets them answer knowingly. */}
      <p style={{ margin: '0 0 6px', fontSize: 17, lineHeight: 1.5, color: INK }}>
        {summariseFound(pending.replace)}
      </p>

      {/* THE CLEARED LINE IS GREY, NOT BOLD (12.83). It is a consequence to
          read, not an alarm; the approved design gives it the same weight as
          the line above and a quieter colour. */}
      {pending.clear.length > 0 && (
        <p style={{ margin: '0 0 6px', fontSize: 17, lineHeight: 1.5, color: MUTED }}>
          {REPLACE_FLYER.cleared(pending.clear.map(label))}
        </p>
      )}

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 16 }}>
        {/* RECTANGULAR, NOT PILLS (12.83). */}
        <button
          type="button"
          onClick={onYes}
          disabled={busy}
          style={{
            minWidth: 150, minHeight: 52, padding: '0 28px', borderRadius: 8,
            border: 'none', background: BLUE, color: '#fff', font: 'inherit',
            fontSize: 17, fontWeight: 700, cursor: busy ? 'default' : 'pointer',
          }}
        >
          {REPLACE_FLYER.YES}
        </button>
        <button
          type="button"
          onClick={onNo}
          disabled={busy}
          style={{
            minWidth: 150, minHeight: 52, padding: '0 28px', borderRadius: 8,
            border: `1.5px solid ${INK}`, background: CARD, color: INK, font: 'inherit',
            fontSize: 17, fontWeight: 700, cursor: busy ? 'default' : 'pointer',
          }}
        >
          {REPLACE_FLYER.NO}
        </button>
      </div>
    </section>
  )
}

/**
 * "Import details from the new flyer?" - §12.108 item 2, in the reference
 * picture's wording (§12.109) and layout, in Daali's existing dialog style
 * (the landing page's replace-draft dialog: the dimmed backdrop, the white
 * card with a 16px radius, the 800-weight heading, 48px buttons).
 *
 * TWO CHOICES, "Replace existing details" SELECTED FIRST, as in the picture.
 * Continue applies the chosen one. Cancel, Escape and a tap outside the card
 * all dismiss it and change nothing (§12.108 item 5).
 */
export function ImportDetailsDialog({
  onContinue,
  onCancel,
  busy = false,
}: {
  onContinue: (choice: ReplacementChoice) => void
  onCancel: () => void
  busy?: boolean
}) {
  const [choice, setChoice] = useState<ReplacementChoice>('REPLACE')
  const card = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    // Focus into the dialog, and Escape dismisses it like Cancel.
    card.current?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  const option = (value: ReplacementChoice, title: string, line: string) => {
    const selected = choice === value
    return (
      <label
        style={{
          display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 12, rowGap: 6,
          alignItems: 'center', padding: '16px 18px', borderRadius: 12, cursor: 'pointer',
          border: selected ? `2px solid ${BLUE}` : `1px solid ${EDGE}`,
          // The unselected card keeps the same footprint as the selected one.
          margin: selected ? 0 : 1, background: CARD,
        }}
      >
        <input
          type="radio"
          name="import-details-choice"
          value={value}
          checked={selected}
          onChange={() => setChoice(value)}
          disabled={busy}
          style={{ width: 20, height: 20, margin: 0, accentColor: BLUE }}
        />
        <span style={{ fontSize: 17, fontWeight: 700, color: INK, lineHeight: 1.3 }}>{title}</span>
        <span style={{ gridColumn: 2, fontSize: 15, lineHeight: 1.45, color: MUTED }}>{line}</span>
      </label>
    )
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-details-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel()
      }}
      style={{
        position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(15, 20, 25, 0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, overflowY: 'auto',
      }}
    >
      <div
        ref={card}
        style={{
          background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: 'clamp(20px, 3vw, 28px)',
          width: '100%', maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 12,
          boxSizing: 'border-box',
        }}
      >
        <h2
          id="import-details-heading"
          style={{ margin: 0, fontSize: 24, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.02em', color: INK }}
        >
          {IMPORT_DETAILS_DIALOG.HEADING}
        </h2>
        <p style={{ margin: '0 0 4px', fontSize: 15, lineHeight: 1.5, color: MUTED }}>
          {IMPORT_DETAILS_DIALOG.LINE}
        </p>
        <div role="radiogroup" aria-labelledby="import-details-heading" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {option('REPLACE', IMPORT_DETAILS_DIALOG.REPLACE, IMPORT_DETAILS_DIALOG.REPLACE_LINE)}
          {option('PRESERVE', IMPORT_DETAILS_DIALOG.PRESERVE, IMPORT_DETAILS_DIALOG.PRESERVE_LINE)}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            style={{
              height: 48, minWidth: 110, padding: '0 22px', borderRadius: 12, border: `1px solid ${EDGE}`,
              background: CARD, color: INK, font: 'inherit', fontSize: 15, fontWeight: 700,
              cursor: busy ? 'default' : 'pointer',
            }}
          >
            {IMPORT_DETAILS_DIALOG.CANCEL}
          </button>
          <button
            type="button"
            onClick={() => onContinue(choice)}
            disabled={busy}
            style={{
              height: 48, minWidth: 120, padding: '0 22px', borderRadius: 12, border: 'none',
              background: BLUE, color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 700,
              cursor: busy ? 'default' : 'pointer',
            }}
          >
            {IMPORT_DETAILS_DIALOG.CONTINUE}
          </button>
        </div>
      </div>
    </div>
  )
}
