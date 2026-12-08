import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { validateDraftDetails, sectionsFrom, DRAFT_DETAILS_VERSION, ticketsStepFrom, withTicketsStep } from './draftDetails'

// M1a slice A2 - the versioned part of a draft (addendum 12.41, ruling 6).
// Explicit versioned validation on every save, and REJECTION of invalid or
// unsupported data rather than storing it.

describe('draft details, versioned validation', () => {
  test('no document is valid: a draft that never reached Sections', () => {
    for (const v of [null, undefined]) {
      const r = validateDraftDetails(DRAFT_DETAILS_VERSION, v)
      assert.equal(r.ok, true)
      if (r.ok) assert.equal(r.details, null)
    }
  })

  test('an empty section list is kept: the organizer removed every section', () => {
    const r = validateDraftDetails(1, { sections: [] })
    assert.equal(r.ok, true)
    if (r.ok) assert.deepEqual(r.details, { sections: [] })
  })

  test('a valid section is normalized; a missing "How many?" stays BLANK, never 1 (§12.120)', () => {
    const r = validateDraftDetails(1, { sections: [{ name: ' Cabana ', guestCount: 8, priceCents: 25000 }] })
    assert.equal(r.ok, true)
    if (r.ok) {
      assert.deepEqual(r.details, {
        sections: [{ name: 'Cabana', guestCount: 8, priceCents: 25000, quantity: null, sortOrder: 0 }],
      })
    }
  })

  test('BLANK IS ALLOWED AND KEPT: an incomplete section saves with nulls, nothing invented (§12.116 r7, r9)', () => {
    const r = validateDraftDetails(1, { sections: [{ name: null, guestCount: null, priceCents: null, quantity: null }] })
    assert.equal(r.ok, true)
    if (r.ok) {
      assert.deepEqual(r.details?.sections, [{ name: null, guestCount: null, priceCents: null, quantity: null, sortOrder: 0 }])
    }
  })

  test('a value that IS given is still checked', () => {
    const r = validateDraftDetails(1, { sections: [{ guestCount: 0, priceCents: -1, quantity: 0 }] })
    assert.equal(r.ok, false)
    if (!r.ok) {
      assert.deepEqual(r.errors.map((e) => e.field).sort(), [
        'details.sections[0].guestCount', 'details.sections[0].priceCents', 'details.sections[0].quantity',
      ])
    }
  })

  test('"Sections & VIP" on with nothing in it survives (§12.118, §12.119)', () => {
    const r = validateDraftDetails(1, { sections: [], sectionsOn: true })
    assert.equal(r.ok, true)
    if (r.ok) assert.deepEqual(r.details, { sections: [], sectionsOn: true })
    assert.equal(validateDraftDetails(1, { sections: [], sectionsOn: 'yes' }).ok, false)
  })

  test('an unsupported version is rejected, not migrated or ignored', () => {
    const r = validateDraftDetails(2, { sections: [] })
    assert.equal(r.ok, false)
    if (!r.ok) assert.equal(r.errors[0].field, 'detailsVersion')
  })

  test('an unknown top-level key is rejected, because ignoring it loses data', () => {
    const r = validateDraftDetails(1, { sections: [], volunteers: [{ task: 'Setup' }] })
    assert.equal(r.ok, false)
    if (!r.ok) assert.ok(r.errors.some((e) => e.field === 'details.volunteers'))
  })

  test('an unknown key inside a section is rejected too', () => {
    const r = validateDraftDetails(1, { sections: [{ guestCount: 2, priceCents: 0, bookable: true }] })
    assert.equal(r.ok, false)
    if (!r.ok) assert.ok(r.errors.some((e) => e.field === 'details.sections[0].bookable'))
  })

  test('nonsense numbers are rejected per field', () => {
    const r = validateDraftDetails(1, { sections: [{ guestCount: 0, priceCents: -1, quantity: 0 }] })
    assert.equal(r.ok, false)
    if (!r.ok) {
      const fields = r.errors.map((e) => e.field)
      assert.ok(fields.includes('details.sections[0].guestCount'))
      assert.ok(fields.includes('details.sections[0].priceCents'))
      assert.ok(fields.includes('details.sections[0].quantity'))
    }
  })

  test('a document that is not an object, and a sections value that is not a list', () => {
    assert.equal(validateDraftDetails(1, 'sections').ok, false)
    assert.equal(validateDraftDetails(1, { sections: 'two' }).ok, false)
  })

  test('more than fifty sections is refused', () => {
    const many = Array.from({ length: 51 }, () => ({ guestCount: 2, priceCents: 0 }))
    assert.equal(validateDraftDetails(1, { sections: many }).ok, false)
  })

  test('sectionsFrom returns the sections in editor order, and nothing for junk', () => {
    const rows = sectionsFrom({
      sections: [
        { guestCount: 4, priceCents: 100, sortOrder: 2 },
        { guestCount: 2, priceCents: 50, sortOrder: 1 },
      ],
    })
    assert.deepEqual(rows.map((r) => r.sortOrder), [1, 2])
    assert.deepEqual(sectionsFrom(null), [])
    assert.deepEqual(sectionsFrom({ sections: [{ guestCount: 0, priceCents: 0 }] }), [])
  })
})

describe('the Tickets step in the details document (§12.124 T2)', () => {
  test('ticketsOn and ticketsFree are accepted as true only; free only with on', () => {
    const v = validateDraftDetails
    const ok = v(1, { sections: [], ticketsOn: true, ticketsFree: true })
    assert.ok(ok.ok)
    assert.deepEqual(ok.ok && ok.details, { sections: [], ticketsOn: true, ticketsFree: true })
    const freeAlone = v(1, { sections: [], ticketsFree: true })
    assert.deepEqual(freeAlone.ok && freeAlone.details, { sections: [] })
    assert.equal(v(1, { sections: [], ticketsOn: false }).ok, false)
    assert.equal(v(1, { sections: [], ticketsOn: 'yes' }).ok, false)
  })

  test('read: the flags; a pre-T2 capacity was the free RSVP; otherwise nothing is assumed', () => {
    assert.deepEqual(ticketsStepFrom({ sections: [], ticketsOn: true }, null), { on: true, free: false })
    assert.deepEqual(ticketsStepFrom({ sections: [], ticketsOn: true, ticketsFree: true }, 80), { on: true, free: true })
    assert.deepEqual(ticketsStepFrom(null, 80), { on: true, free: true }, 'saved before T2 with "How many?"')
    assert.deepEqual(ticketsStepFrom(null, null), { on: false, free: false })
    assert.deepEqual(ticketsStepFrom({ sections: [] }, null), { on: false, free: false })
  })

  test('written: the flags change and everything else in the document is kept', () => {
    const doc = { sections: [], sectionsOn: true, startDate: '2027-04-17' }
    assert.deepEqual(withTicketsStep(doc, { on: true, free: true }), { ...doc, ticketsOn: true, ticketsFree: true })
    assert.deepEqual(withTicketsStep({ ...doc, ticketsOn: true, ticketsFree: true }, { on: false, free: false }), doc)
    assert.equal(withTicketsStep(null, { on: false, free: false }), null, 'no document is made for nothing')
    assert.deepEqual(withTicketsStep(null, { on: true, free: false }), { sections: [], ticketsOn: true })
  })
})
