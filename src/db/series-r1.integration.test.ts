import { test, describe, after, mock } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import type { ActorContext, CommandCtx, CommandResult } from '../lib/commands/types.ts'

// R1, REPEATING EVENTS, AGAINST A REAL DATABASE (§12.153-§12.155, §12.183,
// §12.187, §12.189, §12.193; R1-SCOPE.md section 6).
//
//   events.setRepeat     saves the choice into the draft's details
//   events.publishSeries creates the series and every date, all or nothing
//   the publish route    sends a repeating event to publishSeries and every
//                        other event to publishEvent, unchanged
//
// The disposable test database only (scripts/test-alias-only.mjs refuses any
// other). No email is sent: no provider key in the process.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:***@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/db/series-r1.integration.test.ts
//   npm run test:db:down

const url = process.env.TEST_DATABASE_URL
const db = url ? new PrismaClient({ datasources: { db: { url } } }) : null

if (url) {
  process.env.ACCESS_TOKEN_SECRET ??= 'r1-access-' + '0'.repeat(32)
  process.env.APP_URL ??= 'http://localhost:3010'
  delete process.env.RESEND_API_KEY
}

/** Who the publish route thinks is signed in (its one seam). */
let routeActor: ActorContext | null = null
if (url) {
  mock.module('@/lib/commands/organizerActor', {
    namedExports: { humanOrganizerActor: async () => routeActor },
  })
}

const ev = url ? await import('../commands/events/index.ts') : null
const repeatCmd = url ? await import('../commands/events/setRepeat.ts') : null
const seriesCmd = url ? await import('../commands/events/publishSeries.ts') : null
const regs = url ? await import('../commands/registrations/index.ts') : null
const route = url ? await import('../app/api/events/[id]/publish/route.ts') : null
const seriesDb = url ? await import('./eventSeries.ts') : null

const TABLES = [
  'daali_events', 'daali_event_series', 'daali_event_series_rules', 'daali_event_series_slot_exceptions', 'daali_event_vip_packages', 'daali_event_ticket_types', 'daali_event_sections',
  'daali_vanity_paths', 'daali_event_drafts', 'daali_ticket_settings', 'daali_page_looks', 'daali_event_people',
  'daali_command_executions', 'daali_registrations', 'daali_registration_logs', 'daali_notification_deliveries',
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
const agentFor = (userId: string): ActorContext => ({ kind: 'AGENT', onBehalfOfUserId: userId, planExecutionId: 'plan-' + randomUUID() })
const NO_ORGANIZER: ActorContext = { kind: 'AGENT', planExecutionId: 'plan-x' }
const GUEST: ActorContext = { kind: 'HUMAN', eventPersonId: 'person-' + randomUUID() }
const SIGNED_OUT: ActorContext = { kind: 'HUMAN' }
const ctxOf = (actor: ActorContext, key: string = randomUUID()): CommandCtx => ({ actor, idempotencyKey: key })
const path = () => 'Series' + randomUUID().replace(/-/g, '').slice(0, 12)

async function refusedAndUnchanged<T>(code: string, run: () => Promise<CommandResult<T>>, label: string) {
  const before = await snapshot()
  const r = await run()
  assert.ok(!r.ok, `${label}: expected a refusal, got success`)
  if (!r.ok) assert.equal(r.code, code, `${label}: ${r.message}`)
  assert.deepEqual(await snapshot(), before, `${label}: something was written`)
}

const owners: string[] = []
type Made = { owner: string; eventId: string; draftId: string }

/**
 * An unpublished event as the editor leaves it after a complete save: the
 * event, and its converted draft row (where its settings live). Fri May 7,
 * 2027, 11 PM to 6 AM, Los Angeles, unless told otherwise.
 */
async function unpublished(o: { startsAt?: Date; endsAt?: Date | null; timezone?: string; capacity?: number | null; title?: string } = {}): Promise<Made> {
  const owner = randomUUID()
  owners.push(owner)
  const made = await ev!.createEvent({
    title: o.title ?? 'Utopia Fridays',
    startsAt: o.startsAt ?? new Date('2027-05-08T06:00:00Z'),
    endsAt: o.endsAt === undefined ? new Date('2027-05-08T13:00:00Z') : o.endsAt,
    timezone: o.timezone ?? 'America/Los_Angeles',
    venueName: 'The Venue',
    venueAddress: '1 Main St, Los Angeles, CA 90001',
    capacity: o.capacity === undefined ? 40 : o.capacity,
  }, ctxOf(human(owner)))
  assert.ok(made.ok, JSON.stringify(made))
  const draft = await db!.daaliEventDraft.create({
    data: { source: 'MANUAL', ownerUserId: owner, claimedAt: new Date(), eventId: made.data.eventId, convertedAt: new Date(), title: o.title ?? 'Utopia Fridays' },
    select: { id: true },
  })
  return { owner, eventId: made.data.eventId, draftId: draft.id }
}

const weekly = (extra: Record<string, unknown> = {}) => ({
  frequency: 'WEEKLY', firstDate: '2027-05-07', startTime: '23:00', endTime: '06:00', ending: 'AFTER_COUNT', count: 6, skipped: [], ...extra,
})

async function choose(m: Made, repeat: unknown) {
  const r = await repeatCmd!.setRepeat({ draftId: m.draftId, repeat }, ctxOf(human(m.owner)))
  assert.ok(r.ok, JSON.stringify(r))
}

describe('R1 repeating events (integration)', { skip: !url && 'TEST_DATABASE_URL not set' }, () => {
  after(async () => {
    if (!db) return
    const events = await db.daaliEvent.findMany({ where: { organizerUserId: { in: owners } }, select: { id: true } })
    const ids = events.map((e) => e.id)
    await db.daaliVanityPath.deleteMany({ where: { daaliEventId: { in: ids } } })
    await db.daaliEventDraft.deleteMany({ where: { ownerUserId: { in: owners } } })
    await db.daaliEvent.deleteMany({ where: { id: { in: ids } } })
    // Series, their rules and their schedule exceptions are left in the
    // disposable database: exceptions are never deleted (scheduling §2.7), and
    // a series with rules cannot be deleted (RESTRICT).
    await db.$disconnect()
  })

  test('publishing a weekly series of 6: one series, 6 published dates, each its own event and link; the first holds the address; the series is stamped', async () => {
    const m = await unpublished()
    await choose(m, weekly())
    const displayPath = path()
    const r = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath }, ctxOf(human(m.owner)))
    assert.ok(r.ok, JSON.stringify(r))
    assert.deepEqual(r.data.dates.map((d) => d.date), ['2027-05-07', '2027-05-14', '2027-05-21', '2027-05-28', '2027-06-04', '2027-06-11'])
    assert.equal(r.data.dates[0].eventId, m.eventId)
    const rows = await db!.daaliEvent.findMany({ where: { seriesId: r.data.seriesId }, orderBy: { slotDate: 'asc' } })
    assert.equal(rows.length, 6)
    assert.ok(rows.every((e) => e.status === 'PUBLISHED' && e.slug && e.publishedAt))
    assert.equal(new Set(rows.map((e) => e.slug)).size, 6, 'each date has its own link')
    // 11 PM to 6 AM, Pacific daylight time, the next morning in UTC.
    assert.deepEqual(rows.map((e) => e.startsAt.toISOString()), [
      '2027-05-08T06:00:00.000Z', '2027-05-15T06:00:00.000Z', '2027-05-22T06:00:00.000Z',
      '2027-05-29T06:00:00.000Z', '2027-06-05T06:00:00.000Z', '2027-06-12T06:00:00.000Z',
    ])
    assert.equal(rows[2].endsAt!.toISOString(), '2027-05-22T13:00:00.000Z')
    // R2 (§12.250; scope 7.2): the address belongs to the series; no date holds one.
    const paths = await db!.daaliVanityPath.findMany({ where: { OR: [{ daaliEventId: { in: rows.map((e) => e.id) } }, { daaliEventSeriesId: r.data.seriesId }] } })
    assert.deepEqual(paths.map((p) => [p.daaliEventId, p.daaliEventSeriesId, p.displayPath]), [[null, r.data.seriesId, displayPath]], 'the series holds the address (§12.250)')
    const series = await db!.daaliEventSeries.findUniqueOrThrow({ where: { id: r.data.seriesId }, include: { rules: true } })
    assert.equal(series.rules[0].kind, 'WEEKLY')
    assert.equal(series.endingCount, 6)
    assert.equal(series.actorKind, 'HUMAN')
    assert.equal(series.actorUserId, m.owner)
    assert.equal(series.ownerUserId, m.owner)
  })

  test('further dates carry what "Copy a past event" carries, and nothing that belongs to a date', async () => {
    const m = await unpublished()
    await db!.daaliEvent.update({
      where: { id: m.eventId },
      data: { description: 'Two-year anniversary', additionalInfo: 'Dress code: all black', pageTheme: 'NAVY_GOLD', titleFont: 'SERIF' },
    })
    await db!.daaliEventSection.create({ data: { eventId: m.eventId, name: 'Booth', guestCount: 6, priceCents: 30000, quantity: 4, sortOrder: 0 } })
    await db!.daaliEventVipPackage.create({ data: { eventId: m.eventId, name: 'Bottle', description: 'One bottle', priceCents: 25000, quantity: 3, sortOrder: 0 } })
    await db!.daaliEventTicketType.create({
      data: { eventId: m.eventId, name: 'General', priceCents: 2000, earlyBird: true, earlyBirdPriceCents: 1500, earlyBirdEndsOn: new Date('2027-05-01'), quantity: 100, sortOrder: 0 },
    })
    await db!.daaliTicketSetting.create({ data: { draftId: m.draftId, ticketsOn: true, ticketsFree: false, guestChangesAllowed: false } })
    await db!.daaliPageLookChoice.create({ data: { draftId: m.draftId, look: 'DARK' } })
    await db!.daaliEventDraft.update({ where: { id: m.draftId }, data: { details: { sections: [], directionsOff: true } } })
    await choose(m, weekly({ count: 3 }))
    const reg = await regs!.registerForEvent({ eventId: m.eventId, name: 'Early Guest', email: `early-${randomUUID().slice(0, 8)}@example.com`, partySize: 1 }, ctxOf(SIGNED_OUT))
    assert.ok(!reg.ok, 'an unpublished event takes no RSVP')
    const r = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(r.ok, JSON.stringify(r))
    const third = r.data.dates[2].eventId
    const e = await db!.daaliEvent.findUniqueOrThrow({ where: { id: third }, include: { sections: true, vipPackages: true, ticketTypes: true, registrations: true, draft: true } })
    assert.equal(e.title, 'Utopia Fridays')
    assert.equal(e.description, 'Two-year anniversary')
    assert.equal(e.additionalInfo, 'Dress code: all black')
    assert.equal(e.venueName, 'The Venue')
    assert.equal(e.capacity, 40)
    assert.equal(e.pageTheme, 'NAVY_GOLD')
    assert.equal(e.titleFont, 'SERIF')
    assert.equal(e.coverFlyerId, null, 'the flyer address stays on the first date')
    assert.deepEqual(e.sections.map((s) => [s.name, s.guestCount, s.priceCents, s.quantity]), [['Booth', 6, 30000, 4]])
    assert.deepEqual(e.vipPackages.map((v) => [v.name, v.priceCents, v.quantity]), [['Bottle', 25000, 3]])
    assert.deepEqual(e.ticketTypes.map((t) => [t.name, t.priceCents, t.quantity, t.earlyBird, t.earlyBirdPriceCents, t.earlyBirdEndsOn]), [['General', 2000, 100, false, null, null]],
      'the early bird end date does not carry over (§2.4), so early bird is off')
    assert.equal(e.registrations.length, 0)
    assert.ok(e.draft, 'each date has its own converted draft row')
    const details = e.draft!.details as Record<string, unknown>
    assert.equal(details.directionsOff, true)
    assert.equal(details.repeat, undefined, 'a date does not carry the repeat choice')
    assert.deepEqual(await db!.daaliTicketSetting.findUnique({ where: { draftId: e.draft!.id }, select: { ticketsOn: true, ticketsFree: true, guestChangesAllowed: true } }),
      { ticketsOn: true, ticketsFree: false, guestChangesAllowed: false })
    assert.equal((await db!.daaliPageLookChoice.findUnique({ where: { draftId: e.draft!.id } }))!.look, 'DARK')
  })

  test('ALL OR NOTHING: a failure on the 4th date leaves no series, no new date, no address, and the event unpublished', async () => {
    const m = await unpublished({ startsAt: new Date('2027-08-07T06:00:00Z'), endsAt: new Date('2027-08-07T13:00:00Z') })
    await choose(m, weekly({ firstDate: '2027-08-06' }))
    const before = await snapshot()
    // A test-only trigger on the disposable database refuses the 4th date.
    await db!.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION r1_test_refuse_fourth() RETURNS trigger AS $$
      BEGIN IF NEW."slotDate" = DATE '2027-08-27' THEN RAISE EXCEPTION 'r1 test: the fourth date is refused'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql`)
    await db!.$executeRawUnsafe(`CREATE TRIGGER r1_test_refuse_fourth BEFORE INSERT ON daali_events FOR EACH ROW EXECUTE FUNCTION r1_test_refuse_fourth()`)
    try {
      await assert.rejects(seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner))), /fourth date is refused/)
    } finally {
      await db!.$executeRawUnsafe(`DROP TRIGGER IF EXISTS r1_test_refuse_fourth ON daali_events`)
      await db!.$executeRawUnsafe(`DROP FUNCTION IF EXISTS r1_test_refuse_fourth()`)
    }
    assert.deepEqual(await snapshot(), before, 'nothing at all was written')
    const e = await db!.daaliEvent.findUniqueOrThrow({ where: { id: m.eventId } })
    assert.equal(e.status, 'DRAFT')
    assert.equal(e.seriesId, null)
    assert.equal(await db!.daaliEventSeries.count({ where: { ownerUserId: m.owner } }), 0)
    // And it publishes cleanly afterwards.
    const ok = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(ok.ok && ok.data.dates.length === 6, JSON.stringify(ok))
  })

  test('duplicates: the same request again, a later request, and two at once all leave ONE series; the database refuses a date twice', async () => {
    const m = await unpublished()
    await choose(m, weekly({ count: 4 }))
    const displayPath = path()
    const key = randomUUID()
    const [a, b] = await Promise.all([
      seriesCmd!.publishSeries({ eventId: m.eventId, displayPath }, ctxOf(human(m.owner))),
      seriesCmd!.publishSeries({ eventId: m.eventId, displayPath }, ctxOf(human(m.owner))),
    ])
    const winners = [a, b].filter((r) => r.ok)
    assert.ok(winners.length >= 1, JSON.stringify([a, b]))
    for (const r of [a, b]) if (!r.ok) assert.equal(r.code, 'CONFLICT', JSON.stringify(r))
    assert.equal(await db!.daaliEventSeries.count({ where: { ownerUserId: m.owner } }), 1)
    const seriesId = (await db!.daaliEvent.findUniqueOrThrow({ where: { id: m.eventId } })).seriesId!
    assert.equal(await db!.daaliEvent.count({ where: { seriesId } }), 4)
    const again = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath }, ctxOf(human(m.owner), key))
    const replay = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath }, ctxOf(human(m.owner), key))
    assert.ok(again.ok && replay.ok)
    assert.equal(again.data.seriesId, seriesId)
    assert.deepEqual(replay.data, again.data)
    assert.equal(await db!.daaliEvent.count({ where: { seriesId } }), 4)
    const other = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(!other.ok && other.code === 'CONFLICT', 'a different address is refused, not ignored')
    await assert.rejects(
      db!.daaliEvent.findUniqueOrThrow({ where: { id: m.eventId }, select: { seriesRuleId: true, slotStartTime: true } }).then((f) =>
        db!.daaliEvent.create({ data: { organizerUserId: m.owner, title: 'Dup', startsAt: new Date('2027-05-08T06:00:00Z'), timezone: 'UTC', seriesId, seriesRuleId: f.seriesRuleId, slotDate: new Date('2027-05-07T00:00:00Z'), slotStartTime: f.slotStartTime } })),
      (e: { code?: string }) => e.code === 'P2002',
    )
  })

  test('daylight saving: an unanswered clock-change date is refused at publish with the reason; once answered it publishes at the chosen time', async () => {
    // Sun Mar 7 2027, 2:30 AM in New York; the next Sunday the clocks go forward.
    const m = await unpublished({ startsAt: new Date('2027-03-07T07:30:00Z'), endsAt: null, timezone: 'America/New_York' })
    const rule = { frequency: 'WEEKLY', firstDate: '2027-03-07', startTime: '02:30', ending: 'AFTER_COUNT', count: 3, skipped: [] }
    await choose(m, rule)
    const before = await snapshot()
    const refused = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(!refused.ok)
    assert.equal(refused.code, 'VALIDATION_FAILED')
    assert.match(refused.message, /1 date needs a time/)
    assert.deepEqual(await snapshot(), before, 'nothing written')
    await choose(m, { ...rule, times: { '2027-03-14': { start: { time: '03:30' } } } })
    const ok = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(ok.ok, JSON.stringify(ok))
    const night = await db!.daaliEvent.findUniqueOrThrow({ where: { id: ok.data.dates[1].eventId } })
    assert.equal(night.startsAt.toISOString(), '2027-03-14T07:30:00.000Z', '3:30 AM EDT, the host\'s answer')
    const answers = await db!.daaliEventSeriesSlotException.findMany({ where: { seriesId: ok.data.seriesId, kind: 'CLOCK_CHOICE' } })
    assert.deepEqual(Object.fromEntries(answers.map((a) => [a.slotDate.toISOString().slice(0, 10), { start: { time: a.startTime } }])), { '2027-03-14': { start: { time: '03:30' } } })
  })

  test('THE UPCOMING LIMIT, "after N dates": 60 publishes 60; 61 is refused by the command; 401 by the stored choice and by the database itself (decision 9)', async () => {
    const m = await unpublished()
    const r401 = await repeatCmd!.setRepeat({ draftId: m.draftId, repeat: weekly({ count: 401 }) }, ctxOf(human(m.owner)))
    assert.ok(!r401.ok && r401.code === 'VALIDATION_FAILED')
    await choose(m, weekly({ frequency: 'DAILY', count: 61 }))
    const r61 = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(!r61.ok && r61.code === 'VALIDATION_FAILED' && /up to 60 upcoming sessions/.test(JSON.stringify(r61)), JSON.stringify(r61))
    await choose(m, weekly({ frequency: 'DAILY', count: 60 }))
    const r = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(r.ok && r.data.dates.length === 60, JSON.stringify(r))
    await assert.rejects(
      db!.daaliEventSeries.create({ data: {
        ownerUserId: m.owner, firstDate: new Date('2027-05-07'), timezone: 'UTC',
        ending: 'AFTER_COUNT', endingCount: 401, actorKind: 'HUMAN', actorUserId: m.owner,
      } }),
      /daali_event_series_ending_valid/,
    )
  })

  test('THE UPCOMING LIMIT, "ends on a date": a far end date publishes exactly 60, enforced by the publish command (decision 9)', async () => {
    const m = await unpublished()
    await choose(m, weekly({ frequency: 'DAILY', ending: 'ON_DATE', count: undefined, until: '2027-12-01' }))
    const r = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(r.ok, JSON.stringify(r))
    assert.equal(r.data.dates.length, 60)
    assert.equal(r.data.dates[59].date, '2027-07-05')
    assert.equal(await db!.daaliEvent.count({ where: { seriesId: r.data.seriesId } }), 60)
    const series = await db!.daaliEventSeries.findUniqueOrThrow({ where: { id: r.data.seriesId } })
    assert.equal(series.ending, 'ON_DATE')
    assert.equal(series.endingDate!.toISOString().slice(0, 10), '2027-12-01')
  })

  test('unticked dates: N counts the dates actually created; the unticked date is not created and is remembered', async () => {
    const m = await unpublished()
    await choose(m, weekly({ count: 4, skipped: ['2027-05-21'] }))
    const r = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(r.ok, JSON.stringify(r))
    assert.deepEqual(r.data.dates.map((d) => d.date), ['2027-05-07', '2027-05-14', '2027-05-28', '2027-06-04'])
    const skips = await db!.daaliEventSeriesSlotException.findMany({ where: { seriesId: r.data.seriesId, kind: 'SKIP' }, orderBy: { slotDate: 'asc' } })
    assert.deepEqual(skips.map((d) => d.slotDate.toISOString().slice(0, 10)), ['2027-05-21'])
  })

  test('capacity is per date: filling one date leaves the next open, and an RSVP lands only on its own date', async () => {
    const m = await unpublished({ capacity: 1 })
    await choose(m, weekly({ count: 3 }))
    const r = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(r.ok)
    const [, second, third] = r.data.dates
    const g1 = await regs!.registerForEvent({ eventId: second.eventId, name: 'Guest A', email: `a-${randomUUID().slice(0, 8)}@example.com`, partySize: 1 }, ctxOf(SIGNED_OUT))
    assert.ok(g1.ok, JSON.stringify(g1))
    const full = await regs!.registerForEvent({ eventId: second.eventId, name: 'Guest B', email: `b-${randomUUID().slice(0, 8)}@example.com`, partySize: 1 }, ctxOf(SIGNED_OUT))
    assert.ok(!full.ok, 'date 2 is full')
    const g3 = await regs!.registerForEvent({ eventId: third.eventId, name: 'Guest B', email: `b-${randomUUID().slice(0, 8)}@example.com`, partySize: 1 }, ctxOf(SIGNED_OUT))
    assert.ok(g3.ok, 'date 3 is still open')
    assert.equal(await db!.daaliRegistration.count({ where: { eventId: second.eventId, status: 'CONFIRMED' } }), 1)
    assert.equal(await db!.daaliRegistration.count({ where: { eventId: third.eventId, status: 'CONFIRMED' } }), 1)
    assert.equal(await db!.daaliRegistration.count({ where: { eventId: m.eventId } }), 0)
  })

  test('each date\'s own link: /e/<slug> finds that date; the first date\'s address finds the first; other dates have no address yet', async () => {
    const m = await unpublished()
    await choose(m, weekly({ count: 3 }))
    const displayPath = path()
    const r = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath }, ctxOf(human(m.owner)))
    assert.ok(r.ok)
    const third = await db!.daaliEvent.findUniqueOrThrow({ where: { slug: r.data.dates[2].slug } })
    assert.equal(third.id, r.data.dates[2].eventId)
    assert.equal(third.slotDate!.toISOString().slice(0, 10), '2027-05-21')
    // R2 (§12.250; scope 7.2): the address finds the series; every date, the
    // first included, is found by its own /e/ link and holds no address.
    const addr = await db!.daaliVanityPath.findFirstOrThrow({ where: { displayPath, status: 'ACTIVE' } })
    assert.equal(addr.daaliEventSeriesId, r.data.seriesId)
    assert.equal(addr.daaliEventId, null)
    assert.equal((await db!.daaliEvent.findUniqueOrThrow({ where: { slug: r.data.dates[0].slug } })).id, m.eventId)
    assert.equal(await db!.daaliVanityPath.count({ where: { daaliEventId: { in: [third.id, m.eventId] } } }), 0)
    assert.equal(await seriesDb!.otherSeriesDates(m.eventId), 2)
  })

  test('AUTHORIZATION, events.publishSeries: AI refused (for the owner, with no organizer, as a guest), a stranger and the signed-out refused, nothing written; the owner succeeds', async () => {
    const m = await unpublished()
    await choose(m, weekly({ count: 2 }))
    const input = { eventId: m.eventId, displayPath: path() }
    await refusedAndUnchanged('FORBIDDEN', () => seriesCmd!.publishSeries(input, ctxOf(agentFor(m.owner))), 'AI for the owner')
    await refusedAndUnchanged('FORBIDDEN', () => seriesCmd!.publishSeries(input, ctxOf(NO_ORGANIZER)), 'AI, no organizer')
    await refusedAndUnchanged('FORBIDDEN', () => seriesCmd!.publishSeries(input, ctxOf({ kind: 'AGENT', onBehalfOfUserId: m.owner, eventPersonId: 'p' } as ActorContext)), 'AI as a guest identity')
    await refusedAndUnchanged('FORBIDDEN', () => seriesCmd!.publishSeries(input, ctxOf(human(randomUUID()))), 'a stranger')
    await refusedAndUnchanged('UNAUTHENTICATED', () => seriesCmd!.publishSeries(input, ctxOf(SIGNED_OUT)), 'signed out')
    await refusedAndUnchanged('UNAUTHENTICATED', () => seriesCmd!.publishSeries(input, ctxOf(GUEST)), 'a guest')
    const ok = await seriesCmd!.publishSeries(input, ctxOf(human(m.owner)))
    assert.ok(ok.ok, JSON.stringify(ok))
  })

  test('AUTHORIZATION, events.setRepeat: AI refused, a stranger told the draft is gone, nothing written; the owner and the draft\'s own browser token succeed; refused once published', async () => {
    const m = await unpublished()
    const input = { draftId: m.draftId, repeat: weekly() }
    await refusedAndUnchanged('FORBIDDEN', () => repeatCmd!.setRepeat(input, ctxOf(agentFor(m.owner))), 'AI for the owner')
    await refusedAndUnchanged('FORBIDDEN', () => repeatCmd!.setRepeat(input, ctxOf(NO_ORGANIZER)), 'AI, no organizer')
    await refusedAndUnchanged('NOT_FOUND', () => repeatCmd!.setRepeat(input, ctxOf(human(randomUUID()))), 'a stranger')
    await refusedAndUnchanged('NOT_FOUND', () => repeatCmd!.setRepeat(input, ctxOf(SIGNED_OUT)), 'signed out, no token')
    const ok = await repeatCmd!.setRepeat(input, ctxOf(human(m.owner)))
    assert.ok(ok.ok, JSON.stringify(ok))
    // An anonymous draft, reached by its own token's hash.
    const tokenHash = 'r1hash' + randomUUID().replace(/-/g, '')
    const anon = await db!.daaliEventDraft.create({ data: { source: 'FLYER', anonTokenHash: tokenHash, expiresAt: new Date(Date.now() + 3_600_000) }, select: { id: true } })
    owners.push('anon')
    const viaToken = await repeatCmd!.setRepeat({ draftId: anon.id, anonTokenHash: tokenHash, repeat: weekly() }, ctxOf(SIGNED_OUT))
    assert.ok(viaToken.ok, JSON.stringify(viaToken))
    await refusedAndUnchanged('NOT_FOUND', () => repeatCmd!.setRepeat({ draftId: anon.id, anonTokenHash: 'wrong', repeat: null }, ctxOf(SIGNED_OUT)), 'wrong token')
    await db!.daaliEventDraft.delete({ where: { id: anon.id } })
    const pub = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(pub.ok)
    await refusedAndUnchanged('CONFLICT', () => repeatCmd!.setRepeat({ draftId: m.draftId, repeat: null }, ctxOf(human(m.owner))), 'after publishing')
  })

  test('IDEMPOTENT AND ATTRIBUTED: the same repeat twice leaves one identical state; a keyed publish leaves an execution record that holds no actor; the series row holds the actor', async () => {
    const m = await unpublished()
    await choose(m, weekly({ count: 2 }))
    const once = (await db!.daaliEventDraft.findUniqueOrThrow({ where: { id: m.draftId } })).details
    await choose(m, weekly({ count: 2 }))
    assert.deepEqual((await db!.daaliEventDraft.findUniqueOrThrow({ where: { id: m.draftId } })).details, once)
    const key = randomUUID()
    const r = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner), key))
    assert.ok(r.ok)
    const rec = await db!.daaliCommandExecution.findUniqueOrThrow({ where: { commandName_idempotencyKey: { commandName: 'events.publishSeries', idempotencyKey: key } } })
    assert.equal(rec.eventId, m.eventId)
    assert.deepEqual(Object.keys(rec).sort(), ['commandName', 'createdAt', 'eventId', 'id', 'idempotencyKey', 'inputHash', 'result'],
      'the execution record has no actor column (R1-SCOPE 3.5)')
    const series = await db!.daaliEventSeries.findUniqueOrThrow({ where: { id: r.data.seriesId } })
    assert.deepEqual([series.actorKind, series.actorUserId], ['HUMAN', m.owner])
    const aiKey = randomUUID()
    const refused = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(agentFor(m.owner), aiKey))
    assert.ok(!refused.ok)
    assert.equal(await db!.daaliCommandExecution.count({ where: { idempotencyKey: aiKey } }), 0, 'a refused AI request leaves no record')
  })

  test('THE PUBLISH ROUTE: a single event goes to publishEvent exactly as before (no series); a repeating one goes to publishSeries', async () => {
    const single = await unpublished({ title: 'One night only' })
    routeActor = human(single.owner)
    const res1 = await route!.POST(
      new Request('http://localhost/api/events/x/publish', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() }, body: JSON.stringify({ displayPath: path() }) }),
      { params: Promise.resolve({ id: single.eventId }) },
    )
    assert.equal(res1.status, 200, await res1.clone().text())
    const body1 = await res1.json() as Record<string, unknown>
    assert.equal(body1.seriesId, undefined, 'publishEvent\'s own answer')
    const e1 = await db!.daaliEvent.findUniqueOrThrow({ where: { id: single.eventId } })
    assert.deepEqual([e1.status, e1.seriesId, e1.slotDate], ['PUBLISHED', null, null])
    assert.equal(await seriesDb!.eventRepeats(single.eventId), false)

    const many = await unpublished()
    await choose(many, weekly({ count: 2 }))
    routeActor = human(many.owner)
    const res2 = await route!.POST(
      new Request('http://localhost/api/events/x/publish', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() }, body: JSON.stringify({ displayPath: path() }) }),
      { params: Promise.resolve({ id: many.eventId }) },
    )
    assert.equal(res2.status, 200, await res2.clone().text())
    const body2 = await res2.json() as { seriesId?: string; dates?: unknown[] }
    assert.ok(body2.seriesId)
    assert.equal(body2.dates!.length, 2)
    routeActor = null
  })

  test('"Does not repeat": clearing the choice removes it and the event publishes as a single event', async () => {
    const m = await unpublished()
    await choose(m, weekly())
    await choose(m, null)
    assert.equal(await seriesDb!.eventRepeats(m.eventId), false)
    const details = (await db!.daaliEventDraft.findUniqueOrThrow({ where: { id: m.draftId } })).details as Record<string, unknown> | null
    assert.ok(details === null || details.repeat === undefined)
    const r = await ev!.publishEvent({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(r.ok, JSON.stringify(r))
  })
})
