import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  COMMON_ZONES, allZones, isKnownZone, zoneLabel, zoneShortLabel, zoneOptions,
  deviceZone, shouldApplyDeviceZone, timezoneSourceFor, mayAutoReplace,
} from './timezoneChoices.ts'

// M1a slice B (12.52, ruling 7). The device zone is the fallback, the list is
// comprehensive and editable, the labels are the platform's standard ones with
// a GMT offset where there is no name, and a manually chosen zone is never
// overwritten automatically.

// A date in January, so the generic names are stable whatever the test machine
// thinks today is.
const JAN = new Date('2026-01-15T12:00:00Z')

describe('the list', () => {
  test('is comprehensive, not the mockup four', () => {
    const zones = allZones()
    assert.ok(zones.length > 100, `expected the platform list, got ${zones.length}`)
  })

  test('puts the four common zones first, in order', () => {
    assert.deepEqual(allZones().slice(0, 4), [...COMMON_ZONES])
  })

  test('holds no duplicates and nothing this runtime cannot format', () => {
    const zones = allZones()
    assert.equal(new Set(zones).size, zones.length)
    for (const z of zones) assert.ok(isKnownZone(z), z)
  })

  // SUPERSEDED BY 12.53 RULING 2. This test used to require the IANA id in
  // every option's text - which was how a comprehensive list told its dozen
  // "Eastern Time"s apart. The ruling moved the identifier out of sight, so the
  // list is now one option per label and the assertions that replace this one
  // are in "the option list an organizer reads" below.
  test('every option stores an id this runtime can format', () => {
    const opts = zoneOptions(JAN)
    assert.ok(opts.length > 20, `expected a usable list, got ${opts.length}`)
    assert.ok(opts.length < allZones().length, 'collapsed by label, not one per zone')
    for (const o of opts) assert.ok(isKnownZone(o.id), o.id)
  })
})

describe('the labels', () => {
  test('are the standard generic names', () => {
    assert.equal(zoneLabel('America/New_York', JAN), 'Eastern Time')
    assert.equal(zoneLabel('America/Chicago', JAN), 'Central Time')
    assert.equal(zoneShortLabel('America/New_York', JAN), 'ET')
  })

  test('fall back to a GMT offset where a zone has no generic name', () => {
    // Every runtime has at least one such zone; Etc/GMT+5 is the reliable one.
    const label = zoneLabel('Etc/GMT+5', JAN)
    assert.match(label, /GMT/, label)
  })
})

describe('isKnownZone', () => {
  test('accepts real zones and refuses nonsense', () => {
    assert.ok(isKnownZone('America/New_York'))
    assert.ok(isKnownZone('UTC'))
    assert.equal(isKnownZone('America/Atlantis'), false)
    assert.equal(isKnownZone(''), false)
  })
})

describe('the fallback and the provenance rules', () => {
  test('the device zone is only applied when there is no zone at all', () => {
    assert.equal(shouldApplyDeviceZone(null), true)
    assert.equal(shouldApplyDeviceZone(undefined), true)
    assert.equal(shouldApplyDeviceZone(''), true)
    assert.equal(shouldApplyDeviceZone('   '), true)
    assert.equal(shouldApplyDeviceZone('America/New_York'), false)
  })

  test('deviceZone answers a real zone or null, never a guess', () => {
    const tz = deviceZone()
    if (tz !== null) assert.ok(isKnownZone(tz), tz)
  })

  test('the device fallback is AUTO; an organizer pick is MANUAL', () => {
    assert.equal(timezoneSourceFor('device'), 'AUTO')
    assert.equal(timezoneSourceFor('organizer'), 'MANUAL')
  })

  test('a MANUAL zone is never automatically replaced', () => {
    assert.equal(mayAutoReplace('MANUAL'), false)
    assert.equal(mayAutoReplace('AUTO'), true)
    assert.equal(mayAutoReplace(null), true)
  })
})

// 12.53 ruling 2: short, human-readable labels, with the approved GMT fallback,
// and the IANA identifier kept internal.
describe('the option list an organizer reads (12.53, ruling 2)', () => {
  const JAN = new Date('2026-01-15T12:00:00.000Z')

  test('no identifier appears in any option text', () => {
    for (const o of zoneOptions(JAN)) {
      assert.ok(!o.text.includes('/'), `"${o.text}" exposes an identifier`)
      assert.ok(!o.text.includes('_'), `"${o.text}" exposes an identifier`)
      assert.ok(!o.text.includes(o.id), `"${o.text}" exposes ${o.id}`)
    }
  })

  test('the identifier is still the stored value', () => {
    const eastern = zoneOptions(JAN).find((o) => o.text === 'Eastern Time')
    assert.equal(eastern?.id, 'America/New_York')
  })

  test('the four US zones read as names and come first', () => {
    const first = zoneOptions(JAN).slice(0, 4)
    assert.deepEqual(first.map((o) => o.id), [...COMMON_ZONES])
    assert.deepEqual(
      first.map((o) => o.text),
      ['Eastern Time', 'Central Time', 'Mountain Time', 'Pacific Time'],
    )
  })

  test('one option per label - a dozen "Eastern Time"s would be a list, not a choice', () => {
    const texts = zoneOptions(JAN).map((o) => o.text)
    assert.equal(new Set(texts).size, texts.length)
  })

  test('every option text is non-empty and short enough to read', () => {
    for (const o of zoneOptions(JAN)) {
      assert.ok(o.text.trim().length > 0, o.id)
      assert.ok(o.text.length <= 40, `"${o.text}" is not a short label`)
    }
  })

  test('where there is no name the label is the approved GMT offset', () => {
    // A fixed-offset zone has no generic name on any platform.
    const label = zoneLabel('Etc/GMT+7', JAN)
    assert.ok(/GMT/.test(label), label)
    assert.ok(!label.includes('/'), label)
  })

  test('a stored zone ALWAYS has an option of its own, and keeps its own id', () => {
    // Without this the select would match no option, display the first entry
    // instead, and the next save would move the event to it.
    const opts = zoneOptions(JAN, 'America/Toronto')
    const mine = opts.filter((o) => o.id === 'America/Toronto')
    assert.equal(mine.length, 1, 'present exactly once')
    assert.equal(mine[0].text, 'Eastern Time')
    assert.equal(
      opts.filter((o) => o.text === 'Eastern Time').length, 1,
      'and it took the label, rather than appearing twice beside New York',
    )
  })

  test('seeding an unknown or empty zone changes nothing', () => {
    const plain = zoneOptions(JAN)
    assert.deepEqual(zoneOptions(JAN, 'Mars/Olympus'), plain)
    assert.deepEqual(zoneOptions(JAN, ''), plain)
    assert.deepEqual(zoneOptions(JAN, null), plain)
  })

  test('a seeded common zone is not duplicated', () => {
    const opts = zoneOptions(JAN, 'America/New_York')
    assert.equal(opts.filter((o) => o.id === 'America/New_York').length, 1)
  })
})
