import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  EMPTY_FIELDS, fieldsFrom, startsAtFrom, endsAtFrom, centsFrom, sectionsFromFields,
  draftPatchBody, eventPatchBody, sectionsBody, type EditorFields,
} from './editorFields.ts'
import { COVER_FIELDS } from '@/domain/draftLimits'
import { DRAFT_DETAILS_VERSION } from '@/domain/draftDetails'

// M1a slice B. The editor's form state and the bodies built from it.
//
// TWO PROPERTIES ARE LOAD-BEARING: the wall clock the organizer typed becomes
// the right UTC instant for the EVENT'S zone (not the server's), and no cover
// field can ever leave this module - A2 refuses them by design and a client
// that thinks it set a cover must be told it did not.

const fields = (over: Partial<EditorFields> = {}): EditorFields => ({ ...EMPTY_FIELDS, ...over })

const ATL = 'America/New_York'

describe('wall clock to UTC', () => {
  test('2 PM in Atlanta in December is 19:00Z, not 14:00Z', () => {
    const at = startsAtFrom(fields({ date: '2026-12-12', start: '14:00', timezone: ATL }))
    assert.equal(at?.toISOString(), '2026-12-12T19:00:00.000Z')
  })

  test('the same wall clock in July is an hour earlier in UTC - DST is real', () => {
    const at = startsAtFrom(fields({ date: '2026-07-12', start: '14:00', timezone: ATL }))
    assert.equal(at?.toISOString(), '2026-07-12T18:00:00.000Z')
  })

  test('nothing to convert while the date, time or zone is missing', () => {
    assert.equal(startsAtFrom(fields({ start: '14:00', timezone: ATL })), null)
    assert.equal(startsAtFrom(fields({ date: '2026-12-12', timezone: ATL })), null)
    assert.equal(startsAtFrom(fields({ date: '2026-12-12', start: '14:00' })), null)
  })

  test('an end time is on the typed date - 8 PM Dec 12 in Atlanta is Dec 13 in UTC', () => {
    const at = endsAtFrom(fields({ date: '2026-12-12', end: '20:00', timezone: ATL }))
    assert.equal(at?.toISOString(), '2026-12-13T01:00:00.000Z')
  })

  test('no end time means no end instant', () => {
    assert.equal(endsAtFrom(fields({ date: '2026-12-12', timezone: ATL })), null)
  })
})

describe('round trip through the event’s zone', () => {
  test('an instant loads back as the wall clock that produced it', () => {
    const loaded = fieldsFrom({
      title: 'Skyline All-White Day Party',
      startsAt: '2026-12-12T19:00:00.000Z',
      endsAt: '2026-12-13T01:00:00.000Z',
      timezone: ATL,
      timezoneSource: 'MANUAL',
      venueName: 'The Rooftop',
      venueAddress: 'Atlanta, GA',
      description: null,
      additionalInfo: 'All-white attire.',
      capacity: 120,
      titleFont: 'SERIF',
      pageTheme: 'CUSTOM',
      pageCustomColor: '#1D4ED8',
      sections: [{ name: 'Cabana', guestCount: 8, priceCents: 30000, quantity: 2, sortOrder: 0 }],
    })

    assert.equal(loaded.date, '2026-12-12')
    assert.equal(loaded.start, '14:00')
    assert.equal(loaded.end, '20:00', 'an end after midnight UTC is still 8 PM in Atlanta')
    assert.equal(loaded.capacity, '120')
    assert.equal(loaded.timezoneSource, 'MANUAL')
    assert.equal(loaded.sectionsOn, true)
    assert.deepEqual(loaded.sections, [{ name: 'Cabana', guests: '8', price: '300', quantity: '2' }])
  })

  test('an empty draft loads as empty fields with the approved defaults', () => {
    const loaded = fieldsFrom({
      title: null, startsAt: null, endsAt: null, timezone: null, timezoneSource: null,
      venueName: null, venueAddress: null, description: null, additionalInfo: null,
      capacity: null, titleFont: null, pageTheme: null, pageCustomColor: null, sections: null,
    })
    assert.equal(loaded.title, '')
    assert.equal(loaded.date, '')
    assert.equal(loaded.timezone, '')
    assert.equal(loaded.titleFont, 'CLEAN', '12.18: every event starts CLEAN')
    assert.equal(loaded.pageTheme, 'DAALI_BLUE', '12.18: and DAALI_BLUE')
    assert.equal(loaded.sectionsOn, false, '3.3: nothing is pre-added')
  })
})

describe('money and counts', () => {
  test('dollars as typed become whole cents', () => {
    assert.equal(centsFrom('300'), 30000)
    assert.equal(centsFrom('12.50'), 1250)
    assert.equal(centsFrom('0'), 0)
    assert.equal(centsFrom(''), 0)
    assert.equal(centsFrom('nonsense'), 0)
  })

  test('a half-typed section is sent as typed, for the server to refuse by field', () => {
    const s = sectionsFromFields(fields({
      sectionsOn: true,
      sections: [{ name: '', guests: '', price: '300', quantity: '' }],
    }))
    // BLANK STAYS BLANK (§12.116 r9, §12.120): no 0 for guests, no 1 for "How many?".
    assert.deepEqual(s, [{ name: null, guestCount: null, priceCents: 30000, quantity: null, sortOrder: 0 }])
  })

  test('sortOrder follows the order on screen', () => {
    const s = sectionsFromFields(fields({
      sectionsOn: true,
      sections: [
        { name: 'A', guests: '8', price: '300', quantity: '1' },
        { name: 'B', guests: '4', price: '150', quantity: '2' },
      ],
    }))
    assert.deepEqual(s.map((x) => x.sortOrder), [0, 1])
  })

  test('a removed step sends no sections', () => {
    assert.deepEqual(
      sectionsFromFields(fields({ sectionsOn: false, sections: [{ name: 'A', guests: '8', price: '300', quantity: '1' }] })),
      [],
    )
  })
})

describe('the request bodies', () => {
  const full = fields({
    title: 'Skyline', date: '2026-12-12', start: '14:00', end: '20:00',
    timezone: ATL, timezoneSource: 'MANUAL', venueName: 'Rooftop', venueAddress: 'Atlanta, GA',
    additionalInfo: 'All-white attire.', capacity: '120',
    titleFont: 'SERIF', pageTheme: 'CUSTOM', pageCustomColor: '#1D4ED8',
    sectionsOn: true, sections: [{ name: 'Cabana', guests: '8', price: '300', quantity: '2' }],
    ticketsOn: true, ticketsFree: true,
  })

  test('NO COVER FIELD CAN EVER APPEAR - A2 refuses them by design', () => {
    for (const body of [draftPatchBody(full), eventPatchBody(full), sectionsBody(full)]) {
      for (const f of COVER_FIELDS) {
        assert.ok(!(f in body), `${f} must never be sent`)
      }
    }
  })

  test('the draft body carries the versioned details document', () => {
    const body = draftPatchBody(full)
    assert.equal(body.detailsVersion, DRAFT_DETAILS_VERSION)
    assert.deepEqual(body.details, {
      sections: [{ name: 'Cabana', guestCount: 8, priceCents: 30000, quantity: 2, sortOrder: 0 }],
      sectionsOn: true,
      ticketsOn: true,
      ticketsFree: true,
    })
  })

  test('TICKETS IS NOT ASSUMED (§12.124 T2): off, no flags and no cap; on and not free, no cap', () => {
    const off = fields({ capacity: '120' })
    assert.equal(draftPatchBody(off).capacity, null, '"How many?" belongs to free Tickets')
    assert.deepEqual(draftPatchBody(off).details, { sections: [] })
    assert.deepEqual(eventPatchBody(off).tickets, { on: false, free: false })

    const paid = fields({ ticketsOn: true, ticketsFree: false, capacity: '120' })
    assert.equal(draftPatchBody(paid).capacity, null, 'no price or quantity is filled in')
    assert.deepEqual(draftPatchBody(paid).details, { sections: [], ticketsOn: true })
    assert.deepEqual(eventPatchBody(paid).tickets, { on: true, free: false })
  })

  test('the event body sends Tickets only when it changed', () => {
    const before = fields({ title: 'Skyline', ticketsOn: true, ticketsFree: true })
    assert.ok(!('tickets' in eventPatchBody(before, before)))
    assert.deepEqual(eventPatchBody({ ...before, ticketsFree: false }, before), { tickets: { on: true, free: false } })
  })

  test('the event body carries the scalars and no details - sections are rows', () => {
    const body = eventPatchBody(full)
    assert.ok(!('details' in body))
    assert.ok(!('detailsVersion' in body))
    assert.equal(body.title, 'Skyline')
    assert.equal(body.startsAt, '2026-12-12T19:00:00.000Z')
    assert.equal(body.timezone, ATL)
    assert.equal(body.timezoneSource, 'MANUAL')
    assert.equal(body.capacity, 120)
    assert.equal(body.additionalInfo, 'All-white attire.')
    assert.equal(body.titleFont, 'SERIF')
    assert.equal(body.pageTheme, 'CUSTOM')
    assert.equal(body.pageCustomColor, '#1D4ED8')
  })

  test('an empty text field clears, rather than storing an empty string', () => {
    const body = eventPatchBody(fields({ venueName: '   ', additionalInfo: '' }))
    assert.equal(body.venueName, null)
    assert.equal(body.additionalInfo, null)
    assert.equal(body.capacity, null, 'no cap means uncapped, not zero')
  })

  test('a custom colour is only sent with the custom theme - the CHECK, client side', () => {
    const body = eventPatchBody(fields({ pageTheme: 'DAALI_BLUE', pageCustomColor: '#1D4ED8' }))
    assert.equal(body.pageCustomColor, null)
  })
})
