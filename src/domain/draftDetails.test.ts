import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { validateDraftDetails, sectionsFrom, DRAFT_DETAILS_VERSION } from './draftDetails'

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

  test('a valid section is normalized, with defaults for quantity and order', () => {
    const r = validateDraftDetails(1, { sections: [{ name: ' Cabana ', guestCount: 8, priceCents: 25000 }] })
    assert.equal(r.ok, true)
    if (r.ok) {
      assert.deepEqual(r.details, {
        sections: [{ name: 'Cabana', guestCount: 8, priceCents: 25000, quantity: 1, sortOrder: 0 }],
      })
    }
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
