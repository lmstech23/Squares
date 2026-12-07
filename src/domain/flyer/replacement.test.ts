import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { hasManualContributions, planCleanSlate, readingValuesFrom, type ManualCheckDraft } from './replacement.ts'
import { IMPORT_DETAILS_DIALOG, REPLACE_FLYER, UPLOAD_NEW_FLYER } from './messages.ts'

// §12.108 "Upload new flyer", wording §12.109. No database, no network.

const flyerOnly = (over: Partial<ManualCheckDraft> = {}): ManualCheckDraft => ({
  fieldOrigins: { title: 'FLYER', startsAt: 'FLYER', venueName: 'FLYER' },
  title: 'FAMILY FUN DAY',
  startsAt: new Date('2027-04-17T15:00:00Z'),
  endsAt: null,
  venueName: 'OAKWOOD COMMUNITY PARK',
  venueAddress: null,
  additionalInfo: null,
  description: null,
  capacity: null,
  timezoneSource: 'AUTO',
  details: null,
  ...over,
})

describe('§12.108 - has the organizer added or edited anything?', () => {
  test('a draft holding only flyer values is NOT manual (the simple confirmation)', () => {
    assert.equal(hasManualContributions(flyerOnly()), false)
  })

  test('an empty draft is not manual', () => {
    assert.equal(
      hasManualContributions(flyerOnly({ fieldOrigins: null, title: null, startsAt: null, venueName: null })),
      false,
    )
  })

  test('an edited or cleared field (origin ORGANIZER) IS manual', () => {
    assert.equal(hasManualContributions(flyerOnly({ fieldOrigins: { title: 'ORGANIZER' } })), true)
    // Cleared: the value is gone, the origin says the organizer did it.
    assert.equal(
      hasManualContributions(flyerOnly({ fieldOrigins: { title: 'FLYER', venueName: 'ORGANIZER' }, venueName: null })),
      true,
    )
  })

  test('a value with no recorded origin is treated as the organizer\'s', () => {
    assert.equal(hasManualContributions(flyerOnly({ venueAddress: '1 Typed Street' })), true)
  })

  test('description, capacity, sections and a picked zone are manual', () => {
    assert.equal(hasManualContributions(flyerOnly({ description: 'Bring a chair' })), true)
    assert.equal(hasManualContributions(flyerOnly({ capacity: 120 })), true)
    assert.equal(
      hasManualContributions(flyerOnly({
        details: { sections: [{ name: 'Cabana', guestCount: 6, priceCents: 5000, quantity: 2 }] },
      })),
      true,
    )
    assert.equal(hasManualContributions(flyerOnly({ timezoneSource: 'MANUAL' })), true)
  })

  test('an empty sections list and an AUTO zone are not manual', () => {
    assert.equal(hasManualContributions(flyerOnly({ details: { sections: [] } })), false)
    assert.equal(hasManualContributions(flyerOnly({ timezoneSource: 'AUTO' })), false)
  })
})

describe('§12.108 item 3 - "Replace existing details" is a clean slate', () => {
  test('every field takes the new flyer\'s value or is emptied; nothing is carried over', () => {
    const slate = planCleanSlate(
      {
        title: 'A title I typed', startsAt: '2027-04-17T15:00:00.000Z', endsAt: '2027-04-17T19:00:00.000Z',
        venueName: 'OAKWOOD COMMUNITY PARK', venueAddress: '125 Example Lane, Suwanee, GA',
        additionalInfo: 'Face painting',
      },
      { title: '25th Church Anniversary Celebration', startsAt: '2027-05-16T10:30', venueName: 'New Hope Worship Center' },
    )
    assert.deepEqual(slate.values, {
      title: '25th Church Anniversary Celebration',
      startsAt: '2027-05-16T10:30',
      endsAt: null,
      venueName: 'New Hope Worship Center',
      venueAddress: null,
      additionalInfo: null,
    })
    assert.deepEqual(slate.clear, ['endsAt', 'venueAddress', 'additionalInfo'])
    // Origins rebuilt from the new flyer alone: the typed title is no longer the organizer's.
    assert.deepEqual(slate.origins, { title: 'FLYER', startsAt: 'FLYER', venueName: 'FLYER' })
  })

  test('only fields that HAD a value are named as cleared', () => {
    const slate = planCleanSlate({ title: 'Old' }, { title: 'New' })
    assert.deepEqual(slate.clear, [])
  })
})

describe('the held reading sent back with the answer is checked, not trusted', () => {
  test('the six fields, strings or null', () => {
    assert.deepEqual(readingValuesFrom({ title: 'X', endsAt: null, startsAt: '2027-05-16T10:30' }), {
      title: 'X', startsAt: '2027-05-16T10:30',
    })
    assert.deepEqual(readingValuesFrom({ startsAt: '2027-05-16' }), { startsAt: '2027-05-16' })
  })
  test('an unknown key, a non-string or a malformed time is refused', () => {
    assert.equal(readingValuesFrom({ coverImageUrl: '/f/x' }), null)
    assert.equal(readingValuesFrom({ title: 5 }), null)
    assert.equal(readingValuesFrom({ startsAt: 'next Sunday' }), null)
    assert.equal(readingValuesFrom([]), null)
    assert.equal(readingValuesFrom({ title: 'x'.repeat(5001) }), null)
  })
})

describe('§12.108 and §12.109 wording, word for word', () => {
  test('the link and the simple confirmation', () => {
    assert.equal(UPLOAD_NEW_FLYER, 'Upload new flyer')
    assert.equal(REPLACE_FLYER.TITLE, 'Use these details from your new flyer?')
  })
  test('the two-choice dialog', () => {
    assert.deepEqual(IMPORT_DETAILS_DIALOG, {
      HEADING: 'Import details from the new flyer?',
      LINE: 'This event already has information saved. Choose how to apply the new flyer.',
      REPLACE: 'Replace existing details',
      REPLACE_LINE: 'Overwrite current event details with information from the new flyer.',
      PRESERVE: 'Preserve custom details',
      PRESERVE_LINE: 'Add new flyer details while keeping information you entered manually.',
      CANCEL: 'Cancel',
      CONTINUE: 'Continue',
    })
  })
})
