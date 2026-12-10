/**
 * THE GUEST LIST'S CSV EXPORT - exactly as approved in §12.6 ("CSV") and
 * §12.5 N5, P-2:
 *
 *   filename   guests-<page-address>-<YYYY-MM-DD>.csv
 *   encoding   UTF-8 with a byte-order mark
 *   newlines   CRLF, with RFC 4180 quoting
 *   header     Name,Email,Registration,Quantity,Status,Date registered
 *   rows       cancelled registrations included, marked by status; ordered by
 *              date registered, ascending
 *   dates      ISO 8601 with the event's UTC offset
 *   guard      a value starting with =, +, - or @ gets an apostrophe prefix
 *              (formula injection)
 */

export const CSV_HEADER = ['Name', 'Email', 'Registration', 'Quantity', 'Status', 'Date registered'] as const

export type GuestRow = {
  name: string
  email: string
  partySize: number
  status: 'CONFIRMED' | 'CANCELLED'
  createdAt: Date
}

/** The approved formula guard. */
export function guardFormula(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value
}

/** RFC 4180: quoted when it holds a comma, a quote, CR or LF; quotes doubled. */
export function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** The offset of `zone` at `at`, as "+HH:MM" / "-HH:MM". */
export function utcOffset(at: Date, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(at)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  const minutes = Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000)
  const sign = minutes < 0 ? '-' : '+'
  const abs = Math.abs(minutes)
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`
}

/** ISO 8601 in the event's zone, with its offset: 2026-12-10T09:03:22-05:00. */
export function isoInZone(at: Date, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(at)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}${utcOffset(at, zone)}`
}

export function guestListCsv(rows: GuestRow[], zone: string): string {
  const ordered = [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
  const lines = [CSV_HEADER.join(',')]
  for (const r of ordered) {
    lines.push(
      [
        r.name,
        r.email,
        'Free RSVP',
        String(r.partySize),
        r.status === 'CONFIRMED' ? 'Confirmed' : 'Cancelled',
        isoInZone(r.createdAt, zone),
      ]
        .map((v) => csvField(guardFormula(v)))
        .join(','),
    )
  }
  return '﻿' + lines.join('\r\n') + '\r\n'
}

/** guests-<page-address>-<YYYY-MM-DD>.csv, the date being today in the event's zone. */
export function csvFilename(address: string, now: Date, zone: string): string {
  return `guests-${address}-${isoInZone(now, zone).slice(0, 10)}.csv`
}
