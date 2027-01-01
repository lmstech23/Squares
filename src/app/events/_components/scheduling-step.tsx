'use client'

import { useState, type ReactNode } from 'react'
import { BLUE, CARD, EDGE, FIELD_EDGE, INK, MUTED, PAGE } from './chrome'
import { MONTHS, WEEKDAYS, formatClock, parseYmd, shortDay, type DateFlag } from '@/domain/seriesDates'
import { longDay, type PlanRow, type SchedulePlan } from '@/domain/scheduling/engine'
import { INITIAL_SCHEDULING_SETTINGS } from '@/domain/scheduling/settings'
import {
  UNTIL_MISSING, answerTime, choiceForDate, monthlyChoices, repeatChoices, repeats, scheduleProblem, toggleDate, withDifferentTimes,
  type Frequency, type RepeatFields, type RepeatState, type ScheduleProblemAt, type SlotRef,
} from '@/lib/events/repeatState'

/**
 * THE SCHEDULING STEP (G7; SCHEDULING-INTERFACE.md; the approved mockup of
 * December 19, §12.213: the V2 and V3 screens, placed as V4EditorScheduling).
 *
 * "When does your event happen?" with "Schedule" and "Your dates" side by side
 * on a desktop and stacked on a phone (`.sch-two`, events.css). The editor
 * shows NO guest page preview on this step (§12.211), and its own top bar, left
 * column, "Back" and "Save and continue" frame it: none of those are here.
 *
 * THE MOCKUP'S LAYOUT, THE EDITOR'S OWN COMPONENTS (§12.209, AC12;
 * SCHEDULING-INTERFACE.md §4): the editor's field style (FIELD_EDGE, 52px),
 * label and card are reused as they are. Where the mockup used a colour the
 * app does not have, the app's existing equivalent is used instead and
 * nothing new is introduced:
 *   the amber clock-change panel     -> the editor's slim-warning background and mark
 *   the red limit message and border -> the editor's warning ink and mark
 *   the light dividers and greys     -> EDGE and MUTED
 *   the triangle icon                -> the editor's round warning mark
 *
 * Every date, flag, "Skipped" and "Added to keep N sessions" comes from the
 * planner (`plan`, the same one publishing uses). This file calculates no date.
 *
 * §12.223-§12.228: "Repeat until" is a date field like "Starts on", empty by
 * default, with "Never end" as its own tick box (V5UntilDate, V5UntilNever);
 * the session-count ending is off the screen; the monthly and Custom dates
 * explanatory lines are gone; and every refused "Save and continue" says why
 * beside the field concerned (`scheduleProblem`, `data-refusal`).
 */

// The editor's slim-warning colours (editor.tsx WARN_BG, WARN_MARK, WARN_INK).
const WARN_BG = '#FBEFE9'
const WARN_MARK = '#B4381A'
const WARN_INK = '#8A2A12'

// The editor's own field label, field and card (editor.tsx `label`, `input`, `card`).
const fieldLabel = { fontSize: 13, fontWeight: 600, color: MUTED } as const
const field = {
  height: 52, width: '100%', boxSizing: 'border-box' as const, border: `1.5px solid ${FIELD_EDGE}`, borderRadius: 10,
  padding: '0 14px', font: 'inherit', fontSize: 16, background: CARD, color: INK,
}
const note = { fontSize: 13, lineHeight: 1.45, color: MUTED } as const
const linkButton = {
  alignSelf: 'flex-start' as const, minHeight: 32, padding: 0, border: 0, background: 'none', font: 'inherit',
  fontSize: 14, color: BLUE, cursor: 'pointer', textAlign: 'left' as const,
}
const card = {
  background: CARD, border: `1px solid ${EDGE}`, borderRadius: 14, padding: 18,
  display: 'flex', flexDirection: 'column' as const, gap: 14, minWidth: 0,
}
const cardTitle = { margin: 0, fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em', color: INK } as const
const radioRow = { display: 'flex', alignItems: 'center', gap: 12, minHeight: 36, fontSize: 15, color: INK, cursor: 'pointer' } as const
const radio = { width: 18, height: 18, margin: 0, accentColor: BLUE, flex: 'none' } as const

const SHOWN = 8
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]
const DAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

/** "6 PM", "2:30 AM" - the dates list's short times (V2Weekly). */
export const shortClock = (hhmm: string) => formatClock(hhmm).replace(':00 ', ' ')
export const shortRange = (start: string, end: string) => (end ? `${shortClock(start)} – ${shortClock(end)}` : shortClock(start))
const addMinutes = (hhmm: string, m: number) => {
  const t = /^(\d{2}):(\d{2})$/.exec(hhmm)
  if (!t) return hhmm
  const n = ((Number(t[1]) * 60 + Number(t[2]) + m) % 1440 + 1440) % 1440
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
}
const zoneAbbr = (at: Date, timeZone: string) => {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' }).formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? ''
  } catch { return '' }
}
/** "HH:MM" of an instant in the event's zone. */
export const localClock = (at: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).formatToParts(at)
  return `${parts.find((p) => p.type === 'hour')!.value}:${parts.find((p) => p.type === 'minute')!.value}`
}
const monthOf = (date: string) => { const p = parseYmd(date)!; return `${MONTHS[p.m - 1]} ${p.y}` }

/** The editor's round warning mark (editor.tsx, the slim warning), at a size. */
function WarnMark({ size = 16 }: { size?: number }) {
  return (
    <span aria-hidden="true" style={{
      flex: 'none', width: size, height: size, marginTop: 2, borderRadius: '50%', background: WARN_MARK, color: '#FFFFFF',
      fontSize: Math.round(size * 0.68), fontWeight: 800, lineHeight: `${size}px`, textAlign: 'center',
    }}>!</span>
  )
}

/** A refused "Save and continue", beside its field (§12.228): the editor's warning ink and mark. */
function Refusal({ message }: { message: string }) {
  return (
    <div role="alert" data-refusal style={{ display: 'flex', gap: 6, fontSize: 13, lineHeight: 1.45, color: WARN_INK }}>
      <WarnMark size={14} /><span>{message}</span>
    </div>
  )
}
const flagged = { border: `2px solid ${WARN_MARK}` }

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, ...fieldLabel }}>
      {label}
      {children}
    </label>
  )
}

export function SchedulingStep({
  value, onChange, fields, plan, zoneText, attention = false, locked = false,
}: {
  value: RepeatState
  onChange: (next: RepeatState) => void
  /** The event's own date, times and zone (Verify Details). */
  fields: RepeatFields
  /** From the same planner publishing uses. */
  plan: SchedulePlan | null
  /** "Eastern Time": the zone as Verify Details names it. */
  zoneText: string
  /**
   * "Save and continue" was pressed with the schedule unfinished (AC10): what
   * stops it is said in plain words beside the field concerned (§12.228).
   */
  attention?: boolean
  /** Published: the host's schedule shows and nothing in it can be changed (R4 and R5 are later). */
  locked?: boolean
}) {
  const [showAll, setShowAll] = useState(false)
  const [another, setAnother] = useState<string | null>(null)
  const s = value
  const set = (patch: Partial<RepeatState>) => onChange({ ...s, ...patch })
  const weekly = s.frequency === 'WEEKLY' || s.frequency === 'EVERY_TWO_WEEKS'
  const endingErrors = (plan?.errors ?? []).filter((e) => e.field === 'schedule.ending')
  const otherErrors = (plan?.errors ?? []).filter((e) => e.field !== 'schedule.ending')
  const never = s.ending === 'NEVER'
  // The planner's "not chosen yet" is said as "Choose a date, or tick Never end."
  // and only when "Save and continue" is pressed: the empty field is the default.
  const untilErrors = endingErrors.filter((e) => e.message !== UNTIL_MISSING)
  const problem = attention ? scheduleProblem(s, plan) : null
  const refusalAt = (at: ScheduleProblemAt) => (problem && problem.at === at ? <Refusal message={problem.message} /> : null)

  const timePair = (start: string, end: string, onTimes: (start: string, end: string) => void, name: string, label: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
      <input type="time" aria-label={`${label} starts`} data-field={`${name}-start`} value={start} onChange={(e) => onTimes(e.target.value, end)}
        style={{ ...field, flex: '1 1 0', minWidth: 0, ...(problem && (problem.at === 'time' || problem.at === 'dates') && !start ? flagged : {}) }} />
      <span aria-hidden="true" style={{ color: MUTED }}>–</span>
      <input type="time" aria-label={`${label} ends`} data-field={`${name}-end`} value={end} onChange={(e) => onTimes(start, e.target.value)} style={{ ...field, flex: '1 1 0', minWidth: 0 }} />
    </div>
  )
  const startsOn = (
    <Field label="Starts on">
      <input type="date" data-field="schedule-starts-on" value={s.startsOn} onChange={(e) => set({ startsOn: e.target.value })} style={{ ...field, ...(problem?.at === 'startsOn' ? flagged : {}) }} />
    </Field>
  )
  const startsOnBlock = <>{startsOn}{refusalAt('startsOn')}</>

  // ---------------------------------------------------------- Schedule --
  const schedule = (
    <section style={card} data-card="schedule">
      <h2 style={cardTitle}>Schedule</h2>
      {s.frequency === '' && fields.date ? (
        <div data-carry-in style={{ background: '#E8EEFC', borderRadius: 8, padding: '10px 12px', fontSize: 13, lineHeight: 1.45, color: INK }}>
          <strong style={{ fontWeight: 600 }}>From Verify Details:</strong>{' '}
          {[`${shortDay(fields.date)}, ${parseYmd(fields.date)?.y ?? ''}`, fields.start ? (fields.end ? `${formatClock(fields.start)} – ${formatClock(fields.end)}` : formatClock(fields.start)) : '', zoneText]
            .filter(Boolean).join(' · ')}
        </div>
      ) : null}

      <Field label="Frequency">
        {/* First open shows "One time": a schedule is never assumed (V3CarryIn). */}
        <select data-field="schedule-frequency" value={s.frequency === '' ? 'ONE_TIME' : s.frequency}
          onChange={(e) => {
            const frequency = e.target.value as Frequency
            // Custom dates start from the date already chosen (V2Custom's first row).
            const custom = frequency === 'CUSTOM' && s.custom.length === 0 && s.startsOn ? [{ date: s.startsOn, start: s.start, end: s.end }] : s.custom
            set({ frequency, custom })
          }} style={{ ...field, padding: '0 10px 0 14px' }}>
          {repeatChoices(s.startsOn).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Field>
      {s.frequency === 'ONE_TIME' ? (
        <div style={note}>“One time” keeps the event as a single date. No dates list is shown and nothing repeats.</div>
      ) : null}

      {weekly ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={fieldLabel}>Repeat on</div>
          <div style={{ display: 'flex', gap: 2 }} role="group" aria-label="Repeat on">
            {DAY_ORDER.map((d) => {
              const on = s.weekdays.includes(d)
              return (
                <button key={d} type="button" aria-pressed={on} aria-label={WEEKDAYS[d]} data-day={d}
                  onClick={() => set({ weekdays: on ? s.weekdays.filter((x) => x !== d) : [...s.weekdays, d].sort((a, b) => a - b) })}
                  style={{
                    flex: '1 1 0', minWidth: 0, height: 44, border: 0, borderRadius: 10, font: 'inherit', fontSize: 15, cursor: 'pointer',
                    background: on ? BLUE : 'transparent', color: on ? '#FFFFFF' : INK, fontWeight: on ? 600 : 400,
                  }}>
                  {DAY_LETTER[d]}
                </button>
              )
            })}
          </div>
          {refusalAt('weekdays')}
        </div>
      ) : null}

      {s.frequency === 'MONTHLY' ? (
        <>
          {startsOnBlock}
          <div role="radiogroup" aria-label="Repeat on" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={fieldLabel}>Repeat on</div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {monthlyChoices(s.startsOn).map((c) => (
                <label key={c.value} style={{ ...radioRow, gap: 10 }}>
                  <input type="radio" name="schedule-monthly" checked={choiceForDate(s.monthly, s.startsOn) === c.value} onChange={() => set({ monthly: c.value })} style={radio} />
                  {c.label}
                </label>
              ))}
            </div>
          </div>
        </>
      ) : null}

      {s.frequency !== 'MONTHLY' && s.frequency !== 'CUSTOM' && s.frequency !== 'ONE_TIME' ? startsOnBlock : null}

      {s.frequency === 'CUSTOM' ? (
        <>
          {s.custom.map((c, i) => (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 44px', gap: 4, alignItems: 'end', paddingBottom: 12, borderBottom: `1px solid ${EDGE}` }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
                <Field label="Date">
                  <input type="date" value={c.date} data-field={`schedule-custom-${i}-date`} onChange={(e) => set({ custom: s.custom.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)) })}
                    style={{ ...field, ...(problem?.at === 'dates' && !parseYmd(c.date) ? flagged : {}) }} />
                </Field>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={fieldLabel}>Session time</div>
                  {timePair(c.start, c.end, (start, end) => set({ custom: s.custom.map((x, j) => (j === i ? { ...x, start, end } : x)) }), `schedule-custom-${i}`, 'Session time')}
                </div>
              </div>
              <button type="button" aria-label={c.date ? `Remove ${shortDay(c.date)}` : 'Remove this date'}
                onClick={() => set({ custom: s.custom.filter((_, j) => j !== i) })}
                style={{ width: 44, height: 44, border: 0, background: 'none', color: MUTED, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
          ))}
          <button type="button" style={linkButton}
            onClick={() => set({ custom: [...s.custom, { date: '', start: s.custom[s.custom.length - 1]?.start ?? s.start, end: s.custom[s.custom.length - 1]?.end ?? s.end }] })}>
            + Add a date
          </button>
          {refusalAt('dates')}
        </>
      ) : null}

      {s.frequency !== 'CUSTOM' && s.frequency !== 'ONE_TIME' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={fieldLabel}>Session time</div>
          {s.differentTimes && weekly
            ? [...s.weekdays].sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b)).map((d) => (
                <div key={d} className="sch-daytime">
                  <span style={{ fontSize: 14, color: INK }}>{WEEKDAYS[d]}</span>
                  {timePair(s.dayTimes[d]?.start ?? s.start, s.dayTimes[d]?.end ?? s.end, (start, end) => set({ dayTimes: { ...s.dayTimes, [d]: { start, end } } }), `schedule-day-${d}`, WEEKDAYS[d])}
                </div>
              ))
            : timePair(s.start, s.end, (start, end) => set({ start, end }), 'schedule-session', 'Session time')}
          {refusalAt('time')}
        </div>
      ) : null}
      {weekly ? (
        s.differentTimes ? (
          <button type="button" style={linkButton} onClick={() => onChange(withDifferentTimes(s, false))}>Use one time for all days</button>
        ) : (
          <button type="button" style={linkButton}
            onClick={() => onChange(withDifferentTimes(s, true))}>
            + Different times for other days
          </button>
        )
      ) : null}

      {repeats(s) && s.frequency !== 'CUSTOM' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {/* "Repeat until": the same date field as "Starts on", empty by default (§12.223-§12.225). */}
          <Field label="Repeat until">
            <input type="date" data-field="schedule-until" disabled={never} value={never ? '' : s.until}
              aria-invalid={!never && (untilErrors.length > 0 || problem?.at === 'until')}
              onChange={(e) => set({ until: e.target.value, ending: parseYmd(e.target.value) ? 'ON_DATE' : null })}
              style={{
                ...field,
                ...(never ? { background: PAGE, color: MUTED, cursor: 'default' } : {}),
                ...(!never && (untilErrors.length > 0 || problem?.at === 'until') ? flagged : {}),
              }} />
          </Field>
          {/* "Never end", its own selection (§12.224), in the editor's checkbox style. */}
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontSize: 15, color: INK, cursor: 'pointer', alignSelf: 'flex-start' }}>
            <input type="checkbox" data-field="schedule-never-end" checked={never}
              onChange={(e) => set({ ending: e.target.checked ? 'NEVER' : parseYmd(s.until) ? 'ON_DATE' : null })}
              style={{ width: 18, height: 18, margin: 0, accentColor: BLUE, flex: 'none' }} />
            Never end
          </label>
          {never ? (
            <div style={note} data-never-end-note>
              Daali creates your sessions for the next {INITIAL_SCHEDULING_SETTINGS.horizonMonths} months, up to {INITIAL_SCHEDULING_SETTINGS.upcomingMax}.
            </div>
          ) : null}
          {(never ? [] : untilErrors).filter((e) => e.message !== problem?.message).map((e) => (
            <div key={e.message} role="alert" style={{ display: 'flex', gap: 6, fontSize: 13, lineHeight: 1.45, color: WARN_INK }}>
              <WarnMark size={14} /><span>{e.message}</span>
            </div>
          ))}
          {refusalAt('until')}
        </div>
      ) : null}
      {replacementNote(plan, s)}
      {/* With "Never end", its own line says how far Daali creates sessions (V5UntilNever). */}
      {(plan?.notes ?? []).filter((n) => !(never && (n.startsWith('Dates stop at') || n.startsWith('A schedule can have up to')))).map((n) => <div key={n} style={note}>{n}</div>)}
      {zoneText ? <div style={note}>Time zone: {zoneText}</div> : null}
    </section>
  )

  // -------------------------------------------------------- Your dates --
  const rows = plan?.rows ?? []
  const first: SlotRef | null = plan?.created[0] ? { rule: plan.created[0].ruleKey, date: plan.created[0].slotDate } : null
  const shownRows = showAll ? rows : rows.slice(0, SHOWN)
  const hidden = rows.slice(SHOWN)
  const groupByYear = s.frequency === 'MONTHLY'
  const unresolved = plan?.unresolved ?? 0
  const horizonCut = (plan?.notes ?? []).some((n) => n.startsWith('Dates stop at'))
  const created = plan?.created ?? []
  const header = !plan || created.length === 0 || endingErrors.length
    ? null
    : unresolved > 0
      ? `${unresolved} ${unresolved === 1 ? 'session needs' : 'sessions need'} your attention`
      : [
          `${created.length} ${created.length === 1 ? 'session' : 'sessions'} will be created`,
          plan.skippedCount ? `${plan.skippedCount} skipped` : '',
          horizonCut || never ? `last date ${longDay(created[created.length - 1].slotDate)}` : '',
        ].filter(Boolean).join(' · ')

  const rowTimes = (r: PlanRow) => {
    // The planner's own instants once every time on the date is known; while a
    // clock-change time is unanswered, the times as chosen (V2Clock: "11 PM – 2:30 AM").
    const unanswered = r.flags.some((f) => !f.resolved)
    if (!unanswered && r.startsAt && fields.timezone) {
      const a = shortClock(localClock(r.startsAt, fields.timezone))
      return r.endsAt ? `${a} – ${shortClock(localClock(r.endsAt, fields.timezone))}` : a
    }
    if (s.frequency === 'CUSTOM') { const c = s.custom.find((x) => `c${x.date}` === r.ruleKey); return c ? shortRange(c.start, c.end) : '' }
    if (s.differentTimes) { const t = s.dayTimes[r.ruleKey.slice(1)]; return t ? shortRange(t.start, t.end) : '' }
    return shortRange(s.start, s.end)
  }

  // The refusal for an unanswered clock-change night sits in the first such panel shown.
  const firstUnresolvedRow = shownRows.find((r) => r.included && r.flags.some((f) => !f.resolved))
  const firstUnresolvedFlag = firstUnresolvedRow?.flags.find((f) => !f.resolved)
  const firstUnresolved = firstUnresolvedRow && firstUnresolvedFlag ? `${firstUnresolvedRow.ruleKey}|${firstUnresolvedRow.slotDate}|${firstUnresolvedFlag.which}` : null
  const flagPanel = (r: PlanRow, f: DateFlag) => {
    const slot = { rule: r.ruleKey, date: r.slotDate }
    const clock = formatClock(f.clock)
    const answer = s.times.find((x) => x.rule === slot.rule && x.date === slot.date)?.[f.which]
    const pick = (a: { time?: string; which?: 'EARLIER' | 'LATER' }) => onChange(answerTime(s, slot, f.which, a))
    const key = `${slot.rule}|${slot.date}|${f.which}`
    const name = `clock-${key}`
    const offered = [-60, 30, 60].map((m) => addMinutes(f.clock, m))
    const anotherOn = another === key || (answer?.time !== undefined && !offered.includes(answer.time))
    const skip = (
      <label style={radioRow}>
        <input type="radio" name={name} checked={false} onChange={() => onChange(toggleDate(s, slot, first))} style={radio} />
        Skip this date
      </label>
    )
    return (
      <div key={f.which} data-clock-change={f.kind} style={{ margin: '0 0 12px', background: WARN_BG, borderRadius: 8, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8, fontSize: 14, lineHeight: 1.45, color: INK }}>
          <WarnMark />
          <span>{f.kind === 'GAP' ? `Clocks go forward that night, so ${clock} doesn’t exist.` : `Clocks go back that night, so ${clock} happens twice.`}</span>
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, color: MUTED, marginTop: 4 }}>
          {f.kind === 'GAP'
            ? `Choose ${f.which === 'end' ? 'an end' : 'a start'} time for this date`
            : `Choose which ${clock} ${f.which === 'end' ? 'ends' : 'starts'} this date`}
        </div>
        {firstUnresolved === key ? refusalAt('clock') : null}
        {f.kind === 'GAP' ? (
          <>
            {offered.map((t) => (
              <label key={t} style={radioRow}>
                <input type="radio" name={name} checked={!anotherOn && answer?.time === t} onChange={() => { setAnother(null); pick({ time: t }) }} style={radio} />
                {formatClock(t)}
              </label>
            ))}
            <label style={radioRow}>
              <input type="radio" name={name} checked={anotherOn} onChange={() => setAnother(key)} style={radio} />
              Another time
            </label>
            {anotherOn ? (
              <input type="time" aria-label="Another time" value={answer?.time ?? ''} onChange={(e) => pick({ time: e.target.value })} style={{ ...field, maxWidth: 200, marginLeft: 30 }} />
            ) : null}
            {skip}
            {f.answerProblem ? <div role="alert" style={{ fontSize: 13, color: WARN_INK }}>{f.answerProblem}</div> : null}
          </>
        ) : (
          <>
            <label style={radioRow}>
              <input type="radio" name={name} checked={answer?.which === 'EARLIER'} onChange={() => pick({ which: 'EARLIER' })} style={radio} />
              {clock} {f.earlier ? zoneAbbr(f.earlier, fields.timezone) : ''} (the first)
            </label>
            <label style={radioRow}>
              <input type="radio" name={name} checked={answer?.which === 'LATER'} onChange={() => pick({ which: 'LATER' })} style={radio} />
              {clock} {f.later ? zoneAbbr(f.later, fields.timezone) : ''} (the second, one hour later)
            </label>
            {skip}
          </>
        )}
      </div>
    )
  }

  const groups: { heading: string; rows: PlanRow[] }[] = []
  for (const r of shownRows) {
    const heading = groupByYear ? String(parseYmd(r.slotDate)!.y) : monthOf(r.slotDate)
    if (groups.length && groups[groups.length - 1].heading === heading) groups[groups.length - 1].rows.push(r)
    else groups.push({ heading, rows: [r] })
  }
  const hiddenMonths = new Set(hidden.map((r) => monthOf(r.slotDate)))
  const moreLabel = hidden.length
    ? `Show ${hidden.length} more${!groupByYear && hiddenMonths.size === 1 ? ` in ${MONTHS[parseYmd(hidden[0].slotDate)!.m - 1]}` : ''}`
    : ''

  // The planner's own messages for the dates; a refusal pointing here is shown
  // once, as the refusal, with the others below it.
  const datesRefusal = (
    <>
      {refusalAt('yourDates')}
      {/* An unanswered night beyond the dates shown: said here instead of in its panel. */}
      {!firstUnresolved ? refusalAt('clock') : null}
      {otherErrors.filter((e) => !(problem?.at === 'yourDates' && e.message === problem.message)).map((e) => (
        <div key={e.message} role="alert" style={{ fontSize: 13, lineHeight: 1.45, color: WARN_INK }}>{e.message}</div>
      ))}
    </>
  )
  const yourDates = s.frequency === 'ONE_TIME' ? null : (
    <section style={card} data-card="your-dates">
      <h2 style={cardTitle}>Your dates</h2>
      {s.frequency === '' ? (
        <>
          <div style={note}>1 session</div>
          <div style={{ height: 1, background: EDGE }} />
          {fields.date ? (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: INK, padding: '6px 0 4px' }}>{monthOf(fields.date)}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '11px 0', borderBottom: `1px solid ${EDGE}`, fontSize: 14, color: INK }}>
                {shortDay(fields.date)}
                {fields.start ? <span style={{ fontSize: 13, color: MUTED }}>{shortRange(fields.start, fields.end)}</span> : null}
              </div>
            </div>
          ) : null}
          <div style={note}>Choose a frequency to add more dates.</div>
        </>
      ) : header === null ? (
        <>
          <div style={note}>No sessions yet</div>
          <div style={note}>Your dates will show here once the schedule fits.</div>
          {datesRefusal}
        </>
      ) : (
        <>
          <div style={unresolved > 0 && attention ? { ...note, color: WARN_INK, fontWeight: 600 } : note} role={unresolved > 0 && attention ? 'alert' : undefined} data-dates-header>{header}</div>
          {datesRefusal}
          <div style={{ height: 1, background: EDGE }} />
          <div>
            {groups.map((g) => (
              <div key={g.heading} style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ fontSize: 15, fontWeight: 600, color: INK, padding: '6px 0 4px' }}>{g.heading}</div>
                {g.rows.map((r) => (
                  <div key={`${r.ruleKey}|${r.slotDate}`}>
                    <label data-date-row={r.slotDate} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '11px 0', borderBottom: `1px solid ${EDGE}`, color: r.included ? INK : MUTED, cursor: 'pointer' }}>
                      {/* The first session stays ticked: change Starts on instead (the planner refuses unticking it). */}
                      <input type="checkbox" checked={r.included}
                        onChange={() => onChange(toggleDate(s, { rule: r.ruleKey, date: r.slotDate }, first))}
                        style={{ width: 16, height: 16, margin: '3px 0 0', accentColor: BLUE, flex: 'none' }} />
                      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 14 }}>
                        {shortDay(r.slotDate)}
                        {r.included
                          ? <span style={{ fontSize: 13, color: MUTED }}>{rowTimes(r)}</span>
                          : <span style={{ fontSize: 13, fontWeight: 600, color: INK }}>Skipped</span>}
                        {r.included && r.addedFor ? <span style={{ fontSize: 13, fontWeight: 600, color: BLUE }}>Added to keep {created.length} sessions</span> : null}
                      </span>
                    </label>
                    {r.included && r.flags.some((f) => !f.resolved || f.answerProblem) ? (
                      <>
                        <div style={{ paddingTop: 12 }}>{r.flags.filter((f) => !f.resolved || f.answerProblem).map((f) => flagPanel(r, f))}</div>
                        <div style={{ height: 1, background: EDGE }} />
                      </>
                    ) : null}
                  </div>
                ))}
              </div>
            ))}
          </div>
          {!showAll && hidden.length ? <button type="button" style={linkButton} onClick={() => setShowAll(true)}>{moreLabel}</button> : null}
          <div style={note}>{s.frequency === 'CUSTOM' ? 'Each date gets its own guest list and link.' : 'Uncheck any date you want to skip.'}</div>
        </>
      )}
    </section>
  )

  return (
    <div data-scheduling-step style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0 4px' }}>
        <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.03em', color: INK }}>When does your event happen?</h1>
        <div style={{ fontSize: 15, color: MUTED }}>Set your schedule and choose the dates you want to offer.</div>
      </div>
      <fieldset disabled={locked} data-schedule-locked={locked ? '' : undefined} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <div className="sch-two">
          {schedule}
          {yourDates}
        </div>
      </fieldset>
    </div>
  )
}

/** "You skipped 1 date, so 1 later date was added to keep 8 sessions." (V3Replace) */
function replacementNote(plan: SchedulePlan | null, s: RepeatState) {
  if (!plan || s.ending !== 'AFTER_COUNT') return null
  const n = plan.created.filter((r) => r.addedFor).length
  if (!n) return null
  return (
    <div style={note}>
      You skipped {n} {n === 1 ? 'date' : 'dates'}, so {n} later {n === 1 ? 'date was' : 'dates were'} added to keep {plan.created.length} {plan.created.length === 1 ? 'session' : 'sessions'}.
    </div>
  )
}

/** Shared with the published schedule (R4): the same refusal beside a control, the same field. */
export { Refusal, field as scheduleField }
