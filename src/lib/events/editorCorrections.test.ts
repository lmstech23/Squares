import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  CAPACITY_MAX, CAPACITY_MIN, EMPTY_FIELDS, fieldsFrom, startsAtFrom, endsAtFrom,
  eventPatchBody, isOvernight, nextCalendarDate, sectionsHaveEntries, stepCapacity,
  type EditorFields, type EditorSection,
} from './editorFields.ts'
import { plannedRequests, saveFeedback, PARTIAL_SAVE_MESSAGE } from './savePlan.ts'
import { REPLACE_CONFIRM, COULD_NOT_START } from './startNewEvent.ts'

/**
 * THE 12.53 CORRECTIONS, in one file.
 *
 * Each describe block below is the regression evidence for one ruling, kept
 * together deliberately: a correction's test should be findable from the ruling
 * that required it, not scattered through the suite it corrects.
 *
 *   ruling 1  the save payload sends only what changed
 *   ruling 3  events that run past midnight
 *   ruling 4  partial save - accurate feedback, and a retry that does not
 *             repeat what already landed
 *   ruling 5  the approved wording, and asking only when there is a decision
 *
 * The database half of ruling 1 and ruling 4 - a real event with a real RSVP,
 * refusing a real time zone change while allowing a styling change - is in
 * `src/commands/events/editor-parity.integration.test.ts`.
 */

const fields = (over: Partial<EditorFields> = {}): EditorFields => ({ ...EMPTY_FIELDS, ...over })
const ATL = 'America/New_York'

// ---------------------------------------------------------------------------
// Ruling 3. An end time earlier than the start is the next day. No label, no
// badge, no extra date control, no confirmation: the day is worked out behind
// the scenes, and DST is accounted for because the wall time is resolved on
// that date in the event's own zone.
// ---------------------------------------------------------------------------

describe('overnight events (12.53, ruling 3)', () => {
  test('10 PM to 2 AM ends on the following day', () => {
    const f = fields({ date: '2026-12-12', start: '22:00', end: '02:00', timezone: ATL })
    assert.equal(isOvernight(f), true)
    assert.equal(startsAtFrom(f)?.toISOString(), '2026-12-13T03:00:00.000Z')
    assert.equal(endsAtFrom(f)?.toISOString(), '2026-12-13T07:00:00.000Z', '2 AM on Dec 13')
  })

  test('the end instant follows the start instant', () => {
    const f = fields({ date: '2026-12-12', start: '22:00', end: '02:00', timezone: ATL })
    assert.ok((endsAtFrom(f) as Date).getTime() > (startsAtFrom(f) as Date).getTime())
  })

  test('2 PM to 8 PM is still the same day - ordinary events are unchanged', () => {
    const f = fields({ date: '2026-12-12', start: '14:00', end: '20:00', timezone: ATL })
    assert.equal(isOvernight(f), false)
    assert.equal(endsAtFrom(f)?.toISOString(), '2026-12-13T01:00:00.000Z', '8 PM Dec 12 in Atlanta')
  })

  test('EQUAL start and end do not silently become a 24-hour event', () => {
    const f = fields({ date: '2026-12-12', start: '22:00', end: '22:00', timezone: ATL })
    assert.equal(isOvernight(f), false)
    const start = startsAtFrom(f) as Date
    const end = endsAtFrom(f) as Date
    assert.equal(end.getTime(), start.getTime(), 'the same instant, not a day later')
    assert.ok(!(end.getTime() > start.getTime()), 'so the engine refuses it, as it already did')
  })

  test('one minute before the start is the next day, not a negative event', () => {
    const f = fields({ date: '2026-12-12', start: '22:00', end: '21:59', timezone: ATL })
    const span = (endsAtFrom(f) as Date).getTime() - (startsAtFrom(f) as Date).getTime()
    assert.ok(span > 0)
    assert.equal(span, (24 * 60 - 1) * 60 * 1000)
  })

  test('across the FALL-BACK the event runs an hour longer in real time', () => {
    // Nov 1 2026: 2 AM EDT becomes 1 AM EST. 10 PM Oct 31 to 2 AM Nov 1 is
    // five real hours, which is what those two wall times mean.
    const f = fields({ date: '2026-10-31', start: '22:00', end: '02:00', timezone: ATL })
    const ms = (endsAtFrom(f) as Date).getTime() - (startsAtFrom(f) as Date).getTime()
    assert.equal(ms / 3_600_000, 5)
  })

  test('across the SPRING-FORWARD it runs an hour shorter', () => {
    // Mar 8 2026: 2 AM EST becomes 3 AM EDT. 10 PM Mar 7 to 3 AM Mar 8 is four.
    const f = fields({ date: '2026-03-07', start: '22:00', end: '03:00', timezone: ATL })
    const ms = (endsAtFrom(f) as Date).getTime() - (startsAtFrom(f) as Date).getTime()
    assert.equal(ms / 3_600_000, 4)
  })

  test('an end inside the spring-forward gap still lands after the start', () => {
    // 2:30 AM on Mar 8 2026 does not exist in Atlanta; it shifts forward.
    const f = fields({ date: '2026-03-07', start: '23:00', end: '02:30', timezone: ATL })
    assert.ok((endsAtFrom(f) as Date).getTime() > (startsAtFrom(f) as Date).getTime())
  })

  test('the next calendar day crosses months, years and leap days', () => {
    assert.equal(nextCalendarDate('2026-12-31'), '2027-01-01')
    assert.equal(nextCalendarDate('2026-01-31'), '2026-02-01')
    assert.equal(nextCalendarDate('2028-02-28'), '2028-02-29', '2028 is a leap year')
    assert.equal(nextCalendarDate('2026-02-28'), '2026-03-01')
    assert.equal(nextCalendarDate('nonsense'), null)
  })

  test('an overnight event round-trips through the form unchanged', () => {
    const f = fields({ date: '2026-12-12', start: '22:00', end: '02:00', timezone: ATL })
    const back = fieldsFrom({
      title: null,
      startsAt: (startsAtFrom(f) as Date).toISOString(),
      endsAt: (endsAtFrom(f) as Date).toISOString(),
      timezone: ATL, timezoneSource: 'MANUAL',
      venueName: null, venueAddress: null, description: null, additionalInfo: null,
      capacity: null, titleFont: null, pageTheme: null, pageCustomColor: null, sections: null,
    })
    assert.equal(back.date, '2026-12-12', 'the Date field holds the START date')
    assert.equal(back.start, '22:00')
    assert.equal(back.end, '02:00')
    assert.equal(
      endsAtFrom(back)?.toISOString(), '2026-12-13T07:00:00.000Z',
      'and saving it again stores the same instant - no drift on reload',
    )
  })
})

// ---------------------------------------------------------------------------
// Ruling 1. `updateEvent` puts EVERY key of the patch to `immutableReason`, so
// a body that restates a locked field is refused even when it restates it
// exactly. Sending the whole form therefore froze Page Style and Additional
// Info behind the time zone as soon as one guest RSVPed.
// ---------------------------------------------------------------------------

describe('the event body sends only what changed (12.53, ruling 1)', () => {
  const saved = fields({
    title: 'Skyline', date: '2026-12-12', start: '14:00', end: '20:00',
    timezone: ATL, timezoneSource: 'MANUAL', venueName: 'Rooftop', capacity: '120',
    titleFont: 'CLEAN', pageTheme: 'DAALI_BLUE',
  })

  test('nothing edited means nothing sent', () => {
    assert.deepEqual(eventPatchBody(saved, saved), {})
  })

  test('a styling change carries the styling field and NOT the time zone', () => {
    const body = eventPatchBody({ ...saved, pageTheme: 'NAVY_GOLD' }, saved)
    assert.deepEqual(Object.keys(body), ['pageTheme'])
    assert.ok(!('timezone' in body), 'an unchanged locked field must not be in the body')
    assert.ok(!('timezoneSource' in body))
  })

  test('a content change carries only that field', () => {
    const body = eventPatchBody({ ...saved, additionalInfo: 'All-white attire.' }, saved)
    assert.deepEqual(body, { additionalInfo: 'All-white attire.' })
  })

  test('an ACTUAL time zone change is still sent - the rule is not weakened', () => {
    const body = eventPatchBody({ ...saved, timezone: 'America/Chicago' }, saved)
    assert.equal(body.timezone, 'America/Chicago')
    assert.ok('startsAt' in body, 'and the instants move with it')
  })

  test('a time change sends the instants and nothing else', () => {
    const body = eventPatchBody({ ...saved, end: '23:00' }, saved)
    assert.deepEqual(Object.keys(body), ['endsAt'])
  })

  test('no baseline means the whole shape - what the conversion replay needs', () => {
    const body = eventPatchBody(saved)
    assert.equal(body.timezone, ATL)
    assert.equal(body.title, 'Skyline')
  })

  test('clearing a field is a change, and the null is sent rather than omitted', () => {
    const body = eventPatchBody({ ...saved, venueName: '' }, saved)
    assert.deepEqual(body, { venueName: null })
  })

  test('an overnight edit on a locked event sends the instants, not the zone', () => {
    const body = eventPatchBody({ ...saved, start: '22:00', end: '02:00' }, saved)
    assert.deepEqual(Object.keys(body).sort(), ['endsAt', 'startsAt'])
    assert.equal(body.endsAt, '2026-12-13T07:00:00.000Z')
  })
})

// ---------------------------------------------------------------------------
// Ruling 4. Two requests stay. What changes is that the organizer is told what
// actually happened, the section edits survive, and the retry sends the half
// that failed.
// ---------------------------------------------------------------------------

describe('partial save (12.53, ruling 4)', () => {
  test('both halves landed: "Saved." and move on', () => {
    const fb = saveFeedback('saved', 'saved')
    assert.equal(fb.kind, 'ALL_SAVED')
    assert.equal(fb.showSaved, true)
    assert.equal(fb.advance, true)
    assert.equal(fb.message, null)
  })

  test('details saved, sections failed: the approved wording, and no "Saved."', () => {
    const fb = saveFeedback('saved', 'failed')
    assert.equal(fb.kind, 'PARTIAL')
    assert.equal(fb.message, "Your event details were saved, but your sections weren't. Please try again.")
    assert.equal(fb.message, PARTIAL_SAVE_MESSAGE)
    assert.equal(fb.showSaved, false, 'half a save is not a save')
    assert.equal(fb.advance, false, 'there is work left on this step')
    assert.equal(fb.detailsOwed, false, 'and the retry must not repeat the details')
  })

  test('the RETRY is still partial while the sections keep failing', () => {
    // Nothing left to PATCH, so the details half is skipped - and the message
    // is still true, because the details really are saved.
    const fb = saveFeedback('skipped', 'failed')
    assert.equal(fb.kind, 'PARTIAL')
    assert.equal(fb.message, PARTIAL_SAVE_MESSAGE)
  })

  test('the retry that works reports everything saved', () => {
    const fb = saveFeedback('skipped', 'saved')
    assert.equal(fb.kind, 'ALL_SAVED')
    assert.equal(fb.showSaved, true)
    assert.equal(fb.advance, true)
  })

  test('the details failing is NOT reported as a partial save', () => {
    const fb = saveFeedback('failed', 'skipped')
    assert.equal(fb.kind, 'NONE')
    assert.equal(fb.message, null, 'Board 3 already says "Your changes weren\'t saved."')
    assert.equal(fb.showSaved, false)
    assert.equal(fb.detailsOwed, true)
  })

  test('nothing to do at all is not an error', () => {
    const fb = saveFeedback('skipped', 'skipped')
    assert.equal(fb.kind, 'ALL_SAVED')
    assert.equal(fb.showSaved, true, 'everything pending is saved - because nothing is pending')
  })

  test('an empty patch sends ONE request, not two', () => {
    assert.deepEqual(plannedRequests({ patch: {}, sectionsOwed: true }), ['sections'])
  })

  test('a changed field with no sections sends only the details', () => {
    assert.deepEqual(plannedRequests({ patch: { pageTheme: 'NAVY_GOLD' }, sectionsOwed: false }), ['details'])
  })

  test('both when both are owed, details first', () => {
    assert.deepEqual(
      plannedRequests({ patch: { title: 'Skyline' }, sectionsOwed: true }),
      ['details', 'sections'],
    )
  })

  test('nothing changed and no sections: no request is made', () => {
    assert.deepEqual(plannedRequests({ patch: {}, sectionsOwed: false }), [])
  })
})

// ---------------------------------------------------------------------------
// Ruling 5. The wording, verbatim, and the confirmation that only appears when
// there is something to lose.
// ---------------------------------------------------------------------------

describe('customer-facing wording (12.53, ruling 5)', () => {
  test('a create that did not happen', () => {
    assert.equal(COULD_NOT_START, "We couldn't start your event. Please try again.")
  })

  test('the replacement confirmation keeps its two approved actions', () => {
    assert.equal(REPLACE_CONFIRM.title, 'Start a new event?')
    assert.equal(
      REPLACE_CONFIRM.body,
      'You have an unfinished event. Starting a new one will replace your current draft.',
    )
    assert.equal(REPLACE_CONFIRM.keep, 'Continue my draft')
    assert.equal(REPLACE_CONFIRM.replace, 'Start new event')
  })

  test('and holds no third, dismissing action', () => {
    assert.deepEqual(Object.keys(REPLACE_CONFIRM).sort(), ['body', 'keep', 'replace', 'title'])
    assert.ok(
      !Object.values(REPLACE_CONFIRM).some((v) => /never mind/i.test(v)),
      '"Never mind" was removed: dismissing is Escape or a tap outside',
    )
  })
})

describe('removing the Sections step asks only when there is a decision', () => {
  const row = (over: Partial<EditorSection> = {}): EditorSection =>
    ({ name: '', guests: '', price: '', quantity: '1', ...over })

  test('no rows, and a freshly added empty row, are not entries', () => {
    assert.equal(sectionsHaveEntries([]), false)
    assert.equal(sectionsHaveEntries([row({ quantity: '' })]), false, 'a new row is entirely blank (§12.120)')
  })

  test('any typed value counts', () => {
    assert.equal(sectionsHaveEntries([row({ name: 'VIP' })]), true)
    assert.equal(sectionsHaveEntries([row({ guests: '8' })]), true)
    assert.equal(sectionsHaveEntries([row({ price: '300' })]), true)
    assert.equal(sectionsHaveEntries([row({ quantity: '4' })]), true)
  })

  test('one filled row among empty ones counts', () => {
    assert.equal(sectionsHaveEntries([row(), row({ name: 'Front' }), row()]), true)
  })
})

// ---------------------------------------------------------------------------
// §12.56 ruling 2 - the approved RSVP stepper on "How many?". 25 at a time,
// between 25 and 500, and the field stays typeable.
// ---------------------------------------------------------------------------

describe('the RSVP stepper (§12.56, ruling 2)', () => {
  test('+ and − move by 25', () => {
    assert.equal(stepCapacity('150', 1), '175')
    assert.equal(stepCapacity('150', -1), '125')
  })

  test('an empty field is UNCAPPED: + starts it, − leaves it alone', () => {
    assert.equal(stepCapacity('', 1), '25', 'the first press gives a cap')
    assert.equal(stepCapacity('', -1), '', 'there is no number to take 25 from')
    assert.equal(stepCapacity('   ', -1), '')
  })

  test('it stops at the ends rather than going past them', () => {
    assert.equal(stepCapacity('25', -1), String(CAPACITY_MIN))
    assert.equal(stepCapacity('10', -1), String(CAPACITY_MIN))
    assert.equal(stepCapacity('500', 1), String(CAPACITY_MAX))
    assert.equal(stepCapacity('9999', 1), String(CAPACITY_MAX))
  })

  test('a number that is not a multiple of 25 still moves by 25', () => {
    assert.equal(stepCapacity('37', 1), '62')
    assert.equal(stepCapacity('37', -1), '25', 'clamped at the floor')
  })

  test('a half-typed or nonsense value does not become NaN on the screen', () => {
    assert.equal(stepCapacity('abc', 1), '25')
    assert.equal(stepCapacity('abc', -1), '')
    assert.ok(!stepCapacity('12.5', 1).includes('NaN'))
  })

  test('the value it returns is what the capacity field accepts', () => {
    const f = { ...EMPTY_FIELDS, ticketsOn: true, ticketsFree: true, capacity: stepCapacity('', 1) }
    assert.equal(eventPatchBody(f).capacity, 25)
  })
})
