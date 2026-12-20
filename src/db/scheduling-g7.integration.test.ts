import { test, describe, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import type { ActorContext, CommandCtx, CommandResult } from '../lib/commands/types.ts'

// G7, THE SCHEDULING SCREENS, AGAINST A REAL DATABASE (SCHEDULING-INTERFACE.md).
//
//   events.setSchedule   the Scheduling step's save: the draft's `schedule`,
//                        R1's `repeat` removed in the same write
//   AC6, AC8             what the editor saves is what a later visit restores,
//                        and the editor's save order (details, then the
//                        schedule) keeps it
//
//   §12.223-§12.225      "Never end": saved, restored, and published as the
//                        limits allow, stored as no ending - which the applied
//                        migration already accepts (no new migration)
//
// The disposable test database only (scripts/test-alias-only.mjs refuses any
// other). No email is sent: no provider key in the process. No paid call.

const url = process.env.TEST_DATABASE_URL
const db = url ? new PrismaClient({ datasources: { db: { url } } }) : null
if (db) {
  ;(globalThis as unknown as { prisma: PrismaClient }).prisma = db
  process.env.ACCESS_TOKEN_SECRET ??= 'g7-access-' + '0'.repeat(32)
  process.env.APP_URL ??= 'http://localhost:3010'
  delete process.env.RESEND_API_KEY
}

const ev = url ? await import('../commands/events/index.ts') : null
const scheduleCmd = url ? await import('../commands/events/setSchedule.ts') : null
const seriesCmd = url ? await import('../commands/events/publishSeries.ts') : null
const details = url ? await import('../domain/draftDetails.ts') : null
const state = url ? await import('../lib/events/repeatState.ts') : null

const TABLES = ['daali_events', 'daali_event_series', 'daali_event_drafts', 'daali_vanity_paths', 'daali_command_executions']
async function snapshot(): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const t of TABLES) {
    const [r] = await db!.$queryRawUnsafe<{ h: string }[]>(`SELECT md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM ${t} x`)
    out[t] = r.h
  }
  return out
}

const human = (userId: string): ActorContext => ({ kind: 'HUMAN', userId })
const agentFor = (userId: string): ActorContext => ({ kind: 'AGENT', onBehalfOfUserId: userId, planExecutionId: 'plan-' + randomUUID() })
const NO_ORGANIZER: ActorContext = { kind: 'AGENT', planExecutionId: 'plan-x' }
const SIGNED_OUT: ActorContext = { kind: 'HUMAN' }
const ctxOf = (actor: ActorContext, key: string = randomUUID()): CommandCtx => ({ actor, idempotencyKey: key })
const path = () => 'SchedG7' + randomUUID().replace(/-/g, '').slice(0, 12)
const owners: string[] = []
type Made = { owner: string; eventId: string; draftId: string }

async function refusedAndUnchanged<T>(code: string, run: () => Promise<CommandResult<T>>, label: string) {
  const before = await snapshot()
  const r = await run()
  assert.ok(!r.ok, `${label}: expected a refusal, got success`)
  if (!r.ok) assert.equal(r.code, code, `${label}: ${r.message}`)
  assert.deepEqual(await snapshot(), before, `${label}: something was written`)
}

/** An unpublished event, Tue Jan 5, 2027, 6 to 7 PM, New York, with its converted draft. */
async function unpublished(): Promise<Made> {
  const owner = randomUUID()
  owners.push(owner)
  const made = await ev!.createEvent({
    title: 'Tuesday and Thursday class',
    startsAt: new Date('2027-01-05T23:00:00Z'), endsAt: new Date('2027-01-06T00:00:00Z'), timezone: 'America/New_York',
    venueName: 'The Studio', venueAddress: '1 Main St, New York, NY 10001', capacity: 20,
  }, ctxOf(human(owner)))
  assert.ok(made.ok, JSON.stringify(made))
  const draft = await db!.daaliEventDraft.create({
    data: { source: 'MANUAL', ownerUserId: owner, claimedAt: new Date(), eventId: made.data.eventId, convertedAt: new Date(), title: 'Tuesday and Thursday class' },
    select: { id: true },
  })
  return { owner, eventId: made.data.eventId, draftId: draft.id }
}

/** "Every Tuesday & Thursday, 6 to 7 PM, after 8 sessions", one date skipped - as the step saves it. */
function weeklyState() {
  const f = { date: '2027-01-05', start: '18:00', end: '19:00', timezone: 'America/New_York' }
  const s = { ...state!.carryIn(f), frequency: 'WEEKLY' as const, weekdays: [2, 4], ending: 'AFTER_COUNT' as const, count: '8', skipped: [{ rule: 'r1', date: '2027-01-14' }] }
  return { f, s, body: state!.repeatBody(s, f)! }
}
const storedDetails = async (draftId: string) => (await db!.daaliEventDraft.findUniqueOrThrow({ where: { id: draftId } })).details

describe('scheduling G7: the Scheduling step\'s save (integration)', { skip: !url && 'TEST_DATABASE_URL not set' }, () => {
  after(async () => {
    if (!db) return
    const events = await db.daaliEvent.findMany({ where: { organizerUserId: { in: owners } }, select: { id: true } })
    const ids = events.map((e) => e.id)
    await db.daaliVanityPath.deleteMany({ where: { daaliEventId: { in: ids } } })
    await db.daaliEventDraft.deleteMany({ where: { ownerUserId: { in: owners } } })
    await db.daaliEvent.deleteMany({ where: { id: { in: ids } } })
    // Series, rules and exceptions stay in the disposable database (exceptions are never deleted).
    await db.$disconnect()
  })

  test('AUTHORIZATION, events.setSchedule: AI refused, a stranger and the signed-out told the draft is gone, nothing written; the owner and the draft\'s own browser token succeed; refused once published', async () => {
    const m = await unpublished()
    const input = { draftId: m.draftId, schedule: weeklyState().body }
    await refusedAndUnchanged('FORBIDDEN', () => scheduleCmd!.setSchedule(input, ctxOf(agentFor(m.owner))), 'AI for the owner')
    await refusedAndUnchanged('FORBIDDEN', () => scheduleCmd!.setSchedule(input, ctxOf(NO_ORGANIZER)), 'AI, no organizer')
    await refusedAndUnchanged('NOT_FOUND', () => scheduleCmd!.setSchedule(input, ctxOf(human(randomUUID()))), 'a stranger')
    await refusedAndUnchanged('NOT_FOUND', () => scheduleCmd!.setSchedule(input, ctxOf(SIGNED_OUT)), 'signed out, no token')
    const ok = await scheduleCmd!.setSchedule(input, ctxOf(human(m.owner)))
    assert.ok(ok.ok, JSON.stringify(ok))
    const tokenHash = 'g7hash' + randomUUID().replace(/-/g, '')
    const anon = await db!.daaliEventDraft.create({ data: { source: 'FLYER', anonTokenHash: tokenHash, expiresAt: new Date(Date.now() + 3_600_000) }, select: { id: true } })
    const viaToken = await scheduleCmd!.setSchedule({ draftId: anon.id, anonTokenHash: tokenHash, schedule: weeklyState().body }, ctxOf(SIGNED_OUT))
    assert.ok(viaToken.ok, JSON.stringify(viaToken))
    await refusedAndUnchanged('NOT_FOUND', () => scheduleCmd!.setSchedule({ draftId: anon.id, anonTokenHash: 'wrong', schedule: null }, ctxOf(SIGNED_OUT)), 'wrong token')
    await db!.daaliEventDraft.delete({ where: { id: anon.id } })
    const pub = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(pub.ok, JSON.stringify(pub))
    await refusedAndUnchanged('CONFLICT', () => scheduleCmd!.setSchedule({ draftId: m.draftId, schedule: null }, ctxOf(human(m.owner))), 'after publishing')
  })

  test('it writes only the schedule: R1\'s repeat goes in the same write, everything else in the details is kept; null removes it', async () => {
    const m = await unpublished()
    const r1 = { frequency: 'WEEKLY', firstDate: '2027-01-05', startTime: '18:00', endTime: '19:00', ending: 'AFTER_COUNT', count: 4, skipped: [] }
    await db!.daaliEventDraft.update({ where: { id: m.draftId }, data: { details: { sections: [], directionsOff: true, repeat: r1 } } })
    const { body } = weeklyState()
    const r = await scheduleCmd!.setSchedule({ draftId: m.draftId, schedule: body }, ctxOf(human(m.owner)))
    assert.ok(r.ok, JSON.stringify(r))
    assert.deepEqual(await storedDetails(m.draftId), { sections: [], directionsOff: true, schedule: body })
    const cleared = await scheduleCmd!.setSchedule({ draftId: m.draftId, schedule: null }, ctxOf(human(m.owner)))
    assert.ok(cleared.ok)
    assert.deepEqual(await storedDetails(m.draftId), { sections: [], directionsOff: true })
  })

  test('a schedule Daali cannot read is refused with the field, and nothing is written', async () => {
    const m = await unpublished()
    await refusedAndUnchanged('VALIDATION_FAILED',
      () => scheduleCmd!.setSchedule({ draftId: m.draftId, schedule: { rules: [], ending: null, skipped: [], times: [], extra: 1 } }, ctxOf(human(m.owner))), 'unknown key')
    await refusedAndUnchanged('VALIDATION_FAILED',
      () => scheduleCmd!.setSchedule({ draftId: m.draftId, schedule: { ...weeklyState().body, ending: { kind: 'AFTER_COUNT', count: 401 } } }, ctxOf(human(m.owner))), 'over the stored bound')
  })

  test('IDEMPOTENT AND ATTRIBUTED: the same schedule twice leaves one identical state; a keyed save leaves a record that holds no actor; a refused AI request leaves none', async () => {
    const m = await unpublished()
    const { body } = weeklyState()
    const key = randomUUID()
    assert.ok((await scheduleCmd!.setSchedule({ draftId: m.draftId, schedule: body }, ctxOf(human(m.owner), key))).ok)
    const once = await storedDetails(m.draftId)
    assert.ok((await scheduleCmd!.setSchedule({ draftId: m.draftId, schedule: body }, ctxOf(human(m.owner)))).ok)
    assert.deepEqual(await storedDetails(m.draftId), once)
    const rec = await db!.daaliCommandExecution.findUniqueOrThrow({ where: { commandName_idempotencyKey: { commandName: 'events.setSchedule', idempotencyKey: key } } })
    assert.deepEqual(Object.keys(rec).sort(), ['commandName', 'createdAt', 'eventId', 'id', 'idempotencyKey', 'inputHash', 'result'], 'no actor column (R1-SCOPE 3.5)')
    const aiKey = randomUUID()
    assert.ok(!(await scheduleCmd!.setSchedule({ draftId: m.draftId, schedule: body }, ctxOf(agentFor(m.owner), aiKey))).ok)
    assert.equal(await db!.daaliCommandExecution.count({ where: { idempotencyKey: aiKey } }), 0)
  })

  test('AC6 and AC8: the editor\'s save (details, then the schedule) keeps the schedule; a later visit restores the same choices, and it publishes as shown', async () => {
    const owner = randomUUID()
    owners.push(owner)
    const draft = await db!.daaliEventDraft.create({ data: { source: 'MANUAL', ownerUserId: owner, claimedAt: new Date() }, select: { id: true } })
    const { f, s, body } = weeklyState()
    assert.ok((await scheduleCmd!.setSchedule({ draftId: draft.id, schedule: body }, ctxOf(human(owner)))).ok)
    // The ordinary details save replaces the document (the reason the editor
    // writes the schedule after it): today it drops the schedule ...
    const saved = await ev!.updateDraft({ draftId: draft.id, patch: {}, details: { sections: [] } }, ctxOf(human(owner)))
    assert.ok(saved.ok, JSON.stringify(saved))
    assert.equal(details!.scheduleFrom(await storedDetails(draft.id)), null)
    // ... and the editor's next request puts it back, as it does on every save.
    assert.ok((await scheduleCmd!.setSchedule({ draftId: draft.id, schedule: body }, ctxOf(human(owner)))).ok)
    // A later visit: the page reads the schedule, the editor rebuilds its state.
    const stored = await storedDetails(draft.id)
    const loaded = details!.scheduleFrom(stored) ?? details!.repeatFrom(stored)
    const restored = state!.repeatStateFrom(loaded)
    assert.deepEqual(restored.weekdays, s.weekdays)
    assert.deepEqual([restored.startsOn, restored.start, restored.end], [s.startsOn, s.start, s.end])
    assert.deepEqual(restored.skipped, s.skipped)
    assert.deepEqual([restored.ending, restored.count], [s.ending, s.count])
    assert.deepEqual(state!.repeatBody(restored, f), body, 'saving the restored state saves the same schedule')
    assert.deepEqual(state!.repeatPlan(restored, f)!.created.map((r) => r.slotDate),
      ['2027-01-05', '2027-01-07', '2027-01-12', '2027-01-19', '2027-01-21', '2027-01-26', '2027-01-28', '2027-02-02'])
  })
  /** Publishes the event's draft as `body`, on Dec 19, 2026, and reads back the series and its dates. */
  async function publishNever(m: Made, body: unknown) {
    const saved = await scheduleCmd!.setSchedule({ draftId: m.draftId, schedule: body as never }, ctxOf(human(m.owner)))
    assert.ok(saved.ok, JSON.stringify(saved))
    const ctx: CommandCtx = { actor: human(m.owner), idempotencyKey: randomUUID(), now: new Date('2026-12-19T17:00:00Z') }
    const pub = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctx)
    assert.ok(pub.ok, JSON.stringify(pub))
    const first = await db!.daaliEvent.findUniqueOrThrow({ where: { id: m.eventId }, select: { seriesId: true } })
    assert.ok(first.seriesId)
    const series = await db!.daaliEventSeries.findUniqueOrThrow({ where: { id: first.seriesId! }, select: { ending: true, endingCount: true, endingDate: true } })
    const dates = (await db!.daaliEvent.findMany({ where: { seriesId: first.seriesId! }, select: { slotDate: true }, orderBy: { slotDate: 'asc' } }))
      .map((e) => e.slotDate!.toISOString().slice(0, 10))
    return { series, dates }
  }

  test('§12.223-§12.225 NEVER END: saved and restored ticked; published, it creates what the 12-month horizon allows (every Tuesday to Dec 14, 2027: 50) and stores the series with no ending', async () => {
    const m = await unpublished()
    const f = { date: '2027-01-05', start: '18:00', end: '19:00', timezone: 'America/New_York' }
    const s = { ...state!.carryIn(f), frequency: 'WEEKLY' as const, weekdays: [2], ending: 'NEVER' as const }
    const body = state!.repeatBody(s, f)!
    assert.deepEqual(body.ending, { kind: 'NEVER' })
    assert.ok((await scheduleCmd!.setSchedule({ draftId: m.draftId, schedule: body }, ctxOf(human(m.owner)))).ok)
    const restored = state!.repeatStateFrom(details!.scheduleFrom(await storedDetails(m.draftId)))
    assert.equal(restored.ending, 'NEVER', 'a later visit shows "Never end" ticked')
    const { series, dates } = await publishNever(m, body)
    assert.deepEqual(series, { ending: null, endingCount: null, endingDate: null })
    assert.equal(dates.length, 50)
    assert.deepEqual([dates[0], dates[dates.length - 1]], ['2027-01-05', '2027-12-14'])
  })

  test('§12.223-§12.225 NEVER END at the 60 upcoming limit: daily from Jan 5, 2027 publishes 60 sessions, the last on Mar 5, 2027, and nothing more', async () => {
    const m = await unpublished()
    const f = { date: '2027-01-05', start: '18:00', end: '19:00', timezone: 'America/New_York' }
    const body = state!.repeatBody({ ...state!.carryIn(f), frequency: 'DAILY' as const, ending: 'NEVER' as const }, f)!
    const { series, dates } = await publishNever(m, body)
    assert.equal(series.ending, null)
    assert.equal(dates.length, 60)
    assert.deepEqual([dates[0], dates[59]], ['2027-01-05', '2027-03-05'])
  })
})
