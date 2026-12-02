'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FieldError } from '@/domain/eventValidation'
import {
  draftPatchBody, eventPatchBody, sectionsBody, sectionsHaveEntries,
  type EditorFields, type EditorSection, type PageTheme, type TitleFont,
} from '@/lib/events/editorFields'
import { editorSteps, firstStepHeading, type EditorStepId } from '@/lib/events/editorSteps'
import { classifySave } from '@/lib/events/saveOutcome'
import { plannedRequests, saveFeedback, type SaveHalf } from '@/lib/events/savePlan'
import {
  deviceZone, shouldApplyDeviceZone, timezoneSourceFor, zoneOptions,
} from '@/domain/timezoneChoices'
import {
  BLUE, CARD, EDGE, FIELD_EDGE, INK, MUTED, SURFACE,
  EventsShell, EventsHeader, EventsFooter,
} from '../../_components/chrome'
import { DraftUnavailable } from './draft-unavailable'

/**
 * The event editor - M1a slice B.
 *
 * WHAT IT SAVES TO DEPENDS ON WHETHER THE EVENT EXISTS (12.52, ruling 2):
 *
 *   no event yet   PATCH /api/events/drafts/<draftId>
 *   event exists   PATCH /api/events/<eventId>, and the Sections step through
 *                  PUT /api/events/<eventId>/sections
 *
 * A COMPLETE SAVE BY A SIGNED-IN OWNER CONVERTS THE DRAFT, inside that save's
 * own transaction, and answers with the new event id - so the editor adopts it
 * and switches target from then on. A 409 DRAFT_CONVERTED is the concurrent
 * version of the same thing (a second tab, or the claim that ran while this
 * save was in flight): the editor adopts the id and REPLAYS THE SAME PAYLOAD
 * against the event, because the alternative is losing what the organizer just
 * typed.
 *
 * NO PUBLISH STEP AND NO PREVIEW. Both are slice C's (12.52, ruling 8). A step
 * or a button that leads nowhere is the non-functional control the build
 * handoff forbids, so neither is rendered here.
 *
 * THE DECISIONS ARE NOT IN THIS FILE. The step list, the payloads, the response
 * branches, the zone rules - each is a unit-tested module under
 * src/lib/events or src/domain, because this repository has no UI test harness
 * and 12.52 ruling 10 does not authorize adding one. What is left here is
 * markup and event handlers.
 */

const label = { fontSize: 13, fontWeight: 600, color: MUTED } as const
const input = {
  height: 52, width: '100%', boxSizing: 'border-box' as const, border: `1.5px solid ${FIELD_EDGE}`,
  borderRadius: 10, padding: '0 14px', font: 'inherit', fontSize: 16, background: CARD, color: INK,
}
const card = {
  background: CARD, border: `1px solid ${EDGE}`, borderRadius: 14, padding: 18,
  display: 'flex', flexDirection: 'column' as const, gap: 14,
}

const FONTS: { id: TitleFont; label: string; family: string; weight: number }[] = [
  { id: 'SERIF', label: 'Serif', family: "'Playfair Display', Georgia, serif", weight: 800 },
  { id: 'CLEAN', label: 'Clean', family: "'Inter Tight', Inter, system-ui, sans-serif", weight: 800 },
  { id: 'CONDENSED', label: 'Condensed', family: "Oswald, 'Arial Narrow', sans-serif", weight: 700 },
]

const THEMES: { id: PageTheme; label: string; a: string; b: string }[] = [
  { id: 'NAVY_GOLD', label: 'Navy and gold', a: '#13202C', b: '#E9C37B' },
  { id: 'DAALI_BLUE', label: 'Daali blue', a: '#1D4ED8', b: '#0F5C4D' },
  { id: 'BLACK_WHITE', label: 'Black and white', a: '#0F1419', b: '#FFFFFF' },
]

export function EventEditor({
  draftId,
  initialEventId,
  initialFields,
  signedIn,
  hasCover,
  hadSections,
  claimOnMount,
}: {
  draftId: string
  initialEventId: string | null
  initialFields: EditorFields
  signedIn: boolean
  hasCover: boolean
  hadSections: boolean
  claimOnMount: boolean
}) {
  const [fields, setFields] = useState<EditorFields>(initialFields)
  /**
   * THE FORM STATE AS THE EVENT CURRENTLY HOLDS IT (12.53, ruling 1).
   *
   * `eventPatchBody` diffs against this, so an unchanged field is never sent -
   * which is what keeps a locked time zone from refusing an edit to a field
   * that is not locked, and what keeps a sections retry from re-sending details
   * that already landed (ruling 4). It starts at what the server read, because
   * that IS what the event holds, and moves forward only when a save lands.
   */
  const [savedFields, setSavedFields] = useState<EditorFields>(initialFields)
  const [eventId, setEventId] = useState<string | null>(initialEventId)
  const [step, setStep] = useState<EditorStepId>('details')
  const [errors, setErrors] = useState<FieldError[]>([])
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [partial, setPartial] = useState<string | null>(null)
  const [gone, setGone] = useState(false)
  const [additionalOn, setAdditionalOn] = useState(initialFields.additionalInfo.trim() !== '')
  const [confirmRemoveSections, setConfirmRemoveSections] = useState(false)
  const claimed = useRef(false)

  const set = <K extends keyof EditorFields>(key: K, value: EditorFields[K]) =>
    setFields((f) => ({ ...f, [key]: value }))

  /**
   * THE CLAIM. A signed-in organizer arriving with the anonymous cookie still
   * set: this GET is what A2's state-driven hook claims the draft on. Once,
   * guarded by a ref so a re-render cannot repeat it.
   */
  useEffect(() => {
    if (!claimOnMount || claimed.current) return
    claimed.current = true
    void fetch(`/api/events/drafts/${draftId}`, { method: 'GET' })
  }, [claimOnMount, draftId])

  /**
   * THE DEVICE ZONE IS THE FALLBACK, and only ever for an event that has no
   * zone at all (12.3, 12.52 ruling 7). A stored zone is never replaced: MANUAL
   * because the organizer chose it, AUTO because replacing it would move the
   * event for anyone who already read it. Unsaved until they save, like every
   * other field.
   */
  useEffect(() => {
    if (!shouldApplyDeviceZone(fields.timezone)) return
    const tz = deviceZone()
    if (!tz) return
    setFields((f) => ({ ...f, timezone: tz, timezoneSource: timezoneSourceFor('device') }))
  }, [fields.timezone])

  const steps = useMemo(() => editorSteps(fields, { hasCover, additionalOn }), [fields, hasCover, additionalOn])

  /**
   * THE ZONE LIST IS BUILT AFTER MOUNT, ON PURPOSE.
   *
   * It comes from `Intl`, and Node's time zone data and Chromium's are not the
   * same list with the same names - so rendering it on the server and again in
   * the browser produced a hydration mismatch and React threw the whole tree
   * away and rebuilt it. Until the effect runs, the control holds exactly the
   * saved zone, which the server and the client both render identically.
   */
  const [zones, setZones] = useState<{ id: string; text: string }[]>([])
  useEffect(() => {
    // The stored zone is seeded in so it always has an option of its own: a
    // select whose value matches nothing displays the first entry instead, and
    // the next save would move the event to it.
    setZones(zoneOptions(undefined, initialFields.timezone || deviceZone()))
  }, [initialFields.timezone])
  const errorFor = (field: string) => errors.find((e) => e.field === field)?.message ?? null
  const sectionErrors = errors.filter((e) => e.field.startsWith('details.sections'))

  function advance() {
    const order = steps.map((s) => s.id)
    const at = order.indexOf(step)
    if (at >= 0 && at < order.length - 1) setStep(order[at + 1])
  }

  /**
   * PUT the Sections step.
   *
   * It reports a failure and does NOT raise Board 3's "Your changes weren't
   * saved." - the caller decides what is true, because by the time this runs
   * the details may well have been saved (12.53, ruling 4).
   */
  async function saveSections(id: string): Promise<boolean> {
    const res = await fetch(`/api/events/${id}/sections`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sectionsBody(fields)),
    })
    const body = await res.json().catch(() => null)
    const out = classifySave(res.status, body)
    if (out.kind === 'FIELD_ERRORS') {
      setErrors((e) => [...e, ...out.errors])
      return false
    }
    if (out.kind === 'GONE') {
      setGone(true)
      return false
    }
    return out.kind === 'SAVED'
  }

  /**
   * The event is authoritative: the changed scalars, then the sections.
   *
   * Each half answers for itself (ruling 4), so a sections failure after a
   * successful details write is reported as what it is. `skipped` is the retry
   * path: the details patch is empty because they already match the event, so
   * no PATCH is sent at all.
   */
  async function saveToEvent(
    id: string,
    baseline: EditorFields | null = savedFields,
  ): Promise<{ details: SaveHalf; sections: SaveHalf }> {
    const patch = eventPatchBody(fields, baseline)
    const plan = plannedRequests({ patch, sectionsOwed: fields.sectionsOn || hadSections })
    const stop = { details: 'failed' as SaveHalf, sections: 'skipped' as SaveHalf }

    let details: SaveHalf = 'skipped'
    if (plan.includes('details')) {
      const res = await fetch(`/api/events/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      const body = await res.json().catch(() => null)
      const out = classifySave(res.status, body)

      if (out.kind === 'FIELD_ERRORS') {
        setErrors(out.errors)
        return stop
      }
      if (out.kind === 'GONE') {
        setGone(true)
        return stop
      }
      if (out.kind !== 'SAVED') {
        setSaveFailed(true)
        return stop
      }
      details = 'saved'
      // The details half is now what the event holds, whatever the sections do.
      setSavedFields(fields)
    }

    let sections: SaveHalf = 'skipped'
    if (plan.includes('sections')) {
      sections = (await saveSections(id)) ? 'saved' : 'failed'
    }
    return { details, sections }
  }

  /**
   * Before conversion the draft takes the scalars AND the sections in one
   * request, so the two halves of the save stand or fall together.
   */
  async function saveToDraft(): Promise<{ details: SaveHalf; sections: SaveHalf }> {
    const res = await fetch(`/api/events/drafts/${draftId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draftPatchBody(fields)),
    })
    const body = await res.json().catch(() => null)
    const out = classifySave(res.status, body)
    const stop = { details: 'failed' as SaveHalf, sections: 'skipped' as SaveHalf }

    switch (out.kind) {
      case 'SAVED':
        // A complete save by the owner converted it: adopt the event id, and
        // every later save goes there.
        if (out.eventId) setEventId(out.eventId)
        setSavedFields(fields)
        return { details: 'saved', sections: 'saved' }
      case 'RETARGET':
        // Converted by something else while this was in flight. Replay the
        // same payload - in full, with no baseline - against the event rather
        // than lose it.
        setEventId(out.eventId)
        return saveToEvent(out.eventId, null)
      case 'FIELD_ERRORS':
        setErrors(out.errors)
        return stop
      case 'GONE':
        setGone(true)
        return stop
      default:
        setSaveFailed(true)
        return stop
    }
  }

  async function save() {
    setErrors([])
    setSaveFailed(false)
    setSaved(false)
    setPartial(null)
    setSaving(true)
    try {
      const halves = eventId ? await saveToEvent(eventId) : await saveToDraft()
      // What the organizer is told is computed from what actually landed
      // (12.53, ruling 4), never from one half of it.
      const feedback = saveFeedback(halves.details, halves.sections)
      if (feedback.showSaved) setSaved(true)
      if (feedback.message) setPartial(feedback.message)
      if (feedback.advance) advance()
    } catch {
      setSaveFailed(true)
    } finally {
      setSaving(false)
    }
  }

  if (gone) {
    return (
      <EventsShell>
        <EventsHeader signedIn={signedIn} next="/events" />
        <DraftUnavailable />
        <EventsFooter />
      </EventsShell>
    )
  }

  /** Take the Sections step off the page. The rows go with it. */
  function removeSectionsStep() {
    setFields((f) => ({ ...f, sectionsOn: false, sections: [] }))
    setConfirmRemoveSections(false)
    setStep('details')
  }

  const sections = fields.sections
  const setSection = (i: number, patch: Partial<EditorSection>) =>
    setFields((f) => ({ ...f, sections: f.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) }))

  return (
    <EventsShell maxWidth={1240}>
      <EventsHeader signedIn={signedIn} next={`/events/drafts/${draftId}`} />

      <div className="grid gap-4 px-5 pb-8 lg:grid-cols-[230px_minmax(0,1fr)_280px]">
        {/* ---- STEPS, and "Add to your page" beneath them (3.4) ---- */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <nav aria-label="Steps" style={{ ...card, padding: 12, gap: 4 }}>
            {steps.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                aria-current={step === s.id ? 'step' : undefined}
                style={{
                  textAlign: 'left', minHeight: 44, border: 'none', borderRadius: 10, padding: '8px 10px',
                  background: step === s.id ? '#E8EEFC' : 'transparent', font: 'inherit',
                  color: step === s.id ? INK : MUTED, cursor: 'pointer',
                  display: 'flex', flexDirection: 'column', gap: 2,
                }}
              >
                <span style={{ fontSize: 15, fontWeight: 700 }}>{s.label}</span>
                {s.help ? <span style={{ fontSize: 12 }}>{s.help}</span> : null}
              </button>
            ))}
          </nav>

          <div style={{ ...card, padding: 14, gap: 10 }}>
            <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: '-0.01em' }}>Add to your page</span>
            <button
              type="button"
              onClick={() => {
                setAdditionalOn((on) => !on)
                setStep('additional')
              }}
              aria-pressed={additionalOn}
              style={{
                minHeight: 44, borderRadius: 10, border: `1px solid ${additionalOn ? INK : FIELD_EDGE}`,
                background: additionalOn ? INK : CARD, color: additionalOn ? '#FFFFFF' : INK,
                font: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer',
              }}
            >
              {additionalOn ? '✓ Additional Info' : '+ Additional Info'}
            </button>
          </div>

          {/* BOARD 3. The sign-in prompt: unsigned organizers only, subtle,
              never blocking (12.49 ruling 3). The exact approved wording. */}
          {signedIn ? null : (
            <p style={{ margin: 0, padding: '0 4px', fontSize: 13, lineHeight: 1.5, color: MUTED }}>
              Sign in to keep your draft and access it later.{' '}
              <Link
                href={`/sign-in?next=${encodeURIComponent(`/events/drafts/${draftId}`)}`}
                style={{ color: BLUE, fontWeight: 700 }}
              >
                Sign in
              </Link>
            </p>
          )}
        </aside>

        {/* ---- THE STEP ---- */}
        <main style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {step === 'details' ? (
            <>
              <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em', padding: '0 4px' }}>
                {firstStepHeading(hasCover)}
              </h1>
              {hasCover ? (
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: MUTED, padding: '0 4px' }}>
                  Double-check what we grabbed from your flyer. You can make adjustments here, or hit &rsquo;Scan different flyer&rsquo; if needed.
                </p>
              ) : null}

              <div style={card}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                  Event name
                  <input
                    type="text"
                    value={fields.title}
                    onChange={(e) => set('title', e.target.value)}
                    style={{ ...input, fontWeight: 700 }}
                  />
                </label>
                <FieldNote message={errorFor('title')} />

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: `1px solid #EFEDE8`, paddingTop: 14 }}>
                  <span style={label}>Date and time</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    <label style={{ flex: '1 1 100%', display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                      Date
                      <input type="date" value={fields.date} onChange={(e) => set('date', e.target.value)} style={input} />
                    </label>
                    <label style={{ flex: '1 1 120px', display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                      Starts
                      <input type="time" value={fields.start} onChange={(e) => set('start', e.target.value)} style={input} />
                    </label>
                    <label style={{ flex: '1 1 120px', display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                      Ends
                      <input type="time" value={fields.end} onChange={(e) => set('end', e.target.value)} style={input} />
                    </label>
                  </div>
                  <FieldNote message={errorFor('startsAt') ?? errorFor('endsAt')} />

                  <div style={{ background: SURFACE, borderRadius: 12, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                      Time zone
                      <select
                        value={fields.timezone}
                        onChange={(e) =>
                          setFields((f) =>
                            // Re-picking the zone it already has is not a
                            // change. Flipping the provenance on its own would
                            // be refused as a time zone change once a guest has
                            // RSVPed - over a selection that moved nothing.
                            e.target.value === f.timezone
                              ? f
                              : {
                                  ...f,
                                  timezone: e.target.value,
                                  // An explicit pick is MANUAL and is never
                                  // overwritten afterwards (12.5, C-2).
                                  timezoneSource: timezoneSourceFor('organizer'),
                                },
                          )
                        }
                        style={{ ...input, height: 48, padding: '0 10px' }}
                      >
                        {fields.timezone ? null : <option value="">Choose a time zone</option>}
                        {zones.length === 0 && fields.timezone ? (
                          <option value={fields.timezone}>{fields.timezone}</option>
                        ) : null}
                        {zones.map((z) => (
                          <option key={z.id} value={z.id}>{z.text}</option>
                        ))}
                      </select>
                    </label>
                    {/* No "ET" line beneath the field: the option now reads
                        "Eastern Time", so the short form would repeat it
                        (12.53, ruling 7). An immutability refusal can arrive
                        against either column, and both belong under this
                        control - they describe one decision. */}
                    <FieldNote message={errorFor('timezone') ?? errorFor('timezoneSource')} />
                  </div>
                </div>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                  Venue name
                  <input
                    type="text"
                    value={fields.venueName}
                    onChange={(e) => set('venueName', e.target.value)}
                    style={{ ...input, fontWeight: 700 }}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                  Address
                  <input
                    type="text"
                    value={fields.venueAddress}
                    onChange={(e) => set('venueAddress', e.target.value)}
                    placeholder="e.g., Rooftop at Peachtree, Atlanta, GA"
                    style={input}
                  />
                </label>
              </div>
            </>
          ) : null}

          {step === 'tickets' ? (
            <>
              <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em', padding: '0 4px' }}>
                Tickets
              </h1>
              <div style={card}>
                {/* 12.52 ruling 6: the selectable checkbox is HIDDEN in M1a
                    because there is no paid branch behind it; the fact stays,
                    as information. */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 16, fontWeight: 800 }}>This is a free event</span>
                  <span style={{ fontSize: 14, color: MUTED }}>Guests can RSVP at no cost.</span>
                </div>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label, borderTop: `1px solid #EFEDE8`, paddingTop: 14 }}>
                  How many?
                  <input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={fields.capacity}
                    onChange={(e) => set('capacity', e.target.value)}
                    style={input}
                  />
                </label>
                <FieldNote message={errorFor('capacity')} />
              </div>
            </>
          ) : null}

          {step === 'sections' ? (
            <>
              <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em', padding: '0 4px' }}>
                Sections &amp; VIP
              </h1>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: MUTED, padding: '0 4px' }}>
                Set up group sections or standalone VIP packages with their own pricing.
              </p>
              {sections.map((s, i) => (
                <div key={i} style={card}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    Name · not shown to guests
                    <input type="text" value={s.name} onChange={(e) => setSection(i, { name: e.target.value })} style={input} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    Number of guests
                    <input type="number" min={1} value={s.guests} onChange={(e) => setSection(i, { guests: e.target.value })} style={input} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    Price
                    <input type="number" min={0} step="0.01" value={s.price} onChange={(e) => setSection(i, { price: e.target.value })} style={input} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    How many?
                    <input type="number" min={1} value={s.quantity} onChange={(e) => setSection(i, { quantity: e.target.value })} style={input} />
                  </label>
                  <button
                    type="button"
                    onClick={() => setFields((f) => ({ ...f, sections: f.sections.filter((_, j) => j !== i) }))}
                    style={{
                      minHeight: 44, borderRadius: 10, border: `1px solid ${EDGE}`, background: CARD,
                      font: 'inherit', fontSize: 14, fontWeight: 600, color: INK, cursor: 'pointer',
                    }}
                  >
                    Remove this section
                  </button>
                </div>
              ))}
              {sectionErrors.length ? (
                <ul role="alert" style={{ margin: 0, paddingLeft: 18, fontSize: 14, color: INK }}>
                  {sectionErrors.map((e, i) => (
                    <li key={i}>{e.message}</li>
                  ))}
                </ul>
              ) : null}
              <button
                type="button"
                onClick={() =>
                  setFields((f) => ({
                    ...f,
                    sectionsOn: true,
                    sections: [...f.sections, { name: '', guests: '', price: '', quantity: '1' }],
                  }))
                }
                style={{
                  minHeight: 44, borderRadius: 10, border: `1.5px dashed ${BLUE}`, background: CARD,
                  color: BLUE, font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer',
                }}
              >
                + Add section
              </button>
              {/* 3.3: a step that is present must be completed, or removed.
                  Removing one that holds entered information asks first
                  (12.53, ruling 5); removing an empty one does not, because
                  there is no decision to make (ruling 7). */}
              <button
                type="button"
                onClick={() =>
                  sectionsHaveEntries(fields.sections)
                    ? setConfirmRemoveSections(true)
                    : removeSectionsStep()
                }
                style={{
                  minHeight: 44, border: 'none', background: 'transparent', font: 'inherit',
                  fontSize: 14, fontWeight: 600, color: MUTED, cursor: 'pointer',
                }}
              >
                Remove this step
              </button>
              {confirmRemoveSections ? (
                <div style={{ ...card, border: `2px solid ${INK}` }}>
                  <span style={{ fontSize: 16, fontWeight: 800 }}>Remove Sections &amp; VIP?</span>
                  <span style={{ fontSize: 14, color: MUTED }}>The sections you added will be removed from your page.</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      onClick={removeSectionsStep}
                      style={{ flex: 1, height: 44, borderRadius: 10, border: 'none', background: BLUE, color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveSections(false)}
                      style={{ flex: 1, height: 44, borderRadius: 10, border: `2px solid ${INK}`, background: CARD, color: INK, font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Keep it
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          {step === 'additional' ? (
            <>
              <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em', padding: '0 4px' }}>
                Additional Info
              </h1>
              <div style={card}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                  Anything else guests should know
                  <textarea
                    rows={6}
                    value={fields.additionalInfo}
                    onChange={(e) => set('additionalInfo', e.target.value)}
                    placeholder="Anything else guests should know. Try: All-white attire."
                    style={{ ...input, height: 'auto', padding: '14px', resize: 'none', lineHeight: 1.5 }}
                  />
                </label>
                <FieldNote message={errorFor('additionalInfo')} />
              </div>
            </>
          ) : null}

          {/* 12.53 ruling 4. The details landed and the sections did not: the
              approved wording, and the section edits are still on the screen
              to retry. Never "nothing was saved", which was false. */}
          {partial ? (
            <div role="alert" style={{ ...card, border: `2px solid ${INK}`, gap: 4 }}>
              <span style={{ fontSize: 15, lineHeight: 1.5, fontWeight: 600 }}>{partial}</span>
            </div>
          ) : null}

          {/* BOARD 3. A failed save, for transport and unreadable-body
              failures only - a validation error is a field error. */}
          {saveFailed ? (
            <div role="alert" style={{ ...card, border: `2px solid ${INK}`, gap: 4 }}>
              <span style={{ fontSize: 16, fontWeight: 800 }}>Your changes weren&rsquo;t saved.</span>
              <span style={{ fontSize: 14, color: MUTED }}>Check your connection and try again.</span>
            </div>
          ) : null}

          {/* Bottom bar: Back and Save and continue, centered (3.1). Preview
              takes Back's place on a phone in slice C, which owns it. */}
          <div style={{ display: 'flex', gap: 10, paddingTop: 6 }}>
            <button
              type="button"
              onClick={() => {
                const order = steps.map((s) => s.id)
                const at = order.indexOf(step)
                if (at > 0) setStep(order[at - 1])
              }}
              disabled={steps.findIndex((s) => s.id === step) <= 0}
              style={{
                flex: 1, height: 52, borderRadius: 12, border: `1.5px solid ${FIELD_EDGE}`,
                background: CARD, color: INK, font: 'inherit', fontSize: 15, fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              style={{
                flex: 2, height: 52, borderRadius: 12, border: 'none', background: BLUE,
                color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer',
              }}
            >
              {saving ? 'Saving…' : 'Save and continue'}
            </button>
          </div>
          {saved && !saveFailed && !partial ? (
            <span role="status" style={{ fontSize: 13, color: MUTED, textAlign: 'center' }}>Saved.</span>
          ) : null}
        </main>

        {/* ---- PAGE STYLE (12.18) ---- */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ ...card, gap: 12 }}>
            <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.01em' }}>Title font</span>
            {/* 12.53 ruling 2: the preview word was being clipped. Three fixed
                columns in a 280px rail left each tile about 56px of text while
                "Skyline" needs the best part of 80 - and Serif and Condensed
                clipped by different amounts, so the previews could not be
                compared, which is the only thing they are for.
                THE RAIL IS THE CONSTRAINT, NOT THE PHONE. Below `lg` this panel
                is full width and three tiles fit comfortably; in the 280px rail
                they never will, so there they stack. Same typography, same
                colors, same spacing - only the arrangement follows the width
                it is actually given. */}
            <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
              {FONTS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => set('titleFont', f.id)}
                  aria-pressed={fields.titleFont === f.id}
                  style={{
                    minHeight: 64, padding: '10px 10px', borderRadius: 12, minWidth: 0,
                    border: `2px solid ${fields.titleFont === f.id ? BLUE : EDGE}`, background: CARD,
                    color: INK, font: 'inherit', display: 'flex', flexDirection: 'column', gap: 6,
                    alignItems: 'flex-start', cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      fontFamily: f.family, fontSize: 19, fontWeight: f.weight, lineHeight: 1.15,
                      maxWidth: '100%',
                    }}
                  >
                    Skyline
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: MUTED }}>{f.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div style={{ ...card, gap: 12 }}>
            <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.01em' }}>Page colors</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFields((f) => ({ ...f, pageTheme: t.id }))}
                  aria-pressed={fields.pageTheme === t.id}
                  style={{
                    textAlign: 'left', minHeight: 64, padding: '10px 12px', borderRadius: 12,
                    border: `2px solid ${fields.pageTheme === t.id ? BLUE : EDGE}`, background: CARD,
                    color: INK, font: 'inherit', display: 'flex', flexDirection: 'column', gap: 8,
                    cursor: 'pointer',
                  }}
                >
                  <span aria-hidden="true" style={{ display: 'flex', gap: 6 }}>
                    <Swatch color={t.a} />
                    <Swatch color={t.b} />
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>{t.label}</span>
                </button>
              ))}
              <label
                style={{
                  minHeight: 64, padding: '10px 12px', borderRadius: 12,
                  border: `2px solid ${fields.pageTheme === 'CUSTOM' ? BLUE : EDGE}`, background: CARD,
                  boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 4,
                  fontSize: 13, fontWeight: 700,
                }}
              >
                <input
                  type="color"
                  value={fields.pageCustomColor}
                  onChange={(e) =>
                    setFields((f) => ({ ...f, pageTheme: 'CUSTOM', pageCustomColor: e.target.value }))
                  }
                  style={{ width: 44, height: 30, border: 'none', padding: 0, background: 'transparent' }}
                />
                Choose your own
              </label>
            </div>
            <FieldNote message={errorFor('pageCustomColor') ?? errorFor('pageTheme') ?? errorFor('titleFont')} />
            <span style={{ fontSize: 12, lineHeight: 1.5, color: MUTED }}>
              Whatever you pick, Daali keeps the button text readable.
            </span>
          </div>
        </aside>
      </div>

      <EventsFooter />
    </EventsShell>
  )
}

function Swatch({ color }: { color: string }) {
  return (
    <span
      style={{
        width: 22, height: 22, borderRadius: '50%', background: color,
        border: '1px solid #A6A29A', boxSizing: 'border-box',
      }}
    />
  )
}

function FieldNote({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <span role="alert" style={{ fontSize: 13, fontWeight: 600, color: INK }}>
      {message}
    </span>
  )
}
