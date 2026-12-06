/**
 * The stand-in reader - M1a slice D1. The only reader D1 ships, and the only
 * one CI ever sees.
 *
 * IT MAKES NO NETWORK CALL AND COSTS NOTHING. That is the whole point of
 * splitting D into two stages (12.72): every screen, every limit, every
 * recovery path and the whole merge can be built and tested before a single
 * paid request exists.
 *
 * IT IS DETERMINISTIC, keyed on the image's own bytes. The same file always
 * reads the same way, so a test can assert a screen's contents and Daaliyah
 * can upload the same flyer twice and see the same result - which is what makes
 * "Scan different flyer" testable at all without a real reader.
 *
 * IT DELIBERATELY EXERCISES THE AWKWARD CASES. The cycle below covers a
 * complete reading, a date with no year, more than one date, no date at all, a
 * doors/show pair, a doors time beside an unlabelled one, a reading that finds
 * almost nothing, and an outright failure. Those are the paths that are hard to
 * reach by hand and easy to get wrong, and they are reachable here by uploading
 * a different file.
 *
 * NOTHING HERE IS AN EXPECTED READING FOR THE MODEL COMPARISON. The answer
 * sheet is outside the repository, is never committed, and is read only by the
 * comparison harness (12.81).
 */

import { createHash } from 'crypto'
import type { FlyerFormat } from '@/domain/flyer/fileChecks'
import type { FlyerExtraction } from '@/domain/flyer/readingPlan'
import type { FlyerReader, FlyerReading } from './readFlyer'

/**
 * Eight stand-in readings. Index 7 is the failure.
 *
 * The content is obviously invented - "Stand-in" is in every title - so that a
 * screenshot taken with this reader can never be mistaken for a real reading.
 */
const SCENARIOS: (FlyerExtraction | null)[] = [
  // 0. Everything present, one clean date, doors and show.
  {
    title: 'Stand-in: Skyline All-White Day Party',
    dates: [{ month: 12, day: 12, year: 2026, weekday: 'Saturday' }],
    times: [
      { text: '2:00 PM', label: 'Doors' },
      { text: '3:00 PM', label: 'Show' },
    ],
    venueName: 'Stand-in Rooftop',
    venueAddress: '1 Peachtree St NE, Atlanta, GA 30303',
    city: 'Atlanta',
    additionalInfo: ['Stand-in reading. No flyer was sent anywhere.'],
  },
  // 1. A date with no year. The field stays empty and NOTHING is said (12.79).
  {
    title: 'Stand-in: Network to Net Worth',
    dates: [{ month: 11, day: 10, weekday: 'Tuesday' }],
    times: [{ text: '5:00 PM', label: null }],
    city: 'Alpharetta',
    additionalInfo: ['Stand-in reading: a flyer with no year on it.'],
  },
  // 2. Two dates. No date is selected, and no chooser appears (12.79).
  {
    title: 'Stand-in: Oddities & Curiosities Expo',
    dates: [
      { month: 2, day: 6, year: 2027 },
      { month: 2, day: 7, year: 2027 },
    ],
    venueName: 'Stand-in Congress Center, Hall A1',
    city: 'Atlanta',
    additionalInfo: ['Stand-in reading: a flyer printing more than one date.'],
  },
  // 3. No date at all, and a holiday in the title that must not become one.
  {
    title: 'Stand-in: The Blacklist (New Years Eve)',
    dates: [],
    times: [
      { text: '9:00 PM', label: null },
      { text: '2:00 AM', label: null },
    ],
    additionalInfo: ['Stand-in reading: no date printed. None is inferred.'],
  },
  // 4. Doors beside an UNLABELLED advertised time (12.81).
  {
    title: 'Stand-in: Comedy Night',
    dates: [{ month: 7, day: 18, year: 2026 }],
    times: [
      { text: '6:00 PM', label: 'Doors' },
      { text: '6:30 PM', label: null },
    ],
    venueName: 'Stand-in Theatre',
    city: 'Atlanta',
  },
  // 5. A thin reading: a title and nothing else. Tests the editor with blanks.
  {
    title: 'Stand-in: Cropped Flyer',
    additionalInfo: ['Stand-in reading: very little was legible.'],
  },
  // 6. A venue and address but no title, so the title stays the host's to type.
  {
    dates: [{ month: 5, day: 23, year: 2027 }],
    times: [{ text: '10:00 PM', label: 'Doors' }, { text: '11:00 PM', label: 'Music' }],
    venueName: 'Stand-in Essence',
    venueAddress: '5439 Riverdale Rd, Atlanta, GA 30349',
    city: 'Atlanta',
  },
  // 7. COULD NOT READ IT AT ALL - the "Oops..." path.
  null,
]

/**
 * Which scenario a file gets: the first byte of its SHA-256, modulo eight.
 *
 * Content-addressed rather than random so the behaviour is reproducible, and
 * so uploading a second, different flyer reliably produces a different reading
 * - which is exactly what "Scan different flyer" needs in order to be tried.
 */
export function scenarioIndexFor(image: Uint8Array): number {
  const digest = createHash('sha256').update(image).digest()
  return digest[0] % SCENARIOS.length
}

export class FixtureFlyerReader implements FlyerReader {
  readonly name = 'stand-in'

  async read(image: Uint8Array, _format: FlyerFormat): Promise<FlyerReading | null> {
    void _format
    const extraction = SCENARIOS[scenarioIndexFor(image)]
    if (extraction === null) return null
    // No `usage`: nothing was billed, so there is nothing to reconcile.
    return { extraction }
  }
}

/** Exposed for the tests, so the scenario table itself can be asserted. */
export const FIXTURE_SCENARIOS = SCENARIOS
