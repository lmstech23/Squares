import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_FIELDS, draftPatchBody, fieldsFrom, type LoadedEvent } from './editorFields'
import { splitWallClock } from './flyerToEditor'
import { validateDraftDetails, keptTimesFrom } from '@/domain/draftDetails'
import { readingValuesFrom } from '@/domain/flyer/replacement'

/**
 * §12.130 item 1: a printed time is kept when the date is blank or
 * incomplete, and it survives saves and reopening. The integration test
 * `flyer-time-pipeline` drives the same thing through the real routes.
 */

const LOADED: LoadedEvent = {
  title: 'Party', startsAt: null, endsAt: null, timezone: 'America/New_York', timezoneSource: 'AUTO',
  venueName: null, venueAddress: null, description: null, additionalInfo: null, capacity: null,
  titleFont: null, pageTheme: null, pageCustomColor: null, sections: [],
}

test('reopening: kept times fill Starts and Ends while Date stays blank', () => {
  const f = fieldsFrom({ ...LOADED, startTime: '19:00', endTime: '21:00' })
  assert.equal(f.date, '')
  assert.equal(f.start, '19:00')
  assert.equal(f.end, '21:00')
})

test('saving with no date keeps the times in the draft details', () => {
  const body = draftPatchBody({ ...EMPTY_FIELDS, timezone: 'America/New_York', start: '19:00', end: '21:00' })
  assert.equal(body.startsAt, null)
  assert.equal(body.endsAt, null)
  const details = body.details as Record<string, unknown>
  assert.equal(details.startTime, '19:00')
  assert.equal(details.endTime, '21:00')
})

test('saving with no zone yet keeps the date AND the times', () => {
  const body = draftPatchBody({ ...EMPTY_FIELDS, date: '2026-12-11', start: '19:00', end: '21:00' })
  const details = body.details as Record<string, unknown>
  assert.equal(details.startDate, '2026-12-11')
  assert.equal(details.startTime, '19:00')
  assert.equal(details.endTime, '21:00')
})

test('once the date is entered, the times live in the instants and nothing is kept', () => {
  const body = draftPatchBody({
    ...EMPTY_FIELDS, timezone: 'America/New_York', date: '2026-12-11', start: '19:00', end: '21:00',
  })
  assert.equal(body.startsAt, '2026-12-12T00:00:00.000Z')
  assert.equal(body.endsAt, '2026-12-12T02:00:00.000Z')
  const details = body.details as Record<string, unknown>
  assert.equal(details.startTime, undefined)
  assert.equal(details.endTime, undefined)
  assert.equal(details.startDate, undefined)
})

test('the details document accepts kept times and refuses anything that is not a time', () => {
  const ok = validateDraftDetails(1, { sections: [], startTime: '19:00', endTime: '21:00' })
  assert.ok(ok.ok)
  assert.deepEqual(keptTimesFrom(ok.ok ? ok.details : null), { startTime: '19:00', endTime: '21:00' })
  assert.equal(validateDraftDetails(1, { sections: [], startTime: '7 PM' }).ok, false)
  assert.equal(validateDraftDetails(1, { sections: [], endTime: '24:00' }).ok, false)
})

test('a held replacement plan may carry a time with no date', () => {
  assert.deepEqual(readingValuesFrom({ startsAt: 'T19:00', endsAt: 'T21:00' }), {
    startsAt: 'T19:00',
    endsAt: 'T21:00',
  })
  assert.equal(readingValuesFrom({ startsAt: 'T7pm' }), null)
  assert.deepEqual(splitWallClock('T19:00'), { date: '', time: '19:00' })
})
