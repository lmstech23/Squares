/**
 * SCHEDULING SETTINGS (SCHEDULING-SCOPE.md §4.1, ruling 9). The initial values,
 * in one place, PASSED IN to the planner and the commands - never read from
 * billing, subscription or entitlement state. An entitlement check, if one
 * comes, sits at the request boundary before a command (ruling 14).
 *
 * PURE: no database, no clock.
 */
export type SchedulingSettings = {
  /** Upcoming (not ended, not cancelled) dates a series may hold. */
  upcomingMax: number
  /** How far ahead a date may be offered, in months from today. */
  horizonMonths: number
  /** The fewest dates a new series may have (as R1). */
  seriesMin: number
  /** Bound on slots the planner scans for one plan; reaching it is said, never silent. */
  scanLimit: number
}

/**
 * The initial settings (§12.202 ruling 9): no lifetime limit, 60 upcoming, a
 * 12-month horizon, at least 2. THE PER-PUBLISH LIMIT IS NOT HERE ON PURPOSE:
 * it is set by measurement at build gate G6 (scope §4.3) and passed to the
 * planner as its own limit until then.
 */
export const INITIAL_SCHEDULING_SETTINGS: Readonly<SchedulingSettings> = Object.freeze({
  upcomingMax: 60,
  horizonMonths: 12,
  seriesMin: 2,
  scanLimit: 800,
})

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * The last day a date may be offered: `months` after `today`, less one day
 * ("up to 12 months ahead": on Dec 19, 2026 the last day is Dec 18, 2027, as the
 * approved mockup's "Add more dates" says). A month without that day takes its
 * last day. `today` is "YYYY-MM-DD" in the series' time zone, given by the
 * caller: the planner never reads a clock.
 */
export function horizonEnd(today: string, months: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today)
  if (!m) throw new Error(`horizonEnd: not a date: ${today}`)
  const y = Number(m[1]), mo = Number(m[2]) - 1 + months, d = Number(m[3])
  const ty = y + Math.floor(mo / 12), tm = ((mo % 12) + 12) % 12
  const dim = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate()
  const end = new Date(Date.UTC(ty, tm, Math.min(d, dim)) - 86_400_000)
  return `${end.getUTCFullYear()}-${pad(end.getUTCMonth() + 1)}-${pad(end.getUTCDate())}`
}
