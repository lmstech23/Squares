'use client'

import { BLUE, CARD, FIELD_EDGE, INK, MUTED, SURFACE } from './chrome'
import { flagSentence, formatClock, rowLine, SERIES_MAX, shortDay, type DateFlag } from '@/domain/seriesDates'
import {
  answerTime, choiceForDate, repeatBody, repeatChoices, repeatPlan, toggleDate,
  type RepeatFields, type RepeatState,
} from '@/lib/events/repeatState'

/**
 * "DOES THIS EVENT REPEAT?" ON VERIFY DETAILS (R1; R1-SCOPE 2.1 and 2.2,
 * §12.187 answer 3). Under the Time zone box, inside the same card, once a
 * Date is filled in:
 *   - the drop-down, worded from the date ("Every week on Friday", "Monthly
 *     on the second Friday", "Monthly on the 11th"; "last" and "fifth" for a
 *     5th weekday). "Does not repeat" is the default;
 *   - "Ends": "After [ ] dates" or "On [ ]", neither pre-selected, with "Up to
 *     12 dates, including this one.";
 *   - "Dates": every date, ticked, the original first and fixed; an unticked
 *     date stays greyed as "Not created", and with "After N dates" the date
 *     that takes its place says "Added because <date> is unticked";
 *   - a date on a clock-change night is flagged with the reason and must be
 *     given a valid time (or which of the two) or unticked. Nothing is moved.
 * Nothing is created here; the choice is saved with the step and the dates are
 * created when the event is published.
 */
export function RepeatPicker({
  fields,
  value,
  onChange,
  locked,
}: {
  fields: RepeatFields
  value: RepeatState
  onChange: (next: RepeatState) => void
  /** Published, or a date of a series: the repeat can't be changed here. */
  locked: boolean
}) {
  if (!fields.date) return null
  const label = { fontSize: 13, fontWeight: 600, color: MUTED } as const
  const select = {
    height: 48, width: '100%', boxSizing: 'border-box' as const, border: `1.5px solid ${FIELD_EDGE}`,
    borderRadius: 10, padding: '0 10px', font: 'inherit', fontSize: 16, background: CARD, color: INK,
  }
  const choice = choiceForDate(value.choice, fields.date)
  if (locked) {
    return null
  }
  const plan = choice ? repeatPlan({ ...value, choice }, fields) : null
  const body = choice ? repeatBody({ ...value, choice }, fields) : null
  const set = (patch: Partial<RepeatState>) => onChange({ ...value, choice, ...patch })
  const untickedShown = plan ? plan.rows.filter((r) => !r.included).length : 0

  return (
    <div data-repeat-picker style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
        Does this event repeat?
        <select data-field="repeat" value={choice} onChange={(e) => onChange({ ...value, choice: e.target.value })} style={select}>
          {repeatChoices(fields.date).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>

      {choice ? (
        <>
          {!fields.start ? (
            <span style={{ fontSize: 14, color: MUTED }}>Add a start time to see the dates.</span>
          ) : null}

          <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <legend style={{ ...label, padding: 0, marginBottom: 6 }}>Ends</legend>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, color: INK, flexWrap: 'wrap' }}>
              <input type="radio" name="repeat-ending" checked={value.ending === 'AFTER_COUNT'} onChange={() => set({ ending: 'AFTER_COUNT' })} />
              After
              <input
                type="number" inputMode="numeric" min={2} max={SERIES_MAX} data-field="repeat-count"
                value={value.count}
                onFocus={() => { if (value.ending !== 'AFTER_COUNT') set({ ending: 'AFTER_COUNT' }) }}
                onChange={(e) => set({ ending: 'AFTER_COUNT', count: e.target.value.replace(/\D/g, '').slice(0, 2) })}
                style={{ ...select, width: 76, height: 40 }}
                aria-label="Number of dates"
              />
              dates
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, color: INK, flexWrap: 'wrap' }}>
              <input type="radio" name="repeat-ending" checked={value.ending === 'ON_DATE'} onChange={() => set({ ending: 'ON_DATE' })} />
              On
              <input
                type="date" data-field="repeat-until" value={value.until} min={fields.date}
                onFocus={() => { if (value.ending !== 'ON_DATE') set({ ending: 'ON_DATE' }) }}
                onChange={(e) => set({ ending: 'ON_DATE', until: e.target.value })}
                style={{ ...select, width: 'auto', height: 40 }}
                aria-label="Last day"
              />
            </label>
            <span style={{ fontSize: 13, color: MUTED }}>Up to {SERIES_MAX} dates, including this one.</span>
          </fieldset>

          {plan && value.ending && body ? (
            <div data-repeat-dates style={{ background: SURFACE, borderRadius: 12, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ ...label }}>Dates</span>
              {plan.created.length ? (
                <span style={{ fontSize: 14, color: INK }}>
                  These dates will be created when you publish. {plan.created.length} {plan.created.length === 1 ? 'date' : 'dates'}
                  {untickedShown ? `, ${untickedShown} unticked` : ''}.
                </span>
              ) : null}
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {plan.rows.map((r) => (
                  <li key={r.date} data-repeat-date={r.date} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 15, color: r.included ? INK : MUTED }}>
                      <input
                        type="checkbox" checked={r.included} disabled={r.original}
                        onChange={() => onChange(toggleDate({ ...value, choice }, r.date, fields.date))}
                        aria-label={r.original ? `${shortDay(r.date)} (this event's date)` : `Create ${shortDay(r.date)}`}
                        style={{ marginTop: 4, flex: 'none' }}
                      />
                      {/* The date's own column: its line, then what is special
                          about it, so a label never reads as belonging to the
                          next date when it wraps on a phone. */}
                      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                        <span style={{ textDecoration: r.included ? 'none' : 'line-through' }}>
                          {rowLine(r, { startTime: fields.start, endTime: fields.end || null, timezone: fields.timezone, times: value.times })}
                        </span>
                        {!r.included ? <span style={{ fontSize: 13, fontWeight: 600 }}>Not created</span> : null}
                        {r.addedFor ? (
                          <span data-repeat-added style={{ fontSize: 13, fontWeight: 700, color: BLUE }}>
                            Added because {shortDay(r.addedFor)} is unticked
                          </span>
                        ) : null}
                      </span>
                    </label>
                    {r.flags.map((f) => (
                      <FlagBox
                        key={f.which}
                        flag={f}
                        timezone={fields.timezone}
                        answer={value.times[r.date]?.[f.which]}
                        onAnswer={(a) => onChange(answerTime({ ...value, choice }, r.date, f.which, a))}
                      />
                    ))}
                  </li>
                ))}
              </ul>
              {plan.notes.map((n) => (
                <span key={n} style={{ fontSize: 13, color: MUTED }}>{n}</span>
              ))}
            </div>
          ) : null}

          {plan && value.ending
            ? plan.errors.map((e) => (
                <span key={e.field + e.message} role="alert" style={{ fontSize: 13, fontWeight: 700, color: '#8A2A12' }}>{e.message}</span>
              ))
            : null}
        </>
      ) : null}
    </div>
  )
}

/** One flagged time on a clock-change night (R1-SCOPE 2.2). */
function FlagBox({
  flag, timezone, answer, onAnswer,
}: {
  flag: DateFlag
  timezone: string
  answer: { time?: string; which?: 'EARLIER' | 'LATER' } | undefined
  onAnswer: (a: { time?: string; which?: 'EARLIER' | 'LATER' } | null) => void
}) {
  const box = {
    background: flag.resolved ? '#EEF6F1' : '#FFF6E5', border: `1px solid ${flag.resolved ? '#BFDCCB' : '#E9C46A'}`,
    borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column' as const, gap: 8, marginLeft: 26,
  }
  const zoneAt = (at: Date | undefined) => {
    if (!at) return ''
    try {
      return new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'short' }).formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? ''
    } catch {
      return ''
    }
  }
  return (
    <div data-repeat-flag={flag.kind} role={flag.resolved ? undefined : 'alert'} style={box}>
      <span style={{ fontSize: 14, color: INK }}>{flagSentence(flag)}</span>
      {flag.kind === 'GAP' ? (
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: INK }}>
          {flag.which === 'start' ? 'Start time for this date' : 'End time for this date'}
          <input
            type="time"
            value={answer?.time ?? ''}
            onChange={(e) => onAnswer(e.target.value ? { time: e.target.value } : null)}
            style={{ height: 40, border: `1.5px solid ${FIELD_EDGE}`, borderRadius: 10, padding: '0 10px', font: 'inherit', fontSize: 15 }}
          />
        </label>
      ) : (
        <span style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, color: INK }}>
            <input type="radio" name={`twice-${flag.day}-${flag.which}`} checked={answer?.which === 'EARLIER'} onChange={() => onAnswer({ which: 'EARLIER' })} />
            {formatClock(flag.clock)} {zoneAt(flag.earlier)} (the first)
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, color: INK }}>
            <input type="radio" name={`twice-${flag.day}-${flag.which}`} checked={answer?.which === 'LATER'} onChange={() => onAnswer({ which: 'LATER' })} />
            {formatClock(flag.clock)} {zoneAt(flag.later)} (the second)
          </label>
        </span>
      )}
      {flag.answerProblem ? <span style={{ fontSize: 13, fontWeight: 700, color: '#8A2A12' }}>{flag.answerProblem}</span> : null}
    </div>
  )
}
