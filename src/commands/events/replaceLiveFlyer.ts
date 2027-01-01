import { prisma } from '@/lib/prisma'
import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed, requireOrganizer } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { lockSeriesForStyle } from '@/db/seriesStyle'
import { lockEventForSeating } from '@/db/capacity'

/**
 * "UPLOAD NEW FLYER" ON A PUBLISHED EVENT (§12.264): THE PICTURE ONLY.
 *
 * The new flyer's bytes were checked and stored by the route; this command
 * puts the picture on the page and does nothing else:
 *   - it reads no details from the new flyer, asks no "Overwrite existing
 *     details?", and makes no AI call;
 *   - on a repeating event the picture changes on every date; its one
 *     permanent address (/f/<id>) stays on the date that held the old one
 *     (the series' first date, as publishing left it);
 *   - the flyer colours no page (§12.250): no palette is kept.
 *
 * A draft uses the existing upload. Owner only; anyone else is told it is
 * gone. AI: NEVER (proposed; not covered by an approved document, denied by
 * default as §12.177, like events.confirmFlyerReplacement).
 */

export type ReplaceLiveFlyerInput = {
  eventId: string
  flyer: { flyerId: string; storagePath: string; publicPath: string; width: number; height: number }
}
export type ReplaceLiveFlyerResult = { coverImageUrl: string; dates: number }

const GONE = 'That event no longer exists.'

export const replaceLiveFlyer: Command<ReplaceLiveFlyerInput, ReplaceLiveFlyerResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<ReplaceLiveFlyerResult>('events.replaceLiveFlyer', ctx.actor)
  if (refused) return refused
  const denied = requireOrganizer<ReplaceLiveFlyerResult>(ctx.actor)
  if (denied) return denied
  const userId = effectiveUserId(ctx.actor)

  const f = input.flyer
  if (!/^[0-9a-f]{32}$/.test(f.flyerId) || f.publicPath !== `/f/${f.flyerId}` || !f.storagePath.includes(f.flyerId)
    || !Number.isInteger(f.width) || !Number.isInteger(f.height) || f.width <= 0 || f.height <= 0) {
    return fail('VALIDATION_FAILED', 'That flyer could not be used.')
  }

  const event = await prisma.daaliEvent.findUnique({ where: { id: input.eventId }, select: { id: true, organizerUserId: true, status: true, seriesId: true } })
  if (!event || !userId || event.organizerUserId !== userId) return fail('NOT_FOUND', GONE)
  if (event.status === 'CANCELLED') return fail('EVENT_CANCELLED', 'This event is cancelled. It can no longer be edited.')
  if (event.status === 'DRAFT') return fail('CONFLICT', 'This event is not published yet.')

  return runCommand({
    name: 'events.replaceLiveFlyer',
    input,
    ctx,
    eventId: event.id,
    execute: async (tx) => {
      // One order everywhere: the series row, then events (scope 2.7.5).
      if (event.seriesId) {
        const series = await lockSeriesForStyle(tx, event.seriesId)
        if (!series || series.ownerUserId !== userId) return fail<ReplaceLiveFlyerResult>('NOT_FOUND', GONE)
      } else if (!(await lockEventForSeating(tx, event.id))) {
        return fail<ReplaceLiveFlyerResult>('NOT_FOUND', GONE)
      }
      const dates = event.seriesId
        ? await tx.daaliEvent.findMany({
            where: { seriesId: event.seriesId, organizerUserId: userId },
            select: { id: true, coverFlyerId: true, slotDate: true, slotStartTime: true },
            orderBy: [{ slotDate: 'asc' }, { slotStartTime: 'asc' }, { id: 'asc' }],
          })
        : [{ id: event.id, coverFlyerId: (await tx.daaliEvent.findUniqueOrThrow({ where: { id: event.id }, select: { coverFlyerId: true } })).coverFlyerId }]
      if (!dates.length) return fail<ReplaceLiveFlyerResult>('NOT_FOUND', GONE)
      const holder = dates.find((d) => d.coverFlyerId !== null) ?? dates[0]

      // The picture on every date; the address moves to the new flyer on the holder.
      await tx.daaliEvent.update({
        where: { id: holder.id },
        data: { coverFlyerId: f.flyerId, coverStoragePath: f.storagePath },
      })
      await tx.daaliEvent.updateMany({
        where: { id: { in: dates.map((d) => d.id) } },
        data: { coverImageUrl: f.publicPath, coverImageWidth: f.width, coverImageHeight: f.height, coverSource: 'FLYER' },
      })
      return ok({ coverImageUrl: f.publicPath, dates: dates.length })
    },
  })
}
