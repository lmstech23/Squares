import { test, describe, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import type { ActorContext, CommandCtx } from '../lib/commands/types.ts'

// G6 (SCHEDULING-SCOPE.md §3, §5.4): publishing a schedule in bulk, against a
// real database. D6/D7 (command halves), D10-D15, X8, and the failure-injection
// test D12 at three points of the bulk path.
//
// The disposable test database only (scripts/test-alias-only.mjs refuses any
// other). No email is sent: no provider key in the process. No paid call.

const url = process.env.TEST_DATABASE_URL

// One client for the whole process, counting the statements it sends (D14).
// lib/prisma.ts reuses globalThis.prisma when it is set, so the commands under
// test use this same client.
let statements = 0
const db = url ? new PrismaClient({ datasources: { db: { url } }, log: [{ emit: 'event', level: 'query' }] }) : null
if (db) {
  db.$on('query' as never, () => { statements++ })
  ;(globalThis as unknown as { prisma: PrismaClient }).prisma = db
  process.env.ACCESS_TOKEN_SECRET ??= 'g6-access-' + '0'.repeat(32)
  process.env.APP_URL ??= 'http://localhost:3010'
  delete process.env.RESEND_API_KEY
}

const ev = url ? await import('../commands/events/index.ts') : null
const repeatCmd = url ? await import('../commands/events/setRepeat.ts') : null
const seriesCmd = url ? await import('../commands/events/publishSeries.ts') : null
const regs = url ? await import('../commands/registrations/index.ts') : null
const seriesDb = url ? await import('./eventSeries.ts') : null

const TABLES = [
  'daali_events', 'daali_event_series', 'daali_event_series_rules', 'daali_event_series_slot_exceptions',
  'daali_event_vip_packages', 'daali_event_ticket_types', 'daali_event_sections', 'daali_vanity_paths', 'daali_event_drafts',
  'daali_ticket_settings', 'daali_page_looks', 'daali_command_executions', 'daali_registrations',
]
async function snapshot(): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const t of TABLES) {
    const [r] = await db!.$queryRawUnsafe<{ h: string }[]>(`SELECT md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM ${t} x`)
    out[t] = r.h
  }
  return out
}

const human = (userId: string): ActorContext => ({ kind: 'HUMAN', userId })
const ctxOf = (actor: ActorContext, now?: Date): CommandCtx => ({ actor, idempotencyKey: randomUUID(), ...(now ? { now } : {}) })
const path = () => 'Sched' + randomUUID().replace(/-/g, '').slice(0, 12)
const owners: string[] = []
type Made = { owner: string; eventId: string; draftId: string }

/** An unpublished event, Fri May 7, 2027, 11 PM to 6 AM, Los Angeles, with its converted draft. */
async function unpublished(o: { startsAt?: Date; endsAt?: Date | null; timezone?: string; withExtras?: boolean } = {}): Promise<Made> {
  const owner = randomUUID()
  owners.push(owner)
  const made = await ev!.createEvent({
    title: 'Utopia Fridays',
    startsAt: o.startsAt ?? new Date('2027-05-08T06:00:00Z'),
    endsAt: o.endsAt === undefined ? new Date('2027-05-08T13:00:00Z') : o.endsAt,
    timezone: o.timezone ?? 'America/Los_Angeles',
    venueName: 'The Venue', venueAddress: '1 Main St, Los Angeles, CA 90001', capacity: 40,
  }, ctxOf(human(owner)))
  assert.ok(made.ok, JSON.stringify(made))
  const draft = await db!.daaliEventDraft.create({
    data: { source: 'MANUAL', ownerUserId: owner, claimedAt: new Date(), eventId: made.data.eventId, convertedAt: new Date(), title: 'Utopia Fridays' },
    select: { id: true },
  })
  if (o.withExtras) {
    const eventId = made.data.eventId
    await db!.daaliEventSection.createMany({ data: [0, 1, 2, 3].map((i) => ({ eventId, name: `Booth ${i}`, guestCount: 6, priceCents: 30000, quantity: 4, sortOrder: i })) })
    await db!.daaliEventVipPackage.createMany({ data: [0, 1, 2].map((i) => ({ eventId, name: `Bottle ${i}`, description: 'One bottle', priceCents: 25000, quantity: 3, sortOrder: i })) })
    await db!.daaliEventTicketType.createMany({ data: [0, 1, 2, 3].map((i) => ({ eventId, name: `Ticket ${i}`, priceCents: 2000 + i, quantity: 100, sortOrder: i, earlyBird: false })) })
    await db!.daaliTicketSetting.create({ data: { draftId: draft.id, ticketsOn: true, ticketsFree: false, guestChangesAllowed: true } })
    await db!.daaliPageLookChoice.create({ data: { draftId: draft.id, look: 'DARK' } })
  }
  return { owner, eventId: made.data.eventId, draftId: draft.id }
}
const weekly = (extra: Record<string, unknown> = {}) => ({
  frequency: 'WEEKLY', firstDate: '2027-05-07', startTime: '23:00', endTime: '06:00', ending: 'AFTER_COUNT', count: 6, skipped: [], ...extra,
})
async function choose(m: Made, repeat: unknown) {
  const r = await repeatCmd!.setRepeat({ draftId: m.draftId, repeat }, ctxOf(human(m.owner)))
  assert.ok(r.ok, JSON.stringify(r))
}
const publish = (m: Made, now?: Date) => seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner), now))

/** A test-only trigger on the disposable database that raises inside one statement of the bulk path. */
async function withFault(table: string, when: string, run: () => Promise<void>) {
  await db!.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION g6_test_fault() RETURNS trigger AS $$
    BEGIN IF ${when} THEN RAISE EXCEPTION 'g6 test: injected fault'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql`)
  await db!.$executeRawUnsafe(`CREATE TRIGGER g6_test_fault BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION g6_test_fault()`)
  try { await run() } finally {
    await db!.$executeRawUnsafe(`DROP TRIGGER IF EXISTS g6_test_fault ON ${table}`)
    await db!.$executeRawUnsafe(`DROP FUNCTION IF EXISTS g6_test_fault()`)
  }
}

describe('scheduling G6: publishing in bulk (integration)', { skip: !url && 'TEST_DATABASE_URL not set' }, () => {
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

  test('D10: a draft holding R1\'s flat repeat, written as an old draft would be, publishes as a series of rule and slots', async () => {
    const m = await unpublished()
    await db!.daaliEventDraft.update({ where: { id: m.draftId }, data: { details: { sections: [], repeat: weekly({ count: 3 }) } } })
    const r = await publish(m)
    assert.ok(r.ok, JSON.stringify(r))
    const rules = await db!.daaliEventSeriesRule.findMany({ where: { seriesId: r.data.seriesId } })
    assert.deepEqual(rules.map((x) => [x.kind, x.weekdays, x.anchorDate.toISOString().slice(0, 10), x.startTime, x.endTime]), [['WEEKLY', [5], '2027-05-07', '23:00', '06:00']])
    const dates = await db!.daaliEvent.findMany({ where: { seriesId: r.data.seriesId }, orderBy: { slotDate: 'asc' }, select: { seriesRuleId: true, slotDate: true, slotStartTime: true } })
    assert.deepEqual(dates.map((d) => [d.seriesRuleId, d.slotDate!.toISOString().slice(0, 10), d.slotStartTime]),
      [[rules[0].id, '2027-05-07', '23:00'], [rules[0].id, '2027-05-14', '23:00'], [rules[0].id, '2027-05-21', '23:00']])
  })

  test('D11: a draft whose repeat cannot be read is refused at publish with a message, never published as a single event; nothing is written', async () => {
    const m = await unpublished()
    await db!.daaliEventDraft.update({ where: { id: m.draftId }, data: { details: { sections: [], repeat: { frequency: 'YEARLY', firstDate: '2027-05-07' } } } })
    assert.equal(await seriesDb!.eventRepeats(m.eventId), true, 'the publish route sends it to publishSeries, not publishEvent')
    const before = await snapshot()
    const r = await publish(m)
    assert.ok(!r.ok && r.code === 'VALIDATION_FAILED' && /can’t be read/.test(r.message), JSON.stringify(r))
    assert.deepEqual(await snapshot(), before)
    assert.equal((await db!.daaliEvent.findUniqueOrThrow({ where: { id: m.eventId } })).status, 'DRAFT')
  })

  test('D12: failure injected at three points of the bulk path - the k-th date, the ticket types, the last insert - each rolls back completely; then it publishes cleanly', async () => {
    const m = await unpublished({ withExtras: true })
    await choose(m, weekly({ count: 6 }))
    const points: [string, string, string][] = [
      ['(a) the 4th date, inside the multi-row insert', 'daali_events', `NEW."slotDate" = DATE '2027-05-28'`],
      ['(b) the ticket types, after every date, section and package exists', 'daali_event_ticket_types', 'true'],
      ['(c) the last insert, the page looks', 'daali_page_looks', 'true'],
    ]
    for (const [label, table, when] of points) {
      const before = await snapshot()
      await withFault(table, when, async () => {
        await assert.rejects(publish(m), /injected fault/, label)
      })
      assert.deepEqual(await snapshot(), before, `${label}: nothing at all was written`)
      const e = await db!.daaliEvent.findUniqueOrThrow({ where: { id: m.eventId } })
      assert.deepEqual([e.status, e.seriesId, e.slotDate], ['DRAFT', null, null], label)
    }
    const ok = await publish(m)
    assert.ok(ok.ok && ok.data.dates.length === 6, JSON.stringify(ok))
  })

  test('D13: after a bulk publish each date has its own link, its own section, package and ticket rows, its own draft, and the owner on every row', async () => {
    const m = await unpublished({ withExtras: true })
    await choose(m, weekly({ count: 4 }))
    const r = await publish(m)
    assert.ok(r.ok, JSON.stringify(r))
    const ids = r.data.dates.map((d) => d.eventId)
    const evs = await db!.daaliEvent.findMany({ where: { id: { in: ids } }, include: { sections: true, vipPackages: true, ticketTypes: true, draft: true } })
    assert.equal(new Set(evs.map((e) => e.slug)).size, 4, 'four links')
    assert.ok(evs.every((e) => e.organizerUserId === m.owner && e.draft?.ownerUserId === m.owner), 'the owner on every date and draft')
    assert.ok(evs.every((e) => e.sections.length === 4 && e.vipPackages.length === 3 && e.ticketTypes.length === 4))
    assert.equal(new Set(evs.flatMap((e) => e.ticketTypes.map((t) => t.id))).size, 16, 'every ticket row is its own')
    const settings = await db!.daaliTicketSetting.findMany({ where: { draftId: { in: evs.map((e) => e.draft!.id) } } })
    const looks = await db!.daaliPageLookChoice.findMany({ where: { draftId: { in: evs.map((e) => e.draft!.id) } } })
    assert.equal(settings.length, 4); assert.equal(looks.length, 4)
    const [, second, third] = ids
    const t2 = await db!.daaliEventTicketType.findFirstOrThrow({ where: { eventId: second, sortOrder: 0 } })
    const t3 = await db!.daaliEventTicketType.findFirstOrThrow({ where: { eventId: third, sortOrder: 0 } })
    await db!.daaliEventTicketType.update({ where: { id: t2.id }, data: { priceCents: 9999 } })
    assert.equal((await db!.daaliEventTicketType.findUniqueOrThrow({ where: { id: t3.id } })).priceCents, t3.priceCents, "changing date 2's ticket leaves date 3's")
  })

  test('D14: the number of statements a publish sends is the same for 2, 12 and 60 dates', async () => {
    const counts: Record<number, number> = {}
    for (const n of [2, 12, 60]) {
      const m = await unpublished({ withExtras: true })
      await choose(m, weekly({ frequency: 'DAILY', count: n }))
      statements = 0
      const r = await publish(m)
      counts[n] = statements
      assert.ok(r.ok && r.data.dates.length === n, JSON.stringify(r))
    }
    assert.equal(counts[12], counts[2], JSON.stringify(counts))
    assert.equal(counts[60], counts[2], JSON.stringify(counts))
  })

  test('D15: the upcoming limit and the 12-month horizon at their initial values', async () => {
    const jan1 = new Date('2027-01-01T12:00:00Z') // the horizon's last day is then Dec 31, 2027
    // 61 upcoming refused; 60 publishes (also in series-r1's THE UPCOMING LIMIT tests).
    const m61 = await unpublished()
    await choose(m61, weekly({ frequency: 'DAILY', count: 61 }))
    const r61 = await publish(m61, jan1)
    assert.ok(!r61.ok && /up to 60 upcoming sessions/.test(JSON.stringify(r61)), JSON.stringify(r61))
    // R1's picker cannot show the horizon, so an R1 repeat the horizon would cut is refused, never cut silently.
    const mR1 = await unpublished()
    await choose(mR1, weekly({ count: 60 }))
    const before = await snapshot()
    const rR1 = await publish(mR1, jan1)
    assert.ok(!rR1.ok && /up to 12 months ahead/.test(rR1.message), JSON.stringify(rR1))
    assert.deepEqual(await snapshot(), before)
    // The scheduling step's own shape shows the horizon note, so it publishes the dates up to it.
    const mS = await unpublished()
    await db!.daaliEventDraft.update({ where: { id: mS.draftId }, data: { details: { sections: [], schedule: {
      rules: [{ key: 'fri', kind: 'WEEKLY', weekdays: [5], anchorDate: '2027-05-07', startTime: '23:00', endTime: '06:00' }],
      ending: { kind: 'ON_DATE', until: '2028-06-30' }, skipped: [], times: [],
    } } } })
    const rS = await publish(mS, jan1)
    assert.ok(rS.ok, JSON.stringify(rS))
    assert.equal(rS.data.dates[rS.data.dates.length - 1].date, '2027-12-31')
    assert.equal(rS.data.dates.length, 35)
  })

  test('X8: unticked dates and clock-change answers become exception rows at publish, AT_PUBLISH, with the publishing owner, in the same transaction', async () => {
    const m = await unpublished({ startsAt: new Date('2027-03-07T07:30:00Z'), endsAt: null, timezone: 'America/New_York' })
    await choose(m, { frequency: 'WEEKLY', firstDate: '2027-03-07', startTime: '02:30', ending: 'AFTER_COUNT', count: 3, skipped: ['2027-03-21'], times: { '2027-03-14': { start: { time: '03:30' } } } })
    const r = await publish(m)
    assert.ok(r.ok, JSON.stringify(r))
    const series = await db!.daaliEventSeries.findUniqueOrThrow({ where: { id: r.data.seriesId } })
    const xs = await db!.daaliEventSeriesSlotException.findMany({ where: { seriesId: series.id }, orderBy: { slotDate: 'asc' } })
    assert.deepEqual(xs.map((x) => [x.kind, x.slotDate.toISOString().slice(0, 10), x.startTime, x.origin, x.actorKind, x.actorUserId, x.withdrawnAt]),
      [['CLOCK_CHOICE', '2027-03-14', '03:30', 'AT_PUBLISH', 'HUMAN', m.owner, null], ['SKIP', '2027-03-21', null, 'AT_PUBLISH', 'HUMAN', m.owner, null]])
    assert.equal(new Set(xs.map((x) => x.createdAt.getTime())).size, 1, 'one transaction: one database time for every exception')
    assert.deepEqual(r.data.dates.map((d) => d.date), ['2027-03-07', '2027-03-14', '2027-03-28'])
  })

  test('D6 (command half): updateEvent moves a series date with a confirmed RSVP; its id, link, registration and slot are unchanged', async () => {
    const m = await unpublished()
    await choose(m, weekly({ count: 3 }))
    const r = await publish(m)
    assert.ok(r.ok, JSON.stringify(r))
    const second = r.data.dates[1].eventId
    const reg = await regs!.registerForEvent({ eventId: second, name: 'Guest', email: `g-${randomUUID().slice(0, 8)}@example.com`, partySize: 1 }, ctxOf({ kind: 'HUMAN' }))
    assert.ok(reg.ok, JSON.stringify(reg))
    const before = await db!.daaliEvent.findUniqueOrThrow({ where: { id: second }, select: { id: true, slug: true, seriesId: true, seriesRuleId: true, slotDate: true, slotStartTime: true } })
    const moved = await ev!.updateEvent({ eventId: second, patch: { startsAt: new Date('2027-05-16T03:00:00Z'), endsAt: new Date('2027-05-16T08:00:00Z') } }, ctxOf(human(m.owner)))
    assert.ok(moved.ok, JSON.stringify(moved))
    const after_ = await db!.daaliEvent.findUniqueOrThrow({ where: { id: second }, select: { id: true, slug: true, seriesId: true, seriesRuleId: true, slotDate: true, slotStartTime: true, startsAt: true } })
    assert.equal(after_.startsAt.toISOString(), '2027-05-16T03:00:00.000Z')
    const { startsAt: _s, ...slotAfter } = after_
    assert.deepEqual(slotAfter, before)
    assert.equal(await db!.daaliRegistration.count({ where: { eventId: second, status: 'CONFIRMED' } }), 1)
  })

  test('D7 (command half): cancelEvent on a series date keeps its slot and writes no exception', async () => {
    const m = await unpublished()
    await choose(m, weekly({ count: 3 }))
    const r = await publish(m)
    assert.ok(r.ok, JSON.stringify(r))
    const third = r.data.dates[2].eventId
    const n0 = await db!.daaliEventSeriesSlotException.count({ where: { seriesId: r.data.seriesId } })
    const c = await ev!.cancelEvent({ eventId: third }, ctxOf(human(m.owner)))
    assert.ok(c.ok, JSON.stringify(c))
    const e = await db!.daaliEvent.findUniqueOrThrow({ where: { id: third }, select: { status: true, slotDate: true } })
    assert.deepEqual([e.status, e.slotDate!.toISOString().slice(0, 10)], ['CANCELLED', '2027-05-21'])
    assert.equal(await db!.daaliEventSeriesSlotException.count({ where: { seriesId: r.data.seriesId } }), n0)
  })
})
