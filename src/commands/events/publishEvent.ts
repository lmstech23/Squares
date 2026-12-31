import { prisma } from '@/lib/prisma'
import { runCommand, isUniqueViolation } from '@/lib/commands/runCommand'
import { requireOrganizer, requireOwnership, refuseUnlessAiAllowed } from '@/lib/commands/authorize'
import { fail, ok, type Command, type CommandResult } from '@/lib/commands/types'
import { canTransition } from '@/domain/eventStatus'
import { validateForPublish } from '@/domain/eventValidation'
import { candidateSlug } from '@/domain/slug'
import { checkVanityPath } from '@/domain/vanity'
import { PUBLISH_ROWS, publishRows } from '@/domain/publishReadiness'
import { storedPublishFacts } from '@/db/publishFacts'
import { lockEventStyle } from '@/db/seriesStyle'
import { pageColorProblems } from '@/lib/events/pageColors'

export type PublishEventInput = { eventId: string; displayPath: string }
export type PublishEventResult = {
  eventId: string
  slug: string
  vanityPath: string
  publishedAt: string
}

const SLUG_ATTEMPTS = 5

/**
 * ROLLBACK IS EXPLICIT HERE, AND THIS IS WHY.
 *
 * `runCommand` wraps `execute` in `prisma.$transaction(fn)`. An interactive
 * transaction COMMITS when `fn` RESOLVES and rolls back only when it THROWS.
 * `runCommand` returns a failed CommandResult normally:
 *
 *     const result = await execute(tx)
 *     if (!result.ok) return result        // resolves -> COMMITS
 *
 * For every command before this one that was harmless — their `execute` writes
 * nothing before deciding to fail, so an empty transaction committed. This
 * command is the first whose `execute` WRITES (the claim) and can then fail
 * (the slug loop). Returning a failure there would commit the claim and leave a
 * public address owned by an event that never published — exactly what 12.28
 * safeguard 3 forbids.
 *
 * So: inside `execute`, this command NEVER RETURNS A FAILURE. It throws this
 * sentinel carrying the result, and the catch below turns it back into one.
 * Throwing is what rolls the claim back.
 *
 * SCOPED DELIBERATELY TO THIS FILE. `runCommand` is NOT changed: every other
 * command keeps its current behaviour, and changing it is not authorized.
 * `runCommand`'s own comment ("Failures roll back") describes the
 * CommandExecution row, not `execute`'s writes — worth correcting separately,
 * with approval.
 */
class PublishRollback extends Error {
  // A plain field, not a constructor parameter property: `node
  // --experimental-strip-types` runs in strip-only mode and rejects the
  // shorthand, and this file is loaded that way by the integration suites.
  result: CommandResult<PublishEventResult>

  constructor(result: CommandResult<PublishEventResult>) {
    super('publishEvent: rolling back')
    this.name = 'PublishRollback'
    this.result = result
  }
}

/**
 * The other reason to roll back: the claim collided and THE ANSWER IS NOT KNOWN
 * YET.
 *
 * A unique violation aborts the PostgreSQL transaction. Every further statement
 * on `tx` fails with 25P02 (`current transaction is aborted`), so the question
 * that decides what to tell the caller - does this address belong to THIS event
 * or to a different one? - cannot be answered from inside the catch that saw the
 * violation. This sentinel carries only the kind of collision; the answer is
 * read by `resolveClaimCollision` after the rollback, on `prisma`.
 */
class ClaimCollision extends Error {
  kind: 'PATH_TAKEN' | 'EVENT_RACE'

  constructor(kind: 'PATH_TAKEN' | 'EVENT_RACE') {
    super('publishEvent: claim collision (' + kind + ')')
    this.name = 'ClaimCollision'
    this.kind = kind
  }
}

/**
 * Which unique index a P2002 came from.
 *
 * TWO INDEXES CAN FIRE HERE AND THEY MEAN OPPOSITE THINGS:
 *
 *   daali_vanity_paths_pathKey_key   someone else holds this ADDRESS
 *   daali_vanity_paths_active_event  this EVENT already has an active address,
 *                                    i.e. a concurrent publish of the same
 *                                    event won the race
 *
 * Reporting the second as "that address is already taken" would send an
 * organizer off to invent a new address for a problem that is not theirs —
 * their event is simply being published twice at once. Measured: Prisma reports
 * `meta.target` as ["pathKey"] and ["daaliEventId"] respectively. The raw
 * message is checked too, so an unexpected driver shape cannot silently
 * collapse the two.
 *
 * WHAT THIS DOES NOT DECIDE (12.29). Which index fired narrows the cause and no
 * longer settles the answer, because a `pathKey` collision is ALSO what a double
 * click on the same event produces. The answer is read by
 * `resolveClaimCollision` after the rollback. What this still decides is whether
 * the violation is recognised at all — an unrecognised one is a bug, and is
 * rethrown rather than guessed at — and which fallback wording is honest if the
 * colliding row has since disappeared.
 */
function uniqueIndexKind(e: unknown): 'PATH_TAKEN' | 'EVENT_RACE' | 'UNKNOWN' {
  const meta = (e as { meta?: { target?: unknown } }).meta
  const target = Array.isArray(meta?.target) ? meta.target.join(',') : String(meta?.target ?? '')
  const text = `${target} ${String((e as { message?: unknown }).message ?? '')}`
  if (/pathKey|daali_vanity_paths_pathKey_key/.test(text)) return 'PATH_TAKEN'
  if (/daaliEventId|daali_vanity_paths_active_event/.test(text)) return 'EVENT_RACE'
  return 'UNKNOWN'
}

/**
 * Why did the claim collide, and whose address is it?
 *
 * RUNS AFTER THE TRANSACTION HAS ROLLED BACK, on `prisma` and never on `tx`.
 * Inside the aborted transaction this lookup is not merely unwise, it is
 * impossible: PostgreSQL answers 25P02 to everything until the rollback.
 *
 * THE DOUBLE CLICK IS THE ORDINARY CASE, not an exotic race. Two publish
 * requests for the same event with the same address: the second INSERT BLOCKS on
 * the unique index until the first transaction finishes, then raises. It blocked
 * until the winner COMMITTED - so by the time this runs the publish is durable,
 * and the honest answer to the second request is the one the idempotent
 * short-circuit at the top of this command would have given it a moment later:
 * your event is published, at the address you asked for.
 *
 * Telling that caller "that address is already taken" would send an organizer
 * off to invent a second address for their own successful publish. This event is
 * therefore checked FIRST, and only once it is ruled out is the address treated
 * as somebody else's.
 */
async function resolveClaimCollision(
  eventId: string,
  requested: { pathKey: string; displayPath: string },
  kind: 'PATH_TAKEN' | 'EVENT_RACE',
): Promise<CommandResult<PublishEventResult>> {
  const [event, mine] = await Promise.all([
    prisma.daaliEvent.findUnique({
      where: { id: eventId },
      select: { id: true, slug: true, status: true, publishedAt: true },
    }),
    prisma.daaliVanityPath.findFirst({
      where: { daaliEventId: eventId, status: 'ACTIVE' },
      select: { pathKey: true, displayPath: true },
    }),
  ])

  if (event?.status === 'PUBLISHED' && event.slug && event.publishedAt && mine) {
    // Same event, same address: the concurrent request did this caller's work.
    if (mine.pathKey === requested.pathKey) {
      return ok({
        eventId: event.id,
        slug: event.slug,
        vanityPath: mine.displayPath,
        publishedAt: event.publishedAt.toISOString(),
      })
    }
    // Same event, DIFFERENT address: the concurrent request published it
    // somewhere else, and changing an address is deferred (12.11). The answer is
    // identical to the already-published branch above, because that is what this
    // event now is.
    return fail<PublishEventResult>(
      'CONFLICT',
      `This event is already published at ${mine.displayPath}. Changing the address is not available yet.`,
      [{ field: 'displayPath', message: 'This event already has a different address.' }],
    )
  }

  const holder = await prisma.daaliVanityPath.findUnique({
    where: { pathKey: requested.pathKey },
    select: { daaliEventId: true },
  })

  if (holder) {
    if (holder.daaliEventId !== eventId) {
      return fail<PublishEventResult>(
        'VANITY_PATH_TAKEN',
        'That address is already taken. Try another.',
        [{ field: 'displayPath', message: 'That address is already taken. Try another.' }],
      )
    }
    // This event holds the key but is not published at it. Nothing in M1a
    // creates a RETIRED row, so this is unreachable today; it is reported as
    // unavailable rather than guessed at, and never as somebody else's.
    return fail<PublishEventResult>(
      'CONFLICT',
      'That address is not available for this event. Try another.',
      [{ field: 'displayPath', message: 'That address is not available. Try another.' }],
    )
  }

  // The key is free again: the other transaction rolled back after this one had
  // already seen its conflict. A retry will now succeed.
  return fail<PublishEventResult>(
    'CONFLICT',
    kind === 'EVENT_RACE'
      ? 'This event is already being published. Try again in a moment.'
      : 'That address could not be claimed just now. Try again.',
  )
}

/**
 * Publish an event and claim its public address, together.
 *
 * ONE TRANSACTION. The claim and the publish commit together or not at all
 * (12.28, safeguards 2 and 3). There is no second command and no nested
 * transaction: a separately committed claim is how an address ends up owned by
 * an event that never went live.
 *
 * THE GENERATED SLUG STAYS (Rev 4 V3, 12.28 safeguard 4). It is not replaced or
 * repurposed. Links already sent, token emails and Stripe return URLs resolve
 * through it, and it never retires. The vanity address is an ADDITIONAL way in.
 *
 * THE ADDRESS IS REQUIRED (12.11, R-3), so no published event can exist without
 * one and V12 holds without an exception to police later.
 */
export const publishEvent: Command<PublishEventInput, PublishEventResult> = async (input, ctx) => {
  const refused = refuseUnlessAiAllowed<PublishEventResult>('publishEvent', ctx.actor)
  if (refused) return refused
  const denied = requireOrganizer<PublishEventResult>(ctx.actor)
  if (denied) return denied

  // Shape, length and reserved words BEFORE anything opens a transaction. A
  // malformed or reserved address is the organizer's typo; it should never
  // reach the database, and it must never claim anything on the way to being
  // rejected.
  const checked = checkVanityPath(input.displayPath ?? '')
  if (!checked.ok) {
    return fail<PublishEventResult>(checked.reason, checked.message, [
      { field: 'displayPath', message: checked.message },
    ])
  }

  const event = await prisma.daaliEvent.findUnique({
    where: { id: input.eventId },
    select: {
      id: true, organizerUserId: true, status: true, slug: true,
      publishedAt: true, title: true, startsAt: true, timezone: true,
    },
  })
  if (!event) return fail('NOT_FOUND', 'That event no longer exists.')

  const notYours = requireOwnership<PublishEventResult>(ctx.actor, event)
  if (notYours) return notYours

  // Idempotent by nature, not just by key: re-publishing returns what the event
  // already has, including the address it already answers to.
  //
  // BUT ONLY WHEN THE CALLER IS ASKING FOR THE SAME ADDRESS. This branch runs
  // BEFORE `runCommand`, so it also runs before runCommand's "same key,
  // different input" check — which means that check is unreachable once an
  // event is published, and cannot be relied on here. Without the comparison
  // below, a caller who asked for a DIFFERENT address would be told `ok` while
  // nothing of theirs was claimed: precisely the "tells a caller their work
  // happened when it didn't" failure runCommand exists to prevent.
  //
  // A different address is not a replay, and changing an address is deferred
  // (12.11), so it is refused rather than silently ignored.
  if (event.status === 'PUBLISHED' && event.slug && event.publishedAt) {
    const existing = await prisma.daaliVanityPath.findFirst({
      where: { daaliEventId: event.id, status: 'ACTIVE' },
      select: { displayPath: true, pathKey: true },
    })
    if (existing && existing.pathKey !== checked.pathKey) {
      return fail<PublishEventResult>(
        'CONFLICT',
        `This event is already published at ${existing.displayPath}. Changing the address is not available yet.`,
        [{ field: 'displayPath', message: 'This event already has a different address.' }],
      )
    }
    return ok({
      eventId: event.id,
      slug: event.slug,
      vanityPath: existing?.displayPath ?? '',
      publishedAt: event.publishedAt.toISOString(),
    })
  }

  if (!canTransition(event.status, 'PUBLISHED')) {
    return fail('ILLEGAL_TRANSITION', `A ${event.status.toLowerCase()} event cannot be published.`)
  }

  const errors = validateForPublish(event)
  if (errors.length) return fail('VALIDATION_FAILED', 'This event is not ready to go live.', errors)

  // THE REST OF THE PUBLISH CHECKLIST (§3.8, §12.5 C-5; §1.5's required event
  // task withdrawn by §12.162 - an informational event publishes as it is): something for
  // guests to take part in, and a Sections & VIP step complete or removed.
  // The same rule the Publish step shows, read from what is stored.
  const facts = await storedPublishFacts(event.id)
  const unfinished = facts ? publishRows(facts).filter((r) => r !== 'details') : []
  if (unfinished.length) {
    return fail(
      'VALIDATION_FAILED',
      'This event is not ready to go live.',
      unfinished.map((r) => ({ field: r, message: PUBLISH_ROWS[r].sub })),
    )
  }

  const publishedAt = ctx.now ?? new Date()
  const ownerUserId = event.organizerUserId

  try {
    return await runCommand({
      name: 'publishEvent',
      input,
      ctx,
      eventId: event.id,
      execute: async (tx) => {
        // 0. READABLE COLOURS, WITH THE EVENT HELD (§12.256, §12.258): the five
        //    contrast checks on the colours as stored, the row locked so a
        //    style save cannot land between this check and the publish.
        const held = await lockEventStyle(tx, event.id)
        if (!held) throw new PublishRollback(fail<PublishEventResult>('NOT_FOUND', 'That event no longer exists.'))
        const unreadable = pageColorProblems(held)
        if (unreadable.length) {
          throw new PublishRollback(fail<PublishEventResult>('VALIDATION_FAILED', unreadable[0].message, unreadable))
        }

        // 1. CLAIM FIRST, and only once.
        //
        // Uniqueness is an INSERT, not a check (Rev 4 §5). "Is it free? then
        // take it" races. Insert and let the unique index decide — it spans
        // ACTIVE and RETIRED, so a path that was ever public can never be
        // handed to anyone else (V6).
        try {
          await tx.daaliVanityPath.create({
            data: {
              pathKey: checked.pathKey,
              displayPath: checked.displayPath,
              ownerUserId,
              daaliEventId: event.id,
              status: 'ACTIVE',
            },
          })
        } catch (e) {
          if (!isUniqueViolation(e)) throw e
          const kind = uniqueIndexKind(e)
          // An unrecognised unique violation is a bug, not a user error.
          // Rethrowing rolls back and surfaces it rather than guessing.
          if (kind === 'UNKNOWN') throw e

          // ROLL BACK FIRST, DECIDE AFTERWARDS. Which index fired narrows the
          // cause but does not settle it: a `pathKey` collision is another
          // event's address OR this same event being published twice at once
          // with the same address - the double click. Telling those apart needs
          // a read, and no read is possible here, because this transaction is
          // already aborted. So throw, and let `resolveClaimCollision` answer
          // once it is gone.
          throw new ClaimCollision(kind)
        }

        // 2. Publish, keeping the generated slug exactly as it was.
        for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt++) {
          try {
            const updated = await tx.daaliEvent.update({
              where: { id: event.id },
              data: { slug: candidateSlug(event.title), status: 'PUBLISHED', publishedAt },
              select: { id: true, slug: true, publishedAt: true },
            })
            return ok({
              eventId: updated.id,
              slug: updated.slug!,
              vanityPath: checked.displayPath,
              publishedAt: updated.publishedAt!.toISOString(),
            })
          } catch (e) {
            if (isUniqueViolation(e) && attempt < SLUG_ATTEMPTS - 1) continue
            throw e
          }
        }

        // THROWN, NOT RETURNED. Returning here would commit the claim above.
        throw new PublishRollback(
          fail<PublishEventResult>('CONFLICT', 'Could not assign a unique link. Try again.'),
        )
      },
    })
  } catch (e) {
    // The transaction is rolled back by the time this runs: nothing was claimed
    // and nothing was published. Only here is it both safe and possible to read
    // the database and decide what the caller should be told.
    if (e instanceof ClaimCollision) {
      return await resolveClaimCollision(event.id, checked, e.kind)
    }
    if (e instanceof PublishRollback) return e.result
    throw e
  }
}
