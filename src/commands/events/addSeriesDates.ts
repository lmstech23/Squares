import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed, requireOrganizer } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { shortDay } from '@/domain/seriesDates'
import { addOptions, overRoomMessage, sessionsConflict } from '@/domain/scheduling/afterPublish'
import { INITIAL_SCHEDULING_SETTINGS } from '@/domain/scheduling/settings'
import { lockSeriesForStyle } from '@/db/seriesStyle'
import { loadSeriesSchedule } from '@/db/seriesSchedule'
import { asDate } from './_shared/seriesDatesWrite'
import { CHANGED, DatesRollback, conflictMessage, slotRefusal, writeNewSeriesDates } from './_shared/seriesDateAdd'

/**
 * "+ ADD MORE DATES" ON A PUBLISHED SCHEDULE (R4, ruled now by §12.262; the
 * approved V2After; SCHEDULING-SCOPE.md 4.2 steps 1-7).
 *
 *   1. the series row is locked before anything else is read;
 *   2-5. the upcoming count, the rules, live skips and existing slots are read
 *      under the lock; every picked date must still be offered (not skipped,
 *      not a date, inside the 12-month horizon, answered, clear of every
 *      date); count + new <= 60 and new <= the per-publish value;
 *   6. the offered dates left unticked BETWEEN picked ones are recorded as
 *      skips, before the dates; then the dates, by the bulk path.
 *
 * ALL OR NOTHING (§12.204): any refusal writes nothing - no date, no skip.
 * Over the room left it says how many can still be added (the approved words).
 * Owner only; anyone else is told it is gone. AI: NEVER (proposed).
 */

export type AddSeriesDatesInput = { seriesId: string; dates: { ruleId: string; slotDate: string }[] }
export type AddSeriesDatesResult = { seriesId: string; dates: { eventId: string; slug: string; date: string }[]; skipped: number }

const GONE = 'That event is no longer available.'

export const addSeriesDates: Command<AddSeriesDatesInput, AddSeriesDatesResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<AddSeriesDatesResult>('events.addSeriesDates', ctx.actor)
  if (refused) return refused
  const denied = requireOrganizer<AddSeriesDatesResult>(ctx.actor)
  if (denied) return denied
  const userId = effectiveUserId(ctx.actor)
  const picked = Array.isArray(input.dates) ? input.dates : []
  if (!picked.length) return fail('VALIDATION_FAILED', 'Pick at least one date.', [{ field: 'dates', message: 'Pick at least one date.' }])
  if (new Set(picked.map((d) => `${d.ruleId}|${d.slotDate}`)).size !== picked.length) return fail('VALIDATION_FAILED', CHANGED, [{ field: 'dates', message: CHANGED }])
  const settings = INITIAL_SCHEDULING_SETTINGS

  try {
    return await runCommand({
      name: 'events.addSeriesDates',
      input,
      ctx,
      execute: async (tx) => {
        const locked = await lockSeriesForStyle(tx, input.seriesId)
        if (!locked || !userId || locked.ownerUserId !== userId) return fail<AddSeriesDatesResult>('NOT_FOUND', GONE)
        const loaded = await loadSeriesSchedule(tx, locked.id)
        if (!loaded) return fail<AddSeriesDatesResult>('NOT_FOUND', GONE)
        const now = ctx.now ?? new Date()
        const opts = addOptions(loaded.state, now, settings)
        const key = (r: string, d: string) => `${r}|${d}`
        const skippedKeys = new Set(opts.skipped.map((s) => key(s.ruleId, s.slotDate)))
        const offered = new Map(opts.offer.map((s, i) => [key(s.ruleId, s.slotDate), { s, i }]))

        // A skipped date is never added again by this command: only Restore brings it back (guarantees 1, 5).
        const skippedPick = picked.find((p) => skippedKeys.has(key(p.ruleId, p.slotDate)))
        if (skippedPick) {
          const m = `${shortDay(skippedPick.slotDate)} was skipped. Restore it instead.`
          return fail<AddSeriesDatesResult>('VALIDATION_FAILED', m, [{ field: `dates.${skippedPick.slotDate}`, message: m }])
        }
        for (const p of picked) {
          const m = slotRefusal(offered.get(key(p.ruleId, p.slotDate))?.s, p.slotDate, loaded.state.timezone)
          if (m) return fail<AddSeriesDatesResult>('VALIDATION_FAILED', m, [{ field: `dates.${p.slotDate}`, message: m }])
        }
        const slots = picked.map((p) => offered.get(key(p.ruleId, p.slotDate))!).sort((a, b) => a.i - b.i)

        const most = Math.min(opts.room, settings.perPublishMax)
        if (slots.length > most) {
          const m = overRoomMessage(most, slots.length)
          return fail<AddSeriesDatesResult>('VALIDATION_FAILED', m, [{ field: 'dates', message: m }])
        }
        const clash = sessionsConflict(
          loaded.state.dates,
          slots.map(({ s }) => ({ startsAt: s.startsAt!, endsAt: s.endsAt, key: s.slotDate })),
          loaded.state.timezone,
        )
        if (clash) {
          const m = conflictMessage(clash.key, clash.conflict, loaded.state.timezone)
          return fail<AddSeriesDatesResult>('VALIDATION_FAILED', m, [{ field: `dates.${clash.key}`, message: m }])
        }

        // 6. Unticked dates between picked ones are the host's skips, written before the dates
        //    (a blocked one cannot be picked, so it is left as it is, never skipped for the host).
        const last = slots[slots.length - 1].i
        const pickedKeys = new Set(slots.map(({ s }) => key(s.ruleId, s.slotDate)))
        const skips = opts.offer.filter((s, i) => i < last && !pickedKeys.has(key(s.ruleId, s.slotDate)) && !s.unresolved && !s.conflict)
        if (skips.length) {
          await tx.daaliEventSeriesSlotException.createMany({
            data: skips.map((s) => ({
              seriesId: locked.id, seriesRuleId: s.ruleId, slotDate: asDate(s.slotDate), kind: 'SKIP' as const,
              origin: 'AFTER_PUBLISH', actorKind: ctx.actor.kind, actorUserId: userId,
            })),
          })
        }
        const dates = await writeNewSeriesDates<AddSeriesDatesResult>(tx, { seriesId: locked.id, ownerUserId: locked.ownerUserId, slots: slots.map(({ s }) => s), now })
        return ok({ seriesId: locked.id, dates, skipped: skips.length })
      },
    })
  } catch (e) {
    if (e instanceof DatesRollback) return e.result as never
    throw e
  }
}
