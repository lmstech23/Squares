import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import type { LiveException, ScheduleState, StoredDate, StoredRule } from '@/domain/scheduling/afterPublish'

type Db = Prisma.TransactionClient | typeof prisma

/**
 * A PUBLISHED SERIES' SCHEDULE AS STORED (R4, R5 "this date"): its rules, its
 * live exceptions (withdrawn ones are history and never count, AC1) and every
 * date with its slot and actual times. Reads only; inside a command, read
 * after the series row is locked (scope 2.7.5).
 */
export type SeriesScheduleRow = {
  id: string
  ownerUserId: string
  timezone: string
  ending: 'AFTER_COUNT' | 'ON_DATE' | null
  endingCount: number | null
  endingDate: string | null
  firstDate: string
}

const ymd = (d: Date) => d.toISOString().slice(0, 10)

export async function loadSeriesSchedule(db: Db, seriesId: string): Promise<{ series: SeriesScheduleRow; state: ScheduleState } | null> {
  const s = await db.daaliEventSeries.findUnique({
    where: { id: seriesId },
    select: {
      id: true, ownerUserId: true, timezone: true, ending: true, endingCount: true, endingDate: true, firstDate: true,
      rules: { orderBy: { sortOrder: 'asc' }, select: { id: true, kind: true, weekdays: true, monthWeek: true, anchorDate: true, startTime: true, endTime: true, endsBefore: true } },
      exceptions: {
        where: { withdrawnAt: null },
        select: { kind: true, seriesRuleId: true, slotDate: true, startTime: true, startPick: true, endTime: true, endPick: true },
      },
      events: { select: { id: true, status: true, startsAt: true, endsAt: true, seriesRuleId: true, slotDate: true, slotStartTime: true } },
    },
  })
  if (!s) return null
  const rules: StoredRule[] = s.rules.map((r) => ({
    id: r.id, kind: r.kind, weekdays: r.weekdays, monthWeek: r.monthWeek, anchorDate: ymd(r.anchorDate),
    startTime: r.startTime, endTime: r.endTime, endsBefore: r.endsBefore ? ymd(r.endsBefore) : null,
  }))
  const exceptions: LiveException[] = s.exceptions.map((x) =>
    x.kind === 'SKIP'
      ? { kind: 'SKIP', ruleId: x.seriesRuleId, date: ymd(x.slotDate) }
      : {
          kind: 'CLOCK_CHOICE', ruleId: x.seriesRuleId, date: ymd(x.slotDate),
          start: x.startTime || x.startPick ? { time: x.startTime ?? undefined, which: x.startPick ?? undefined } : undefined,
          end: x.endTime || x.endPick ? { time: x.endTime ?? undefined, which: x.endPick ?? undefined } : undefined,
        },
  )
  const dates: StoredDate[] = s.events.map((e) => ({
    id: e.id, status: e.status, startsAt: e.startsAt, endsAt: e.endsAt, seriesRuleId: e.seriesRuleId,
    slotDate: e.slotDate ? ymd(e.slotDate) : null, slotStartTime: e.slotStartTime,
  }))
  return {
    series: {
      id: s.id, ownerUserId: s.ownerUserId, timezone: s.timezone, ending: s.ending, endingCount: s.endingCount,
      endingDate: s.endingDate ? ymd(s.endingDate) : null, firstDate: ymd(s.firstDate),
    },
    state: { timezone: s.timezone, rules, exceptions, dates },
  }
}

/** The series' first date (its earliest slot) and its draft row: the source new dates are copied from. */
export async function seriesFirstDate(db: Db, seriesId: string) {
  const events = await db.daaliEvent.findMany({
    where: { seriesId },
    select: { id: true, title: true, startsAt: true, slotDate: true, slotStartTime: true, draft: { select: { id: true, source: true, details: true } } },
  })
  return [...events].sort(
    (a, b) =>
      ymd(a.slotDate ?? a.startsAt).localeCompare(ymd(b.slotDate ?? b.startsAt)) ||
      (a.slotStartTime ?? '').localeCompare(b.slotStartTime ?? '') ||
      (a.id < b.id ? -1 : 1),
  )[0] ?? null
}
