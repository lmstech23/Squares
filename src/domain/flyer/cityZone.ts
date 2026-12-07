/**
 * The city on the flyer, to a time zone - M1a slice D1.
 *
 * §12.3 settled the rule: THE CITY SETS THE ZONE, the device zone is the
 * fallback, it is visible and editable, and there is no confirm step and no
 * publish gate. `timezoneChoices.ts` names this function in advance - "city
 * resolution, when it lands, is the other AUTO writer, and it must consult
 * `timezoneSource` first" - and this is it landing.
 *
 * WHY IT MATTERS MORE THAN IT LOOKS. The editor renders the date and the times
 * IN THE EVENT'S ZONE, so with no zone there is nothing to render them in and
 * the fields come up EMPTY even though the flyer's date was read and stored.
 * A flyer that says Saturday December 12 at 2 PM would reach an organizer as
 * three blank boxes. That is what this fixes.
 *
 * A TABLE, NOT A SERVICE. The approved plan says so: "A table of US cities to
 * IANA zones in the repository is enough for M1a." No network call, no key, no
 * latency in the upload path, and a flyer for a city nobody listed falls back
 * to the device zone rather than to a guess.
 *
 * IT NEVER OVERRIDES AN ORGANIZER. The caller writes a zone only when the
 * draft has none and `timezoneSource` is not MANUAL - a host who picked a zone
 * keeps it, which is what consulting the source first means.
 */

/**
 * US cities and their zones. Deliberately short and deliberately boring: the
 * large metros, the state-level fallbacks, and every city that appears in the
 * flyer test set.
 *
 * Keys are lowercased and stripped of punctuation by `normalise` below, so
 * "St. Louis", "st louis" and "ST LOUIS" are one entry.
 */
const CITY_ZONES: Record<string, string> = {
  // Eastern
  atlanta: 'America/New_York',
  decatur: 'America/New_York',
  marietta: 'America/New_York',
  alpharetta: 'America/New_York',
  savannah: 'America/New_York',
  augusta: 'America/New_York',
  'new york': 'America/New_York',
  brooklyn: 'America/New_York',
  queens: 'America/New_York',
  bronx: 'America/New_York',
  manhattan: 'America/New_York',
  philadelphia: 'America/New_York',
  boston: 'America/New_York',
  'washington dc': 'America/New_York',
  washington: 'America/New_York',
  baltimore: 'America/New_York',
  miami: 'America/New_York',
  orlando: 'America/New_York',
  tampa: 'America/New_York',
  jacksonville: 'America/New_York',
  charlotte: 'America/New_York',
  raleigh: 'America/New_York',
  durham: 'America/New_York',
  richmond: 'America/New_York',
  'virginia beach': 'America/New_York',
  pittsburgh: 'America/New_York',
  cleveland: 'America/New_York',
  columbus: 'America/New_York',
  cincinnati: 'America/New_York',
  detroit: 'America/Detroit',
  buffalo: 'America/New_York',
  newark: 'America/New_York',
  'jersey city': 'America/New_York',
  hartford: 'America/New_York',
  providence: 'America/New_York',

  // Central
  chicago: 'America/Chicago',
  houston: 'America/Chicago',
  'san antonio': 'America/Chicago',
  dallas: 'America/Chicago',
  'fort worth': 'America/Chicago',
  austin: 'America/Chicago',
  'new orleans': 'America/Chicago',
  'baton rouge': 'America/Chicago',
  memphis: 'America/Chicago',
  nashville: 'America/Chicago',
  birmingham: 'America/Chicago',
  montgomery: 'America/Chicago',
  jackson: 'America/Chicago',
  'little rock': 'America/Chicago',
  'kansas city': 'America/Chicago',
  'st louis': 'America/Chicago',
  milwaukee: 'America/Chicago',
  minneapolis: 'America/Chicago',
  'st paul': 'America/Chicago',
  'oklahoma city': 'America/Chicago',
  tulsa: 'America/Chicago',
  omaha: 'America/Chicago',
  'des moines': 'America/Chicago',
  indianapolis: 'America/Indiana/Indianapolis',

  // Mountain
  denver: 'America/Denver',
  'colorado springs': 'America/Denver',
  'salt lake city': 'America/Denver',
  albuquerque: 'America/Denver',
  boise: 'America/Boise',
  phoenix: 'America/Phoenix',
  tucson: 'America/Phoenix',
  mesa: 'America/Phoenix',

  // Pacific and beyond
  'los angeles': 'America/Los_Angeles',
  'san francisco': 'America/Los_Angeles',
  'san diego': 'America/Los_Angeles',
  'san jose': 'America/Los_Angeles',
  oakland: 'America/Los_Angeles',
  sacramento: 'America/Los_Angeles',
  'long beach': 'America/Los_Angeles',
  fresno: 'America/Los_Angeles',
  seattle: 'America/Los_Angeles',
  portland: 'America/Los_Angeles',
  spokane: 'America/Los_Angeles',
  'las vegas': 'America/Los_Angeles',
  reno: 'America/Los_Angeles',
  anchorage: 'America/Anchorage',
  honolulu: 'Pacific/Honolulu',
}

/**
 * Two-letter state codes, for "Somewhere, GA" when the city is unknown.
 *
 * ONLY STATES WITH ONE ZONE (§12.106). "If a state spans multiple time zones
 * and the available location information cannot resolve the correct zone,
 * use the organizer's device timezone." So a state code alone never resolves
 * one of these, and the caller falls through to the device zone:
 *
 *   AK  Anchorage, and Adak on the Aleutians
 *   AZ  Phoenix, and the Navajo Nation, which keeps daylight saving
 *   FL  Eastern, and the western panhandle on Central
 *   ID  Mountain, and the northern panhandle on Pacific
 *   IN  Eastern, and the north-west and south-west corners on Central
 *   KS  Central, and four western counties on Mountain
 *   KY  Eastern and Central
 *   MI  Eastern, and four Upper Peninsula counties on Central
 *   NE  Central, and the panhandle on Mountain
 *   ND  Central, and the south-west on Mountain
 *   OR  Pacific, and most of Malheur County on Mountain
 *   SD  Central and Mountain
 *   TN  Central, and East Tennessee on Eastern
 *   TX  Central, and El Paso and Hudspeth on Mountain
 *
 * A known CITY in one of them still resolves - Houston, Nashville, Miami are
 * in the table above - because the city is location information that settles it.
 */
const STATE_ZONES: Record<string, string> = {
  ga: 'America/New_York', ny: 'America/New_York',
  nj: 'America/New_York', pa: 'America/New_York', ma: 'America/New_York',
  md: 'America/New_York', va: 'America/New_York', nc: 'America/New_York',
  sc: 'America/New_York', dc: 'America/New_York', ct: 'America/New_York',
  ri: 'America/New_York', de: 'America/New_York', nh: 'America/New_York',
  vt: 'America/New_York', me: 'America/New_York', wv: 'America/New_York',
  oh: 'America/New_York',
  il: 'America/Chicago', la: 'America/Chicago',
  al: 'America/Chicago', ms: 'America/Chicago',
  ar: 'America/Chicago', mo: 'America/Chicago', ia: 'America/Chicago',
  mn: 'America/Chicago', wi: 'America/Chicago', ok: 'America/Chicago',
  co: 'America/Denver', ut: 'America/Denver', nm: 'America/Denver',
  mt: 'America/Denver', wy: 'America/Denver',
  ca: 'America/Los_Angeles', wa: 'America/Los_Angeles',
  nv: 'America/Los_Angeles',
  hi: 'Pacific/Honolulu',
}

/** The states §12.106 says a state code alone must not resolve. */
export const MULTI_ZONE_STATES: readonly string[] = [
  'ak', 'az', 'fl', 'id', 'in', 'ks', 'ky', 'mi', 'ne', 'nd', 'or', 'sd', 'tn', 'tx',
]

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * The zone for what a flyer printed, or null.
 *
 * NULL IS A REAL ANSWER and the common one for a flyer printing a venue in a
 * town nobody listed, or a place outside the United States - several of the
 * test flyers are in Jamaica. Null means "the device zone decides", which is
 * exactly what §12.3 says should happen, so this never guesses.
 *
 * It accepts the whole of what was read - "Ocho Rios, Jamaica",
 * "48 13th St. NE, Atlanta, Georgia", "Alpharetta, GA" - and looks for a city
 * it knows anywhere in it, then a state code.
 */
export function zoneForCity(cityOrAddress: string | null | undefined): string | null {
  if (!cityOrAddress) return null
  const text = normalise(cityOrAddress)
  if (!text) return null

  // A whole-string match first, so "atlanta" does not lose to a stray token.
  if (CITY_ZONES[text]) return CITY_ZONES[text]

  // Then each comma-separated part, which is how addresses are printed.
  const parts = cityOrAddress.split(',').map(normalise).filter(Boolean)
  for (const part of parts) {
    if (CITY_ZONES[part]) return CITY_ZONES[part]
  }

  // Then a known city name appearing anywhere, longest first so "kansas city"
  // is preferred over a shorter name inside it.
  const names = Object.keys(CITY_ZONES).sort((a, b) => b.length - a.length)
  for (const name of names) {
    if (new RegExp(`(^|\\s)${name}(\\s|$)`).test(text)) return CITY_ZONES[name]
  }

  // Finally a state code, which only ever appears as its own token - the last
  // one in its part, or the one before a ZIP code ("GA 30024").
  for (const part of parts) {
    const tokens = part.split(' ')
    let token = tokens.pop() ?? ''
    if (/^\d{5}(-\d{4})?$/.test(token)) token = tokens.pop() ?? ''
    if (STATE_ZONES[token]) return STATE_ZONES[token]
  }

  return null
}

/**
 * The zone for a reading, in the order §12.3 and §12.106 set.
 *
 *   1. the city the flyer printed
 *   2. the venue address - AN UNRECOGNIZED CITY DOES NOT STOP THIS (§12.106).
 *      Flyer 01 printed "Suwanee", which the table does not know, and
 *      "125 Example Lane, Suwanee, GA"; the GA was never looked at, because
 *      the city was present and the address was consulted only when it was not
 *   3. the organizer's device zone (§12.3), which is also what a state spanning
 *      two zones falls through to (§12.106)
 *
 * Null only when none of the three answers. Whether a zone may be written at
 * all is `shouldSetZoneFromCity`'s question, asked by the caller first.
 */
export function zoneForReading(
  location: { city?: string | null; venueAddress?: string | null },
  deviceZone: string | null,
): { zone: string; from: 'CITY' | 'ADDRESS' | 'DEVICE' } | null {
  const byCity = zoneForCity(location.city ?? null)
  if (byCity) return { zone: byCity, from: 'CITY' }
  const byAddress = zoneForCity(location.venueAddress ?? null)
  if (byAddress) return { zone: byAddress, from: 'ADDRESS' }
  if (deviceZone) return { zone: deviceZone, from: 'DEVICE' }
  return null
}

/**
 * Should this reading write a zone onto the draft?
 *
 * NO IF THE ORGANIZER HAS ONE. `timezoneChoices.ts` requires city resolution to
 * "consult `timezoneSource` first": a zone the organizer picked is MANUAL and
 * is never replaced by a flyer, and a zone already resolved is not re-resolved.
 */
export function shouldSetZoneFromCity(
  currentZone: string | null | undefined,
  currentSource: 'AUTO' | 'MANUAL' | null | undefined,
): boolean {
  if (currentSource === 'MANUAL') return false
  return !currentZone || !currentZone.trim()
}
