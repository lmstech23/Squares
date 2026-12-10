'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { filterMyEvents, MY_EVENTS_FILTERS, type MyEvent, type MyEventsFilter } from '@/lib/events/myEvents'
import { BLUE, CARD, FIELD_EDGE, INK, MUTED } from '../_components/chrome'
import { EventCard } from '../_components/event-card'
import { DeleteDraftDialog } from '../_components/delete-draft-dialog'

/** Shown when the host owns nothing yet, and when the search or filter leaves nothing. */
export const NO_EVENTS_YET = 'You have no events yet.'
export const NO_MATCHING_EVENTS = 'No events match.'

/**
 * The My Events list (reference picture 2): heading, "+ Create event", the
 * line under it, "Search your events", the four filters, one card per event.
 * Search and filters work on the list already loaded; nothing is fetched.
 */
export function MyEventsView({ events }: { events: MyEvent[] }) {
  const router = useRouter()
  const [filter, setFilter] = useState<MyEventsFilter>('ALL')
  const [query, setQuery] = useState('')
  const [confirmDraft, setConfirmDraft] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)
  const shown = filterMyEvents(events, filter, query)

  /** The existing delete: owner only, never-published drafts only - the server decides. */
  async function deleteDraft(draftId: string) {
    if (deleting) return
    setDeleting(true)
    setDeleteFailed(false)
    try {
      const res = await fetch(`/api/events/drafts/${draftId}`, { method: 'DELETE' })
      if (!res.ok) {
        setDeleteFailed(true)
        return
      }
      setConfirmDraft(null)
      router.refresh()
    } catch {
      setDeleteFailed(true)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <main style={{ maxWidth: 880, margin: '0 auto', padding: '32px clamp(16px, 4vw, 40px) 8px', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: 'clamp(26px, 3vw, 34px)', fontWeight: 800, letterSpacing: '-0.02em', color: INK }}>
            My Events
          </h1>
          {/* Back to the existing creation flow: Upload your flyer, Build it yourself. */}
          <Link
            href="/events"
            style={{
              display: 'inline-flex', alignItems: 'center', height: 44, padding: '0 18px', borderRadius: 999,
              background: BLUE, color: '#FFFFFF', fontSize: 15, fontWeight: 700, textDecoration: 'none',
            }}
          >
            + Create event
          </Link>
        </span>
        <span style={{ fontSize: 15, color: MUTED }}>Create, manage and track your events.</span>
      </div>

      <input
        type="search"
        aria-label="Search your events"
        placeholder="Search your events"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{
          height: 48, boxSizing: 'border-box', width: '100%', padding: '0 20px', borderRadius: 999,
          border: `1px solid ${FIELD_EDGE}`, background: CARD, color: INK, font: 'inherit', fontSize: 16,
        }}
      />

      <div role="group" aria-label="Show" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {MY_EVENTS_FILTERS.map((f) => {
          const on = filter === f.id
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={on}
              onClick={() => setFilter(f.id)}
              style={{
                height: 36, padding: '0 14px', borderRadius: 999, border: 'none', cursor: 'pointer',
                background: on ? BLUE : 'transparent', color: on ? '#FFFFFF' : INK,
                font: 'inherit', fontSize: 15, fontWeight: 700,
              }}
            >
              {f.label}
            </button>
          )
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {shown.map((ev) => (
          <EventCard
            key={ev.key}
            event={ev}
            variant="row"
            onDelete={(id) => {
              setDeleteFailed(false)
              setConfirmDraft(id)
            }}
          />
        ))}
        {!shown.length ? (
          <span role="status" style={{ padding: '18px 4px', fontSize: 15, color: MUTED }}>
            {events.length ? NO_MATCHING_EVENTS : NO_EVENTS_YET}
          </span>
        ) : null}
      </div>

      {confirmDraft ? (
        <DeleteDraftDialog
          busy={deleting}
          failed={deleteFailed}
          onConfirm={() => void deleteDraft(confirmDraft)}
          onCancel={() => {
            setConfirmDraft(null)
            setDeleteFailed(false)
          }}
        />
      ) : null}
    </main>
  )
}
