import { Prisma } from '@prisma/client'
import { runCommand } from '@/lib/commands/runCommand'
import { effectiveUserId, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command, type CommandResult } from '@/lib/commands/types'
import { lockDraft, mayAccess, isExpired, type DraftRow } from '@/db/eventDrafts'
import { syncTicketSetting } from './_shared/ticketSetting'
import { draftLifetime } from '@/domain/draftToken'
import { validateDraftDetails, DRAFT_DETAILS_VERSION, keptTimesFrom, startDateFrom, type DraftDetails } from '@/domain/draftDetails'
import { validateDraftPatch, type DraftPatch } from '@/domain/draftValidation'
import { editedFields, markEdited, parseFieldOrigins } from '@/domain/flyer/provenance'
import { convertLockedDraft } from './convertDraft'

/**
 * Save a draft, and convert it the moment it can be converted - M1a slice A2.
 *
 * ONE REQUEST DOES BOTH (12.42, ruling 2). A complete save by an authenticated
 * owner creates the event inside this same transaction. Nothing waits for a
 * second call from the browser, so a tab closing between the save and a
 * follow-up request cannot leave an event uncreated.
 *
 * THE ROW LOCK IS TAKEN FIRST, before anything is read or decided, so saves,
 * claims, replacements and conversions serialize instead of racing.
 *
 * EXPIRY AND AUTHORIZATION ARE CHECKED ON THE WRITE PATH TOO (12.42, ruling 3).
 * An expired anonymous draft is not revived by a save just because cleanup has
 * not run yet.
 *
 * A SAVE THAT ARRIVES AFTER CONVERSION IS NOT LOST. It writes nothing and
 * returns DRAFT_CONVERTED with the event id, so the editor replays it against
 * the event. Dropping it silently is the failure this exists to avoid.
 *
 * SEVEN DAYS FROM THE LAST SUCCESSFUL SAVE. draftLifetime produces the database
 * expiry and the cookie lifetime from one timestamp; the route sets the cookie
 * from the same number this returns.
 */

export type UpdateDraftInput = {
  draftId: string
  /** SHA-256 of the browser token. A HASH, never the token. */
  anonTokenHash?: string | null
  patch: DraftPatch
  details?: unknown
  detailsVersion?: number
}

export type UpdateDraftResult = {
  draftId: string
  eventId: string | null
  converted: boolean
  expiresAt: string | null
  maxAgeSeconds: number | null
}

class UpdateDraftRollback extends Error {
  result: CommandResult<UpdateDraftResult>

  constructor(result: CommandResult<UpdateDraftResult>) {
    super('updateDraft: rolling back')
    this.name = 'UpdateDraftRollback'
    this.result = result
  }
}

/** The patch merged onto the row, which is what gets validated. */
function merge(row: DraftRow, patch: DraftPatch): DraftPatch {
  const pick = (k: keyof DraftPatch) =>
    (k in patch ? patch[k] : (row as unknown as DraftPatch)[k])
  return {
    title: pick('title') as string | null,
    startsAt: pick('startsAt') as Date | null,
    endsAt: pick('endsAt') as Date | null,
    timezone: pick('timezone') as string | null,
    timezoneSource: pick('timezoneSource') as 'AUTO' | 'MANUAL' | null,
    venueName: pick('venueName') as string | null,
    venueAddress: pick('venueAddress') as string | null,
    description: pick('description') as string | null,
    capacity: pick('capacity') as number | null,
    additionalInfo: pick('additionalInfo') as string | null,
    coverImageUrl: pick('coverImageUrl') as string | null,
    coverImageWidth: pick('coverImageWidth') as number | null,
    coverImageHeight: pick('coverImageHeight') as number | null,
    coverSource: pick('coverSource') as 'FLYER' | 'PHOTO' | null,
    titleFont: pick('titleFont') as 'SERIF' | 'CLEAN' | 'CONDENSED' | null,
    pageTheme: pick('pageTheme') as DraftPatch['pageTheme'],
    pageCustomColor: pick('pageCustomColor') as string | null,
    pageBackgroundColor: pick('pageBackgroundColor') as string | null,
    pageBoxColor: pick('pageBoxColor') as string | null,
    pageTextColor: pick('pageTextColor') as string | null,
  }
}

const trimmed = (v: string | null | undefined): string | null =>
  typeof v === 'string' ? (v.trim() || null) : null

export const updateDraft: Command<UpdateDraftInput, UpdateDraftResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<UpdateDraftResult>('updateDraft', ctx.actor)
  if (refused) return refused
  const userId = effectiveUserId(ctx.actor)
  const now = ctx.now ?? new Date()

  try {
    return await runCommand({
      name: 'updateDraft',
      input,
      ctx,
      execute: async (tx) => {
        const row = await lockDraft(tx, input.draftId)

        // NOT_FOUND, never FORBIDDEN, for every one of these. "That draft
        // exists but is not yours" is not something an unauthenticated caller
        // should be able to learn.
        if (!row) {
          throw new UpdateDraftRollback(fail<UpdateDraftResult>('NOT_FOUND', 'That draft is no longer available.'))
        }
        if (isExpired(row, now)) {
          throw new UpdateDraftRollback(fail<UpdateDraftResult>('NOT_FOUND', 'That draft has expired.'))
        }
        if (!mayAccess(row, { userId, tokenHash: input.anonTokenHash })) {
          throw new UpdateDraftRollback(fail<UpdateDraftResult>('NOT_FOUND', 'That draft is no longer available.'))
        }

        // Already an event: the editor must write to the event instead, and is
        // told where.
        if (row.eventId) {
          throw new UpdateDraftRollback(
            fail<UpdateDraftResult>('DRAFT_CONVERTED', 'This draft is now an event. Save it there.', {
              eventId: row.eventId,
            }),
          )
        }

        // VALIDATE BEFORE WRITING. Past this point nothing returns a failure
        // without throwing, because runCommand commits a returned one.
        const errors = validateDraftPatch(merge(row, input.patch))

        const versionGiven = input.detailsVersion ?? DRAFT_DETAILS_VERSION
        let detailsValue: unknown = undefined
        if (input.details !== undefined) {
          const checked = validateDraftDetails(versionGiven, input.details)
          if (!checked.ok) errors.push(...checked.errors)
          else detailsValue = checked.details
        } else if (input.detailsVersion !== undefined && input.detailsVersion !== DRAFT_DETAILS_VERSION) {
          errors.push({
            field: 'detailsVersion',
            message: 'This build understands draft details version ' + DRAFT_DETAILS_VERSION + '.',
          })
        }

        if (errors.length) {
          throw new UpdateDraftRollback(
            fail<UpdateDraftResult>('VALIDATION_FAILED', 'Check the highlighted fields.', errors),
          )
        }

        // The sliding expiry: refreshed for an anonymous draft, on a save that
        // succeeds, and never by a read.
        const life = row.ownerUserId ? null : draftLifetime(now)
        const has = (k: keyof DraftPatch) => k in input.patch

        /**
         * A DATE WITH NO START TIME (§12.106) lives in `details.startDate`
         * while `startsAt` is null. Once the start instant exists the date is
         * in it, so the marker is dropped - from the document being written,
         * or from the stored one when this save sets a start and sends no
         * document. The two can never both say what the start is.
         */
        const finalStartsAt = has('startsAt') ? (input.patch.startsAt ?? null) : row.startsAt
        const finalEndsAt = has('endsAt') ? (input.patch.endsAt ?? null) : row.endsAt
        const storedStartDate = startDateFrom(row.details)
        const storedTimes = keptTimesFrom(row.details)
        /**
         * TIMES WITH NO DATE (§12.130) follow the same rule: `startTime` lives
         * in the document only while `startsAt` is null, `endTime` only while
         * `endsAt` is null.
         */
        const drop: (keyof DraftDetails)[] = []
        if (finalStartsAt) drop.push('startDate', 'startTime')
        if (finalEndsAt) drop.push('endTime')
        if (drop.length) {
          const base =
            detailsValue !== undefined
              ? (detailsValue as DraftDetails | null)
              : storedStartDate || storedTimes.startTime || storedTimes.endTime
                ? (() => {
                    const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, row.details)
                    return checked.ok ? checked.details : null
                  })()
                : null
          if (base && drop.some((k) => base[k] !== undefined)) {
            const rest: DraftDetails = { ...base }
            for (const k of drop) delete rest[k]
            detailsValue = rest
          }
        }
        const incomingStartDate =
          detailsValue === undefined ? storedStartDate : startDateFrom(detailsValue)
        const incomingTimes =
          detailsValue === undefined ? storedTimes : keptTimesFrom(detailsValue)
        // The start as one comparable value: the instant, or the kept date.
        const startKey = (at: Date | null, date: string | null, time: string | null = null) =>
          at ? at.toISOString() : date || time ? `kept:${date ?? ''}T${time ?? ''}` : null
        const endKey = (at: Date | null, time: string | null) =>
          at ? at.toISOString() : time ? `kept:T${time}` : null

        /**
         * MARK WHAT THE ORGANIZER CHANGED AS THEIRS - 12.72 item 4, closed by
         * 12.88 item 1.
         *
         * `markEdited` existed and nothing called it, so a value a reading had
         * written stayed FLYER for ever and "Scan different flyer" would have
         * replaced the organizer's own words with the next flyer's.
         *
         * IT IS DECIDED HERE, in the command, because this is the only place
         * that can see BOTH what is stored and what is arriving. A client
         * cannot be trusted to say which fields it edited, and the editor
         * posts the whole form every time, so the patch alone says nothing.
         *
         * Clearing counts: emptying a venue the flyer printed is a decision,
         * and the next reading must not put it back.
         */
        const edited = editedFields(
          {
            title: row.title,
            startsAt: startKey(row.startsAt, storedStartDate, row.startsAt ? null : storedTimes.startTime),
            endsAt: endKey(row.endsAt, row.endsAt ? null : storedTimes.endTime),
            venueName: row.venueName,
            venueAddress: row.venueAddress,
            description: row.description,
            additionalInfo: row.additionalInfo,
          },
          {
            ...(has('title') ? { title: trimmed(input.patch.title) } : {}),
            ...(has('startsAt') || input.details !== undefined
              ? {
                  startsAt: startKey(
                    finalStartsAt,
                    finalStartsAt ? null : incomingStartDate,
                    finalStartsAt ? null : incomingTimes.startTime,
                  ),
                }
              : {}),
            ...(has('endsAt') || input.details !== undefined
              ? { endsAt: endKey(finalEndsAt, finalEndsAt ? null : incomingTimes.endTime) }
              : {}),
            ...(has('venueName') ? { venueName: trimmed(input.patch.venueName) } : {}),
            ...(has('venueAddress') ? { venueAddress: trimmed(input.patch.venueAddress) } : {}),
            ...(has('description') ? { description: trimmed(input.patch.description) } : {}),
            ...(has('additionalInfo') ? { additionalInfo: trimmed(input.patch.additionalInfo) } : {}),
          },
        )
        const nextOrigins = edited.length
          ? markEdited(parseFieldOrigins(row.fieldOrigins), edited)
          : null

        await tx.daaliEventDraft.update({
          where: { id: row.id },
          data: {
            ...(has('title') ? { title: trimmed(input.patch.title) } : {}),
            ...(has('startsAt') ? { startsAt: input.patch.startsAt ?? null } : {}),
            ...(has('endsAt') ? { endsAt: input.patch.endsAt ?? null } : {}),
            ...(has('timezone') ? { timezone: trimmed(input.patch.timezone) } : {}),
            ...(has('timezoneSource') ? { timezoneSource: input.patch.timezoneSource ?? null } : {}),
            ...(has('venueName') ? { venueName: trimmed(input.patch.venueName) } : {}),
            ...(has('venueAddress') ? { venueAddress: trimmed(input.patch.venueAddress) } : {}),
            ...(has('description') ? { description: trimmed(input.patch.description) } : {}),
            ...(has('capacity') ? { capacity: input.patch.capacity ?? null } : {}),
            ...(has('additionalInfo') ? { additionalInfo: trimmed(input.patch.additionalInfo) } : {}),
            ...(has('coverImageUrl') ? { coverImageUrl: trimmed(input.patch.coverImageUrl) } : {}),
            ...(has('coverImageWidth') ? { coverImageWidth: input.patch.coverImageWidth ?? null } : {}),
            ...(has('coverImageHeight') ? { coverImageHeight: input.patch.coverImageHeight ?? null } : {}),
            ...(has('coverSource') ? { coverSource: input.patch.coverSource ?? null } : {}),
            ...(has('titleFont') ? { titleFont: input.patch.titleFont ?? null } : {}),
            ...(has('pageTheme') ? { pageTheme: input.patch.pageTheme ?? null } : {}),
            ...(has('pageCustomColor') ? { pageCustomColor: input.patch.pageCustomColor ?? null } : {}),
            ...(has('pageBackgroundColor') ? { pageBackgroundColor: input.patch.pageBackgroundColor ?? null } : {}),
            ...(has('pageBoxColor') ? { pageBoxColor: input.patch.pageBoxColor ?? null } : {}),
            ...(has('pageTextColor') ? { pageTextColor: input.patch.pageTextColor ?? null } : {}),
            ...(detailsValue !== undefined
              ? {
                  // Prisma.DbNull is how a nullable Json column is CLEARED;
                  // a bare null would mean the JSON value `null` instead.
                  details:
                    detailsValue === null
                      ? Prisma.DbNull
                      : (detailsValue as Prisma.InputJsonValue),
                  detailsVersion: DRAFT_DETAILS_VERSION,
                }
              : {}),
            // Written only when something actually changed, so an ordinary
            // save of an untouched form leaves the origins exactly as the
            // reading left them.
            ...(nextOrigins ? { fieldOrigins: nextOrigins as Prisma.InputJsonValue } : {}),
            lastSavedAt: now,
            ...(life ? { expiresAt: life.expiresAt } : {}),
          },
        })

        // CONVERT IN THIS TRANSACTION when this save completed the draft and it
        // has an owner. The re-read is deliberate: conversion must copy what was
        // just written, not what was read before the update.
        const saved = await lockDraft(tx, row.id)
        let eventId: string | null = null
        let converted = false

        if (saved && saved.ownerUserId) {
          const outcome = await convertLockedDraft(tx, saved, now)
          if (outcome.converted) {
            eventId = outcome.eventId
            converted = true
          } else if (outcome.reason === 'ALREADY') {
            eventId = outcome.eventId
          }
          // INCOMPLETE and NO_OWNER are the ordinary cases: the save stands.
        }

        // THE TICKETS SETTING'S OWN ROW (§12.129), mirrored from what was
        // just written. Skipped until its migration is applied.
        await syncTicketSetting(tx, row.id)

        return ok({
          draftId: row.id,
          eventId,
          converted,
          expiresAt: life ? life.expiresAt.toISOString() : null,
          maxAgeSeconds: life ? life.maxAgeSeconds : null,
        })
      },
    })
  } catch (e) {
    if (e instanceof UpdateDraftRollback) return e.result
    throw e
  }
}
