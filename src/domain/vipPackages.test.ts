import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { validateDraftDetails, vipPackageIsComplete, vipPackagesFrom, sectionsStepOn } from './draftDetails.ts'
import { hasManualContributions } from './flyer/replacement.ts'
import {
  EMPTY_FIELDS, NEW_VIP_ROW, fieldsFrom, sectionsBody, stepHasEntries, vipPackagesFromFields,
  type EditorFields,
} from '../lib/events/editorFields.ts'
import { hasUnsavedEdits } from '../lib/events/leaveEditor.ts'

// Informational VIP packages (3.3; §12.116 ruling 5; §12.120). No database.

describe('the draft document', () => {
  test('a VIP package with every field', () => {
    const r = validateDraftDetails(1, {
      sections: [],
      vipPackages: [{ name: ' Gold ', description: '1 premium bottle', priceCents: 40000, quantity: 3 }],
    })
    assert.equal(r.ok, true)
    if (r.ok) {
      assert.deepEqual(r.details?.vipPackages, [
        { name: 'Gold', description: '1 premium bottle', priceCents: 40000, quantity: 3, sortOrder: 0 },
      ])
    }
  })

  test('BLANK IS KEPT: an incomplete package saves with nulls, nothing invented (§12.116 r7, r9)', () => {
    const r = validateDraftDetails(1, { sections: [], vipPackages: [{}] })
    assert.equal(r.ok, true)
    if (r.ok) {
      assert.deepEqual(r.details?.vipPackages, [
        { name: null, description: null, priceCents: null, quantity: null, sortOrder: 0 },
      ])
    }
  })

  test('the description is at most 1,000 characters (§12.120)', () => {
    assert.equal(validateDraftDetails(1, { sections: [], vipPackages: [{ description: 'x'.repeat(1000) }] }).ok, true)
    const r = validateDraftDetails(1, { sections: [], vipPackages: [{ description: 'x'.repeat(1001) }] })
    assert.equal(r.ok, false)
    if (!r.ok) assert.equal(r.errors[0].field, 'details.vipPackages[0].description')
  })

  test('a value that is given is still checked; an unknown field is refused', () => {
    const r = validateDraftDetails(1, {
      sections: [],
      vipPackages: [{ priceCents: -1, quantity: 0, bookable: true }],
    })
    assert.equal(r.ok, false)
    if (!r.ok) {
      assert.deepEqual(r.errors.map((e) => e.field).sort(), [
        'details.vipPackages[0].bookable', 'details.vipPackages[0].priceCents', 'details.vipPackages[0].quantity',
      ])
    }
  })

  test('an empty list is not stored; packages alone switch the step on', () => {
    const empty = validateDraftDetails(1, { sections: [], vipPackages: [] })
    assert.ok(empty.ok && empty.details && !('vipPackages' in empty.details))
    assert.equal(sectionsStepOn({ sections: [], vipPackages: [{ name: 'Gold' }] }), true)
    assert.deepEqual(vipPackagesFrom({ sections: [], vipPackages: [{ name: 'B', sortOrder: 1 }, { name: 'A', sortOrder: 0 }] }).map((v) => v.name), ['A', 'B'])
  })
})

describe('complete enough to show and to publish', () => {
  test('name and price; "How many?" and description are optional (§12.120)', () => {
    assert.equal(vipPackageIsComplete({ name: 'Gold', priceCents: 40000 }), true)
    assert.equal(vipPackageIsComplete({ name: 'Gold', priceCents: 0 }), true, 'zero is a price')
    assert.equal(vipPackageIsComplete({ name: null, priceCents: 40000 }), false)
    assert.equal(vipPackageIsComplete({ name: '  ', priceCents: 40000 }), false)
    assert.equal(vipPackageIsComplete({ name: 'Gold', priceCents: null }), false)
  })
})

describe('the editor', () => {
  const withVip = (rows: EditorFields['vipPackages']): EditorFields => ({ ...EMPTY_FIELDS, sectionsOn: true, vipPackages: rows })

  test('a new row is entirely blank (§12.120)', () => {
    assert.deepEqual(NEW_VIP_ROW, { name: '', description: '', price: '', quantity: '' })
    assert.equal(stepHasEntries(withVip([{ ...NEW_VIP_ROW }])), false)
    assert.equal(stepHasEntries(withVip([{ ...NEW_VIP_ROW, description: 'x' }])), true)
  })

  test('blank stays null on the way to the server; never 0 or 1', () => {
    assert.deepEqual(vipPackagesFromFields(withVip([{ name: 'Gold', description: '', price: '', quantity: '' }])), [
      { name: 'Gold', description: null, priceCents: null, quantity: null, sortOrder: 0 },
    ])
    assert.deepEqual(vipPackagesFromFields(withVip([{ name: '', description: '', price: '400', quantity: '2' }])), [
      { name: null, description: null, priceCents: 40000, quantity: 2, sortOrder: 0 },
    ])
  })

  test('the step is saved as one: sections and VIP packages in one body', () => {
    const body = sectionsBody(withVip([{ name: 'Gold', description: '', price: '400', quantity: '' }]))
    assert.deepEqual(Object.keys(body).sort(), ['sections', 'vipPackages'])
  })

  test('loading maps nulls to empty boxes, and packages switch the step on', () => {
    const f = fieldsFrom({
      title: null, startsAt: null, endsAt: null, timezone: null, timezoneSource: null,
      venueName: null, venueAddress: null, description: null, additionalInfo: null, capacity: null,
      titleFont: null, pageTheme: null, pageCustomColor: null, sections: [],
      vipPackages: [{ name: 'Gold', description: null, priceCents: 40000, quantity: null, sortOrder: 0 }],
    })
    assert.equal(f.sectionsOn, true)
    assert.deepEqual(f.vipPackages, [{ name: 'Gold', description: '', price: '400', quantity: '' }])
  })

  test('a VIP edit is an unsaved edit', () => {
    const saved = withVip([{ name: 'Gold', description: '', price: '400', quantity: '' }])
    assert.equal(hasUnsavedEdits(saved, saved), false)
    assert.equal(hasUnsavedEdits({ ...saved, vipPackages: [{ ...saved.vipPackages[0], price: '450' }] }, saved), true)
  })
})

describe('"Upload new flyer" counts VIP packages as the organizer\'s own', () => {
  test('a draft with a VIP package is manual; an event with VIP rows is manual', () => {
    const base = {
      fieldOrigins: {}, title: null, startsAt: null, endsAt: null, venueName: null, venueAddress: null,
      additionalInfo: null, description: null, capacity: null, timezoneSource: null,
    }
    assert.equal(hasManualContributions({ ...base, details: { sections: [], vipPackages: [{ name: 'Gold' }] } }), true)
    assert.equal(hasManualContributions({ ...base, details: null, sectionCount: 0, vipCount: 1 }), true)
    assert.equal(hasManualContributions({ ...base, details: null, sectionCount: 0, vipCount: 0 }), false)
  })
})
