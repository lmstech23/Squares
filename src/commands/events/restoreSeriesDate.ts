import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed, requireOrganizer } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { addOptions, overRoomMessage } from '@/domain/scheduling/afterPublish'
import { INITIAL_SCHEDULING_SETTINGS } from '@/domain/scheduling/settings'
import { lockSeriesForStyle } from '@/db/seriesStyle'
import { loadSeriesSchedule } from '@/db/seriesSchedule'
import { asDate } from './_shared/seriesDatesWrite'
import { DatesRollback, slotRefusal, writeNewSeriesDates } from './_shared/seriesDateAdd'

/**
 * "RESTORE THIS DATE" (R4; §12.206; guarantee 5; AC2 to AC4). The ONLY command
 * that withdraws a skip. Under the series lock it passes every check "Add more
 * dates" passes (authorization, the upcoming limit, the horizon, overlap and
 * one a day, the slot not already a date, a clock-change answer, the rule still
 * making that day) - then withdraws the skip (the row kept, with who and when)
 * and creates the date, in one transaction. Any refusal or failure leaves the
 * skip in force and no date (AC3). A cancelled date has no skip, so it is
 * never reopened here (AC4). Owner only. AI: NEVER (proposed).
 */

export type RestoreSeriesDateInput = { seriesId: string; ruleId: string; slotDate: string }
export type RestoreSeriesDateResult = { seriesId: string; eventId: string; slug: string; date: string }

const GONE = 'That event is no longer available.'

export const restoreSeriesDate: Command<RestoreSeriesDateInput, RestoreSeriesDateResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<RestoreSeriesDateResult>('events.restoreSeriesDate', ctx.actor)
  if (refused) return refused
  const denied = requireOrganizer<RestoreSeriesDateResult>(ctx.actor)
  if (denied) return denied
  const userId = effectiveUserId(ctx.actor)
  const field = `dates.${input.slotDate}`
  const no = (m: string) => fail<RestoreSeriesDateResult>('VALIDATION_FAILED', m, [{ field, message: m }])

  try {
    return await runCommand({
      name: 'events.restoreSeriesDate',
      input,
      ctx,
      execute: async (tx) => {
        const locked = await lockSeriesForStyle(tx, input.seriesId)
        if (!locked || !userId || locked.ownerUserId !== userId) return fail<RestoreSeriesDateResult>('NOT_FOUND', GONE)
        const loaded = await loadSeriesSchedule(tx, locked.id)
        if (!loaded) return fail<RestoreSeriesDateResult>('NOT_FOUND', GONE)
        const skip = await tx.daaliEventSeriesSlotException.findFirst({
          where: { seriesId: locked.id, seriesRuleId: input.ruleId, slotDate: asDate(input.slotDate), kind: 'SKIP', withdrawnAt: null },
          select: { id: true },
        })
        if (!skip) return no('Only a skipped date can be restored.')

        const now = ctx.now ?? new Date()
        const settings = INITIAL_SCHEDULING_SETTINGS
        const opts = addOptions(loaded.state, now, settings)
        const slot = opts.skipped.find((s) => s.ruleId === input.ruleId && s.slotDate === input.slotDate)
        const refusal = slotRefusal(slot, input.slotDate, loaded.state.timezone)
        if (refusal || !slot) return no(refusal!)
        if (Math.min(opts.room, settings.perPublishMax) < 1) return no(overRoomMessage(Math.min(opts.room, settings.perPublishMax), 1))

        // The skip is withdrawn first (kept, with who and when), then the date takes its slot.
        await tx.daaliEventSeriesSlotException.update({
          where: { id: skip.id },
          data: { withdrawnAt: now, withdrawnByKind: ctx.actor.kind, withdrawnByUserId: userId },
        })
        const [made] = await writeNewSeriesDates<RestoreSeriesDateResult>(tx, { seriesId: locked.id, ownerUserId: locked.ownerUserId, slots: [slot], now })
        return ok({ seriesId: locked.id, ...made, date: slot.slotDate })
      },
    })
  } catch (e) {
    if (e instanceof DatesRollback) return e.result as never
    throw e
  }
}
