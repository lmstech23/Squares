import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shouldSetZoneFromCity, zoneForCity } from './cityZone'

/**
 * The city on the flyer, to a time zone - M1a slice D1 (§12.3).
 *
 * WHY THIS MATTERS MORE THAN IT LOOKS: the editor renders the date and times
 * in the event's zone, so a draft with a stored startsAt and no zone shows the
 * organizer three EMPTY boxes - the flyer was read correctly and nothing
 * reached them. That failure is what these cases guard.
 */

test('a bare city resolves', () => {
  assert.equal(zoneForCity('Atlanta'), 'America/New_York')
  assert.equal(zoneForCity('Chicago'), 'America/Chicago')
  assert.equal(zoneForCity('Los Angeles'), 'America/Los_Angeles')
  assert.equal(zoneForCity('Phoenix'), 'America/Phoenix', 'Arizona does not observe DST')
  assert.equal(zoneForCity('Honolulu'), 'Pacific/Honolulu')
})

test('case and punctuation do not matter', () => {
  assert.equal(zoneForCity('ATLANTA'), 'America/New_York')
  assert.equal(zoneForCity('  atlanta  '), 'America/New_York')
  assert.equal(zoneForCity('St. Louis'), 'America/Chicago')
  assert.equal(zoneForCity('st louis'), 'America/Chicago')
})

test('a full address printed on a flyer resolves by its city', () => {
  // The flyers in the test set print addresses, not tidy city fields.
  assert.equal(
    zoneForCity('48 13th St. NE, Atlanta, Georgia'),
    'America/New_York',
  )
  assert.equal(
    zoneForCity('5439 Riverdale Rd, Atlanta, GA 30349'),
    'America/New_York',
  )
  assert.equal(zoneForCity('88 Cedar Hollow Road, Decatur, GA 30030'), 'America/New_York')
  assert.equal(zoneForCity('54 Foundry Lane, Marietta, GA 30060'), 'America/New_York')
})

test('a city-only line resolves, which is how several flyers print it', () => {
  assert.equal(zoneForCity('Alpharetta, GA'), 'America/New_York')
})

test('an unknown city falls back to its state code', () => {
  assert.equal(zoneForCity('Tifton, GA'), 'America/New_York')
  assert.equal(zoneForCity('Suwanee, GA'), 'America/New_York')
  assert.equal(zoneForCity('Suwanee, GA 30024'), 'America/New_York', 'a ZIP after the state')
  assert.equal(zoneForCity('Coeur d Alene, ID'), null, 'ID spans two zones')
})

test('A STATE SPANNING TWO ZONES IS NOT GUESSED (§12.106)', () => {
  // Lubbock is Central and Bend is Pacific, but TX and OR each also hold a
  // Mountain-time county; the state code alone cannot say which. These used
  // to resolve to the state's larger zone; they now resolve to nothing, and
  // the caller falls through to the organizer's device zone.
  assert.equal(zoneForCity('Lubbock, TX'), null)
  assert.equal(zoneForCity('Bend, OR'), null)
  assert.equal(zoneForCity('Pensacola, FL'), null)
  assert.equal(zoneForCity('Knoxville, TN'), null)
  // A known city in such a state still resolves: the city settles it.
  assert.equal(zoneForCity('Houston, TX'), 'America/Chicago')
  assert.equal(zoneForCity('Nashville, TN'), 'America/Chicago')
  assert.equal(zoneForCity('Miami, FL'), 'America/New_York')
})

test('a longer city name wins over a shorter one inside it', () => {
  assert.equal(zoneForCity('Kansas City'), 'America/Chicago')
})

test('A PLACE OUTSIDE THE TABLE RETURNS NULL RATHER THAN GUESSING', () => {
  // Several test flyers are in Jamaica. §12.3 says the device zone is the
  // fallback, and null is how this function says "let it decide".
  assert.equal(zoneForCity('Ocho Rios, Jamaica'), null)
  assert.equal(zoneForCity('Kingston, Jamaica'), null)
  assert.equal(zoneForCity('somewhere nobody listed'), null)
})

test('nothing in gives nothing out', () => {
  assert.equal(zoneForCity(null), null)
  assert.equal(zoneForCity(undefined), null)
  assert.equal(zoneForCity(''), null)
  assert.equal(zoneForCity('   '), null)
})

// --- never override the organizer ------------------------------------------

test('a draft with no zone gets one', () => {
  assert.equal(shouldSetZoneFromCity(null, null), true)
  assert.equal(shouldSetZoneFromCity('', 'AUTO'), true)
  assert.equal(shouldSetZoneFromCity('   ', 'AUTO'), true)
})

test('A ZONE THE ORGANIZER PICKED IS NEVER REPLACED BY A FLYER', () => {
  // timezoneChoices.ts requires city resolution to consult the source first.
  assert.equal(shouldSetZoneFromCity('America/Denver', 'MANUAL'), false)
  // Even an empty MANUAL zone is left alone: the source is the decision.
  assert.equal(shouldSetZoneFromCity('', 'MANUAL'), false)
})

test('an already-resolved zone is not re-resolved', () => {
  assert.equal(shouldSetZoneFromCity('America/New_York', 'AUTO'), false)
})
