import { shortDay } from '@/domain/seriesDates'
import { addOptions, isUpcoming, localDay, slotRefusal, type OpenSlot } from '@/domain/scheduling/afterPublish'
import { INITIAL_SCHEDULING_SETTINGS } from '@/domain/scheduling/settings'
import { loadSeriesSchedule } from '@/db/seriesSchedule'
import { prisma } from '@/lib/prisma'
import { rangeText, schedulePattern } from './seriesPage'
import type { PublishedScheduleView, ScheduleDateRow, ScheduleSkipRow } from './publishedScheduleTypes'

export type { PublishedScheduleView, ScheduleDateRow, ScheduleSkipRow, ScheduleOfferRow } from './publishedScheduleTypes'
export { monthHeading } from './publishedScheduleTypes'

/**
 * "YOUR SCHEDULE" - the Scheduling step of a PUBLISHED repeating event (R4 and
 * R5's "this date", ruled now by §12.262; the approved V2After). What the step
 * shows, from what is stored: the schedule as a plain summary, the dates that
 * exist (each can be moved or removed), the skipped ones (each can be
 * restored), and the dates "+ Add more dates" can offer. The owner only.
 */

const clock = (hhmm: string): string => {
  const t = /^(\d{2}):(\d{2})$/.exec(hhmm)
  if (!t) return hhmm
  const h = Number(t[1])
  return `${h % 12 === 0 ? 12 : h % 12}${t[2] === '00' ? '' : `:${t[2]}`} ${h < 12 ? 'AM' : 'PM'}`
}
const localClock = (at: Date, timeZone: string) => {
  const p = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).formatToParts(at)
  return `${p.find((x) => x.type === 'hour')!.value}:${p.find((x) => x.type === 'minute')!.value}`
}
const times = (start: string, end: string) => (end ? `${clock(start)} – ${clock(end)}` : clock(start))
const slotLine = (s: OpenSlot, tz: string) => times(s.startsAt ? localClock(s.startsAt, tz) : s.slotStartTime, s.endsAt ? localClock(s.endsAt, tz) : '')

export async function publishedScheduleView(seriesId: string, viewerUserId: string | null, now: Date): Promise<PublishedScheduleView | null> {
  const loaded = await loadSeriesSchedule(prisma, seriesId)
  if (!loaded || !viewerUserId || loaded.series.ownerUserId !== viewerUserId) return null
  const { state } = loaded
  const tz = state.timezone
  const slugs = new Map(
    (await prisma.daaliEvent.findMany({ where: { seriesId }, select: { id: true, slug: true } })).map((e) => [e.id, e.slug ?? '']),
  )
  const opts = addOptions(state, now, INITIAL_SCHEDULING_SETTINGS)
  const ahead = state.dates.filter((d) => (d.endsAt ?? d.startsAt).getTime() > now.getTime())
  const dateRows: ScheduleDateRow[] = ahead.map((d) => {
    const date = localDay(d.startsAt, tz)
    const start = localClock(d.startsAt, tz)
    const end = d.endsAt ? localClock(d.endsAt, tz) : ''
    return {
      kind: 'DATE', eventId: d.id, slug: slugs.get(d.id) ?? '', date, start, end, status: d.status,
      dayLine: shortDay(date), timeLine: times(start, end),
    }
  })
  const skipRows: ScheduleSkipRow[] = opts.skipped.map((s) => ({ kind: 'SKIPPED', ruleId: s.ruleId, slotDate: s.slotDate, dayLine: shortDay(s.slotDate), timeLine: slotLine(s, tz) }))
  const sortKey = (r: ScheduleDateRow | ScheduleSkipRow) => (r.kind === 'DATE' ? `${r.date} ${r.start}` : `${r.slotDate} `)
  const rows = [...dateRows, ...skipRows].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
  const live = dateRows.filter((r) => r.status !== 'CANCELLED')
  const rulesTimes = [...new Set(state.rules.map((r) => times(r.startTime, r.endTime ?? '')))].join(', ')
  return {
    seriesId,
    timezone: tz,
    pattern: `${schedulePattern(state.rules.map((r) => ({ kind: r.kind, weekdays: r.weekdays, monthWeek: r.monthWeek, anchorDate: r.anchorDate })))} · ${rulesTimes}`,
    range: live.length ? rangeText(live[0].date, live[live.length - 1].date) : null,
    upcoming: state.dates.filter((d) => isUpcoming(d, now)).length,
    skippedCount: skipRows.length,
    rows,
    offer: opts.offer.map((s) => ({ ruleId: s.ruleId, slotDate: s.slotDate, dayLine: shortDay(s.slotDate), timeLine: slotLine(s, tz), blocked: slotRefusal(s, s.slotDate, tz) })),
    room: Math.min(opts.room, INITIAL_SCHEDULING_SETTINGS.perPublishMax),
    horizonEnd: opts.horizonEnd,
  }
}
