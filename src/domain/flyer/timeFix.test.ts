import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { planEditorValues, parseTimeText, to24Hour } from './readingPlan.ts'
import { zoneForCity, zoneForReading, MULTI_ZONE_STATES } from './cityZone.ts'
import { validateDraftDetails, startDateFrom, isCalendarDate, DRAFT_DETAILS_VERSION } from '../draftDetails.ts'
import {
  EMPTY_FIELDS, fieldsFrom, draftPatchBody, startDateToKeep, withStoredTimes, startsAtFrom, endsAtFrom,
  type EditorFields, type LoadedEvent,
} from '../../lib/events/editorFields.ts'

// §12.105 / §12.106 - the blocking fix for time zone, date and time.
// One describe per authorized item, so each item's proof is findable by name.

const FAMILY_FUN_DAY = {
  title: 'FAMILY FUN DAY',
  dates: [{ month: 4, day: 17, year: 2027, weekday: 'SATURDAY' }],
  times: [{ text: '11 AM – 3 PM', label: null }],
  venueName: 'OAKWOOD COMMUNITY PARK',
  venueAddress: '125 Example Lane, Suwanee, GA',
  city: 'Suwanee',
}

const LOADED_BLANK: LoadedEvent = {
  title: null, startsAt: null, endsAt: null, timezone: null, timezoneSource: null,
  venueName: null, venueAddress: null, description: null, additionalInfo: null, capacity: null,
  titleFont: null, pageTheme: null, pageCustomColor: null, sections: null,
}

describe('ITEM 1 - time zone resolution, with a fallback for an unrecognized city', () => {
  test('flyer 01: "Suwanee" is unknown, and the GA in the address still decides', () => {
    assert.equal(zoneForCity('Suwanee'), null, 'the city alone is not in the table')
    assert.deepEqual(zoneForReading(FAMILY_FUN_DAY, 'America/Los_Angeles'), {
      zone: 'America/New_York',
      from: 'ADDRESS',
    })
  })

  test('a known city wins over the address and the device', () => {
    assert.deepEqual(
      zoneForReading({ city: 'Atlanta', venueAddress: '1 Main St, Somewhere, CA' }, 'America/Chicago'),
      { zone: 'America/New_York', from: 'CITY' },
    )
  })

  test('nothing on the flyer resolves: the organizer\'s device zone (§12.3)', () => {
    assert.deepEqual(
      zoneForReading({ city: 'Ocho Rios', venueAddress: 'Ocho Rios, Jamaica' }, 'America/Chicago'),
      { zone: 'America/Chicago', from: 'DEVICE' },
    )
  })

  test('AMBIGUOUS: a state spanning two zones falls to the device zone, never a guess (§12.106)', () => {
    for (const st of MULTI_ZONE_STATES) {
      assert.equal(zoneForCity(`Smallville, ${st.toUpperCase()}`), null, st)
    }
    assert.deepEqual(
      zoneForReading({ city: 'Amarillo', venueAddress: '9 Polk St, Amarillo, TX 79101' }, 'America/Denver'),
      { zone: 'America/Denver', from: 'DEVICE' },
    )
  })

  test('with no device zone and nothing on the flyer, there is no zone - not a guess', () => {
    assert.equal(zoneForReading({ city: 'Ocho Rios' }, null), null)
  })
})

describe('ITEM 3 - start-time parsing, including a range returned as one entry', () => {
  test('flyer 01: "11 AM – 3 PM" is an 11:00 start and a 15:00 end', () => {
    assert.deepEqual(parseTimeText('11 AM – 3 PM'), { start: '11:00', end: '15:00' })
    const { values } = planEditorValues(FAMILY_FUN_DAY)
    assert.equal(values.startsAt, '2027-04-17T11:00')
    assert.equal(values.endsAt, '2027-04-17T15:00')
  })

  test('every separator, and a side that omits its AM/PM', () => {
    assert.deepEqual(parseTimeText('11 AM - 3 PM'), { start: '11:00', end: '15:00' })
    assert.deepEqual(parseTimeText('11 AM — 3 PM'), { start: '11:00', end: '15:00' })
    assert.deepEqual(parseTimeText('11AM to 3PM'), { start: '11:00', end: '15:00' })
    assert.deepEqual(parseTimeText('2 to 8 PM'), { start: '14:00', end: '20:00' })
    assert.deepEqual(parseTimeText('11 – 3 PM'), { start: '11:00', end: '15:00' })
    assert.deepEqual(parseTimeText('1:00 – 3 PM'), { start: '13:00', end: '15:00' })
    assert.deepEqual(parseTimeText('6:30 p.m. until 10'), { start: '18:30', end: '22:00' })
    assert.deepEqual(parseTimeText('noon - 4 PM'), { start: '12:00', end: '16:00' })
  })

  test('a range where NEITHER side says AM or PM is not read rather than guessed', () => {
    assert.deepEqual(parseTimeText('7 - 11'), { start: null, end: null })
  })

  test('the doors rule still picks the start', () => {
    const { values } = planEditorValues({
      dates: [{ month: 1, day: 16, year: 2027 }],
      times: [{ text: '7 PM', label: 'Doors' }, { text: '8 PM', label: 'Show' }],
    })
    assert.equal(values.startsAt, '2027-01-16T19:00')
  })
})

describe('ITEM 4 - end time preserved and populated', () => {
  test('the flyer\'s own end time reaches endsAt', () => {
    const { values } = planEditorValues({
      dates: [{ month: 6, day: 5, year: 2027 }],
      times: [{ text: '7 PM', label: null }],
      endTime: { text: '11 PM', label: null },
    })
    assert.equal(values.endsAt, '2027-06-05T23:00')
  })

  test('an explicit end time wins over the end of a range', () => {
    const { values } = planEditorValues({
      dates: [{ month: 6, day: 5, year: 2027 }],
      times: [{ text: '7 – 10 PM', label: null }],
      endTime: { text: '11 PM', label: null },
    })
    assert.equal(values.endsAt, '2027-06-05T23:00')
  })

  test('MISSING END TIME: no end is written, and the start is unaffected', () => {
    const { values } = planEditorValues({
      dates: [{ month: 6, day: 5, year: 2027 }],
      times: [{ text: '7 PM', label: null }],
    })
    assert.equal(values.startsAt, '2027-06-05T19:00')
    assert.equal(Object.hasOwn(values, 'endsAt'), false)
  })

  test('an unreadable end time is no end time, never midnight', () => {
    const { values } = planEditorValues({
      dates: [{ month: 6, day: 5, year: 2027 }],
      times: [{ text: '7 PM', label: null }],
      endTime: { text: 'late', label: null },
    })
    assert.equal(Object.hasOwn(values, 'endsAt'), false)
  })
})

describe('ITEM 5 - overnight events', () => {
  test('an end earlier than the start is the next calendar day', () => {
    const { values } = planEditorValues({
      dates: [{ month: 3, day: 13, year: 2027 }],
      times: [{ text: '10 PM - 2 AM', label: null }],
    })
    assert.equal(values.startsAt, '2027-03-13T22:00')
    assert.equal(values.endsAt, '2027-03-14T02:00')
  })

  test('across a month and a year', () => {
    const { values } = planEditorValues({
      dates: [{ month: 12, day: 31, year: 2027 }],
      times: [{ text: '9 PM', label: null }],
      endTime: { text: '1 AM', label: null },
    })
    assert.equal(values.endsAt, '2028-01-01T01:00')
  })

  test('"9 PM – 2" reads the bare end on the far side of midnight', () => {
    assert.deepEqual(parseTimeText('9 PM – 2'), { start: '21:00', end: '02:00' })
  })

  test('EQUAL start and end stay on one day - never a silent 24-hour event', () => {
    const { values } = planEditorValues({
      dates: [{ month: 3, day: 13, year: 2027 }],
      times: [{ text: '10 PM', label: null }],
      endTime: { text: '10 PM', label: null },
    })
    assert.equal(values.endsAt, '2027-03-13T22:00')
  })

  test('the editor resolves the next day in the EVENT\'S zone, across the DST change', () => {
    // 13 March 2027 to the 14th is the US spring-forward night.
    const f: EditorFields = { ...EMPTY_FIELDS, date: '2027-03-13', start: '22:00', end: '04:00', timezone: 'America/New_York' }
    assert.equal(startsAtFrom(f)?.toISOString(), '2027-03-14T03:00:00.000Z')
    assert.equal(endsAtFrom(f)?.toISOString(), '2027-03-14T08:00:00.000Z', 'EDT after the change')
  })
})

describe('ITEM 6 - an unknown or unparseable time never becomes midnight', () => {
  test('COMPLETE DATE, MISSING START TIME: the date alone', () => {
    const { values } = planEditorValues({ dates: [{ month: 4, day: 17, year: 2027 }] })
    assert.equal(values.startsAt, '2027-04-17')
  })

  test('an unparseable start time: the date alone', () => {
    const { values } = planEditorValues({
      dates: [{ month: 4, day: 17, year: 2027 }],
      times: [{ text: 'after the game', label: null }],
    })
    assert.equal(values.startsAt, '2027-04-17')
  })

  test('EXPLICIT MIDNIGHT is kept as midnight; UNKNOWN is the date alone', () => {
    for (const text of ['12 AM', 'Midnight', '12:00 a.m.']) {
      assert.equal(to24Hour(text), '00:00', text)
      const { values } = planEditorValues({
        dates: [{ month: 4, day: 17, year: 2027 }],
        times: [{ text, label: null }],
      })
      assert.equal(values.startsAt, '2027-04-17T00:00', text)
    }
  })
})

describe('§12.106 - the date kept without a start time', () => {
  test('the marker is a validated key of the existing details document', () => {
    const ok = validateDraftDetails(DRAFT_DETAILS_VERSION, { sections: [], startDate: '2027-04-17' })
    assert.ok(ok.ok)
    assert.deepEqual(ok.ok && ok.details, { sections: [], startDate: '2027-04-17' })
    assert.equal(validateDraftDetails(DRAFT_DETAILS_VERSION, { sections: [], startDate: '2027-02-30' }).ok, false)
    assert.equal(validateDraftDetails(DRAFT_DETAILS_VERSION, { sections: [], startDate: '17/04/2027' }).ok, false)
    assert.equal(validateDraftDetails(DRAFT_DETAILS_VERSION, { sections: [], other: 1 }).ok, false, 'still strict')
    assert.equal(isCalendarDate('1999-12-31'), false, 'inside the draft date range only')
    assert.equal(startDateFrom({ sections: [], startDate: '2027-04-17' }), '2027-04-17')
    assert.equal(startDateFrom({ sections: [] }), null)
  })

  test('REOPENING: a kept date shows in Date, and Starts stays blank', () => {
    const f = fieldsFrom({ ...LOADED_BLANK, timezone: 'America/New_York', startDate: '2027-04-17' })
    assert.equal(f.date, '2027-04-17')
    assert.equal(f.start, '')
  })

  test('SAVING without a start time keeps the date in the marker, not as midnight', () => {
    const f: EditorFields = { ...EMPTY_FIELDS, title: 'X', date: '2027-04-17', timezone: 'America/New_York' }
    const body = draftPatchBody(f)
    assert.equal(body.startsAt, null)
    assert.deepEqual(body.details, { sections: [], startDate: '2027-04-17' })
    // Saved and reopened, the date is still there.
    const again = fieldsFrom({
      ...LOADED_BLANK, timezone: 'America/New_York',
      startDate: (body.details as { startDate: string }).startDate,
    })
    assert.equal(again.date, '2027-04-17')
    assert.equal(again.start, '')
  })

  test('typing a start time moves the date into startsAt and drops the marker', () => {
    const f: EditorFields = { ...EMPTY_FIELDS, title: 'X', date: '2027-04-17', start: '11:00', timezone: 'America/New_York' }
    const body = draftPatchBody(f)
    assert.equal(body.startsAt, '2027-04-17T15:00:00.000Z')
    assert.deepEqual(body.details, { sections: [] })
    assert.equal(startDateToKeep(f), null)
  })

  test('an EXPLICIT midnight start is a real start, with no marker', () => {
    const f: EditorFields = { ...EMPTY_FIELDS, date: '2027-04-17', start: '00:00', timezone: 'America/New_York' }
    const body = draftPatchBody(f)
    assert.equal(body.startsAt, '2027-04-17T04:00:00.000Z')
    assert.deepEqual(body.details, { sections: [] })
  })
})

describe('ITEM 2 - a saved date is never shown blank', () => {
  test('a draft with a stored start and NO zone fills once the device zone is known', () => {
    const loaded: LoadedEvent = {
      ...LOADED_BLANK,
      startsAt: '2027-04-17T15:00:00.000Z',
      endsAt: '2027-04-17T19:00:00.000Z',
    }
    const onServer = fieldsFrom(loaded)
    assert.equal(onServer.date, '', 'the server has no zone to show it in')
    const shown = withStoredTimes(
      { ...onServer, timezone: 'America/New_York' },
      { startsAt: loaded.startsAt, endsAt: loaded.endsAt },
      'America/New_York',
    )
    assert.equal(shown.date, '2027-04-17')
    assert.equal(shown.start, '11:00')
    assert.equal(shown.end, '15:00')
  })

  test('nothing the organizer typed is replaced', () => {
    const typed = { ...EMPTY_FIELDS, date: '2027-05-01', timezone: 'America/New_York' }
    const out = withStoredTimes(typed, { startsAt: '2027-04-17T15:00:00.000Z', endsAt: null }, 'America/New_York')
    assert.equal(out.date, '2027-05-01')
    assert.equal(out.start, '')
  })
})
