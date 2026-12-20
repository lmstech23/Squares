'use client'

import Link from 'next/link'
import { useState } from 'react'
import { BLUE, CARD, EDGE, FIELD_EDGE, INK, MUTED } from './chrome'
import { NAME_TOO_SHORT } from '@/domain/eventValidation'
import { PUBLISH_HEADLINE, PUBLISH_ROWS, type PublishRowId } from '@/domain/publishReadiness'

/**
 * THE PUBLISH STEP - C-11 and E1-2 (§3.8, §12.49, §12.50 Board 5, §12.129).
 *
 * As the mockup draws it: the headline ("Almost there!" while anything is
 * unfinished, "Your event is ready" when nothing is), "Draft · not published",
 * one row per unfinished item with its "Finish" link, and "Choose your page
 * address" with `daali.app/` and the field. "Share link" is not on the label
 * before publishing (Board 5). The guest page is the preview beside it.
 *
 * Signed out, the §3.8 sign-in card: publishing needs sign-in. It hands over to
 * the sign-in that exists today (§12.129 detail 6) and brings the host back to
 * this step.
 */

export type AddressState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'available'; displayPath: string }
  | { kind: 'refused'; message: string }

export function PublishStep({
  rows,
  title,
  onFinish,
  address,
  onAddress,
  addressState,
  signedIn,
  signInHref,
  publishedAt,
  liveHref,
  attention,
  failure,
  schedule = null,
  onEditSchedule,
}: {
  /**
   * THE SCHEDULING CARD (G7; V3Publish, V3PublishOpen): a repeating event's
   * schedule summary, which opens to list every session, and anything still
   * to do. Null for a one-time event, which sees this step exactly as before.
   */
  schedule?: PublishSchedule | null
  /** "Edit" on the Scheduling card: the Scheduling step, as it is. */
  onEditSchedule?: () => void
  rows: PublishRowId[]
  title: string
  onFinish: (row: PublishRowId) => void
  address: string
  onAddress: (value: string) => void
  addressState: AddressState
  signedIn: boolean
  signInHref: string
  /** The address this event is already published at, if it is. */
  publishedAt: string | null
  liveHref: string | null
  /** "Publish event" was pressed with something unfinished: the rows are the answer. */
  attention: boolean
  /** A refusal from publishing that belongs to no row or field. */
  failure: string | null
}) {
  if (publishedAt) {
    return (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '0 4px' }}>
          <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em' }}>
            Your event is live!
          </h1>
        </div>
        <div style={{ background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: INK }}>Event link</span>
          <span style={{ fontSize: 17, color: INK }}>daali.app/{publishedAt}</span>
          {liveHref ? (
            <Link href={liveHref} style={{ color: BLUE, fontWeight: 700, fontSize: 15 }}>
              View event page
            </Link>
          ) : null}
        </div>
      </>
    )
  }

  const ready = rows.length === 0
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '0 4px' }}>
        <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em' }}>
          {ready ? PUBLISH_HEADLINE.ready : PUBLISH_HEADLINE.unfinished}
        </h1>
        <span style={{ background: '#E9E7E1', color: INK, borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 600 }}>
          Draft · not published
        </span>
      </div>

      {rows.length ? (
        <div
          role={attention ? 'alert' : 'status'}
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          {rows.map((r) => (
            <div
              key={r}
              data-publish-row={r}
              style={{
                background: CARD, border: `${attention ? 2 : 1}px solid ${attention ? '#B4381A' : EDGE}`,
                borderRadius: 14, padding: '14px 16px', display: 'flex', alignItems: 'center',
                justifyContent: 'space-between', gap: 14,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
                <span aria-hidden="true" style={{ flex: 'none', width: 10, height: 10, marginTop: 6, borderRadius: 99, background: '#B4381A' }} />
                <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, color: INK }}>{PUBLISH_ROWS[r].title}</span>
                  <span style={{ fontSize: 14, color: MUTED }}>{PUBLISH_ROWS[r].sub}</span>
                  {r === 'details' && nameIsShort(title) ? (
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#8A2A12' }}>{NAME_TOO_SHORT}</span>
                  ) : null}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onFinish(r)}
                style={{
                  flex: 'none', border: `2px solid ${INK}`, background: CARD, color: INK, borderRadius: 999,
                  padding: '8px 16px', font: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer',
                }}
              >
                Finish
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {schedule ? <ScheduleCard schedule={schedule} attention={attention} onEdit={onEditSchedule} /> : null}

      <div style={{ background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label htmlFor="page-address" style={{ fontSize: 15, fontWeight: 700, color: INK }}>
          Choose your page address
        </label>
        <span
          style={{
            display: 'flex', alignItems: 'center', height: 52, border: `1px solid ${addressState.kind === 'refused' ? '#B4381A' : FIELD_EDGE}`,
            borderRadius: 12, background: CARD, overflow: 'hidden',
          }}
        >
          <span style={{ padding: '0 2px 0 14px', fontSize: 16, color: MUTED, whiteSpace: 'nowrap' }}>daali.app/</span>
          <input
            id="page-address"
            type="text"
            value={address}
            onChange={(e) => onAddress(e.target.value.slice(0, 60))}
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            aria-describedby="page-address-line"
            style={{ flex: 1, minWidth: 0, height: '100%', border: 'none', outline: 'none', font: 'inherit', fontSize: 16, color: INK, padding: '0 14px 0 0', background: 'transparent' }}
          />
        </span>
        <span
          id="page-address-line"
          aria-live="polite"
          style={{
            minHeight: 18, fontSize: 13, fontWeight: 700,
            color: addressState.kind === 'available' ? '#0F5C4D' : addressState.kind === 'refused' ? '#8A2A12' : MUTED,
          }}
        >
          {addressState.kind === 'available'
            ? `Available · daali.app/${addressState.displayPath}`
            : addressState.kind === 'refused'
              ? addressState.message
              : ''}
        </span>
      </div>

      {schedule && !schedule.problem && schedule.count > 1 ? (
        <p data-publish-dates-line style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: MUTED }}>
          Publishing will create all {schedule.count} scheduled sessions.
        </p>
      ) : null}

      {failure ? (
        <p role="alert" style={{ margin: 0, fontSize: 15, color: INK, background: '#FDF3F2', border: '1px solid #E8C4BE', borderRadius: 12, padding: '12px 14px' }}>
          {failure}
        </p>
      ) : null}

      {signedIn ? null : (
        /* THE §3.8 SIGN-IN CARD. Publishing needs sign-in; the existing
           sign-in does the signing in (§12.129 detail 6). */
        <div style={{ background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ fontSize: 20, fontWeight: 800, color: INK }}>Sign in to Daali</span>
          <span style={{ fontSize: 15, color: MUTED, lineHeight: 1.5 }}>Please sign in or sign up to publish your event.</span>
          <Link
            href={signInHref}
            style={{
              height: 52, borderRadius: 12, background: BLUE, color: '#FFFFFF', fontSize: 15, fontWeight: 700,
              display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none',
            }}
          >
            Continue
          </Link>
          <span style={{ fontSize: 12, color: MUTED, lineHeight: 1.5 }}>
            By continuing you agree to Daali&rsquo;s{' '}
            <Link href="/terms" style={{ color: INK }}>Terms</Link> and{' '}
            <Link href="/privacy" style={{ color: INK }}>Privacy Policy</Link>.
          </span>
        </div>
      )}
    </>
  )
}

export type PublishSchedule = {
  /** "Every Tuesday & Thursday" */
  rule: string
  /** "6:00 PM – 7:00 PM", or '' when the days have different times. */
  time: string
  /** "January 5–28, 2027 · Eastern Time" */
  range: string
  count: number
  sessions: { key: string; day: string; time: string }[]
  /** What still needs doing on the Scheduling step, or null. */
  problem: string | null
}

/**
 * The Scheduling card, closed and open (V3Publish, V3PublishOpen), in the
 * app's own colours: the dividers are EDGE where the mockup drew a lighter
 * grey, and a problem uses the step's existing warning red.
 */
function ScheduleCard({ schedule, attention, onEdit }: { schedule: PublishSchedule; attention: boolean; onEdit?: () => void }) {
  const [open, setOpen] = useState(false)
  const flagged = Boolean(schedule.problem && attention)
  return (
    <div
      data-publish-row="schedule"
      role={flagged ? 'alert' : undefined}
      style={{
        background: CARD, border: `${flagged ? 2 : 1}px solid ${flagged ? '#B4381A' : EDGE}`, borderRadius: 16,
        padding: '10px 20px 14px', display: 'flex', flexDirection: 'column', gap: 10,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 600, color: INK }}>
          <span style={{ color: BLUE, display: 'flex' }}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
              <path d="M3.5 10h17M8 3v4M16 3v4" />
            </svg>
          </span>
          Scheduling
        </h2>
        <button
          type="button"
          onClick={onEdit}
          style={{ minHeight: 44, padding: 0, border: 0, background: 'none', font: 'inherit', fontSize: 14, fontWeight: 600, color: BLUE, cursor: 'pointer' }}
        >
          Edit
        </button>
      </div>
      {schedule.rule ? <div style={{ fontSize: 18, fontWeight: 600, color: INK }}>{schedule.rule}</div> : null}
      {schedule.time ? <div style={{ fontSize: 14, color: INK }}>{schedule.time}</div> : null}
      <div style={{ fontSize: 13, color: MUTED }}>{schedule.range}</div>
      {schedule.problem ? <div style={{ fontSize: 13, fontWeight: 700, color: '#8A2A12' }}>{schedule.problem}</div> : null}
      {schedule.count > 0 ? (
        <>
          <div style={{ height: 1, background: EDGE, marginTop: 6 }} />
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', minHeight: 44, padding: 0,
              border: 0, background: 'none', font: 'inherit', fontSize: 15, fontWeight: 600, color: BLUE, cursor: 'pointer',
            }}
          >
            {schedule.count} scheduled {schedule.count === 1 ? 'session' : 'sessions'}
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', transform: open ? 'rotate(180deg)' : undefined }}>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          {open ? (
            <div className="sch-two" style={{ columnGap: 24, rowGap: 0 }}>
              {schedule.sessions.map((s) => (
                <div key={s.key} style={{ padding: '9px 0', borderBottom: `1px solid ${EDGE}`, display: 'flex', flexDirection: 'column', gap: 2, fontSize: 14, color: INK }}>
                  {s.day}
                  {s.time ? <span style={{ fontSize: 13, color: MUTED }}>{s.time}</span> : null}
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

function nameIsShort(title: string): boolean {
  const t = title.trim()
  return t.length > 0 && t.length < 3
}
