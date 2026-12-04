import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { validateEventPresentation } from './eventPresentation.ts'
import { ADDITIONAL_INFO_MAX } from './draftLimits.ts'

// M1a slice B (12.52, ruling 3). The five presentation fields an event keeps
// editable after conversion. The pairing rule is also a database CHECK, so
// these tests are what keep a CHECK violation from ever being the organizer's
// error message.

const fields = (p: Record<string, unknown>) => validateEventPresentation(p)
const only = (errs: { field: string }[]) => errs.map((e) => e.field)

describe('validateEventPresentation: accepts', () => {
  test('an empty patch', () => {
    assert.deepEqual(fields({}), [])
  })

  test('each enum at every allowed value', () => {
    for (const titleFont of ['SERIF', 'CLEAN', 'CONDENSED']) {
      assert.deepEqual(fields({ titleFont }), [], titleFont)
    }
    for (const pageTheme of ['NAVY_GOLD', 'DAALI_BLUE', 'BLACK_WHITE']) {
      assert.deepEqual(fields({ pageTheme }), [], pageTheme)
    }
    for (const timezoneSource of ['AUTO', 'MANUAL']) {
      assert.deepEqual(fields({ timezoneSource }), [], timezoneSource)
    }
  })

  test('a custom colour alongside the custom theme', () => {
    assert.deepEqual(fields({ pageTheme: 'CUSTOM', pageCustomColor: '#1D4ED8' }), [])
    assert.deepEqual(fields({ pageTheme: 'CUSTOM', pageCustomColor: '#aabbcc' }), [])
  })

  test('additional info up to the limit, and null to clear it', () => {
    assert.deepEqual(fields({ additionalInfo: 'All-white attire.' }), [])
    assert.deepEqual(fields({ additionalInfo: 'x'.repeat(ADDITIONAL_INFO_MAX) }), [])
    assert.deepEqual(fields({ additionalInfo: null }), [])
  })
})

describe('validateEventPresentation: refuses', () => {
  test('an unknown enum value, as a field error rather than a Prisma crash', () => {
    assert.deepEqual(only(fields({ titleFont: 'COMIC' })), ['titleFont'])
    assert.deepEqual(only(fields({ pageTheme: 'NEON' })), ['pageTheme'])
    assert.deepEqual(only(fields({ timezoneSource: 'GUESSED' })), ['timezoneSource'])
  })

  test('a custom colour without the custom theme - the CHECK, caught first', () => {
    const errs = fields({ pageTheme: 'DAALI_BLUE', pageCustomColor: '#1D4ED8' })
    assert.deepEqual(only(errs), ['pageCustomColor'])
    assert.match(errs[0].message, /custom page theme/)
  })

  test('the custom theme with no colour', () => {
    assert.deepEqual(only(fields({ pageTheme: 'CUSTOM' })), ['pageCustomColor'])
    assert.deepEqual(only(fields({ pageTheme: 'CUSTOM', pageCustomColor: null })), ['pageCustomColor'])
  })

  test('a colour that is not six hex digits', () => {
    for (const bad of ['#fff', 'red', '1D4ED8', '#1D4ED', '#1D4ED8G']) {
      const errs = fields({ pageTheme: 'CUSTOM', pageCustomColor: bad })
      assert.ok(errs.some((e) => e.field === 'pageCustomColor'), `${bad} must be refused`)
    }
  })

  test('additional info past the limit, counted after trimming', () => {
    assert.deepEqual(only(fields({ additionalInfo: 'x'.repeat(ADDITIONAL_INFO_MAX + 1) })), ['additionalInfo'])
    assert.deepEqual(fields({ additionalInfo: '  ' + 'x'.repeat(ADDITIONAL_INFO_MAX) + '  ' }), [])
  })

  test('additional info that is not text', () => {
    assert.deepEqual(only(fields({ additionalInfo: 42 })), ['additionalInfo'])
  })
})
