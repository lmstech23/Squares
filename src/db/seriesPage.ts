import { prisma } from '@/lib/prisma'
import { readTicketsSetting } from '@/db/ticketSettings'
import { ticketsMode } from '@/lib/events/guestPage'
import type { SeriesDateFact, SeriesRuleFact } from '@/lib/events/seriesPage'

/**
 * WHAT THE SERIES PAGE READS (R2; SCHEDULING-R2-SCOPE.md 1.1, 1.6). Reads only.
 *
 *   - the series' rules, for the schedule line;
 *   - every date of the series, with its capacity and its confirmed guests
 *     (party sizes added - the count the date's guest list shows);
 *   - the FIRST DATE: the earliest slot (slot day, then slot start time) - the
 *     host's own original event, which supplies the title, description, venue,
 *     host and page style. It exists for the life of the series: a date's
 *     series never changes and nothing deletes a published date.
 */
export type SeriesFacts = {
  seriesId: string
  ownerUserId: string
  firstDateId: string
  rules: SeriesRuleFact[]
  dates: SeriesDateFact[]
}

const day = (d: Date) => d.toISOString().slice(0, 10)

export async function loadSeriesFacts(seriesId: string): Promise<SeriesFacts | null> {
  const series = await prisma.daaliEventSeries.findUnique({
    where: { id: seriesId },
    select: {
      id: true,
      ownerUserId: true,
      rules: { select: { kind: true, weekdays: true, monthWeek: true, anchorDate: true, sortOrder: true }, orderBy: { sortOrder: 'asc' } },
      events: {
        select: {
          id: true, slug: true, status: true, startsAt: true, endsAt: true, timezone: true, capacity: true,
          slotDate: true, slotStartTime: true,
          draft: { select: { id: true, details: true } },
        },
      },
    },
  })
  if (!series || !series.events.length) return null

  const ordered = [...series.events].sort(
    (a, b) =>
      day(a.slotDate ?? a.startsAt).localeCompare(day(b.slotDate ?? b.startsAt)) ||
      (a.slotStartTime ?? '').localeCompare(b.slotStartTime ?? '') ||
      (a.id < b.id ? -1 : 1),
  )
  const going = await prisma.daaliRegistration.groupBy({
    by: ['eventId'],
    where: { eventId: { in: series.events.map((e) => e.id) }, status: 'CONFIRMED' },
    _sum: { partySize: true },
  })
  const goingBy = new Map(going.map((g) => [g.eventId, g._sum.partySize ?? 0]))
  // Each date's admission, read exactly as its own page reads it.
  const ticketsBy = new Map(
    await Promise.all(
      series.events.map(async (e) => {
        const s = await readTicketsSetting(e.draft?.id ?? null, e.draft?.details ?? null, e.capacity)
        return [e.id, ticketsMode({ ticketsOn: s.on, ticketsFree: s.on && s.free })] as const
      }),
    ),
  )

  return {
    seriesId: series.id,
    ownerUserId: series.ownerUserId,
    firstDateId: ordered[0].id,
    rules: series.rules.map((r) => ({
      kind: r.kind,
      weekdays: r.weekdays,
      monthWeek: r.monthWeek,
      anchorDate: day(r.anchorDate),
    })),
    dates: series.events
      .filter((e) => e.slug)
      .map((e) => ({
        eventId: e.id,
        slug: e.slug as string,
        status: e.status,
        startsAt: e.startsAt,
        endsAt: e.endsAt,
        timezone: e.timezone,
        capacity: e.capacity,
        going: goingBy.get(e.id) ?? 0,
        tickets: ticketsBy.get(e.id) ?? null,
      })),
  }
}

/** The series a date belongs to, and its address. Reads only. */
export async function seriesOfEvent(eventId: string): Promise<{ seriesId: string; displayPath: string | null } | null> {
  const e = await prisma.daaliEvent.findUnique({ where: { id: eventId }, select: { seriesId: true } })
  if (!e?.seriesId) return null
  const path = await prisma.daaliVanityPath.findFirst({
    where: { daaliEventSeriesId: e.seriesId, status: 'ACTIVE' },
    select: { displayPath: true },
  })
  return { seriesId: e.seriesId, displayPath: path?.displayPath ?? null }
}

/**
 * The schedule a series was published from: its first date's draft details,
 * where the host's Scheduling choice stays. Further dates' drafts are copies
 * without it, so the editor of any date reads it here. Reads only.
 */
export async function seriesScheduleDetails(seriesId: string): Promise<unknown> {
  const events = await prisma.daaliEvent.findMany({
    where: { seriesId },
    select: { id: true, startsAt: true, slotDate: true, slotStartTime: true, draft: { select: { details: true } } },
  })
  const first = [...events].sort(
    (a, b) =>
      day(a.slotDate ?? a.startsAt).localeCompare(day(b.slotDate ?? b.startsAt)) ||
      (a.slotStartTime ?? '').localeCompare(b.slotStartTime ?? '') ||
      (a.id < b.id ? -1 : 1),
  )[0]
  return first?.draft?.details ?? null
}
