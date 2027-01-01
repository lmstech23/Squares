import { randomUUID } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { fail, type CommandResult } from '@/lib/commands/types'
import type { OpenSlot } from '@/domain/scheduling/afterPublish'
import { seriesFirstDate } from '@/db/seriesSchedule'
import { freeSlugs, writeCopiedDates } from './seriesDatesWrite'

/**
 * WHAT "ADD MORE DATES" AND "RESTORE THIS DATE" SHARE (R4; scope 2.7.3,
 * 2.7.5, 4.2; AC2): the refusal words beside the control, and the one way new
 * dates are written - from the series' first date, by the same bulk path
 * publishing uses.
 */

/** Thrown inside `execute` to roll back with a result (a returned failure would commit). */
export class DatesRollback<T> extends Error {
  result: CommandResult<T>
  constructor(result: CommandResult<T>) {
    super('series dates: rolling back')
    this.name = 'DatesRollback'
    this.result = result
  }
}

export { conflictMessage, slotRefusal } from '@/domain/scheduling/afterPublish'

export const CHANGED = 'The dates changed since you looked. Check the list and try again.'

/** The new dates, copied from the series' first date. Throws DatesRollback when they can't all be made. */
export async function writeNewSeriesDates<T>(
  tx: Prisma.TransactionClient,
  opts: { seriesId: string; ownerUserId: string; slots: OpenSlot[]; now: Date },
): Promise<{ eventId: string; slug: string; date: string }[]> {
  const first = await seriesFirstDate(tx, opts.seriesId)
  if (!first || !first.draft) throw new DatesRollback<T>(fail<T>('NOT_FOUND', 'That event is no longer available.'))
  const slugs = await freeSlugs(tx, first.title, opts.slots.length)
  if (!slugs) throw new DatesRollback<T>(fail<T>('CONFLICT', 'Could not assign a unique link. Try again.'))
  const made = opts.slots.map((s, i) => ({
    row: { seriesRuleId: s.ruleId, slotDate: s.slotDate, slotStartTime: s.slotStartTime, startsAt: s.startsAt, endsAt: s.endsAt },
    eventId: randomUUID(), draftId: randomUUID(), slug: slugs[i],
  }))
  await writeCopiedDates(tx, { srcEventId: first.id, srcDraft: first.draft, ownerUserId: opts.ownerUserId, seriesId: opts.seriesId, publishedAt: opts.now, made })
  return made.map((m) => ({ eventId: m.eventId, slug: m.slug, date: m.row.slotDate }))
}
