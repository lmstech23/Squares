import { formatZoned } from '@/lib/zoned-time'
import { dateLineText, timeLineText } from './guestPage'

/**
 * A MATERIAL CHANGE (T1, §12.155; acceptance tests C6 and C7): a change to an
 * event that guests who have RSVP'd must be told about, because it changes
 * when or where they go. Exactly these five fields:
 *
 *   the date and start time, the end time, the time zone, the venue name,
 *   the address.
 *
 * Nothing else is material: the title, description, additional info, colours,
 * title font, sections and the flyer change the page, not the plan.
 *
 * PURE. The snapshot is taken from the stored event before and after a save,
 * kept in the queued email's payload, and turned into words at send time - so
 * the email says exactly what that save changed, even if another save follows.
 */

export type MaterialSnapshot = {
  startsAt: string
  endsAt: string | null
  timezone: string
  venueName: string | null
  venueAddress: string | null
}

export const MATERIAL_FIELDS = ['startsAt', 'endsAt', 'timezone', 'venueName', 'venueAddress'] as const

const norm = (v: string | null | undefined) => (typeof v === 'string' ? v.trim() || null : null)

export function materialSnapshot(e: {
  startsAt: Date
  endsAt: Date | null
  timezone: string
  venueName: string | null
  venueAddress: string | null
}): MaterialSnapshot {
  return {
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt ? e.endsAt.toISOString() : null,
    timezone: e.timezone,
    venueName: norm(e.venueName),
    venueAddress: norm(e.venueAddress),
  }
}

/** Did anything a guest relies on change? */
export function isMaterialChange(before: MaterialSnapshot, after: MaterialSnapshot): boolean {
  return MATERIAL_FIELDS.some((k) => (before[k] ?? null) !== (after[k] ?? null))
}

/** "Saturday, December 19, 2026 · 7:00 PM – 11:00 PM ET", in the event's own zone. */
export function whenWords(s: MaterialSnapshot): string {
  const from = formatZoned(new Date(s.startsAt), s.timezone)
  const to = s.endsAt ? formatZoned(new Date(s.endsAt), s.timezone) : null
  if (!from) return ''
  const f = { date: from.date, start: from.time, end: to?.time ?? '', timezone: s.timezone }
  return [dateLineText(f.date), timeLineText(f)].filter(Boolean).join(' · ')
}

/** "The Loft, 310 Peters St SW, Atlanta, GA" */
export function whereWords(s: MaterialSnapshot): string {
  return [s.venueName, s.venueAddress].filter(Boolean).join(', ') || 'No place given'
}

/** The "What changed" lines of the email: at most two, "Date and time" and "Place". */
export function changeLines(before: MaterialSnapshot, after: MaterialSnapshot): { label: string; was: string; now: string }[] {
  const lines: { label: string; was: string; now: string }[] = []
  const timeChanged = before.startsAt !== after.startsAt || before.endsAt !== after.endsAt || before.timezone !== after.timezone
  if (timeChanged) lines.push({ label: 'Date and time', was: whenWords(before), now: whenWords(after) })
  if (before.venueName !== after.venueName || before.venueAddress !== after.venueAddress) {
    lines.push({ label: 'Place', was: whereWords(before), now: whereWords(after) })
  }
  return lines
}

/** The payload a queued EVENT_CHANGED email carries, checked. */
export function snapshotsFrom(payload: unknown): { before: MaterialSnapshot; after: MaterialSnapshot } | null {
  if (!payload || typeof payload !== 'object') return null
  const p = payload as { before?: unknown; after?: unknown }
  const ok = (s: unknown): s is MaterialSnapshot =>
    !!s && typeof s === 'object' && typeof (s as MaterialSnapshot).startsAt === 'string' && typeof (s as MaterialSnapshot).timezone === 'string'
  return ok(p.before) && ok(p.after) ? { before: p.before, after: p.after } : null
}
