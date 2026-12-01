import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { validateDraftPatch } from './draftValidation'

// M1a slice A2. A draft is a person typing: unfinished is fine, IMPOSSIBLE is
// not. These are the cases the event or a CHECK would reject later.

const fields = (patch: Parameters<typeof validateDraftPatch>[0]) =>
  validateDraftPatch(patch).map((e) => e.field)

describe('draft patch validation', () => {
  test('an empty draft is valid - nothing has been typed yet', () => {
    assert.deepEqual(validateDraftPatch({}), [])
  })

  test('a two-letter title is SAVED, not refused: refusing it would lose keystrokes', () => {
    assert.deepEqual(validateDraftPatch({ title: 'Ho' }), [])
  })

  test('a title over 140 characters is refused', () => {
    assert.deepEqual(fields({ title: 'x'.repeat(141) }), ['title'])
  })

  test('an end before the start is refused, merged against the saved start', () => {
    assert.deepEqual(
      fields({ startsAt: new Date('2026-12-12T19:00:00Z'), endsAt: new Date('2026-12-12T18:00:00Z') }),
      ['endsAt'],
    )
  })

  test('an unrecognized time zone is refused; a real one passes', () => {
    assert.deepEqual(fields({ timezone: 'America/Atlantis' }), ['timezone'])
    assert.deepEqual(validateDraftPatch({ timezone: 'America/New_York' }), [])
  })

  test('capacity must be a whole number of at least one', () => {
    assert.deepEqual(fields({ capacity: 0 }), ['capacity'])
    assert.deepEqual(fields({ capacity: 2.5 }), ['capacity'])
    assert.deepEqual(validateDraftPatch({ capacity: null }), [])
  })

  test('a cover needs both dimensions - the CHECK mirrored as a field error', () => {
    assert.deepEqual(fields({ coverImageWidth: 1200 }), ['coverImageWidth'])
    assert.deepEqual(validateDraftPatch({ coverImageWidth: 1200, coverImageHeight: 1600 }), [])
  })

  test('a custom colour needs the custom theme, and the custom theme needs a colour', () => {
    assert.deepEqual(fields({ pageCustomColor: '#1D4ED8' }), ['pageCustomColor'])
    assert.deepEqual(fields({ pageTheme: 'CUSTOM' }), ['pageCustomColor'])
    assert.deepEqual(validateDraftPatch({ pageTheme: 'CUSTOM', pageCustomColor: '#1D4ED8' }), [])
  })

  test('a malformed colour is refused', () => {
    assert.deepEqual(fields({ pageTheme: 'CUSTOM', pageCustomColor: 'blue' }), ['pageCustomColor'])
  })

  test('an unknown enum value is a field error, not a database crash', () => {
    assert.deepEqual(fields({ pageTheme: 'NEON' as never }), ['pageTheme'])
    assert.deepEqual(fields({ titleFont: 'COMIC' as never }), ['titleFont'])
    assert.deepEqual(fields({ coverSource: 'SCAN' as never }), ['coverSource'])
    assert.deepEqual(fields({ timezoneSource: 'GUESS' as never }), ['timezoneSource'])
  })

  test('an invalid date is refused', () => {
    assert.deepEqual(fields({ startsAt: new Date('not a date') }), ['startsAt'])
  })
})
