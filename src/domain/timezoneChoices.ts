/**
 * The time zone control's choices and labels - M1a slice B (addendum 3.1, 12.3,
 * 12.5 C-1/C-2, 12.11 R-5, 12.52 ruling 7).
 *
 * THE APPROVED RULES, and which half slice B implements:
 *
 *   - the EVENT's location sets the zone. A city lookup needs a city, and the
 *     approved first step has no city field: the city arrives with the flyer
 *     reading, so city resolution is deferred to its own slice (12.52, ruling
 *     7). Nothing here guesses a zone from an address.
 *   - the ORGANIZER'S DEVICE zone is the fallback when no city is known. That
 *     is what slice B implements, and it is why `deviceZone()` is read in the
 *     browser: a server render has no device.
 *   - the zone stays VISIBLE AND EDITABLE, with no confirmation step and no
 *     publish gate.
 *   - a MANUALLY CHOSEN zone is never overwritten automatically (12.5, C-2;
 *     12.52 ruling 7 as clarified: no confirmation behaviour was ever approved,
 *     so there is none - a MANUAL zone simply stands).
 *
 * LABELS. `Intl` supplies them, so they are the platform's standard names
 * rather than a hand list that goes stale: "Eastern Time" (longGeneric) for the
 * option text, "ET" (shortGeneric) for the compact summary. Where a zone has no
 * generic name, Intl returns a GMT offset - which is exactly the "GMT offset
 * fallback where appropriate" that 12.11 R-5 approved.
 *
 * PURE. No Prisma, no Next, no clock of its own: every function that needs an
 * instant takes one, because a zone's label depends on the date (daylight
 * saving) and a test must be able to pin it.
 */

export type TimezoneSource = 'AUTO' | 'MANUAL'

/**
 * The four the mockup offers, first in the list. Not a limit - the list below
 * is every zone the platform knows - but an organizer in Atlanta should not
 * scroll past Africa/Abidjan to find Eastern Time.
 */
export const COMMON_ZONES: readonly string[] = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
]

/**
 * A small fallback list for a runtime without `Intl.supportedValuesOf`. It is
 * deliberately short: it exists so the control still works, not so it is
 * complete. Every current browser and Node 22 have the real thing.
 */
const FALLBACK_ZONES: readonly string[] = [
  ...COMMON_ZONES,
  'America/Anchorage', 'America/Phoenix', 'America/Puerto_Rico', 'America/Toronto',
  'Pacific/Honolulu', 'Europe/London', 'Europe/Paris', 'Europe/Berlin',
  'Africa/Lagos', 'Africa/Nairobi', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Tokyo',
  'Australia/Sydney', 'UTC',
]

/** Is this a zone this runtime can actually format? */
export function isKnownZone(tz: string): boolean {
  if (!tz) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/**
 * Every zone, the four common ones first, each known to this runtime.
 *
 * `Intl.supportedValuesOf` is not in the TypeScript lib for every target, so it
 * is read defensively rather than declared - a missing one falls back, it never
 * throws.
 */
export function allZones(): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
  let every: string[]
  try {
    every = typeof intl.supportedValuesOf === 'function'
      ? intl.supportedValuesOf('timeZone')
      : [...FALLBACK_ZONES]
  } catch {
    every = [...FALLBACK_ZONES]
  }

  const seen = new Set<string>()
  const out: string[] = []
  for (const tz of [...COMMON_ZONES, ...every]) {
    if (seen.has(tz) || !isKnownZone(tz)) continue
    seen.add(tz)
    out.push(tz)
  }
  return out
}

function zoneName(tz: string, at: Date, style: 'long' | 'short'): string | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      timeZoneName: style === 'long' ? 'longGeneric' : 'shortGeneric',
    }).formatToParts(at)
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? null
  } catch {
    return null
  }
}

/**
 * The option text: "Eastern Time", or a GMT offset where the platform has no
 * generic name for the zone.
 */
export function zoneLabel(tz: string, at: Date = new Date(0)): string {
  return zoneName(tz, at, 'long') ?? tz
}

/** The compact form shown beside the field: "ET", or a GMT offset. */
export function zoneShortLabel(tz: string, at: Date = new Date(0)): string {
  return zoneName(tz, at, 'short') ?? zoneLabel(tz, at)
}

/**
 * What the select renders: "Eastern Time", not "Eastern Time — America/New_York"
 * (12.53, ruling 2 - "keep technical IANA identifiers internal").
 *
 * THE ID IS STILL THE VALUE. It is what gets stored and what every instant is
 * resolved against; it is simply not something an organizer should have to read
 * to pick their own time zone.
 *
 * ONE OPTION PER LABEL. A comprehensive list holds a dozen zones that all read
 * "Eastern Time", and printing the identifier was how they were told apart.
 * Collapsing them to the first id per label is what makes the human-readable
 * label sufficient: two zones the platform gives one generic name to are the
 * same time zone as far as a guest reading a flyer is concerned.
 *
 * `current` IS SEEDED FIRST so that a stored zone always has an option of its
 * own, and keeps its own id. Without it a draft holding America/Toronto would
 * find no option matching its value, the select would display the first entry
 * instead, and the next save would quietly move the event to America/New_York.
 *
 * THE KNOWN EDGE, recorded rather than hidden: where the platform has no
 * generic name, the label is the approved GMT offset (12.11 R-5), and two zones
 * on the same offset with different daylight-saving rules collapse into one
 * option. Nothing in M1a can reach it - no screen offers a city and no flyer is
 * read yet - and the slice that adds city resolution picks an id directly,
 * never through this list.
 */
export function zoneOptions(
  at: Date = new Date(0),
  current?: string | null,
): { id: string; text: string }[] {
  const ordered: string[] = []
  const seenId = new Set<string>()
  for (const tz of [...(current ? [current] : []), ...allZones()]) {
    if (!tz || seenId.has(tz) || !isKnownZone(tz)) continue
    seenId.add(tz)
    ordered.push(tz)
  }

  const out: { id: string; text: string }[] = []
  const seenLabel = new Set<string>()
  for (const id of ordered) {
    const text = zoneLabel(id, at)
    if (seenLabel.has(text)) continue
    seenLabel.add(text)
    out.push({ id, text })
  }
  return out
}

/**
 * The browser's own zone, or null where there is no telling (a server render,
 * or an Intl that cannot answer). Never a guess: a null here means the control
 * opens empty and the organizer picks, which is better than an event in the
 * wrong zone.
 */
export function deviceZone(): string | null {
  try {
    const tz = new Intl.DateTimeFormat().resolvedOptions().timeZone
    return tz && isKnownZone(tz) ? tz : null
  } catch {
    return null
  }
}

/**
 * Should the editor fill an empty zone from the device?
 *
 * Only when the event has no zone at all. A stored zone is never replaced -
 * MANUAL because the organizer chose it (12.5 C-2), AUTO because replacing a
 * derived zone with the device's would move the event for anyone who had
 * already read it.
 */
export function shouldApplyDeviceZone(current: string | null | undefined): boolean {
  return !current || !current.trim()
}

/**
 * The provenance to store with a zone.
 *
 * 'device' is the fallback and is AUTO; 'organizer' is an explicit pick and is
 * MANUAL. There is no third caller in M1a: city resolution, when it lands, is
 * the other AUTO writer, and it must consult `timezoneSource` first.
 */
export function timezoneSourceFor(how: 'device' | 'organizer'): TimezoneSource {
  return how === 'organizer' ? 'MANUAL' : 'AUTO'
}

/**
 * May an automatic writer replace this zone? Never, once the organizer has
 * chosen. The function exists so the rule has one name and one test, ready for
 * the slice that adds city resolution.
 */
export function mayAutoReplace(source: TimezoneSource | null | undefined): boolean {
  return source !== 'MANUAL'
}
