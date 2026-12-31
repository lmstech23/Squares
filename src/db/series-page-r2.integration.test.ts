import { test, describe, after, mock } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import type { ActorContext, CommandCtx, CommandResult } from '../lib/commands/types.ts'

// R2, THE SERIES PAGE, AGAINST A REAL DATABASE (SCHEDULING-R2-SCOPE.md 8.2,
// with its appendix; §12.250, §12.252).
//
//   the address      belongs to the series and opens the series page; every
//                    date's /e/ link shows that date; a single event unchanged
//   setSeriesPageStyle   one page style for every date, all or nothing
//   updateEvent / setPageLook   refuse a series date's style; single events unchanged
//   readable colours     refused at Publish and on a published page
//   the series page      upcoming dates, capacity states, "N going"
//
// The disposable test database only (scripts/test-alias-only.mjs refuses any
// other). No email is sent: no provider key in the process.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:***@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/db/series-page-r2.integration.test.ts
//   npm run test:db:down

const url = process.env.TEST_DATABASE_URL
const db = url ? new PrismaClient({ datasources: { db: { url } } }) : null

if (url) {
  process.env.ACCESS_TOKEN_SECRET ??= 'r2-access-' + '0'.repeat(32)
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
const styleCmd = url ? await import('../commands/events/setSeriesPageStyle.ts') : null
const lookCmd = url ? await import('../commands/events/setPageLook.ts') : null
const regs = url ? await import('../commands/registrations/index.ts') : null
const publishRoute = url ? await import('../app/api/events/[id]/publish/route.ts') : null
const styleRoute = url ? await import('../app/api/events/series/[seriesId]/page-style/route.ts') : null
const eventRoute = url ? await import('../app/api/events/[id]/route.ts') : null
const addresses = url ? await import('./seriesAddress.ts') : null
const pageLoad = url ? await import('../lib/events/seriesPageLoad.ts') : null
const publicEvent = url ? await import('../lib/events/publicEvent.ts') : null
const guestList = url ? await import('../lib/events/guestList.ts') : null
const live = url ? await import('../lib/events/liveScreen.ts') : null

const TABLES = ['daali_events', 'daali_event_series', 'daali_vanity_paths', 'daali_event_drafts', 'daali_page_looks', 'daali_command_executions']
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
const SIGNED_OUT: ActorContext = { kind: 'HUMAN' }
const ctxOf = (actor: ActorContext, key: string = randomUUID()): CommandCtx => ({ actor, idempotencyKey: key })
const path = () => 'Rtwo' + randomUUID().replace(/-/g, '').slice(0, 12)
const pgCode = (e: unknown) => (e as { meta?: { code?: string }; code?: string }).meta?.code ?? (e as { code?: string }).code

async function refusedAndUnchanged<T>(code: string, run: () => Promise<CommandResult<T>>, label: string) {
  const before = await snapshot()
  const r = await run()
  assert.ok(!r.ok, `${label}: expected a refusal, got success`)
  if (!r.ok) assert.equal(r.code, code, `${label}: ${r.message}`)
  assert.deepEqual(await snapshot(), before, `${label}: something was written`)
}

const owners: string[] = []
type Made = { owner: string; eventId: string; draftId: string }

/** An unpublished event as the editor leaves it after a complete save (as series-r1). */
async function unpublished(o: { capacity?: number | null; style?: Record<string, unknown> } = {}): Promise<Made> {
  const owner = randomUUID()
  owners.push(owner)
  const made = await ev!.createEvent({
    title: 'Sunrise Yoga',
    startsAt: new Date('2027-05-08T06:00:00Z'),
    endsAt: new Date('2027-05-08T13:00:00Z'),
    timezone: 'America/Los_Angeles',
    venueName: 'Riverside Park', venueAddress: '450 River Rd, Los Angeles, CA 90001',
    capacity: o.capacity === undefined ? 40 : o.capacity,
  }, ctxOf(human(owner)))
  assert.ok(made.ok, JSON.stringify(made))
  if (o.style) await db!.daaliEvent.update({ where: { id: made.data.eventId }, data: o.style })
  const draft = await db!.daaliEventDraft.create({
    data: { source: 'MANUAL', ownerUserId: owner, claimedAt: new Date(), eventId: made.data.eventId, convertedAt: new Date(), title: 'Sunrise Yoga' },
    select: { id: true },
  })
  return { owner, eventId: made.data.eventId, draftId: draft.id }
}
const weekly = (count = 6) => ({ frequency: 'WEEKLY', firstDate: '2027-05-07', startTime: '23:00', endTime: '06:00', ending: 'AFTER_COUNT', count, skipped: [] })
async function choose(m: Made, count = 6) {
  const r = await repeatCmd!.setRepeat({ draftId: m.draftId, repeat: weekly(count) }, ctxOf(human(m.owner)))
  assert.ok(r.ok, JSON.stringify(r))
}
async function published(count = 6, o: Parameters<typeof unpublished>[0] = {}) {
  const m = await unpublished(o)
  await choose(m, count)
  const displayPath = path()
  const r = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath }, ctxOf(human(m.owner)))
  assert.ok(r.ok, JSON.stringify(r))
  return { ...m, displayPath, seriesId: r.data.seriesId, dates: r.data.dates }
}
const BEFORE_MAY = new Date('2027-05-01T00:00:00Z')

const STYLE = {
  titleFont: 'SERIF' as const, pageTheme: 'CUSTOM' as const, pageCustomColor: '#A3134F',
  pageBackgroundColor: '#F4D9E4', pageBoxColor: '#FFF4F8', pageTextColor: '#4A1230', pageLook: 'DARK' as const,
}

/** A test-only trigger on the disposable database that raises inside one statement. */
async function withFault(table: string, when: string, run: () => Promise<void>) {
  await db!.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION r2_test_fault() RETURNS trigger AS $$
    BEGIN IF ${when} THEN RAISE EXCEPTION 'r2 test: injected fault'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql`)
  await db!.$executeRawUnsafe(`CREATE TRIGGER r2_test_fault BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION r2_test_fault()`)
  try { await run() } finally {
    await db!.$executeRawUnsafe(`DROP TRIGGER IF EXISTS r2_test_fault ON ${table}`)
    await db!.$executeRawUnsafe(`DROP FUNCTION IF EXISTS r2_test_fault()`)
  }
}

describe('R2: the series page, the address and one page style (integration)', { skip: !url && 'TEST_DATABASE_URL not set' }, () => {
  after(async () => {
    if (!db) return
    const events = await db.daaliEvent.findMany({ where: { organizerUserId: { in: owners } }, select: { id: true } })
    const ids = events.map((e) => e.id)
    await db.daaliVanityPath.deleteMany({ where: { OR: [{ daaliEventId: { in: ids } }, { ownerUserId: { in: owners } }] } })
    await db.daaliEventDraft.deleteMany({ where: { ownerUserId: { in: owners } } })
    await db.daaliEvent.deleteMany({ where: { id: { in: ids } } })
    // Series, rules and exceptions stay in the disposable database (exceptions are never deleted).
    await db.$disconnect()
  })

  // ── The address ─────────────────────────────────────────────────────────
  test('publishSeries gives the address to the series and none to any date; the address shows the series page', async () => {
    const s = await published(6)
    const rows = await db!.daaliVanityPath.findMany({ where: { displayPath: s.displayPath } })
    assert.deepEqual(rows.map((r) => [r.daaliEventId, r.daaliEventSeriesId, r.status]), [[null, s.seriesId, 'ACTIVE']])
    assert.equal(await db!.daaliVanityPath.count({ where: { daaliEventId: { in: s.dates.map((d) => d.eventId) } } }), 0)
    const page = await pageLoad!.loadSeriesPage(s.seriesId, null, BEFORE_MAY)
    assert.ok(page)
    assert.equal(page!.firstDateId, s.eventId, 'the first date is the host\'s own event')
    assert.equal(page!.view.title, 'Sunrise Yoga')
    assert.equal(page!.data.rows.length, 6)
    assert.equal(page!.data.scheduleLine, 'Fridays · May 7 – Jun 11, 2027')
  })

  test('every date\'s /e/ link shows that date, the first included - no redirect; a single event still answers 307 to its address', async () => {
    const s = await published(3)
    for (const d of s.dates) {
      const e = await db!.daaliEvent.findUniqueOrThrow({ where: { id: d.eventId }, select: { id: true, seriesId: true } })
      assert.equal(await addresses!.eventLinkRedirect(e), null, `${d.date}: rendered here`)
      const pe = await publicEvent!.loadPublicEvent(d.eventId)
      assert.equal(pe!.seriesAddress, s.displayPath, '"‹ All dates" goes to the series address')
      assert.equal(pe!.displayPath, null, 'a date shares its own link')
    }
    const single = await unpublished()
    const ok = await ev!.publishEvent({ eventId: single.eventId, displayPath: path() }, ctxOf(human(single.owner)))
    assert.ok(ok.ok, JSON.stringify(ok))
    const e = await db!.daaliEvent.findUniqueOrThrow({ where: { id: single.eventId }, select: { id: true, seriesId: true } })
    assert.equal(await addresses!.eventLinkRedirect(e), ok.data.vanityPath, 'unchanged: 307 to its address')
    assert.equal((await publicEvent!.loadPublicEvent(single.eventId))!.seriesAddress, null)
  })

  test('a retired spelling of a series address finds the series\' active address', async () => {
    const s = await published(2)
    const retired = await db!.daaliVanityPath.create({
      data: { pathKey: 'rtworetired' + randomUUID().slice(0, 6), displayPath: 'RtwoRetired', ownerUserId: s.owner, daaliEventSeriesId: s.seriesId, status: 'RETIRED', retiredAt: new Date() },
    })
    assert.equal(await addresses!.currentAddressOf(retired), s.displayPath)
  })

  test('the database: exactly one target; one ACTIVE address per series; a series with an address cannot be deleted', async () => {
    const s = await published(2)
    const one = (data: Record<string, unknown>) => db!.daaliVanityPath.create({
      data: { pathKey: 'rtwo' + randomUUID().replace(/-/g, '').slice(0, 10), displayPath: 'Rtwo', ownerUserId: s.owner, ...data } as never,
    })
    await assert.rejects(() => one({ daaliEventId: s.eventId, daaliEventSeriesId: s.seriesId }), (e) => pgCode(e) === '23514' || /one_target/.test(String(e)), 'both targets')
    await assert.rejects(() => one({}), (e) => pgCode(e) === '23514' || /one_target/.test(String(e)), 'no target')
    await assert.rejects(() => one({ daaliEventSeriesId: s.seriesId, status: 'ACTIVE' }), (e) => pgCode(e) === 'P2002' || /active_series/.test(String(e)), 'a second ACTIVE address')
    await one({ daaliEventSeriesId: s.seriesId, status: 'RETIRED' })
    await assert.rejects(() => db!.daaliEventSeries.delete({ where: { id: s.seriesId } }), 'RESTRICT')
  })

  test('20 concurrent claims of one address for series: exactly one wins', async () => {
    const s = await published(2)
    const key = 'rtwoconc' + randomUUID().replace(/-/g, '').slice(0, 8)
    const results = await Promise.allSettled(Array.from({ length: 20 }, () =>
      db!.daaliVanityPath.create({ data: { pathKey: key, displayPath: key, ownerUserId: s.owner, daaliEventSeriesId: s.seriesId, status: 'RETIRED' } })))
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  })

  test('two publishes of one event at once: one series, one address, the same answer', async () => {
    const m = await unpublished()
    await choose(m, 3)
    const displayPath = path()
    const [a, b] = await Promise.all([
      seriesCmd!.publishSeries({ eventId: m.eventId, displayPath }, ctxOf(human(m.owner))),
      seriesCmd!.publishSeries({ eventId: m.eventId, displayPath }, ctxOf(human(m.owner))),
    ])
    assert.ok(a.ok && b.ok, JSON.stringify([a, b]))
    assert.equal(a.data.seriesId, b.data.seriesId)
    assert.equal(await db!.daaliEventSeries.count({ where: { ownerUserId: m.owner } }), 1)
    assert.equal(await db!.daaliVanityPath.count({ where: { ownerUserId: m.owner, status: 'ACTIVE' } }), 1)
  })

  // ── One page style per series ────────────────────────────────────────────
  test('events.setSeriesPageStyle: every date and every date\'s Light / Dark change together; the same style again changes nothing', async () => {
    const s = await published(4)
    const r = await styleCmd!.setSeriesPageStyle({ seriesId: s.seriesId, ...STYLE }, ctxOf(human(s.owner)))
    assert.ok(r.ok, JSON.stringify(r))
    assert.equal(r.data.dates, 4)
    const dates = await db!.daaliEvent.findMany({ where: { seriesId: s.seriesId }, include: { draft: { include: { pageLook: true } } } })
    for (const d of dates) {
      assert.deepEqual(
        [d.titleFont, d.pageTheme, d.pageCustomColor, d.pageBackgroundColor, d.pageBoxColor, d.pageTextColor],
        ['SERIF', 'CUSTOM', '#A3134F', '#F4D9E4', '#FFF4F8', '#4A1230'],
      )
      assert.equal(d.draft?.pageLook?.look, 'DARK')
    }
    const before = await snapshot()
    const again = await styleCmd!.setSeriesPageStyle({ seriesId: s.seriesId, ...STYLE }, ctxOf(human(s.owner)))
    assert.ok(again.ok)
    const after = await snapshot()
    for (const t of ['daali_events', 'daali_vanity_paths']) assert.equal(after[t], before[t], `${t} unchanged by the same style again`)
  })

  test('events.setSeriesPageStyle: a failure on the third date leaves every date as it was', async () => {
    const s = await published(4)
    const thirdDraft = (await db!.daaliEventDraft.findFirstOrThrow({ where: { eventId: s.dates[2].eventId }, select: { id: true } })).id
    const before = await db!.daaliEvent.findMany({ where: { seriesId: s.seriesId }, orderBy: { id: 'asc' } })
    await withFault('daali_page_looks', `NEW."draftId" = '${thirdDraft}'`, async () => {
      await assert.rejects(() => styleCmd!.setSeriesPageStyle({ seriesId: s.seriesId, ...STYLE }, ctxOf(human(s.owner))))
    })
    const now = await db!.daaliEvent.findMany({ where: { seriesId: s.seriesId }, orderBy: { id: 'asc' } })
    assert.deepEqual(now.map((d) => [d.pageTheme, d.pageCustomColor, d.updatedAt.getTime()]), before.map((d) => [d.pageTheme, d.pageCustomColor, d.updatedAt.getTime()]))
    assert.equal(await db!.daaliPageLookChoice.count({ where: { draft: { eventId: { in: s.dates.map((d) => d.eventId) } } } }), 0)
  })

  test('events.setSeriesPageStyle: AI refused (NEVER), a stranger and the signed-out refused, nothing written; unreadable colours refused', async () => {
    const s = await published(2)
    await refusedAndUnchanged('FORBIDDEN', () => styleCmd!.setSeriesPageStyle({ seriesId: s.seriesId, ...STYLE }, ctxOf(agentFor(s.owner))), 'AI for the owner')
    await refusedAndUnchanged('NOT_FOUND', () => styleCmd!.setSeriesPageStyle({ seriesId: s.seriesId, ...STYLE }, ctxOf(human(randomUUID()))), 'a stranger')
    await refusedAndUnchanged('UNAUTHENTICATED', () => styleCmd!.setSeriesPageStyle({ seriesId: s.seriesId, ...STYLE }, ctxOf(SIGNED_OUT)), 'signed out')
    const unreadable = { ...STYLE, pageTextColor: '#EED0DD' }
    await refusedAndUnchanged('VALIDATION_FAILED', () => styleCmd!.setSeriesPageStyle({ seriesId: s.seriesId, ...unreadable }, ctxOf(human(s.owner))), 'Text on Background')
    const buttonOnBackground = { ...STYLE, pageBackgroundColor: '#B0154F', pageBoxColor: '#FFFFFF', pageTextColor: '#1A0A10' }
    const r = await styleCmd!.setSeriesPageStyle({ seriesId: s.seriesId, ...buttonOnBackground }, ctxOf(human(s.owner)))
    assert.ok(!r.ok && JSON.stringify(r.details).includes('Button is hard to see on Background.'), JSON.stringify(r))
  })

  test('updateEvent refuses a page-style change on a date of a series, lets an unchanged style through, and takes the new colours on a single event', async () => {
    const s = await published(2)
    const second = s.dates[1].eventId
    await refusedAndUnchanged('VALIDATION_FAILED', () => ev!.updateEvent({ eventId: second, patch: { titleFont: 'SERIF' } }, ctxOf(human(s.owner))), 'a series date\'s font')
    const same = await ev!.updateEvent({ eventId: second, patch: { titleFont: 'CLEAN', title: 'Sunrise Yoga, date two' } }, ctxOf(human(s.owner)))
    assert.ok(same.ok, JSON.stringify(same))
    const single = await unpublished()
    const r = await ev!.updateEvent({ eventId: single.eventId, patch: { pageTheme: 'CUSTOM', pageCustomColor: '#A3134F', pageBackgroundColor: '#F4D9E4', pageBoxColor: '#FFF4F8', pageTextColor: '#4A1230' } }, ctxOf(human(single.owner)))
    assert.ok(r.ok, JSON.stringify(r))
    const row = await db!.daaliEvent.findUniqueOrThrow({ where: { id: single.eventId } })
    assert.deepEqual([row.pageBackgroundColor, row.pageBoxColor, row.pageTextColor], ['#F4D9E4', '#FFF4F8', '#4A1230'])
  })

  test('readable colours: an unpublished page still saves; a published page\'s style is refused until it reads; Publish is refused too', async () => {
    const bad = { pageTheme: 'CUSTOM' as const, pageCustomColor: '#FFFF00', pageBackgroundColor: '#FFFFFF', pageBoxColor: '#FFFFFF', pageTextColor: '#0F1419' }
    const draft = await unpublished()
    const saved = await ev!.updateEvent({ eventId: draft.eventId, patch: bad }, ctxOf(human(draft.owner)))
    assert.ok(saved.ok, 'the draft saves: the host never loses work')
    routeActor = human(draft.owner)
    const res = await publishRoute!.POST(
      new Request(`http://localhost/api/events/${draft.eventId}/publish`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ displayPath: path() }) }),
      { params: Promise.resolve({ id: draft.eventId }) },
    )
    const body = await res.json()
    assert.equal(res.status, 422, JSON.stringify(body))
    assert.deepEqual(body.details.map((d: { message: string }) => d.message), ['Button is hard to see on Box.', 'Button is hard to see on Background.'])
    assert.equal((await db!.daaliEvent.findUniqueOrThrow({ where: { id: draft.eventId } })).status, 'DRAFT', 'not published')

    const live = await unpublished()
    const pub = await ev!.publishEvent({ eventId: live.eventId, displayPath: path() }, ctxOf(human(live.owner)))
    assert.ok(pub.ok)
    await refusedAndUnchanged('VALIDATION_FAILED', () => ev!.updateEvent({ eventId: live.eventId, patch: bad }, ctxOf(human(live.owner))), 'a published page')
    routeActor = null
  })

  test('events.setPageLook refuses a series date\'s draft, and works unchanged for a single draft', async () => {
    const s = await published(2)
    const draftId = (await db!.daaliEventDraft.findFirstOrThrow({ where: { eventId: s.dates[1].eventId }, select: { id: true } })).id
    await refusedAndUnchanged('VALIDATION_FAILED', () => lookCmd!.setPageLook({ draftId, look: 'DARK' }, ctxOf(human(s.owner))), 'a series date')
    const single = await unpublished()
    const r = await lookCmd!.setPageLook({ draftId: single.draftId, look: 'DARK' }, ctxOf(human(single.owner)))
    assert.ok(r.ok && r.data.kept, JSON.stringify(r))
  })

  test('the colour CHECKs: only "#rrggbb", and only with "Choose your own", on events and drafts', async () => {
    const m = await unpublished()
    await assert.rejects(() => db!.daaliEvent.update({ where: { id: m.eventId }, data: { pageBackgroundColor: '#FFFFFF' } }), /page_own_colors/)
    await assert.rejects(() => db!.daaliEvent.update({ where: { id: m.eventId }, data: { pageTheme: 'CUSTOM', pageCustomColor: '#A3134F', pageTextColor: 'red' } }), /page_own_colors/)
    await assert.rejects(() => db!.daaliEventDraft.update({ where: { id: m.draftId }, data: { pageBoxColor: '#FFFFFF' } }), /page_own_colors/)
    await db!.daaliEventDraft.update({ where: { id: m.draftId }, data: { pageTheme: 'CUSTOM', pageCustomColor: '#A3134F', pageBoxColor: '#FFFFFF' } })
  })

  // ── What the series page reads ───────────────────────────────────────────
  test('the series page: upcoming dates only, "Full", "N spots left", and "N going" equal to each date\'s guest list', async () => {
    const s = await published(4, { capacity: 3 })
    for (let i = 0; i < 3; i++) {
      const g = await regs!.registerForEvent({ eventId: s.dates[1].eventId, name: `Guest ${i}`, email: `r2-${i}-${randomUUID().slice(0, 8)}@example.com`, partySize: 1 }, ctxOf(SIGNED_OUT))
      assert.ok(g.ok, JSON.stringify(g))
    }
    await regs!.registerForEvent({ eventId: s.dates[2].eventId, name: 'One', email: `r2-one-${randomUUID().slice(0, 8)}@example.com`, partySize: 1 }, ctxOf(SIGNED_OUT))
    const host = await pageLoad!.loadSeriesPage(s.seriesId, s.owner, BEFORE_MAY)
    assert.equal(host!.host, true)
    assert.deepEqual(host!.data.buttons, ['MY_EVENTS', 'SHARE'])
    const rows = host!.data.rows
    assert.deepEqual(rows.map((r) => r.state), ['OPEN', 'FULL', 'OPEN', 'OPEN'])
    assert.equal(rows[2].spotsLeft, '2 spots left')
    for (const r of rows) {
      const list = await guestList!.guestListFor(r.eventId)
      assert.equal(r.going, `${list.registeredGuests} going`)
    }
    const guest = await pageLoad!.loadSeriesPage(s.seriesId, randomUUID(), BEFORE_MAY)
    assert.equal(guest!.host, false)
    assert.deepEqual(guest!.data.buttons, ['SHARE'])
    const later = await pageLoad!.loadSeriesPage(s.seriesId, null, new Date('2027-05-22T00:00:00Z'))
    assert.equal(later!.data.rows.length, 2, 'dates that have started are not listed')
  })

  // ── §12.256: the flyer, the row button, readable colours on every path ───
  test('a series date shows its flyer picture: every date carries the first date\'s flyer to its own page', async () => {
    const flyerId = randomUUID().replace(/-/g, '')
    const cover = { coverImageUrl: `/f/${flyerId}`, coverImageWidth: 800, coverImageHeight: 1000, coverSource: 'FLYER' as const, coverFlyerId: flyerId, coverStoragePath: `flyers/${flyerId}.png` }
    const s = await published(3, { style: cover })
    for (const d of s.dates) {
      const pe = await publicEvent!.loadPublicEvent(d.eventId)
      assert.deepEqual(pe!.view.cover, { url: `/f/${flyerId}`, width: 800, height: 1000 }, `${d.date}: the flyer picture on the date's page`)
      assert.equal(pe!.coverImageUrl, `/f/${flyerId}`)
    }
    // The picture's one address answers from the first date, which holds it.
    assert.equal(await db!.daaliEvent.count({ where: { coverFlyerId: flyerId, status: 'PUBLISHED' } }), 1)
  })

  test('the row button: a free date says "RSVP", a ticketed date "Get tickets", from the date page\'s rule', async () => {
    const s = await published(2)
    const draftOf = async (eventId: string) => (await db!.daaliEventDraft.findFirstOrThrow({ where: { eventId }, select: { id: true } })).id
    const set = async (eventId: string, ticketsFree: boolean) => {
      const draftId = await draftOf(eventId)
      await db!.daaliTicketSetting.upsert({ where: { draftId }, create: { draftId, ticketsOn: true, ticketsFree, guestChangesAllowed: true }, update: { ticketsOn: true, ticketsFree } })
    }
    await set(s.dates[0].eventId, true)
    await set(s.dates[1].eventId, false)
    const page = await pageLoad!.loadSeriesPage(s.seriesId, null, BEFORE_MAY)
    const labels = page!.data.rows.map((r) => r.rsvpLabel)
    const own = await Promise.all(s.dates.map(async (d) => (await publicEvent!.loadPublicEvent(d.eventId))!.view.rsvpLabel))
    assert.deepEqual(own, ['RSVP — Free', 'Get tickets'], 'each date\'s own page')
    assert.deepEqual(labels, ['RSVP', 'Get tickets'], 'the rows: the short form for a free date')
  })

  const UNREADABLE = { pageTheme: 'CUSTOM' as const, pageCustomColor: '#FFFF00', pageBackgroundColor: '#FFFFFF', pageBoxColor: '#FFFFFF', pageTextColor: '#0F1419' }
  const READABLE = { pageTheme: 'CUSTOM' as const, pageCustomColor: '#1D4ED8', pageBackgroundColor: '#FFFFFF', pageBoxColor: '#FFFFFF', pageTextColor: '#0F1419' }
  const json = (url: string, method: string, body: unknown) =>
    new Request(url, { method, headers: { 'content-type': 'application/json', 'idempotency-key': randomUUID() }, body: JSON.stringify(body) })

  test('events.publishSeries refuses unreadable colours, called directly and through the publish route; nothing is written', async () => {
    const m = await unpublished({ style: UNREADABLE })
    await choose(m, 3)
    await refusedAndUnchanged('VALIDATION_FAILED', () => seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner))), 'publishSeries, direct')
    routeActor = human(m.owner)
    const before = await snapshot()
    const res = await publishRoute!.POST(json(`http://localhost/api/events/${m.eventId}/publish`, 'POST', { displayPath: path() }), { params: Promise.resolve({ id: m.eventId }) })
    const body = await res.json()
    routeActor = null
    assert.equal(res.status, 422, JSON.stringify(body))
    assert.deepEqual(body.details.map((d: { message: string }) => d.message), ['Button is hard to see on Box.', 'Button is hard to see on Background.'])
    assert.deepEqual(await snapshot(), before, 'the route wrote nothing')
    assert.equal((await db!.daaliEvent.findUniqueOrThrow({ where: { id: m.eventId } })).seriesId, null, 'no series')
  })

  test('a published series\' style: unreadable colours refused by events.setSeriesPageStyle through its route, as directly', async () => {
    const s = await published(2)
    routeActor = human(s.owner)
    const before = await snapshot()
    const res = await styleRoute!.PUT(json(`http://localhost/api/events/series/${s.seriesId}/page-style`, 'PUT', { titleFont: 'CLEAN', ...UNREADABLE, pageLook: null }), { params: Promise.resolve({ seriesId: s.seriesId }) })
    const body = await res.json()
    routeActor = null
    assert.equal(res.status, 422, JSON.stringify(body))
    assert.deepEqual(body.details.map((d: { message: string }) => d.message), ['Button is hard to see on Box.', 'Button is hard to see on Background.'])
    assert.deepEqual(await snapshot(), before, 'nothing written')
    await refusedAndUnchanged('VALIDATION_FAILED', () => styleCmd!.setSeriesPageStyle({ seriesId: s.seriesId, titleFont: 'CLEAN', ...UNREADABLE, pageLook: null }, ctxOf(human(s.owner))), 'direct')
  })

  test('updateEvent on a published page: unreadable colours refused directly and through the event route; a series date refused both ways', async () => {
    const live = await unpublished()
    const pub = await ev!.publishEvent({ eventId: live.eventId, displayPath: path() }, ctxOf(human(live.owner)))
    assert.ok(pub.ok)
    await refusedAndUnchanged('VALIDATION_FAILED', () => ev!.updateEvent({ eventId: live.eventId, patch: UNREADABLE }, ctxOf(human(live.owner))), 'single, direct')
    const s = await published(2)
    const second = s.dates[1].eventId
    await refusedAndUnchanged('VALIDATION_FAILED', () => ev!.updateEvent({ eventId: second, patch: UNREADABLE }, ctxOf(human(s.owner))), 'series date, direct')
    for (const [id, owner] of [[live.eventId, live.owner], [second, s.owner]]) {
      routeActor = human(owner)
      const before = await snapshot()
      const res = await eventRoute!.PATCH(json(`http://localhost/api/events/${id}`, 'PATCH', UNREADABLE), { params: Promise.resolve({ id }) })
      routeActor = null
      assert.equal(res.status, 422, await res.text())
      assert.deepEqual(await snapshot(), before, 'the route wrote nothing')
    }
  })

  test('convertDraft makes an unpublished event, never a published one: unreadable draft colours convert, and Publish then refuses', async () => {
    const owner = randomUUID()
    owners.push(owner)
    const draft = await db!.daaliEventDraft.create({ data: { source: 'MANUAL', ownerUserId: owner, claimedAt: new Date() }, select: { id: true } })
    const saved = await ev!.updateDraft({ draftId: draft.id, patch: {
      title: 'Converted Gala', startsAt: new Date('2027-06-05T23:00:00Z'), timezone: 'America/New_York', timezoneSource: 'MANUAL', ...UNREADABLE,
    } }, ctxOf(human(owner)))
    assert.ok(saved.ok && saved.data.converted && saved.data.eventId, JSON.stringify(saved))
    const eventId = saved.ok ? saved.data.eventId! : ''
    const row = await db!.daaliEvent.findUniqueOrThrow({ where: { id: eventId } })
    assert.equal(row.status, 'DRAFT')
    assert.equal(row.pageBackgroundColor, '#FFFFFF')
    routeActor = human(owner)
    const res = await publishRoute!.POST(json(`http://localhost/api/events/${eventId}/publish`, 'POST', { displayPath: path() }), { params: Promise.resolve({ id: eventId }) })
    routeActor = null
    assert.equal(res.status, 422, await res.text())
    assert.equal((await db!.daaliEvent.findUniqueOrThrow({ where: { id: eventId } })).status, 'DRAFT')
  })

  test('a style save and a series publish at once: never a published series with unreadable colours', async () => {
    for (let i = 0; i < 6; i++) {
      const m = await unpublished({ style: READABLE })
      await choose(m, 3)
      const [p, u] = await Promise.all([
        seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner))),
        ev!.updateEvent({ eventId: m.eventId, patch: UNREADABLE }, ctxOf(human(m.owner))),
      ])
      const rows = await db!.daaliEvent.findMany({ where: { OR: [{ id: m.eventId }, { series: { events: { some: { id: m.eventId } } } }] } })
      if (p.ok) {
        assert.ok(!u.ok, `round ${i}: the save after the publish is refused`)
        for (const r of rows) assert.equal(r.pageCustomColor, READABLE.pageCustomColor, `round ${i}: every date readable`)
      } else {
        assert.ok(u.ok, `round ${i}: the save went first, so the publish refused: ${p.message}`)
        assert.equal(p.code, 'VALIDATION_FAILED')
        assert.equal(rows.find((r) => r.id === m.eventId)!.status, 'DRAFT')
      }
    }
  })

  // ── §12.258: the check inside publishEvent ──────────────────────────────
  test('publishEvent called directly refuses unreadable colours and writes nothing; readable colours publish', async () => {
    const bad = await unpublished({ style: UNREADABLE })
    await refusedAndUnchanged('VALIDATION_FAILED', () => ev!.publishEvent({ eventId: bad.eventId, displayPath: path() }, ctxOf(human(bad.owner))), 'publishEvent, direct')
    const r = await ev!.publishEvent({ eventId: bad.eventId, displayPath: path() }, ctxOf(human(bad.owner)))
    assert.ok(!r.ok && JSON.stringify(r.details).includes('Button is hard to see on Background.'), JSON.stringify(r))
    assert.equal(await db!.daaliVanityPath.count({ where: { daaliEventId: bad.eventId } }), 0, 'no address claimed')
    const good = await unpublished({ style: READABLE })
    const p = await ev!.publishEvent({ eventId: good.eventId, displayPath: path() }, ctxOf(human(good.owner)))
    assert.ok(p.ok, JSON.stringify(p))
  })

  test('a style save and a single-event publish at once: never a published page with unreadable colours', async () => {
    for (let i = 0; i < 8; i++) {
      const m = await unpublished({ style: READABLE })
      const [p, u] = await Promise.all([
        ev!.publishEvent({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner))),
        ev!.updateEvent({ eventId: m.eventId, patch: UNREADABLE }, ctxOf(human(m.owner))),
      ])
      const row = await db!.daaliEvent.findUniqueOrThrow({ where: { id: m.eventId } })
      if (p.ok) {
        assert.ok(!u.ok, `round ${i}: the save after the publish is refused`)
        assert.equal(row.status, 'PUBLISHED')
        assert.equal(row.pageCustomColor, READABLE.pageCustomColor, `round ${i}: the published page reads`)
      } else {
        assert.ok(u.ok, `round ${i}: the save went first, so the publish refused: ${p.message}`)
        assert.equal(p.code, 'VALIDATION_FAILED')
        assert.equal(row.status, 'DRAFT')
      }
    }
  })

  // ── §12.260: the link after Publish ─────────────────────────────────────
  test('"Your event is live!" after publishing a repeating event: the series address to copy, and it opens the series page', async () => {
    const s = await published(4)
    const pe = await publicEvent!.loadPublicEvent(s.eventId)
    const screen = live!.liveScreen(pe, s.owner)
    assert.ok(screen, 'not "not found": the host lands on "Your event is live!"')
    assert.equal(screen!.address, s.displayPath, '"Event link" is the address the host chose')
    assert.equal(screen!.guestsHref, null, 'no "View guest list" for a repeating event')
    assert.equal(screen!.showMoreDates, false, 'no "N more dates are live" line')
    const target = await db!.daaliVanityPath.findFirstOrThrow({ where: { displayPath: screen!.address, status: 'ACTIVE' } })
    assert.equal(target.daaliEventSeriesId, s.seriesId, 'the copied link opens the series page')
    assert.equal(live!.liveScreen(pe, randomUUID()), null, 'anyone else: not found')
  })

  test('"Your event is live!" for a one-time event is unchanged: its own address, "View guest list"', async () => {
    const m = await unpublished()
    const displayPath = path()
    const p = await ev!.publishEvent({ eventId: m.eventId, displayPath }, ctxOf(human(m.owner)))
    assert.ok(p.ok, JSON.stringify(p))
    const pe = await publicEvent!.loadPublicEvent(m.eventId)
    assert.deepEqual(live!.liveScreen(pe, m.owner), { address: displayPath, guestsHref: `/e/${pe!.slug}/guests`, showMoreDates: true })
  })
})
