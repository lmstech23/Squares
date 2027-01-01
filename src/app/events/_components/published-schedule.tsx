'use client'

import { useCallback, useEffect, useState } from 'react'
import { BLUE, CARD, EDGE, INK, MUTED } from './chrome'
import { Refusal, scheduleField } from './scheduling-step'
import { CancelEventDialog } from './event-actions'
import { EMPTY_FIELDS, endsAtFrom, startsAtFrom } from '@/lib/events/editorFields'
import { monthHeading, type PublishedScheduleView, type ScheduleDateRow } from '@/lib/events/publishedScheduleTypes'

/**
 * "YOUR SCHEDULE" - the Scheduling step of a PUBLISHED repeating event (R4 and
 * R5's "this date", ruled now by §12.262; to the approved V2After). The whole
 * series' schedule is a plain summary; every date can be changed ("Change":
 * its day and time, it keeps its link and RSVPs) or removed ("Remove": the
 * existing Cancel event, its guests emailed as today); a skipped date can be
 * restored; "+ Add more dates" adds dates, all or nothing. Every refusal is
 * said beside the control it concerns (§12.228). Nothing here looks editable
 * that is not; there is no "Save and continue": every action saves itself.
 */

const FIRST_SHOWN = 8
const link = { minHeight: 44, padding: 0, border: 0, background: 'none', font: 'inherit', fontSize: 14, color: BLUE, cursor: 'pointer' } as const
const card = { background: CARD, border: `1px solid ${EDGE}`, borderRadius: 16, padding: 20, display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 } as const
const h2 = { margin: 0, fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em', color: INK } as const
const small = { fontSize: 13, lineHeight: 1.45, color: MUTED } as const
const rule = { height: 1, background: EDGE } as const
const primary = { height: 44, padding: '0 18px', border: 0, borderRadius: 12, background: BLUE, color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 600, cursor: 'pointer' } as const
const outline = { height: 44, padding: '0 18px', border: `1.5px solid ${INK}`, borderRadius: 12, background: CARD, color: INK, font: 'inherit', fontSize: 15, fontWeight: 600, cursor: 'pointer' } as const

async function send(url: string, method: string, body: unknown): Promise<{ ok: boolean; message: string | null }> {
  try {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify(body) })
    if (res.ok) return { ok: true, message: null }
    const j = await res.json().catch(() => null)
    const detail = Array.isArray(j?.details) && typeof j.details[0]?.message === 'string' ? j.details[0].message : null
    return { ok: false, message: detail ?? (typeof j?.message === 'string' ? j.message : 'Check your connection and try again.') }
  } catch {
    return { ok: false, message: 'Check your connection and try again.' }
  }
}

export function PublishedSchedule({
  seriesId, currentEventId, zoneText, onCurrentMoved,
}: {
  seriesId: string
  /** The date this editor opened on: when it is moved or removed, the editor is reloaded. */
  currentEventId: string | null
  zoneText: string
  onCurrentMoved: () => void
}) {
  const [view, setView] = useState<PublishedScheduleView | null>(null)
  const [failed, setFailed] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [addProblem, setAddProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<{ eventId: string; date: string; start: string; end: string } | null>(null)
  const [rowProblem, setRowProblem] = useState<{ key: string; message: string } | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/series/${encodeURIComponent(seriesId)}/schedule`, { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      setView((await res.json()) as PublishedScheduleView)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [seriesId])
  useEffect(() => { void load() }, [load])

  const after = async (touched: string | null) => {
    if (touched && touched === currentEventId) { onCurrentMoved(); return }
    await load()
  }

  if (!view) {
    return failed ? <Refusal message="Check your connection and try again." /> : <div data-published-schedule aria-busy="true" style={{ minHeight: 200 }} />
  }

  const key = (r: string, d: string) => `${r}|${d}`
  const shown = showAll ? view.rows : view.rows.slice(0, FIRST_SHOWN)
  let lastMonth = ''

  async function saveChange(row: ScheduleDateRow) {
    if (!editing) return
    const f = { ...EMPTY_FIELDS, date: editing.date, start: editing.start, end: editing.end, timezone: view!.timezone }
    const startsAt = startsAtFrom(f)
    if (!startsAt) { setRowProblem({ key: row.eventId, message: 'Choose a date and a start time.' }); return }
    const endsAt = editing.end ? endsAtFrom(f) : null
    setBusy(true)
    const r = await send(`/api/events/${encodeURIComponent(row.eventId)}`, 'PATCH', { startsAt: startsAt.toISOString(), endsAt: endsAt ? endsAt.toISOString() : null })
    setBusy(false)
    if (!r.ok) { setRowProblem({ key: row.eventId, message: r.message! }); return }
    setEditing(null)
    setRowProblem(null)
    await after(row.eventId)
  }

  async function restore(ruleId: string, slotDate: string) {
    setBusy(true)
    const r = await send(`/api/events/series/${encodeURIComponent(seriesId)}/restore`, 'POST', { ruleId, slotDate })
    setBusy(false)
    if (!r.ok) { setRowProblem({ key: key(ruleId, slotDate), message: r.message! }); return }
    setRowProblem(null)
    await load()
  }

  async function addPicked() {
    if (!picked.size) { setAddProblem('Pick at least one date.'); return }
    setBusy(true)
    const dates = view!.offer.filter((o) => picked.has(key(o.ruleId, o.slotDate))).map((o) => ({ ruleId: o.ruleId, slotDate: o.slotDate }))
    const r = await send(`/api/events/series/${encodeURIComponent(seriesId)}/dates`, 'POST', { dates })
    setBusy(false)
    // All or nothing: refused, the selection stays as it was, to revise (§12.204).
    if (!r.ok) { setAddProblem(r.message); return }
    setAddProblem(null)
    setPicked(new Set())
    setAdding(false)
    await load()
  }

  return (
    <div data-published-schedule style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0 4px' }}>
        <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.03em', color: INK }}>Your schedule</h1>
        <div style={{ fontSize: 15, color: MUTED }}>Add dates or restore one you skipped.</div>
      </div>
      <div className="sch-two">
        <section data-schedule-summary style={card}>
          <h2 style={h2}>Schedule</h2>
          <div style={small}>{view.pattern}</div>
          <div style={small}>{view.range ? `${view.range} · ` : ''}Time zone: {zoneText}</div>
          {view.offer.length ? (
            <>
              <div style={rule} />
              {!adding ? (
                <button type="button" data-add-more onClick={() => { setAdding(true); setAddProblem(null) }}
                  style={{ alignSelf: 'flex-start', height: 48, padding: '0 18px', border: `1.5px solid ${BLUE}`, borderRadius: 12, background: CARD, color: BLUE, font: 'inherit', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
                  + Add more dates
                </button>
              ) : (
                <div data-add-list style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', maxHeight: 360, overflowY: 'auto' }}>
                    {view.offer.map((o) => {
                      const k = key(o.ruleId, o.slotDate)
                      return (
                        <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, flexShrink: 0, padding: '6px 0', borderBottom: `1px solid ${EDGE}`, fontSize: 14, color: o.blocked ? '#6b6b6b' : INK, cursor: o.blocked ? 'default' : 'pointer' }}>
                          <input type="checkbox" data-offer={o.slotDate} disabled={Boolean(o.blocked)} checked={picked.has(k)} style={{ width: 18, height: 18, accentColor: BLUE }}
                            onChange={(e) => {
                              const next = new Set(picked)
                              if (e.target.checked) next.add(k); else next.delete(k)
                              setPicked(next)
                              setAddProblem(null)
                            }} />
                          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{o.dayLine}<span style={small}>{o.timeLine}</span>{o.blocked ? <Refusal message={o.blocked} /> : null}</span>
                        </label>
                      )
                    })}
                  </div>
                  {addProblem ? <Refusal message={addProblem} /> : null}
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button type="button" data-add-confirm disabled={busy} onClick={() => void addPicked()} style={primary}>
                      {picked.size ? `Add ${picked.size} ${picked.size === 1 ? 'date' : 'dates'}` : 'Add dates'}
                    </button>
                    <button type="button" disabled={busy} onClick={() => { setAdding(false); setPicked(new Set()); setAddProblem(null) }} style={outline}>Cancel</button>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </section>

        <section data-your-dates style={card}>
          <h2 style={h2}>Your dates</h2>
          <div style={small}>
            {view.upcoming} upcoming {view.upcoming === 1 ? 'session' : 'sessions'}{view.skippedCount ? ` · ${view.skippedCount} skipped` : ''}
          </div>
          <div style={rule} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {shown.map((r) => {
              const day = r.kind === 'DATE' ? r.date : r.slotDate
              const heading = monthHeading(day)
              const head = heading !== lastMonth ? <div key={`m${heading}`} style={{ fontSize: 15, fontWeight: 600, color: INK, padding: '6px 0 4px' }}>{heading}</div> : null
              lastMonth = heading
              const rowKey = r.kind === 'DATE' ? r.eventId : key(r.ruleId, r.slotDate)
              const problem = rowProblem && rowProblem.key === rowKey ? <Refusal message={rowProblem.message} /> : null
              const rowStyle = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '8px 0', minHeight: 44, borderBottom: `1px solid ${EDGE}` } as const
              if (r.kind === 'SKIPPED') {
                return [head, (
                  <div key={rowKey} data-date-row={r.slotDate} data-skipped style={{ display: 'flex', flexDirection: 'column', gap: 4, borderBottom: `1px solid ${EDGE}` }}>
                    <div style={{ ...rowStyle, borderBottom: 0, color: '#6b6b6b' }}>
                      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 14 }}>{r.dayLine}<span style={{ fontSize: 13, fontWeight: 600, color: INK }}>Skipped</span></span>
                      <button type="button" data-restore disabled={busy} onClick={() => void restore(r.ruleId, r.slotDate)} style={link}>Restore this date</button>
                    </div>
                    {problem}
                  </div>
                )]
              }
              if (r.status === 'CANCELLED') {
                return [head, (
                  <div key={rowKey} data-date-row={r.date} data-cancelled style={{ ...rowStyle, color: '#6b6b6b' }}>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 14 }}>{r.dayLine}<span style={{ fontSize: 13, fontWeight: 600, color: INK }}>Cancelled</span></span>
                  </div>
                )]
              }
              const open = editing?.eventId === r.eventId
              return [head, (
                <div key={rowKey} data-date-row={r.date} style={{ display: 'flex', flexDirection: 'column', gap: 8, borderBottom: `1px solid ${EDGE}`, paddingBottom: open ? 12 : 0 }}>
                  <div style={{ ...rowStyle, borderBottom: 0 }}>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 14, color: INK }}>{r.dayLine}<span style={{ fontSize: 13, color: MUTED }}>{r.timeLine}</span></span>
                    {open ? null : (
                      <span style={{ display: 'flex', gap: 16 }}>
                        <button type="button" data-change disabled={busy} onClick={() => { setEditing({ eventId: r.eventId, date: r.date, start: r.start, end: r.end }); setRowProblem(null) }} style={link}>Change</button>
                        <button type="button" data-remove disabled={busy} onClick={() => { setRemoving(r.eventId); setRowProblem(null) }} style={link}>Remove</button>
                      </span>
                    )}
                  </div>
                  {open && editing ? (
                    <div data-change-form style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <input type="date" aria-label="Date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} style={scheduleField} />
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input type="time" aria-label="Starts" value={editing.start} onChange={(e) => setEditing({ ...editing, start: e.target.value })} style={{ ...scheduleField, flex: '1 1 0', minWidth: 0 }} />
                        <span aria-hidden="true" style={{ color: MUTED }}>–</span>
                        <input type="time" aria-label="Ends" value={editing.end} onChange={(e) => setEditing({ ...editing, end: e.target.value })} style={{ ...scheduleField, flex: '1 1 0', minWidth: 0 }} />
                      </div>
                      {problem}
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <button type="button" data-change-save disabled={busy} onClick={() => void saveChange(r)} style={primary}>Save</button>
                        <button type="button" disabled={busy} onClick={() => { setEditing(null); setRowProblem(null) }} style={outline}>Cancel</button>
                      </div>
                    </div>
                  ) : problem}
                </div>
              )]
            })}
          </div>
          {!showAll && view.rows.length > FIRST_SHOWN ? (
            <button type="button" onClick={() => setShowAll(true)} style={{ ...link, minHeight: 32, alignSelf: 'flex-start' }}>Show {view.rows.length - FIRST_SHOWN} more</button>
          ) : null}
        </section>
      </div>
      {removing ? (
        <CancelEventDialog
          eventId={removing}
          onKeep={() => setRemoving(null)}
          onCancelled={() => { const id = removing; setRemoving(null); void after(id) }}
        />
      ) : null}
    </div>
  )
}
