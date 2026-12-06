'use client'

import { BLUE, CARD, EDGE, INK, MUTED } from './chrome'
import { LIMIT_MESSAGES, REPLACE_FLYER } from '@/domain/flyer/messages'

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
 *   - "Use these details from your flyer?"  (12.79, kept as drawn)
 *
 * THE TWO LIMIT NOTICES SHARE ONE LAYOUT, as 12.74 ruled: no separate page, the
 * editor opens with empty fields, one calm blue line above the step title with
 * a small "i" mark, and "View original flyer" under the title. They differ only
 * in their sentence.
 */

/** The calm blue line. One layout, used by both limits (12.74). */
export function FlyerLimitNotice({
  kind,
  flyerHref,
}: {
  kind: 'DAILY_SCANS' | 'SPEND_CEILING'
  /** The one permanent address, when a flyer was saved. */
  flyerHref?: string | null
}) {
  const message = kind === 'DAILY_SCANS' ? LIMIT_MESSAGES.DAILY_SCANS : LIMIT_MESSAGES.SPEND_CEILING

  return (
    <div
      role="status"
      style={{
        display: 'flex', gap: 10, alignItems: 'flex-start',
        padding: '12px 14px', marginBottom: 16,
        background: '#EFF4FE', border: `1px solid #CBD9F7`, borderRadius: 12,
      }}
    >
      <InfoMark />
      <div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45, color: INK }}>{message}</p>
        {flyerHref ? (
          <a
            href={flyerHref}
            target="_blank"
            rel="noreferrer"
            style={{ fontSize: 14, color: BLUE, textDecoration: 'none', fontWeight: 600 }}
          >
            View original flyer
          </a>
        ) : null}
      </div>
    </div>
  )
}

/** The small "i" the approved layout calls for. */
function InfoMark() {
  return (
    <span
      aria-hidden="true"
      style={{
        flex: 'none', width: 18, height: 18, marginTop: 1, borderRadius: '50%',
        background: BLUE, color: '#fff', fontSize: 12, fontWeight: 700,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        fontStyle: 'italic',
      }}
    >
      i
    </span>
  )
}

export type PendingReplacement = {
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
 * WHAT YES AND NO DO. Yes applies the merge. No changes nothing except the
 * cover, which always changes - and either way the reading has already been
 * counted (12.75), because it succeeded before this box was shown.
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
  const found = Object.keys(pending.replace).filter((f) => pending.replace[f])
  return (
    <section
      aria-label={REPLACE_FLYER.TITLE}
      style={{
        padding: '16px 18px', marginBottom: 20, background: CARD,
        border: `1px solid ${EDGE}`, borderRadius: 14,
      }}
    >
      <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: INK }}>
        {REPLACE_FLYER.TITLE}
      </h2>

      <p style={{ margin: '0 0 6px', fontSize: 15, lineHeight: 1.5, color: MUTED }}>
        {found.length
          ? `Found on this flyer: ${found.map(label).join(', ')}.`
          : 'Daali found no details it can fill in from this flyer.'}
      </p>

      {/* THE LINE THAT MATTERS: a value the old flyer gave and this one does
          not. Naming it before anything is applied is the whole reason this
          box exists rather than a silent merge. */}
      {pending.clear.length > 0 && (
        <p style={{ margin: '0 0 6px', fontSize: 15, lineHeight: 1.5, color: INK, fontWeight: 600 }}>
          {REPLACE_FLYER.cleared(pending.clear.map(label))}
        </p>
      )}

      {pending.keep.length > 0 && (
        <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.5, color: MUTED }}>
          What you typed stays: {pending.keep.map(label).join(', ')}.
        </p>
      )}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={onYes}
          disabled={busy}
          style={{
            minHeight: 44, padding: '0 24px', borderRadius: 999, border: 'none',
            background: BLUE, color: '#fff', fontSize: 16, fontWeight: 600,
            cursor: busy ? 'default' : 'pointer',
          }}
        >
          {REPLACE_FLYER.YES}
        </button>
        <button
          type="button"
          onClick={onNo}
          disabled={busy}
          style={{
            minHeight: 44, padding: '0 24px', borderRadius: 999,
            border: `1.5px solid ${INK}`, background: 'transparent', color: INK,
            fontSize: 16, fontWeight: 600, cursor: busy ? 'default' : 'pointer',
          }}
        >
          {REPLACE_FLYER.NO}
        </button>
      </div>
    </section>
  )
}
