import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { editedFields, markEdited, parseFieldOrigins } from '@/domain/flyer/provenance'
import { runCommand } from '@/lib/commands/runCommand'
import { requireOrganizer, requireOwnership, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command } from '@/lib/commands/types'
import { validateEventDraft } from '@/domain/eventValidation'
import { validateEventPresentation } from '@/domain/eventPresentation'
import { immutableReason } from '@/capabilities/eventCore'
import { lockEventForSeating, seatsTaken } from '@/db/capacity'
import { randomUUID } from 'node:crypto'
import { DRAFT_DETAILS_VERSION, withAdditionalOn, withDirectionsOff, withGuestChangesOff, withTicketsStep } from '@/domain/draftDetails'
import { isMaterialChange, materialSnapshot } from '@/lib/events/materialChange'
import { enqueueNotification } from '@/notifications/enqueue'
import { syncTicketSetting } from './_shared/ticketSetting'
import { pageColorProblems } from '@/lib/events/pageColors'
import { lockEventStyle, lockSeriesForStyle } from '@/db/seriesStyle'
import { loadSeriesSchedule } from '@/db/seriesSchedule'
import { dateConflict, localDay } from '@/domain/scheduling/afterPublish'
import { conflictMessage } from './_shared/seriesDateAdd'

export type UpdateEventInput = {
  eventId: string
  patch: {
    title?: string
    description?: string | null
    startsAt?: Date
    endsAt?: Date | null
    timezone?: string
    venueName?: string | null
    venueAddress?: string | null
    capacity?: number | null
    // M1a slice B (12.52, ruling 3). The presentation columns the editor keeps
    // editing after conversion. Sections are rows, so they have their own
    // command - `replaceEventSections`.
    additionalInfo?: string | null
    titleFont?: 'SERIF' | 'CLEAN' | 'CONDENSED'
    pageTheme?: 'NAVY_GOLD' | 'DAALI_BLUE' | 'BLACK_WHITE' | 'CUSTOM'
    pageCustomColor?: string | null
    /** R2 (scope 4.1): "Choose your own" Background, Box and Text. */
    pageBackgroundColor?: string | null
    pageBoxColor?: string | null
    pageTextColor?: string | null
    timezoneSource?: 'AUTO' | 'MANUAL'
    /**
     * The Tickets step (§12.124 T2). An event has no column for it and no
     * migration is authorized, so it is kept where the draft kept it: in the
     * details document of the event's own draft row.
     */
    tickets?: { on: boolean; free: boolean }
    /** "Get directions" switched off (§12.150 item 2), on the same draft row. */
    directionsOff?: boolean
    /** "Additional Info" chosen with no text yet (§12.264 item C), kept on the event's own draft row. */
    additionalOn?: boolean
    /** "Guests can change or cancel their RSVP" (§12.158; T1), on the same draft row. */
    guestChangesAllowed?: boolean
  }
}

export type UpdateEventResult = { eventId: string; updatedAt: string }

/** The page style a series shares (R2, scope 5.5). */
export const PAGE_STYLE_FIELDS = [
  'titleFont', 'pageTheme', 'pageCustomColor', 'pageBackgroundColor', 'pageBoxColor', 'pageTextColor',
] as const

/** Where a series date's page style is changed (scope 6.1). */
export const SERIES_STYLE_MESSAGE = 'Change the page style for all dates.'

export const updateEvent: Command<UpdateEventInput, UpdateEventResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<UpdateEventResult>('updateEvent', ctx.actor)
  if (refused) return refused
  const denied = requireOrganizer<UpdateEventResult>(ctx.actor)
  if (denied) return denied

  const event = await prisma.daaliEvent.findUnique({
    where: { id: input.eventId },
    select: {
      id: true, organizerUserId: true, status: true, publishedAt: true,
      // Read so the presentation rules can be checked against the MERGED
      // shape: a custom colour is only wrong relative to the theme, and the
      // theme may have been saved ten minutes ago.
      additionalInfo: true, titleFont: true, pageTheme: true,
      pageCustomColor: true, timezoneSource: true,
      pageBackgroundColor: true, pageBoxColor: true, pageTextColor: true,
      // R2 (scope 5.5): a date of a series shares one page style.
      seriesId: true,
      // Read to mark what the organizer changed (§12.116 ruling 4).
      title: true, startsAt: true, endsAt: true, venueName: true, venueAddress: true, description: true,
      timezone: true,
      fieldOrigins: true,
      _count: { select: { registrations: { where: { status: 'CONFIRMED' } } } },
    },
  })
  if (!event) return fail('NOT_FOUND', 'That event no longer exists.')

  const notYours = requireOwnership<UpdateEventResult>(ctx.actor, event)
  if (notYours) return notYours

  // T1: a cancelled event is final - its page stays, nothing on it changes.
  if (event.status === 'CANCELLED') return fail('EVENT_CANCELLED', 'This event is cancelled. It can no longer be edited.')

  // The capability contract decides what may still change. The same rules the
  // organizer edit form uses to disable its inputs.
  const state = {
    status: event.status,
    publishedAt: event.publishedAt,
    registrationCount: event._count.registrations,
  }
  for (const field of Object.keys(input.patch)) {
    const reason = immutableReason(field, state)
    if (reason) return fail('FIELD_IMMUTABLE', reason, { field })
  }

  const pick = <K extends keyof typeof input.patch>(key: K) =>
    input.patch[key] !== undefined ? input.patch[key] : (event as Record<string, unknown>)[key as string]

  /**
   * ONE PAGE STYLE PER SERIES (R2, §12.252; scope 5.5, 6.1). On a date of a
   * series the title font and the page colours are changed for every date at
   * once, by events.setSeriesPageStyle - never one date at a time, so the
   * dates cannot drift from their series page. A save that sends the style
   * unchanged is not a change, and is let through.
   */
  if (event.seriesId) {
    const changed = PAGE_STYLE_FIELDS.filter((k) => {
      const v = input.patch[k]
      return v !== undefined && (v ?? null) !== ((event as Record<string, unknown>)[k] ?? null)
    })
    if (changed.length) {
      return fail('VALIDATION_FAILED', SERIES_STYLE_MESSAGE, changed.map((field) => ({ field, message: SERIES_STYLE_MESSAGE })))
    }
  }

  const errors = [
    ...validateEventDraft(input.patch),
    // VALIDATED BEFORE THE WRITE (12.52, ruling 3). The pairing rule below is
    // also a database CHECK (`daali_events_page_custom_color`), and a CHECK
    // violation arrives as a raw error rather than as a field an organizer can
    // fix - so it is caught here, with the same words the draft uses.
    ...validateEventPresentation({
      additionalInfo: pick('additionalInfo') as string | null | undefined,
      titleFont: pick('titleFont') as string | null | undefined,
      pageTheme: pick('pageTheme') as string | null | undefined,
      pageCustomColor: pick('pageCustomColor') as string | null | undefined,
      pageBackgroundColor: pick('pageBackgroundColor') as string | null | undefined,
      pageBoxColor: pick('pageBoxColor') as string | null | undefined,
      pageTextColor: pick('pageTextColor') as string | null | undefined,
      timezoneSource: pick('timezoneSource') as string | null | undefined,
    }),
  ]
  if (errors.length) return fail('VALIDATION_FAILED', 'Check the highlighted fields.', errors)

  /**
   * READABLE COLOURS (R2, scope 5.3 and its appendix): saving a PUBLISHED
   * page's style is refused until its colours read. A page not yet published
   * still saves - the host never loses work - and Publish refuses instead.
   * Asked only when this save touches the style.
   */
  const touchesStyle = PAGE_STYLE_FIELDS.some((k) => input.patch[k] !== undefined)
  if (touchesStyle && (event.status === 'PUBLISHED' || event.status === 'CLOSED')) {
    const problems = pageColorProblems({
      pageTheme: pick('pageTheme') as string | null,
      pageCustomColor: pick('pageCustomColor') as string | null,
      pageBackgroundColor: pick('pageBackgroundColor') as string | null,
      pageBoxColor: pick('pageBoxColor') as string | null,
      pageTextColor: pick('pageTextColor') as string | null,
    })
    if (problems.length) return fail('VALIDATION_FAILED', problems[0].message, problems)
  }

  return runCommand({
    name: 'updateEvent',
    input,
    ctx,
    eventId: event.id,
    execute: async (tx) => {
      /**
       * MOVING ONE DATE OF A SERIES (R5 "this date", ruled now by §12.262;
       * scope 2.2, ruling 24). The series row is locked FIRST (one order
       * everywhere: series, then events), then the new times are checked
       * against every other non-cancelled date: no overlap, and no two dates
       * on the same local day. The date keeps its id, link, RSVPs and slot;
       * its guests are told below, as for any date or time change.
       */
      if (event.seriesId && (input.patch.startsAt !== undefined || input.patch.endsAt !== undefined)) {
        const series = await lockSeriesForStyle(tx, event.seriesId)
        const loaded = series ? await loadSeriesSchedule(tx, event.seriesId) : null
        if (!loaded) return fail<UpdateEventResult>('NOT_FOUND', 'That event no longer exists.')
        const startsAt = input.patch.startsAt ?? event.startsAt
        const endsAt = input.patch.endsAt !== undefined ? input.patch.endsAt : event.endsAt
        const clash = dateConflict(loaded.state.dates, { startsAt, endsAt }, loaded.state.timezone, event.id)
        if (clash) {
          const m = conflictMessage(localDay(startsAt, loaded.state.timezone), clash, loaded.state.timezone)
          return fail<UpdateEventResult>('VALIDATION_FAILED', m, [{ field: 'startsAt', message: m }])
        }
      }

      /**
       * THE SAME RULES, UNDER THE EVENT'S LOCK (§12.256): a publish of this
       * event, or of it as a series, may have committed since the read above.
       * Read again with the row held, so the save and the publish run one
       * after the other and neither can leave a published page unreadable or
       * a series date with its own style.
       */
      if (touchesStyle) {
        const held = await lockEventStyle(tx, event.id)
        if (!held) return fail<UpdateEventResult>('NOT_FOUND', 'That event no longer exists.')
        const now = (k: (typeof PAGE_STYLE_FIELDS)[number]) =>
          input.patch[k] !== undefined ? input.patch[k] : (held as Record<string, unknown>)[k]
        if (held.seriesId && !event.seriesId) {
          const changed = PAGE_STYLE_FIELDS.filter((k) => {
            const v = input.patch[k]
            return v !== undefined && (v ?? null) !== ((held as Record<string, unknown>)[k] ?? null)
          })
          if (changed.length) {
            return fail<UpdateEventResult>('VALIDATION_FAILED', SERIES_STYLE_MESSAGE, changed.map((field) => ({ field, message: SERIES_STYLE_MESSAGE })))
          }
        }
        if (held.status === 'PUBLISHED' || held.status === 'CLOSED') {
          const problems = pageColorProblems({
            pageTheme: now('pageTheme') as string | null,
            pageCustomColor: now('pageCustomColor') as string | null,
            pageBackgroundColor: now('pageBackgroundColor') as string | null,
            pageBoxColor: now('pageBoxColor') as string | null,
            pageTextColor: now('pageTextColor') as string | null,
          })
          if (problems.length) return fail<UpdateEventResult>('VALIDATION_FAILED', problems[0].message, problems)
        }
      }

      // Field mutability said capacity MAY change. The command decides whether
      // this particular value is legal — you cannot shrink below the seats
      // already sold. Lock first so the check cannot race an in-flight RSVP.
      if (input.patch.capacity !== undefined && input.patch.capacity !== null) {
        await lockEventForSeating(tx, event.id)
        const taken = await seatsTaken(tx, event.id)
        if (input.patch.capacity < taken) {
          return fail<UpdateEventResult>(
            'VALIDATION_FAILED',
            `${taken} seat${taken === 1 ? ' is' : 's are'} already taken. Capacity cannot go below that.`,
            [{ field: 'capacity', message: `Minimum is ${taken}.` }],
          )
        }
      }

      /**
       * MARK WHAT THE ORGANIZER CHANGED AS THEIRS, as a draft save does
       * (12.72 item 4, 12.88 item 1). Without this, "Upload new flyer" on an
       * unpublished event (§12.116 ruling 4) could not tell the organizer's
       * own values from the flyer's, and "Preserve custom details" would
       * replace them. Compared against what is stored, never the patch alone.
       */
      const clean = (v: string | null | undefined) => (typeof v === 'string' ? v.trim() || null : v ?? null)
      const p = input.patch
      const edited = editedFields(
        {
          title: event.title,
          startsAt: event.startsAt.toISOString(),
          endsAt: event.endsAt ? event.endsAt.toISOString() : null,
          venueName: event.venueName,
          venueAddress: event.venueAddress,
          description: event.description,
          additionalInfo: event.additionalInfo,
        },
        {
          ...(p.title !== undefined ? { title: clean(p.title) } : {}),
          ...(p.startsAt !== undefined ? { startsAt: p.startsAt.toISOString() } : {}),
          ...(p.endsAt !== undefined ? { endsAt: p.endsAt ? p.endsAt.toISOString() : null } : {}),
          ...(p.venueName !== undefined ? { venueName: clean(p.venueName) } : {}),
          ...(p.venueAddress !== undefined ? { venueAddress: clean(p.venueAddress) } : {}),
          ...(p.description !== undefined ? { description: clean(p.description) } : {}),
          ...(p.additionalInfo !== undefined ? { additionalInfo: clean(p.additionalInfo) } : {}),
        },
      )
      const nextOrigins = edited.length ? markEdited(parseFieldOrigins(event.fieldOrigins), edited) : null

      const updated = await tx.daaliEvent.update({
        where: { id: event.id },
        data: {
          ...(nextOrigins ? { fieldOrigins: nextOrigins as Prisma.InputJsonValue } : {}),
          ...(input.patch.title !== undefined ? { title: input.patch.title.trim() } : {}),
          ...(input.patch.description !== undefined ? { description: input.patch.description?.trim() || null } : {}),
          ...(input.patch.startsAt !== undefined ? { startsAt: input.patch.startsAt } : {}),
          ...(input.patch.endsAt !== undefined ? { endsAt: input.patch.endsAt } : {}),
          ...(input.patch.timezone !== undefined ? { timezone: input.patch.timezone } : {}),
          ...(input.patch.venueName !== undefined ? { venueName: input.patch.venueName?.trim() || null } : {}),
          ...(input.patch.venueAddress !== undefined ? { venueAddress: input.patch.venueAddress?.trim() || null } : {}),
          ...(input.patch.capacity !== undefined ? { capacity: input.patch.capacity } : {}),
          ...(input.patch.additionalInfo !== undefined
            ? { additionalInfo: input.patch.additionalInfo?.trim() || null } : {}),
          ...(input.patch.titleFont !== undefined ? { titleFont: input.patch.titleFont } : {}),
          ...(input.patch.pageTheme !== undefined ? { pageTheme: input.patch.pageTheme } : {}),
          ...(input.patch.pageCustomColor !== undefined
            ? { pageCustomColor: input.patch.pageCustomColor } : {}),
          ...(input.patch.pageBackgroundColor !== undefined
            ? { pageBackgroundColor: input.patch.pageBackgroundColor } : {}),
          ...(input.patch.pageBoxColor !== undefined ? { pageBoxColor: input.patch.pageBoxColor } : {}),
          ...(input.patch.pageTextColor !== undefined ? { pageTextColor: input.patch.pageTextColor } : {}),
          ...(input.patch.timezoneSource !== undefined
            ? { timezoneSource: input.patch.timezoneSource } : {}),
        },
        select: { id: true, updatedAt: true, startsAt: true, endsAt: true, timezone: true, venueName: true, venueAddress: true },
      })

      /**
       * A MATERIAL CHANGE (T1; acceptance tests C6, C7): the date, a time, the
       * time zone, the venue or the address changed on a published or closed
       * event. Every guest with a confirmed RSVP is sent one change email for
       * this save, queued here in the same transaction. Anything else - words,
       * colours, the flyer - emails nobody.
       */
      const before = materialSnapshot(event)
      const after = materialSnapshot(updated)
      if ((event.status === 'PUBLISHED' || event.status === 'CLOSED') && isMaterialChange(before, after)) {
        const guests = await tx.daaliRegistration.findMany({
          where: { eventId: event.id, status: 'CONFIRMED' },
          select: { id: true, eventPersonId: true },
        })
        const changeId = randomUUID()
        for (const g of guests) {
          await enqueueNotification(tx, {
            notificationType: 'EVENT_CHANGED',
            eventPersonId: g.eventPersonId,
            registrationId: g.id,
            subjectId: g.id,
            changeId,
            payload: { before, after },
          })
        }
      }

      if (input.patch.tickets !== undefined || input.patch.directionsOff !== undefined || input.patch.guestChangesAllowed !== undefined || input.patch.additionalOn !== undefined) {
        const draft = await tx.daaliEventDraft.findUnique({
          where: { eventId: event.id },
          select: { id: true, details: true },
        })
        if (draft) {
          let details: unknown = draft.details
          if (input.patch.tickets !== undefined) details = withTicketsStep(details, input.patch.tickets)
          if (input.patch.directionsOff !== undefined) details = withDirectionsOff(details, input.patch.directionsOff)
          if (input.patch.additionalOn !== undefined) details = withAdditionalOn(details, input.patch.additionalOn)
          if (input.patch.guestChangesAllowed !== undefined) details = withGuestChangesOff(details, !input.patch.guestChangesAllowed)
          await tx.daaliEventDraft.update({
            where: { id: draft.id },
            data: {
              details: details === null ? Prisma.DbNull : (details as Prisma.InputJsonValue),
              detailsVersion: DRAFT_DETAILS_VERSION,
            },
          })
        }
      }
      // THE TICKETS SETTING'S OWN ROW (§12.129): a capacity or Tickets change
      // on the event, mirrored onto its draft row's setting.
      if (input.patch.tickets !== undefined || input.patch.capacity !== undefined || input.patch.guestChangesAllowed !== undefined) {
        const own = await tx.daaliEventDraft.findUnique({ where: { eventId: event.id }, select: { id: true } })
        if (own) await syncTicketSetting(tx, own.id)
      }
      return ok({ eventId: updated.id, updatedAt: updated.updatedAt.toISOString() })
    },
  })
}
