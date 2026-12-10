import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { isReplacementChoice, planCleanSlate, readingValuesFrom } from './replacement.ts'
import { OVERWRITE_DETAILS, UPLOAD_NEW_FLYER } from './messages.ts'

// "Upload new flyer": §12.108, the prompt as revised by §12.125. No database,
// no network.

describe('§12.108 item 3 - "Replace existing details" is a clean slate', () => {
  test('every field takes the new flyer\'s value or is emptied; nothing is carried over', () => {
    const slate = planCleanSlate(
      {
        title: 'A title I typed', startsAt: '2027-04-17T15:00:00.000Z', endsAt: '2027-04-17T19:00:00.000Z',
        venueName: 'OAKWOOD COMMUNITY PARK', venueAddress: '125 Example Lane, Suwanee, GA',
        description: 'Bring the whole family',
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
      description: null,
      additionalInfo: null,
    })
    assert.deepEqual(slate.clear, ['endsAt', 'venueAddress', 'description', 'additionalInfo'])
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

describe('§12.125 - one prompt, "Overwrite existing details?", word for word', () => {
  test('the link and the prompt: the heading and Yes and No, nothing else', () => {
    assert.equal(UPLOAD_NEW_FLYER, 'Upload new flyer')
    assert.deepEqual(OVERWRITE_DETAILS, { HEADING: 'Overwrite existing details?', YES: 'Yes', NO: 'No' })
  })
  test('the two answers are Yes (REPLACE) and No (KEEP); the retired PRESERVE is refused', () => {
    assert.equal(isReplacementChoice('REPLACE'), true)
    assert.equal(isReplacementChoice('KEEP'), true)
    assert.equal(isReplacementChoice('PRESERVE'), false)
    assert.equal(isReplacementChoice(null), false)
  })
})
