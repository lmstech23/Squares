import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed, requireOrganizer } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { validateEventPresentation } from '@/domain/eventPresentation'
import { pageColorProblems } from '@/lib/events/pageColors'
import { pageLookTablesReady, type PageLook } from '@/db/pageLooks'
import { lockSeriesForStyle } from '@/db/seriesStyle'

/**
 * ONE PAGE STYLE FOR A WHOLE SERIES (R2, §12.250, §12.252; SCHEDULING-R2-SCOPE.md
 * 5.5 and 6.1, with its appendix).
 *
 * A repeating event has one series page, so its title font, its page colours
 * and its Light / Dark choice are changed in one place, for the series page and
 * every date at once - published, closed, cancelled and past alike, so the
 * series is one look. Every other field stays per date until R5.
 *
 *   - Owner only: the series' owner, as the dates' organizer.
 *   - Readable colours or nothing (scope 5.3 and its appendix): a series is
 *     published, so unreadable colours are refused here with the same words
 *     the editor shows under the colour. Daali never changes a colour.
 *   - All or nothing: one transaction, holding the series row (`SELECT ... FOR
 *     UPDATE`), every date updated and every date's Light / Dark choice
 *     written together. The same style again changes nothing.
 *   - Light / Dark is written only when the host has chosen one (§12.134
 *     item 3: a choice is never made by Daali). Null leaves the dates' choices
 *     as they are.
 *
 * AI: NEVER (§12.252; not covered by an approved document, denied by default,
 * §12.177 - as its single-event counterpart events.setPageLook).
 *
 * Every check comes before the first write, because runCommand commits whatever
 * was written when a command returns a failure.
 */

export type SetSeriesPageStyleInput = {
  seriesId: string
  titleFont: 'SERIF' | 'CLEAN' | 'CONDENSED'
  pageTheme: 'NAVY_GOLD' | 'DAALI_BLUE' | 'BLACK_WHITE' | 'CUSTOM'
  pageCustomColor: string | null
  pageBackgroundColor: string | null
  pageBoxColor: string | null
  pageTextColor: string | null
  /** The host's own Light / Dark, or null: leave the dates' choices alone. */
  pageLook: PageLook | null
}

export type SetSeriesPageStyleResult = { seriesId: string; dates: number }

const GONE = 'That event is no longer available.'

export const setSeriesPageStyle: Command<SetSeriesPageStyleInput, SetSeriesPageStyleResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<SetSeriesPageStyleResult>('events.setSeriesPageStyle', ctx.actor)
  if (refused) return refused
  const denied = requireOrganizer<SetSeriesPageStyleResult>(ctx.actor)
  if (denied) return denied
  const userId = effectiveUserId(ctx.actor)

  const style = {
    titleFont: input.titleFont,
    pageTheme: input.pageTheme,
    pageCustomColor: input.pageCustomColor ?? null,
    pageBackgroundColor: input.pageBackgroundColor ?? null,
    pageBoxColor: input.pageBoxColor ?? null,
    pageTextColor: input.pageTextColor ?? null,
  }
  const errors = validateEventPresentation(style)
  if (!input.titleFont) errors.push({ field: 'titleFont', message: 'Unknown title font.' })
  if (!input.pageTheme) errors.push({ field: 'pageTheme', message: 'Unknown page theme.' })
  if (input.pageLook !== null && input.pageLook !== 'LIGHT' && input.pageLook !== 'DARK') {
    errors.push({ field: 'pageLook', message: 'Choose Light or Dark.' })
  }
  if (errors.length) return fail('VALIDATION_FAILED', 'Check the highlighted fields.', errors)

  const problems = pageColorProblems(style)
  if (problems.length) return fail('VALIDATION_FAILED', problems[0].message, problems)

  return runCommand({
    name: 'events.setSeriesPageStyle',
    input,
    ctx,
    execute: async (tx) => {
      const series = await lockSeriesForStyle(tx, input.seriesId)
      if (!series || !userId || series.ownerUserId !== userId) {
        return fail<SetSeriesPageStyleResult>('NOT_FOUND', GONE)
      }

      const dates = await tx.daaliEvent.findMany({
        where: { seriesId: series.id, organizerUserId: userId },
        select: {
          id: true, titleFont: true, pageTheme: true, pageCustomColor: true, pageBackgroundColor: true, pageBoxColor: true, pageTextColor: true,
          draft: { select: { id: true, pageLook: { select: { look: true } } } },
        },
      })
      if (!dates.length) return fail<SetSeriesPageStyleResult>('NOT_FOUND', GONE)

      // Only the dates whose style differs are written, so the same style
      // again changes nothing at all (not even a date's last-changed time).
      const keys = Object.keys(style) as (keyof typeof style)[]
      const differ = dates.filter((d) => keys.some((k) => (d[k] ?? null) !== style[k])).map((d) => d.id)
      if (differ.length) {
        await tx.daaliEvent.updateMany({ where: { id: { in: differ } }, data: style })
      }

      if (input.pageLook && (await pageLookTablesReady(tx))) {
        for (const d of dates) {
          if (!d.draft || d.draft.pageLook?.look === input.pageLook) continue
          await tx.daaliPageLookChoice.upsert({
            where: { draftId: d.draft.id },
            create: { draftId: d.draft.id, look: input.pageLook },
            update: { look: input.pageLook },
          })
        }
      }
      return ok({ seriesId: series.id, dates: dates.length })
    },
  })
}
