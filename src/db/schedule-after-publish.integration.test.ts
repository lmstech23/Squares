import { test, describe, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import type { ActorContext, CommandCtx, CommandResult } from '../lib/commands/types.ts'

// A PUBLISHED SCHEDULE CAN BE CHANGED (§12.262, §12.264): R4 and R5's "this
// date", against a real database. The tests SCHEDULING-SCOPE.md names for
// these parts (D7, D16-D20, X1, X3-X6, the command part of X9) and the
// acceptance conditions' X10-X12 (AC2-AC4); and "Upload new flyer" after
// publishing (the picture only) and Additional Info kept with no text.
//
// The disposable test database only (scripts/test-alias-only.mjs refuses any
// other). No email: no provider key in the process.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:***@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/db/schedule-after-publish.integration.test.ts
//   npm run test:db:down

const url = process.env.TEST_DATABASE_URL
const db = url ? new PrismaClient({ datasources: { db: { url } } }) : null
if (url) delete process.env.RESEND_API_KEY

const ev = url ? await import('../commands/events/index.ts') : null
const repeatCmd = url ? await import('../commands/events/setRepeat.ts') : null
const seriesCmd = url ? await import('../commands/events/publishSeries.ts') : null
const addCmd = url ? await import('../commands/events/addSeriesDates.ts') : null
const restoreCmd = url ? await import('../commands/events/restoreSeriesDate.ts') : null
const flyerCmd = url ? await import('../commands/events/replaceLiveFlyer.ts') : null
const regs = url ? await import('../commands/registrations/index.ts') : null
const view = url ? await import('../lib/events/publishedSchedule.ts') : null
const pageLoad = url ? await import('../lib/events/seriesPageLoad.ts') : null
const publicEvent = url ? await import('../lib/events/publicEvent.ts') : null
const draftDetails = url ? await import('../domain/draftDetails.ts') : null

const human = (userId: string): ActorContext => ({ kind: 'HUMAN', userId })
const agentFor = (userId: string): ActorContext => ({ kind: 'AGENT', onBehalfOfUserId: userId, planExecutionId: 'plan-' + randomUUID() })
const SIGNED_OUT: ActorContext = { kind: 'HUMAN' }
const ctxOf = (actor: ActorContext): CommandCtx => ({ actor, idempotencyKey: randomUUID() })
const path = () => 'Sched' + randomUUID().replace(/-/g, '').slice(0, 12)
const owners: string[] = []

const TABLES = ['daali_events', 'daali_event_series_slot_exceptions', 'daali_event_drafts', 'daali_command_executions', 'daali_event_sections']
async function snapshot(): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const t of TABLES) {
    const [r] = await db!.$queryRawUnsafe<{ h: string }[]>(`SELECT md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM ${t} x`)
    out[t] = r.h
  }
  return out
}
async function refusedAndUnchanged<T>(code: string, run: () => Promise<CommandResult<T>>, label: string): Promise<string> {
  const before = await snapshot()
  const r = await run()
  assert.ok(!r.ok, `${label}: expected a refusal, got success`)
  if (!r.ok) assert.equal(r.code, code, `${label}: ${r.message}`)
  assert.deepEqual(await snapshot(), before, `${label}: something was written`)
  return r.ok ? '' : r.message
}

/** A published DAILY series of `count` dates from Mar 1, 2027, 7-9 PM New York, with a section. */
async function published(count: number, opts: { firstDate?: string; frequency?: 'DAILY' | 'WEEKLY' } = {}) {
  const owner = randomUUID()
  owners.push(owner)
  const firstDate = opts.firstDate ?? '2027-03-01'
  const startsAt = new Date(`${firstDate}T19:00:00-05:00`)
  const made = await ev!.createEvent({
    title: 'Paint & Sip Night', startsAt, endsAt: new Date(startsAt.getTime() + 2 * 3600_000), timezone: 'America/New_York',
    venueName: 'Midtown Art Studio', venueAddress: '1100 Peachtree St NE, Atlanta, GA 30309', capacity: 20,
  }, ctxOf(human(owner)))
  assert.ok(made.ok, JSON.stringify(made))
  const draft = await db!.daaliEventDraft.create({
    data: { source: 'MANUAL', ownerUserId: owner, claimedAt: new Date(), eventId: made.data.eventId, convertedAt: new Date(), title: 'Paint & Sip Night' }, select: { id: true },
  })
  const s = await ev!.replaceEventSections({ eventId: made.data.eventId, sections: [{ name: 'Easel for two', guestCount: 2, priceCents: 6000, quantity: 6 }], vipPackages: [], sectionsOn: true }, ctxOf(human(owner)))
  assert.ok(s.ok, JSON.stringify(s))
  const r = await repeatCmd!.setRepeat({ draftId: draft.id, repeat: { frequency: opts.frequency ?? 'DAILY', firstDate, startTime: '19:00', endTime: '21:00', ending: 'AFTER_COUNT', count, skipped: [] } }, ctxOf(human(owner)))
  assert.ok(r.ok, JSON.stringify(r))
  const p = await seriesCmd!.publishSeries({ eventId: made.data.eventId, displayPath: path() }, ctxOf(human(owner)))
  assert.ok(p.ok, JSON.stringify(p))
  return { owner, eventId: made.data.eventId, seriesId: p.data.seriesId, dates: p.data.dates, displayPath: p.data.vanityPath }
}
async function scheduleOf(s: { seriesId: string; owner: string }) {
  const v = await view!.publishedScheduleView(s.seriesId, s.owner, new Date())
  assert.ok(v, 'the owner sees "Your schedule"')
  return v!
}
const pick = (v: Awaited<ReturnType<typeof scheduleOf>>, n: number, from = 0) => v.offer.slice(from, from + n).map((o) => ({ ruleId: o.ruleId, slotDate: o.slotDate }))
const add = (s: { seriesId: string; owner: string }, dates: { ruleId: string; slotDate: string }[]) => addCmd!.addSeriesDates({ seriesId: s.seriesId, dates }, ctxOf(human(s.owner)))
const guest = async (eventId: string, n = 1) => {
  const g = await regs!.registerForEvent({ eventId, name: `Guest ${n}`, email: `sched-${n}-${randomUUID().slice(0, 8)}@example.com`, partySize: 1 }, ctxOf(SIGNED_OUT))
  assert.ok(g.ok, JSON.stringify(g))
}

/** A test-only trigger on the disposable database that raises inside one statement. */
async function withFault(table: string, when: string, run: () => Promise<void>) {
  await db!.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION sched_test_fault() RETURNS trigger AS $$
    BEGIN IF ${when} THEN RAISE EXCEPTION 'sched test: injected fault'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql`)
  await db!.$executeRawUnsafe(`CREATE TRIGGER sched_test_fault BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION sched_test_fault()`)
  try { await run() } finally {
    await db!.$executeRawUnsafe(`DROP TRIGGER IF EXISTS sched_test_fault ON ${table}`)
    await db!.$executeRawUnsafe(`DROP FUNCTION IF EXISTS sched_test_fault()`)
  }
}
const liveSkips = (seriesId: string) => db!.daaliEventSeriesSlotException.findMany({ where: { seriesId, kind: 'SKIP', withdrawnAt: null }, select: { id: true, slotDate: true } })

describe('a published schedule can be changed (integration)', { skip: !url && 'TEST_DATABASE_URL not set' }, () => {
  after(async () => {
    if (!db) return
    const events = await db.daaliEvent.findMany({ where: { organizerUserId: { in: owners } }, select: { id: true } })
    const ids = events.map((e) => e.id)
    await db.daaliRegistration.deleteMany({ where: { eventId: { in: ids } } }).catch(() => {})
    await db.daaliVanityPath.deleteMany({ where: { OR: [{ daaliEventId: { in: ids } }, { ownerUserId: { in: owners } }] } })
    // Dates, series, rules and exceptions stay in the disposable database (exceptions are never deleted).
    await db.$disconnect()
  })

  // ── A.1 Change one date (R5 "this date") ─────────────────────────────────
  test('D19 / A.1: a date moves to a free day and keeps its id, link and RSVPs, its guests told; onto another date (same day or overlap) is refused, nothing written', async () => {
    const s = await published(4)
    const third = s.dates[2]
    await guest(third.eventId)
    const before = await db!.daaliEvent.findUniqueOrThrow({ where: { id: third.eventId } })
    const onSecond = new Date('2027-03-02T20:00:00-05:00')
    const m = await refusedAndUnchanged('VALIDATION_FAILED', () => ev!.updateEvent({ eventId: third.eventId, patch: { startsAt: onSecond, endsAt: new Date(onSecond.getTime() + 3600_000) } }, ctxOf(human(s.owner))), 'onto the second date\'s day')
    assert.equal(m, 'Tue, Mar 2 already has a date of this event.')
    const free = new Date('2027-03-10T18:00:00-05:00')
    const moved = await ev!.updateEvent({ eventId: third.eventId, patch: { startsAt: free, endsAt: new Date(free.getTime() + 2 * 3600_000) } }, ctxOf(human(s.owner)))
    assert.ok(moved.ok, JSON.stringify(moved))
    const after = await db!.daaliEvent.findUniqueOrThrow({ where: { id: third.eventId } })
    assert.equal(after.slug, before.slug, 'the same link')
    assert.equal(after.slotDate!.toISOString(), before.slotDate!.toISOString(), 'the same slot')
    assert.equal(after.startsAt.toISOString(), free.toISOString())
    assert.equal(await db!.daaliRegistration.count({ where: { eventId: third.eventId, status: 'CONFIRMED' } }), 1, 'its RSVP kept')
    assert.ok(await db!.daaliNotificationDelivery.count({ where: { registration: { eventId: third.eventId }, notificationType: 'EVENT_CHANGED' } }) >= 1, 'its guest is told, as today')
    // The series page shows it at once, on its new day.
    const page = await pageLoad!.loadSeriesPage(s.seriesId, null, new Date())
    assert.ok(page!.data.rows.some((r) => r.eventId === third.eventId && r.dayLine === 'Wednesday, Mar 10'), JSON.stringify(page!.data.rows.map((r) => r.dayLine)))
  })

  // ── A.2 Remove one date: the existing cancelEvent ───────────────────────
  test('D7 / X3 / X4 / A.2: removing a date cancels it (guests emailed), keeps its slot, writes no skip; it is never offered or created again', async () => {
    const s = await published(3)
    const second = s.dates[1]
    await guest(second.eventId)
    const c = await ev!.cancelEvent({ eventId: second.eventId }, ctxOf(human(s.owner)))
    assert.ok(c.ok && c.data.guestsNotified === 1, JSON.stringify(c))
    const row = await db!.daaliEvent.findUniqueOrThrow({ where: { id: second.eventId } })
    assert.equal(row.status, 'CANCELLED')
    assert.ok(row.slotDate, 'the slot stays')
    assert.equal((await liveSkips(s.seriesId)).length, 0, 'cancelling writes no exception')
    const v = await scheduleOf(s)
    assert.ok(!v.offer.some((o) => o.slotDate === '2027-03-02'), 'never offered again')
    assert.ok(v.rows.some((r) => r.kind === 'DATE' && r.eventId === second.eventId && r.status === 'CANCELLED'), 'shown as cancelled')
    await assert.rejects(() => db!.daaliEvent.create({ data: {
      organizerUserId: s.owner, title: 'x', startsAt: row.startsAt, timezone: row.timezone, status: 'PUBLISHED', slug: 'x-' + randomUUID().slice(0, 8), publishedAt: new Date(),
      seriesId: s.seriesId, seriesRuleId: row.seriesRuleId, slotDate: row.slotDate, slotStartTime: row.slotStartTime,
    } }), 'the database refuses the same slot again')
    await assert.rejects(() => db!.daaliEventSeriesSlotException.create({ data: {
      seriesId: s.seriesId, seriesRuleId: row.seriesRuleId!, slotDate: row.slotDate!, kind: 'SKIP', origin: 'AFTER_PUBLISH', actorKind: 'HUMAN', actorUserId: s.owner,
    } }), 'a skip for a date that exists is refused: cancel, not skip')
    const page = await pageLoad!.loadSeriesPage(s.seriesId, null, new Date())
    assert.ok(!page!.data.rows.some((r) => r.eventId === second.eventId), 'the series page drops it at once')
    assert.equal((await publicEvent!.loadPublicEvent(second.eventId))!.rsvp, 'CANCELLED', 'its own page says cancelled')
  })

  // ── A.3 Add more dates ───────────────────────────────────────────────────
  test('A.3: "Add more dates" adds picked dates from the first date\'s rows; an unticked date between them is skipped; the series page shows them at once', async () => {
    const s = await published(3)
    const v = await scheduleOf(s)
    assert.equal(v.upcoming, 3)
    assert.equal(v.offer[0].slotDate, '2027-03-04', 'the next day the rule makes')
    const r = await add(s, [pick(v, 1, 0)[0], pick(v, 1, 2)[0]])
    assert.ok(r.ok && r.data.dates.length === 2 && r.data.skipped === 1, JSON.stringify(r))
    const newDate = await db!.daaliEvent.findUniqueOrThrow({ where: { id: r.ok ? r.data.dates[0].eventId : '' }, include: { sections: true } })
    assert.equal(newDate.status, 'PUBLISHED')
    assert.equal(newDate.title, 'Paint & Sip Night')
    assert.equal(newDate.sections.length, 1, 'copied from the first date')
    assert.deepEqual((await liveSkips(s.seriesId)).map((x) => x.slotDate.toISOString().slice(0, 10)), ['2027-03-05'])
    const page = await pageLoad!.loadSeriesPage(s.seriesId, null, new Date())
    assert.equal(page!.data.rows.length, 5)
    const after = await scheduleOf(s)
    assert.ok(after.rows.some((x) => x.kind === 'SKIPPED' && x.slotDate === '2027-03-05'), 'shown as Skipped')
  })

  test('D20 / D16: over the room left it is refused whole, says how many can be added, writes nothing; the revised pick succeeds; cancelled and ended dates are not counted', async () => {
    const s = await published(58)
    const v = await scheduleOf(s)
    assert.equal(v.room, 2)
    const m = await refusedAndUnchanged('VALIDATION_FAILED', () => add(s, pick(v, 3, 0).concat([]).slice(0, 3)), 'three with room for two')
    assert.equal(m, 'You can add 2 more dates. You picked 3. Uncheck 1 and try again.')
    const ok2 = await add(s, pick(v, 2))
    assert.ok(ok2.ok, JSON.stringify(ok2))
    assert.equal((await scheduleOf(s)).room, 0)
    // D16: a cancelled date and an ended date free their places.
    const c = await ev!.cancelEvent({ eventId: s.dates[5].eventId }, ctxOf(human(s.owner)))
    assert.ok(c.ok)
    await db!.$executeRawUnsafe(`UPDATE daali_events SET "startsAt" = now() - interval '3 hours', "endsAt" = now() - interval '2 hours' WHERE id = $1`, s.dates[6].eventId)
    assert.equal((await scheduleOf(s)).room, 2, 'cancelled and ended dates are not upcoming')
  })

  test('D17: two "Add more dates" at once with room for one request: exactly one succeeds, the series ends at 60 upcoming', async () => {
    const s = await published(55)
    const v = await scheduleOf(s)
    const [a, b] = await Promise.all([add(s, pick(v, 5, 0)), add(s, pick(v, 5, 5))])
    assert.equal([a, b].filter((x) => x.ok).length, 1, JSON.stringify([a, b].map((x) => x.ok ? 'ok' : x.message)))
    const loser = [a, b].find((x) => !x.ok)!
    assert.ok(!loser.ok && loser.message === 'You can add 0 more dates. You picked 5. Uncheck 5 and try again.', JSON.stringify(loser))
    assert.equal((await scheduleOf(s)).upcoming, 60)
    assert.equal((await liveSkips(s.seriesId)).length, 0, 'none of the loser\'s skips written')
  })

  test('D18: "Add more dates" respects a moved date: its old slot is never offered, and a day it now holds can\'t be added', async () => {
    const s = await published(3)
    const third = s.dates[2]
    const to = new Date('2027-03-04T19:00:00-05:00')
    const mv = await ev!.updateEvent({ eventId: third.eventId, patch: { startsAt: to, endsAt: new Date(to.getTime() + 2 * 3600_000) } }, ctxOf(human(s.owner)))
    assert.ok(mv.ok, JSON.stringify(mv))
    const v = await scheduleOf(s)
    assert.ok(!v.offer.some((o) => o.slotDate === '2027-03-03'), 'the moved date\'s slot is kept by it')
    const mar4 = v.offer.find((o) => o.slotDate === '2027-03-04')!
    assert.equal(mar4.blocked, 'Thu, Mar 4 already has a date of this event.', 'shown, with the reason beside it')
    const m = await refusedAndUnchanged('VALIDATION_FAILED', () => add(s, [{ ruleId: mar4.ruleId, slotDate: mar4.slotDate }]), 'onto the moved date\'s day')
    assert.equal(m, 'Thu, Mar 4 already has a date of this event.')
  })

  // ── Skips and Restore ────────────────────────────────────────────────────
  test('X1 / X5 / X9: a skipped date is never offered or added again; only Restore brings it back, keeping the skip row with who and when', async () => {
    const s = await published(3)
    const v = await scheduleOf(s)
    const r = await add(s, [pick(v, 1, 1)[0]])
    assert.ok(r.ok && r.data.skipped === 1, JSON.stringify(r))
    const skipped = (await scheduleOf(s)).rows.find((x) => x.kind === 'SKIPPED')!
    assert.ok(skipped && skipped.kind === 'SKIPPED' && skipped.slotDate === '2027-03-04')
    assert.ok(!(await scheduleOf(s)).offer.some((o) => o.slotDate === '2027-03-04'), 'not offered')
    const m = await refusedAndUnchanged('VALIDATION_FAILED', () => add(s, [{ ruleId: skipped.ruleId, slotDate: skipped.slotDate }]), 'adding the skipped date')
    assert.equal(m, 'Thu, Mar 4 was skipped. Restore it instead.')
    const row = await db!.daaliEvent.findFirstOrThrow({ where: { seriesId: s.seriesId } })
    await assert.rejects(() => db!.daaliEvent.create({ data: {
      organizerUserId: s.owner, title: 'x', startsAt: new Date('2027-03-04T19:00:00-05:00'), timezone: row.timezone, status: 'PUBLISHED', slug: 'x-' + randomUUID().slice(0, 8), publishedAt: new Date(),
      seriesId: s.seriesId, seriesRuleId: skipped.ruleId, slotDate: new Date('2027-03-04T00:00:00Z'), slotStartTime: '19:00',
    } }), 'the database refuses creating a skipped slot')
    const rs = await restoreCmd!.restoreSeriesDate({ seriesId: s.seriesId, ruleId: skipped.ruleId, slotDate: skipped.slotDate }, ctxOf(human(s.owner)))
    assert.ok(rs.ok, JSON.stringify(rs))
    const x = await db!.daaliEventSeriesSlotException.findFirstOrThrow({ where: { seriesId: s.seriesId, kind: 'SKIP' } })
    assert.ok(x.withdrawnAt && x.withdrawnByKind === 'HUMAN' && x.withdrawnByUserId === s.owner, 'the row is kept, withdrawn by and at')
    assert.equal(await db!.daaliEvent.count({ where: { seriesId: s.seriesId, slotDate: new Date('2027-03-04T00:00:00Z') } }), 1, 'the date exists again')
  })

  test('X6: an exclusion and an add of the same date at once never leave it both skipped and created', async () => {
    for (let i = 0; i < 4; i++) {
      const s = await published(3)
      const v = await scheduleOf(s)
      const [a, b] = await Promise.all([
        add(s, [pick(v, 1, 1)[0]]),   // skips Mar 4 (unticked before Mar 5)
        add(s, [pick(v, 1, 0)[0]]),   // adds Mar 4
      ])
      const skipped = (await liveSkips(s.seriesId)).some((x) => x.slotDate.toISOString().startsWith('2027-03-04'))
      const created = (await db!.daaliEvent.count({ where: { seriesId: s.seriesId, slotDate: new Date('2027-03-04T00:00:00Z') } })) === 1
      assert.ok(!(skipped && created), `round ${i}: never both`)
      assert.ok(skipped || created, `round ${i}: one of them happened`)
      assert.ok(a.ok || b.ok, `round ${i}`)
    }
  })

  test('X10 / AC2: Restore passes every check "Add more dates" passes, with the same refusal, writing nothing', async () => {
    const s = await published(3)
    const v = await scheduleOf(s)
    const skipAt = pick(v, 1, 1)[0] // Mar 5 skipped when Mar 6 is added
    assert.ok((await add(s, [pick(v, 1, 0)[0], pick(v, 1, 2)[0]])).ok) // adds Mar 4 and Mar 6, skips Mar 5
    const restore = (actor: ActorContext) => restoreCmd!.restoreSeriesDate({ seriesId: s.seriesId, ...skipAt }, ctxOf(actor))
    // Authorization: AI, a stranger and the signed-out refused by both.
    for (const [actor, code] of [[agentFor(s.owner), 'FORBIDDEN'], [human(randomUUID()), 'NOT_FOUND'], [SIGNED_OUT, 'UNAUTHENTICATED']] as const) {
      await refusedAndUnchanged(code, () => restore(actor), `restore by ${JSON.stringify(actor)}`)
      await refusedAndUnchanged(code, () => addCmd!.addSeriesDates({ seriesId: s.seriesId, dates: [pick(v, 1, 3)[0]] }, ctxOf(actor)), `add by ${JSON.stringify(actor)}`)
    }
    // Overlap and one a day: another date moved onto Mar 5.
    const third = s.dates[2]
    const onMar5 = new Date('2027-03-05T19:00:00-05:00')
    assert.ok((await ev!.updateEvent({ eventId: third.eventId, patch: { startsAt: onMar5, endsAt: new Date(onMar5.getTime() + 2 * 3600_000) } }, ctxOf(human(s.owner)))).ok)
    const a = await refusedAndUnchanged('VALIDATION_FAILED', () => restore(human(s.owner)), 'restore onto a taken day')
    assert.equal(a, 'Fri, Mar 5 already has a date of this event.')
    // Back where it was; the upcoming limit: both refuse with the same words.
    const back = new Date('2027-03-03T19:00:00-05:00')
    assert.ok((await ev!.updateEvent({ eventId: third.eventId, patch: { startsAt: back, endsAt: new Date(back.getTime() + 2 * 3600_000) } }, ctxOf(human(s.owner)))).ok)
    const room = (await scheduleOf(s)).room
    const fill = await add(s, pick(await scheduleOf(s), room, 0))
    assert.ok(fill.ok, JSON.stringify(fill))
    const r1 = await refusedAndUnchanged('VALIDATION_FAILED', () => restore(human(s.owner)), 'restore with no room')
    const next = (await scheduleOf(s)).offer[0]
    const r2 = next ? await refusedAndUnchanged('VALIDATION_FAILED', () => add(s, [{ ruleId: next.ruleId, slotDate: next.slotDate }]), 'add with no room') : r1
    assert.equal(r1, 'You can add 0 more dates. You picked 1. Uncheck 1 and try again.')
    assert.equal(r2, r1, 'the same refusal')
  })

  test('X10: past the horizon or already a date: refused by Restore and by "Add more dates", nothing written', async () => {
    const s = await published(3)
    const v = await scheduleOf(s)
    assert.ok((await add(s, [pick(v, 1, 1)[0]])).ok) // skips Mar 4
    const beyond = { ruleId: v.offer[0].ruleId, slotDate: '2028-06-01' }
    const a = await refusedAndUnchanged('VALIDATION_FAILED', () => add(s, [beyond]), 'add beyond the horizon')
    assert.equal(a, 'Thu, Jun 1 can’t be added any more.')
    const r = await refusedAndUnchanged('VALIDATION_FAILED', () => restoreCmd!.restoreSeriesDate({ seriesId: s.seriesId, ...beyond }, ctxOf(human(s.owner))), 'restore of a slot with no skip')
    assert.equal(r, 'Only a skipped date can be restored.')
  })

  test('X11 / AC3: a Restore that fails while writing leaves the skip in force, no date, no rows, no execution record; then it succeeds', async () => {
    const s = await published(3)
    const v = await scheduleOf(s)
    const skipAt = pick(v, 1, 0)[0]
    assert.ok((await add(s, [pick(v, 1, 1)[0]])).ok) // skips Mar 4
    const at = new Date(`${skipAt.slotDate}T00:00:00Z`)
    for (const [table, when] of [['daali_events', `NEW."slotDate" = DATE '${skipAt.slotDate}'`], ['daali_event_sections', 'true'], ['daali_event_drafts', `NEW."ownerUserId" = '${s.owner}'`]] as const) {
      const execs = await db!.daaliCommandExecution.count({ where: { commandName: 'events.restoreSeriesDate' } }).catch(() => -1)
      await withFault(table, when, async () => {
        await assert.rejects(() => restoreCmd!.restoreSeriesDate({ seriesId: s.seriesId, ...skipAt }, ctxOf(human(s.owner))), /injected fault/)
      })
      const x = await db!.daaliEventSeriesSlotException.findFirstOrThrow({ where: { seriesId: s.seriesId, kind: 'SKIP', slotDate: at } })
      assert.equal(x.withdrawnAt, null, `${table}: the skip is still in force`)
      assert.equal(await db!.daaliEvent.count({ where: { seriesId: s.seriesId, slotDate: at } }), 0, `${table}: no date`)
      if (execs >= 0) assert.equal(await db!.daaliCommandExecution.count({ where: { commandName: 'events.restoreSeriesDate' } }), execs, `${table}: no execution record`)
    }
    const ok = await restoreCmd!.restoreSeriesDate({ seriesId: s.seriesId, ...skipAt }, ctxOf(human(s.owner)))
    assert.ok(ok.ok, JSON.stringify(ok))
  })

  test('X12 / AC4: Restore pointed at a cancelled date is refused; the date stays cancelled and unchanged', async () => {
    const s = await published(3)
    const second = await db!.daaliEvent.findUniqueOrThrow({ where: { id: s.dates[1].eventId } })
    assert.ok((await ev!.cancelEvent({ eventId: second.id }, ctxOf(human(s.owner)))).ok)
    const before = await db!.daaliEvent.findUniqueOrThrow({ where: { id: second.id } })
    const m = await refusedAndUnchanged('VALIDATION_FAILED', () => restoreCmd!.restoreSeriesDate({ seriesId: s.seriesId, ruleId: second.seriesRuleId!, slotDate: second.slotDate!.toISOString().slice(0, 10) }, ctxOf(human(s.owner))), 'restore a cancelled date')
    assert.equal(m, 'Only a skipped date can be restored.')
    assert.deepEqual(await db!.daaliEvent.findUniqueOrThrow({ where: { id: second.id } }), before, 'byte for byte')
  })

  // ── B. Upload new flyer after publishing ────────────────────────────────
  test('B: after publishing, a new flyer changes the picture only, on every date; no details change; AI, strangers and drafts refused', async () => {
    const s = await published(3)
    const details = async () => (await db!.daaliEvent.findMany({ where: { seriesId: s.seriesId }, orderBy: { slotDate: 'asc' }, select: { title: true, description: true, venueName: true, startsAt: true, additionalInfo: true } }))
    const before = await details()
    const flyerId = randomUUID().replace(/-/g, '')
    const flyer = { flyerId, storagePath: `flyers/${flyerId}.png`, publicPath: `/f/${flyerId}`, width: 800, height: 1000 }
    await refusedAndUnchanged('FORBIDDEN', () => flyerCmd!.replaceLiveFlyer({ eventId: s.dates[1].eventId, flyer }, ctxOf(agentFor(s.owner))), 'AI')
    await refusedAndUnchanged('NOT_FOUND', () => flyerCmd!.replaceLiveFlyer({ eventId: s.dates[1].eventId, flyer }, ctxOf(human(randomUUID()))), 'a stranger')
    const r = await flyerCmd!.replaceLiveFlyer({ eventId: s.dates[1].eventId, flyer }, ctxOf(human(s.owner)))
    assert.ok(r.ok && r.data.dates === 3, JSON.stringify(r))
    const rows = await db!.daaliEvent.findMany({ where: { seriesId: s.seriesId }, select: { coverImageUrl: true, coverFlyerId: true } })
    assert.ok(rows.every((x) => x.coverImageUrl === `/f/${flyerId}`), 'every date shows the new picture')
    assert.equal(rows.filter((x) => x.coverFlyerId === flyerId).length, 1, 'one date holds its address')
    assert.deepEqual(await details(), before, 'no detail read into the live page')
    for (const d of s.dates) assert.equal((await publicEvent!.loadPublicEvent(d.eventId))!.view.cover?.url, `/f/${flyerId}`)
    // A draft keeps the existing upload.
    const owner = randomUUID(); owners.push(owner)
    const made = await ev!.createEvent({ title: 'Draft', startsAt: new Date('2027-05-01T23:00:00Z'), timezone: 'America/New_York' }, ctxOf(human(owner)))
    assert.ok(made.ok)
    await refusedAndUnchanged('CONFLICT', () => flyerCmd!.replaceLiveFlyer({ eventId: made.ok ? made.data.eventId : '', flyer }, ctxOf(human(owner))), 'a draft event')
  })

  // ── C. Additional Info kept with no text ────────────────────────────────
  test('C: Additional Info chosen with no text is kept, on a draft\'s details and on a published event', async () => {
    const d = draftDetails!.withAdditionalOn({ sections: [] }, true)
    assert.equal(draftDetails!.validateDraftDetails(draftDetails!.DRAFT_DETAILS_VERSION, d).ok, true)
    assert.equal(draftDetails!.additionalFlagOn(d), true)
    const s = await published(2)
    const on = await ev!.updateEvent({ eventId: s.dates[1].eventId, patch: { additionalOn: true } }, ctxOf(human(s.owner)))
    assert.ok(on.ok, JSON.stringify(on))
    const own = await db!.daaliEventDraft.findFirstOrThrow({ where: { eventId: s.dates[1].eventId }, select: { details: true } })
    assert.equal(draftDetails!.additionalFlagOn(own.details), true)
    const off = await ev!.updateEvent({ eventId: s.dates[1].eventId, patch: { additionalOn: false } }, ctxOf(human(s.owner)))
    assert.ok(off.ok)
    assert.equal(draftDetails!.additionalFlagOn((await db!.daaliEventDraft.findFirstOrThrow({ where: { eventId: s.dates[1].eventId }, select: { details: true } })).details), false)
  })
})
