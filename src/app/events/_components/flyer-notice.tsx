'use client'

import { BLUE, CARD, EDGE, INK, MUTED } from './chrome'
import { LIMIT_MESSAGES, REPLACE_FLYER } from '@/domain/flyer/messages'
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
 *   - "Use these details from your flyer?"  (12.79, kept as drawn)
 *
 * THE TWO LIMIT NOTICES SHARE ONE LAYOUT, as 12.74 ruled: no separate page, the
 * editor opens with empty fields, one calm blue line above the step title with
 * a small "i" mark, and "View original flyer" under the title. They differ only
 * in their sentence.
 */

/** The calm blue line. One layout, used by both limits (12.74). */
export function FlyerLimitNotice({ kind }: { kind: 'DAILY_SCANS' | 'SPEND_CEILING' }) {
  const message = kind === 'DAILY_SCANS' ? LIMIT_MESSAGES.DAILY_SCANS : LIMIT_MESSAGES.SPEND_CEILING
  // The approved board sets the first clause in bold and the rest regular,
  // broken at the em dash the ruling's own wording carries.
  const [lead, ...rest] = message.split('—')

  return (
    <div
      role="status"
      style={{
        display: 'flex', gap: 14, alignItems: 'center',
        padding: '18px 22px', marginBottom: 28,
        background: '#E7EEFD', border: 'none', borderRadius: 14,
      }}
    >
      <InfoMark />
      {/* THE LINE ALONE (12.83). "View original flyer" belongs under the step
          title, where the approved board puts it, and appears ONCE. */}
      <p style={{ margin: 0, fontSize: 17, lineHeight: 1.45, color: INK }}>
        <strong style={{ fontWeight: 800 }}>{lead}</strong>
        {rest.length ? `—${rest.join('—')}` : ''}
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
        flex: 'none', width: 26, height: 26, borderRadius: '50%',
        background: BLUE, color: '#fff', fontSize: 15, fontWeight: 700,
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
