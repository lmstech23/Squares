import { MONTHS, parseYmd } from '@/domain/seriesDates'

/** What "Your schedule" shows (R4; §12.262). Pure: shared by the server view and the screen. */

export type ScheduleDateRow = {
  kind: 'DATE'
  eventId: string
  slug: string
  /** Local "YYYY-MM-DD", "HH:MM", "HH:MM" or "" - for "Change". */
  date: string
  start: string
  end: string
  status: 'PUBLISHED' | 'CLOSED' | 'CANCELLED' | 'DRAFT'
  dayLine: string
  timeLine: string
}
export type ScheduleSkipRow = { kind: 'SKIPPED'; ruleId: string; slotDate: string; dayLine: string; timeLine: string }
export type ScheduleOfferRow = { ruleId: string; slotDate: string; dayLine: string; timeLine: string; /** Why it can't be added, said beside it; null when it can. */ blocked: string | null }

export type PublishedScheduleView = {
  seriesId: string
  timezone: string
  /** "Thursdays · 7 PM – 9 PM" */
  pattern: string
  /** "Jan 7 – Feb 25, 2027", the upcoming dates' span. */
  range: string | null
  upcoming: number
  skippedCount: number
  /** Upcoming dates and live skips, by day; a cancelled upcoming date shows as cancelled. */
  rows: (ScheduleDateRow | ScheduleSkipRow)[]
  offer: ScheduleOfferRow[]
  /** Dates that can still be added. */
  room: number
  horizonEnd: string
}

/** "January 2027", for the month headings. */
export function monthHeading(date: string): string {
  const p = parseYmd(date)
  return p ? `${MONTHS[p.m - 1]} ${p.y}` : date
}

