'use client'

import Link from 'next/link'
import type { MyEvent } from '@/lib/events/myEvents'
import { DELETE_DRAFT } from '@/lib/events/deleteDraftOption'
import { CARD, EDGE, INK, MUTED } from './chrome'
import { TrashIcon } from './icons'

/**
 * ONE EVENT AS A CARD (§12.142, §12.143; reference pictures 1 and 2), in the
 * "Continue your draft" card's style: white, a 1px edge, 16px corners.
 *
 *   recent   the main page's Recent event: flyer, name, the long date, and the
 *            arrow - with the trash can above it for a draft, as the
 *            "Continue your draft" card had it (§12.127 item 4)
 *   row      a My Events row: flyer, name, the short date, the status, and
 *            "Manage" or "Continue setup" with a chevron; a draft row keeps
 *            the trash can
 *
 * The card is one link to the event's action; the trash can is a button
 * beside it, never inside it, and the caller asks before anything is deleted.
 */
export function EventCard({
  event,
  variant,
  onDelete,
}: {
  event: MyEvent
  variant: 'recent' | 'row'
  /** Opens the caller's "Delete this draft?" for this event's draft. */
  onDelete?: (draftId: string) => void
}) {
  const href = event.action?.href ?? null
  const trash =
    event.deleteDraftId && onDelete ? (
      <button
        type="button"
        aria-label={DELETE_DRAFT.TRASH_LABEL}
        onClick={() => onDelete(event.deleteDraftId!)}
        style={{
          flex: 'none', width: 44, height: 40, border: 'none', borderRadius: 10, background: 'transparent',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}
      >
        <TrashIcon size={19} color={MUTED} />
      </button>
    ) : null

  const body = (
    <>
      <Thumb url={event.flyerUrl} />
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{event.name}</span>
        <span style={{ fontSize: 15, color: MUTED }}>{variant === 'recent' ? event.dateLong : event.date}</span>
        {variant === 'row' ? (
          <span style={{ fontSize: 13, fontWeight: 600, color: event.status === 'Published' ? '#0B5D2A' : event.status === 'Cancelled' ? '#A11B2B' : MUTED }}>
            {event.status}
          </span>
        ) : null}
      </span>
      {variant === 'row' && event.action ? (
        <span style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, fontSize: 15, fontWeight: 700 }}>
          <span className="desk-only">{event.action.label}</span>
          <Chevron />
        </span>
      ) : null}
    </>
  )

  const linkStyle: React.CSSProperties = {
    flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 14, color: INK, textDecoration: 'none',
  }

  return (
    <div
      style={{
        background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, color: INK,
        padding: variant === 'recent' ? '12px 14px 12px 12px' : '12px 12px 12px 12px',
        display: 'flex', alignItems: 'center', gap: 10,
      }}
    >
      {href ? (
        <Link href={href} aria-label={variant === 'row' && event.action ? `${event.action.label}: ${event.name}` : undefined} style={linkStyle}>
          {body}
        </Link>
      ) : (
        <span style={linkStyle}>{body}</span>
      )}
      {variant === 'recent' ? (
        <span style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          {trash}
          {href ? (
            <Link
              href={href}
              aria-hidden="true"
              tabIndex={-1}
              style={{ width: 44, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12h15M13 6l6 6-6 6" />
              </svg>
            </Link>
          ) : null}
        </span>
      ) : (
        trash
      )}
    </div>
  )
}

function Thumb({ url }: { url: string | null }) {
  const box: React.CSSProperties = { flex: 'none', width: 56, height: 56, borderRadius: 8, border: `1px solid ${EDGE}` }
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" style={{ ...box, objectFit: 'cover' }} /> : <span aria-hidden="true" style={{ ...box, background: EDGE }} />
}

function Chevron() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}
