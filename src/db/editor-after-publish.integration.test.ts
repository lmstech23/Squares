import { test, describe, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import type { ActorContext, CommandCtx } from '../lib/commands/types.ts'

// EDITING AFTER PUBLISHING (Jan 1, her standing rule: "all tasks a host add to
// their event should be editable and show when the host edits"). Every "Add to
// your page" choice a host selected is there when the editor opens again -
// loaded exactly as the editor page loads it - before and after publishing, on
// every date of a series.
//
// The disposable test database only (scripts/test-alias-only.mjs refuses any
// other). No email: no provider key in the process.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:***@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/db/editor-after-publish.integration.test.ts
//   npm run test:db:down

const url = process.env.TEST_DATABASE_URL
const db = url ? new PrismaClient({ datasources: { db: { url } } }) : null
if (url) delete process.env.RESEND_API_KEY

const ev = url ? await import('../commands/events/index.ts') : null
const repeatCmd = url ? await import('../commands/events/setRepeat.ts') : null
const seriesCmd = url ? await import('../commands/events/publishSeries.ts') : null
const editorDb = url ? await import('./eventEditor.ts') : null
const ticketTypes = url ? await import('./ticketTypes.ts') : null
const ticketSettings = url ? await import('./ticketSettings.ts') : null
const seriesPage = url ? await import('./seriesPage.ts') : null
const loadDraft = url ? await import('../lib/events/loadDraft.ts') : null
const editorFields = url ? await import('../lib/events/editorFields.ts') : null
const choices = url ? await import('../lib/events/addToYourPage.ts') : null

const human = (userId: string): ActorContext => ({ kind: 'HUMAN', userId })
const ctxOf = (actor: ActorContext): CommandCtx => ({ actor, idempotencyKey: randomUUID() })
const path = () => 'Edit' + randomUUID().replace(/-/g, '').slice(0, 12)
const owners: string[] = []

/** What the editor page starts with for this event: the same reads, in the same way (drafts/[draftId]/page.tsx). */
async function editorChoices(eventId: string, owner: string) {
  const draft = await db!.daaliEventDraft.findFirstOrThrow({ where: { eventId }, select: { id: true, details: true } })
  const found = await editorDb!.findEditableEventForOwner(eventId, owner)
  assert.ok(found, 'the owner can open the editor')
  const e = found!.event
  const loaded = loadDraft!.loadedFromEvent(
    e, found!.sections, found!.vipPackages, draft.details, await ticketTypes!.readEventTicketTypes(e.id, draft.details),
    await ticketSettings!.readTicketsSetting(draft.id, draft.details, e.capacity),
  )
  const fields = editorFields!.fieldsFrom(loaded)
  const seriesId = (await db!.daaliEvent.findUniqueOrThrow({ where: { id: eventId }, select: { seriesId: true } })).seriesId
  const initialRepeat = choices!.editorRepeat(draft.details, seriesId ? await seriesPage!.seriesScheduleDetails(seriesId) : null)
  return choices!.initialChoices(fields, initialRepeat, e.status !== 'DRAFT')
}

/** An unpublished event with every choice a host can add: Tickets, Sections & VIP, Additional Info. */
async function withEveryChoice() {
  const owner = randomUUID()
  owners.push(owner)
  const made = await ev!.createEvent({
    title: 'Paint & Sip Night', startsAt: new Date('2027-05-06T23:00:00Z'), endsAt: new Date('2027-05-07T01:00:00Z'),
    timezone: 'America/New_York', venueName: 'Midtown Art Studio', venueAddress: '1100 Peachtree St NE, Atlanta, GA 30309', capacity: 24,
  }, ctxOf(human(owner)))
  assert.ok(made.ok, JSON.stringify(made))
  const eventId = made.data.eventId
  const draft = await db!.daaliEventDraft.create({
    data: { source: 'MANUAL', ownerUserId: owner, claimedAt: new Date(), eventId, convertedAt: new Date(), title: 'Paint & Sip Night' }, select: { id: true },
  })
  const t = await ev!.updateEvent({ eventId, patch: { tickets: { on: true, free: true }, additionalInfo: 'Wear clothes you can paint in.' } }, ctxOf(human(owner)))
  assert.ok(t.ok, JSON.stringify(t))
  const s = await ev!.replaceEventSections({ eventId, sections: [{ name: 'Easel for two', guestCount: 2, priceCents: 6000, quantity: 6 }], vipPackages: [], sectionsOn: true }, ctxOf(human(owner)))
  assert.ok(s.ok, JSON.stringify(s))
  return { owner, eventId, draftId: draft.id }
}

const EVERY = { tickets: true, sections: true, additional: true }

describe('editing after publishing: every choice the host added shows (integration)', { skip: !url && 'TEST_DATABASE_URL not set' }, () => {
  after(async () => {
    if (!db) return
    const events = await db.daaliEvent.findMany({ where: { organizerUserId: { in: owners } }, select: { id: true } })
    const ids = events.map((e) => e.id)
    await db.daaliVanityPath.deleteMany({ where: { OR: [{ daaliEventId: { in: ids } }, { ownerUserId: { in: owners } }] } })
    await db.daaliEventDraft.deleteMany({ where: { ownerUserId: { in: owners } } })
    await db.daaliEvent.deleteMany({ where: { id: { in: ids } } })
    await db.$disconnect()
  })

  test('a one-time event: Tickets, Sections & VIP and Additional Info are selected before and after publishing', async () => {
    const m = await withEveryChoice()
    const before = await editorChoices(m.eventId, m.owner)
    assert.deepEqual({ tickets: before.tickets, sections: before.sections, additional: before.additional }, EVERY, 'before publishing')
    const p = await ev!.publishEvent({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(p.ok, JSON.stringify(p))
    const now = await editorChoices(m.eventId, m.owner)
    assert.deepEqual({ tickets: now.tickets, sections: now.sections, additional: now.additional }, EVERY, 'after publishing: nothing the host added is gone')
    assert.equal(now.scheduling, false)
    assert.equal(now.schedulingListed, false, 'Scheduling never chosen: not offered once published (her ruling pending)')
  })

  test('a repeating event: Scheduling listed and selected on every date after publishing, with every other choice', async () => {
    const m = await withEveryChoice()
    const r = await repeatCmd!.setRepeat({ draftId: m.draftId, repeat: { frequency: 'WEEKLY', firstDate: '2027-05-06', startTime: '19:00', endTime: '21:00', ending: 'AFTER_COUNT', count: 4, skipped: [] } }, ctxOf(human(m.owner)))
    assert.ok(r.ok, JSON.stringify(r))
    const before = await editorChoices(m.eventId, m.owner)
    assert.ok(before.scheduling && before.schedulingListed, 'before publishing')
    const p = await seriesCmd!.publishSeries({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(p.ok, JSON.stringify(p))
    assert.equal(p.data.dates.length, 4)
    for (const d of p.data.dates) {
      const c = await editorChoices(d.eventId, m.owner)
      assert.ok(c.scheduling && c.schedulingListed, `${d.date}: Scheduling listed and selected`)
      assert.equal(c.tickets, true, `${d.date}: Tickets`)
      assert.equal(c.additional, true, `${d.date}: Additional Info`)
    }
    // The first date keeps Sections & VIP as the host left it.
    assert.equal((await editorChoices(m.eventId, m.owner)).sections, true)
    // An ordinary save of a published date keeps the schedule.
    const saved = await ev!.updateEvent({ eventId: p.data.dates[2].eventId, patch: { title: 'Paint & Sip Night - May 20', tickets: { on: true, free: true } } }, ctxOf(human(m.owner)))
    assert.ok(saved.ok, JSON.stringify(saved))
    assert.ok((await editorChoices(p.data.dates[2].eventId, m.owner)).scheduling, 'still selected after a save')
    assert.ok((await editorChoices(m.eventId, m.owner)).scheduling, 'the first date too')
  })

  test('after publishing: Sections & VIP taken off stays off; added again with nothing in it yet, it stays on', async () => {
    const m = await withEveryChoice()
    const p = await ev!.publishEvent({ eventId: m.eventId, displayPath: path() }, ctxOf(human(m.owner)))
    assert.ok(p.ok, JSON.stringify(p))
    const off = await ev!.replaceEventSections({ eventId: m.eventId, sections: [], vipPackages: [], sectionsOn: false }, ctxOf(human(m.owner)))
    assert.ok(off.ok, JSON.stringify(off))
    assert.equal((await editorChoices(m.eventId, m.owner)).sections, false)
    const on = await ev!.replaceEventSections({ eventId: m.eventId, sections: [], vipPackages: [], sectionsOn: true }, ctxOf(human(m.owner)))
    assert.ok(on.ok, JSON.stringify(on))
    assert.equal((await editorChoices(m.eventId, m.owner)).sections, true)
    // A save that does not say leaves it as it is.
    const other = await ev!.replaceEventSections({ eventId: m.eventId, sections: [], vipPackages: [] }, ctxOf(human(m.owner)))
    assert.ok(other.ok)
    assert.equal((await editorChoices(m.eventId, m.owner)).sections, true)
  })
})
