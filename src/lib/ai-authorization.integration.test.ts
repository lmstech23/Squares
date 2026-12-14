import { test, describe, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import type { ActorContext, CommandCtx, CommandResult } from './commands/types.ts'

// AI AUTHORIZATION AT THE COMMAND BOUNDARY (§12.176, §12.177), on the
// DISPOSABLE test database only. No email is sent (nothing here drains the
// queue), no provider key is read, no paid call.
//
// What this proves, for every Daali Events command:
//   - an AI actor ("AGENT") is refused for every command classified NEVER,
//     EVEN WHEN acting on behalf of the event's own organizer, with a plan id
//     and an idempotency key; and NOTHING is written - every Events table is
//     byte-for-byte the same afterwards, including the execution records;
//   - an AI actor with no organizer behind it is refused everywhere;
//   - for guest commands, an AI actor carrying the real guest's identity is
//     refused too;
//   - unauthorized HUMANS are refused as before (a non-owner, a signed-out
//     caller, another guest), with nothing written;
//   - cancelling an already-cancelled event: a non-owner, a signed-out caller
//     and an AI are each refused, and nothing is written;
//   - the identical call by the authorized human succeeds (the positive
//     control), so the AI is the only reason for each refusal;
//   - the five commands allowed with approval still accept an AI acting for
//     the owner, and still refuse one acting for somebody else.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:***@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/lib/ai-authorization.integration.test.ts
//   npm run test:db:down

const url = process.env.TEST_DATABASE_URL
const db = url ? new PrismaClient({ datasources: { db: { url } } }) : null
if (url) {
  process.env.ACCESS_TOKEN_SECRET ??= 'ai-auth-' + '0'.repeat(32)
  process.env.APP_URL ??= 'http://localhost:3010'
  delete process.env.RESEND_API_KEY
}

const ev = url ? await import('../commands/events/index.ts') : null
const regs = url ? await import('../commands/registrations/index.ts') : null
const sign = url ? await import('../commands/signups/index.ts') : null
const flyerBegin = url ? await import('../commands/events/beginFlyerRead.ts') : null
const flyerAttach = url ? await import('../commands/events/attachFlyer.ts') : null
const flyerConfirm = url ? await import('../commands/events/confirmFlyerReplacement.ts') : null
const pageLook = url ? await import('../commands/events/setPageLook.ts') : null

// Every Daali Events table a command can write. The snapshot is a hash of each
// table's full contents, so ANY insert, update or delete shows.
const TABLES = [
  'daali_events', 'daali_event_vip_packages', 'daali_event_ticket_types', 'daali_event_sections',
  'daali_vanity_paths', 'daali_event_drafts', 'daali_ticket_settings', 'daali_page_looks',
  'daali_flyer_palettes', 'daali_flyer_read_quota', 'daali_anon_draft_quota', 'daali_event_people',
  'daali_command_executions', 'daali_registrations', 'daali_event_person_access_tokens',
  'daali_registration_logs', 'daali_signup_sheets', 'daali_signup_slots', 'daali_helper_signups',
  'daali_helper_signup_positions', 'daali_signup_logs', 'daali_notification_deliveries',
]
async function snapshot(): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const t of TABLES) {
    const [r] = await db!.$queryRawUnsafe<{ h: string }[]>(
      `SELECT md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM ${t} x`,
    )
    out[t] = r.h
  }
  return out
}

const agentFor = (userId: string): ActorContext => ({ kind: 'AGENT', onBehalfOfUserId: userId, planExecutionId: 'plan-' + randomUUID() })
const human = (userId: string): ActorContext => ({ kind: 'HUMAN', userId })
const signedOut: ActorContext = { kind: 'HUMAN' }
const ctxOf = (actor: ActorContext): CommandCtx => ({ actor, idempotencyKey: randomUUID() })

/** Calls `run` and asserts it was refused with `code` and that NOTHING was written. */
async function refusedAndUnchanged<T>(code: string, run: () => Promise<CommandResult<T>>, label: string) {
  const before = await snapshot()
  const r = await run()
  assert.ok(!r.ok, `${label}: expected a refusal, got success`)
  if (!r.ok) assert.equal(r.code, code, `${label}: ${r.message}`)
  assert.deepEqual(await snapshot(), before, `${label}: something was written`)
}

const NO_ORGANIZER: ActorContext = { kind: 'AGENT', planExecutionId: 'plan-x' }

type World = {
  owner: string; eventId: string; draftId: string
  registrationId: string; guestPersonId: string
  slotId: string; helperSignupId: string; helperPersonId: string
}
const created: { events: string[]; drafts: string[] } = { events: [], drafts: [] }

/** A published event with one RSVP, a sign-up slot with one claim, and a separate draft - all made by humans. */
async function world(): Promise<World> {
  const owner = randomUUID()
  const startsAt = new Date(Date.now() + 20 * 86_400_000)
  const made = await ev!.createEvent(
    { title: 'AI Authorization Test', startsAt, timezone: 'America/New_York', capacity: 50 },
    ctxOf(human(owner)),
  )
  assert.ok(made.ok, JSON.stringify(made))
  const eventId = made.data.eventId
  created.events.push(eventId)
  const pub = await ev!.publishEvent({ eventId, displayPath: 'AiAuth' + randomUUID().replace(/-/g, '').slice(0, 10) }, ctxOf(human(owner)))
  assert.ok(pub.ok, JSON.stringify(pub))
  const reg = await regs!.registerForEvent(
    { eventId, name: 'Guest One', email: `guest-${randomUUID().slice(0, 8)}@example.com`, partySize: 2 },
    ctxOf({ kind: 'HUMAN' }),
  )
  assert.ok(reg.ok, JSON.stringify(reg))
  const slot = await sign!.addSlot({ eventId, slotType: 'ITEM', name: 'Ice', capacity: 3 }, ctxOf(human(owner)))
  assert.ok(slot.ok, JSON.stringify(slot))
  const claim = await sign!.claimSlot(
    { slotId: slot.data.slotId, name: 'Helper One', email: `helper-${randomUUID().slice(0, 8)}@example.com`, quantity: 1 },
    ctxOf({ kind: 'HUMAN' }),
  )
  assert.ok(claim.ok, JSON.stringify(claim))
  const draft = await db!.daaliEventDraft.create({ data: { source: 'FLYER', ownerUserId: owner, claimedAt: new Date() }, select: { id: true } })
  created.drafts.push(draft.id)
  return {
    owner, eventId, draftId: draft.id,
    registrationId: reg.data.registrationId, guestPersonId: reg.data.eventPersonId,
    slotId: slot.data.slotId, helperSignupId: claim.data.helperSignupId, helperPersonId: claim.data.eventPersonId,
  }
}

describe('AI authorization at the command boundary (integration)', { skip: !url && 'TEST_DATABASE_URL not set' }, () => {
  after(async () => {
    if (!db) return
    await db.daaliEventDraft.deleteMany({ where: { id: { in: created.drafts } } })
    await db.daaliVanityPath.deleteMany({ where: { daaliEventId: { in: created.events } } })
    await db.daaliEvent.deleteMany({ where: { id: { in: created.events } } })
    await db.$disconnect()
  })

  // ── NEVER, the nine named by the Product Flow Spec and §12.176 ─────────────
  test('publishEvent: AI refused (even for the owner), nothing written - no address claimed; owner succeeds', async () => {
    const owner = randomUUID()
    const made = await ev!.createEvent({ title: 'Unpublished', startsAt: new Date(Date.now() + 9 * 86_400_000), timezone: 'America/New_York' }, ctxOf(human(owner)))
    assert.ok(made.ok)
    created.events.push(made.data.eventId)
    const input = { eventId: made.data.eventId, displayPath: 'AiPub' + randomUUID().replace(/-/g, '').slice(0, 10) }
    await refusedAndUnchanged('FORBIDDEN', () => ev!.publishEvent(input, ctxOf(agentFor(owner))), 'AI publish for owner')
    await refusedAndUnchanged('FORBIDDEN', () => ev!.publishEvent(input, ctxOf(NO_ORGANIZER)), 'AI publish, no organizer')
    await refusedAndUnchanged('FORBIDDEN', () => ev!.publishEvent(input, ctxOf(human(randomUUID()))), 'non-owner publish')
    await refusedAndUnchanged('UNAUTHENTICATED', () => ev!.publishEvent(input, ctxOf(signedOut)), 'signed-out publish')
    const ok = await ev!.publishEvent(input, ctxOf(human(owner)))
    assert.ok(ok.ok, JSON.stringify(ok))
  })

  test('closeEvent: AI refused, unauthorized humans refused, nothing written; owner succeeds', async () => {
    const w = await world()
    await refusedAndUnchanged('FORBIDDEN', () => ev!.closeEvent({ eventId: w.eventId }, ctxOf(agentFor(w.owner))), 'AI close')
    await refusedAndUnchanged('FORBIDDEN', () => ev!.closeEvent({ eventId: w.eventId }, ctxOf(NO_ORGANIZER)), 'AI close, no organizer')
    await refusedAndUnchanged('FORBIDDEN', () => ev!.closeEvent({ eventId: w.eventId }, ctxOf(human(randomUUID()))), 'non-owner close')
    await refusedAndUnchanged('UNAUTHENTICATED', () => ev!.closeEvent({ eventId: w.eventId }, ctxOf(signedOut)), 'signed-out close')
    const ok = await ev!.closeEvent({ eventId: w.eventId }, ctxOf(human(w.owner)))
    assert.ok(ok.ok, JSON.stringify(ok))
  })

  test('cancelEvent: AI refused, unauthorized humans refused, nothing written; owner succeeds', async () => {
    const w = await world()
    await refusedAndUnchanged('FORBIDDEN', () => ev!.cancelEvent({ eventId: w.eventId }, ctxOf(agentFor(w.owner))), 'AI cancel')
    await refusedAndUnchanged('FORBIDDEN', () => ev!.cancelEvent({ eventId: w.eventId }, ctxOf(NO_ORGANIZER)), 'AI cancel, no organizer')
    await refusedAndUnchanged('FORBIDDEN', () => ev!.cancelEvent({ eventId: w.eventId }, ctxOf(human(randomUUID()))), 'non-owner cancel')
    await refusedAndUnchanged('UNAUTHENTICATED', () => ev!.cancelEvent({ eventId: w.eventId }, ctxOf(signedOut)), 'signed-out cancel')
    const ok = await ev!.cancelEvent({ eventId: w.eventId }, ctxOf(human(w.owner)))
    assert.ok(ok.ok && ok.data.guestsNotified === 1, JSON.stringify(ok))
  })

  test('cancelEvent on an ALREADY-CANCELLED event: non-owner, signed-out and AI each refused, nothing written; only the owner is told "cancelled"', async () => {
    const w = await world()
    const first = await ev!.cancelEvent({ eventId: w.eventId }, ctxOf(human(w.owner)))
    assert.ok(first.ok)
    await refusedAndUnchanged('FORBIDDEN', () => ev!.cancelEvent({ eventId: w.eventId }, ctxOf(human(randomUUID()))), 'non-owner, already cancelled')
    await refusedAndUnchanged('UNAUTHENTICATED', () => ev!.cancelEvent({ eventId: w.eventId }, ctxOf(signedOut)), 'signed-out, already cancelled')
    await refusedAndUnchanged('FORBIDDEN', () => ev!.cancelEvent({ eventId: w.eventId }, ctxOf(agentFor(w.owner))), 'AI, already cancelled')
    const before = await snapshot()
    const again = await ev!.cancelEvent({ eventId: w.eventId }, { actor: human(w.owner) })
    assert.ok(again.ok && again.data.guestsNotified === 0, JSON.stringify(again))
    assert.deepEqual(await snapshot(), before, 'cancelling again must change and send nothing')
  })

  test('deleteDraft: AI refused (even for the owner), unauthorized humans refused, nothing written; owner succeeds', async () => {
    const w = await world()
    await refusedAndUnchanged('FORBIDDEN', () => ev!.deleteDraft({ draftId: w.draftId }, ctxOf(agentFor(w.owner))), 'AI delete draft')
    await refusedAndUnchanged('FORBIDDEN', () => ev!.deleteDraft({ draftId: w.draftId }, ctxOf(NO_ORGANIZER)), 'AI delete, no organizer')
    await refusedAndUnchanged('NOT_FOUND', () => ev!.deleteDraft({ draftId: w.draftId }, ctxOf(human(randomUUID()))), 'non-owner delete')
    await refusedAndUnchanged('UNAUTHENTICATED', () => ev!.deleteDraft({ draftId: w.draftId }, ctxOf(signedOut)), 'signed-out delete')
    const ok = await ev!.deleteDraft({ draftId: w.draftId }, ctxOf(human(w.owner)))
    assert.ok(ok.ok, JSON.stringify(ok))
  })

  test('registerForEvent: AI refused, also as a guest identity; nothing written; a person succeeds', async () => {
    const w = await world()
    const input = { eventId: w.eventId, name: 'New Guest', email: `new-${randomUUID().slice(0, 8)}@example.com`, partySize: 1 }
    await refusedAndUnchanged('FORBIDDEN', () => regs!.registerForEvent(input, ctxOf(agentFor(w.owner))), 'AI RSVP for owner')
    await refusedAndUnchanged('FORBIDDEN', () => regs!.registerForEvent(input, ctxOf({ kind: 'AGENT', eventPersonId: w.guestPersonId })), 'AI RSVP as a guest')
    await refusedAndUnchanged('FORBIDDEN', () => regs!.registerForEvent(input, ctxOf(NO_ORGANIZER)), 'AI RSVP, no organizer')
    const ok = await regs!.registerForEvent(input, ctxOf({ kind: 'HUMAN' }))
    assert.ok(ok.ok, JSON.stringify(ok))
  })

  test("changeRegistrationPartySize: AI refused, also with the guest's own identity; another guest refused; nothing written; the guest succeeds", async () => {
    const w = await world()
    const input = { registrationId: w.registrationId, partySize: 4 }
    await refusedAndUnchanged('FORBIDDEN', () => regs!.changeRegistrationPartySize(input, ctxOf({ kind: 'AGENT', eventPersonId: w.guestPersonId })), 'AI as the guest')
    await refusedAndUnchanged('FORBIDDEN', () => regs!.changeRegistrationPartySize(input, ctxOf(agentFor(w.owner))), 'AI for the owner')
    await refusedAndUnchanged('FORBIDDEN', () => regs!.changeRegistrationPartySize(input, ctxOf({ kind: 'HUMAN', eventPersonId: w.helperPersonId })), 'another guest')
    await refusedAndUnchanged('FORBIDDEN', () => regs!.changeRegistrationPartySize(input, ctxOf(human(w.owner))), 'organizer without the guest link')
    const ok = await regs!.changeRegistrationPartySize(input, ctxOf({ kind: 'HUMAN', eventPersonId: w.guestPersonId }))
    assert.ok(ok.ok && ok.data.partySize === 4, JSON.stringify(ok))
  })

  test("cancelRegistration (guest link): AI with the guest's identity refused; another guest refused; nothing written; the guest succeeds", async () => {
    const w = await world()
    const input = { registrationId: w.registrationId }
    await refusedAndUnchanged('FORBIDDEN', () => regs!.cancelRegistration(input, ctxOf({ kind: 'AGENT', eventPersonId: w.guestPersonId })), 'AI as the guest')
    await refusedAndUnchanged('FORBIDDEN', () => regs!.cancelRegistration(input, ctxOf({ kind: 'HUMAN', eventPersonId: w.helperPersonId })), 'another guest')
    await refusedAndUnchanged('FORBIDDEN', () => regs!.cancelRegistration(input, ctxOf(signedOut)), 'signed-out')
    const ok = await regs!.cancelRegistration(input, ctxOf({ kind: 'HUMAN', eventPersonId: w.guestPersonId }))
    assert.ok(ok.ok, JSON.stringify(ok))
  })

  test('cancelRegistration (organizer remove): AI for the owner refused; non-owner refused; nothing written; the owner succeeds', async () => {
    const w = await world()
    const input = { registrationId: w.registrationId }
    await refusedAndUnchanged('FORBIDDEN', () => regs!.cancelRegistration(input, ctxOf(agentFor(w.owner))), 'AI remove for owner')
    await refusedAndUnchanged('FORBIDDEN', () => regs!.cancelRegistration(input, ctxOf(NO_ORGANIZER)), 'AI remove, no organizer')
    await refusedAndUnchanged('FORBIDDEN', () => regs!.cancelRegistration(input, ctxOf(human(randomUUID()))), 'non-owner remove')
    const ok = await regs!.cancelRegistration(input, ctxOf(human(w.owner)))
    assert.ok(ok.ok, JSON.stringify(ok))
  })

  test('claimSlot: AI refused, also as a guest identity; nothing written; a person succeeds', async () => {
    const w = await world()
    const input = { slotId: w.slotId, name: 'New Helper', email: `nh-${randomUUID().slice(0, 8)}@example.com`, quantity: 1 }
    await refusedAndUnchanged('FORBIDDEN', () => sign!.claimSlot(input, ctxOf(agentFor(w.owner))), 'AI sign-up for owner')
    await refusedAndUnchanged('FORBIDDEN', () => sign!.claimSlot(input, ctxOf({ kind: 'AGENT', eventPersonId: w.helperPersonId })), 'AI sign-up as a guest')
    const ok = await sign!.claimSlot(input, ctxOf({ kind: 'HUMAN' }))
    assert.ok(ok.ok, JSON.stringify(ok))
  })

  test("cancelClaim: AI refused (as the helper and for the owner); another guest and a non-owner refused; nothing written; the helper succeeds", async () => {
    const w = await world()
    const input = { helperSignupId: w.helperSignupId }
    await refusedAndUnchanged('FORBIDDEN', () => sign!.cancelClaim(input, ctxOf({ kind: 'AGENT', eventPersonId: w.helperPersonId })), 'AI as the helper')
    await refusedAndUnchanged('FORBIDDEN', () => sign!.cancelClaim(input, ctxOf(agentFor(w.owner))), 'AI for the owner')
    await refusedAndUnchanged('FORBIDDEN', () => sign!.cancelClaim(input, ctxOf({ kind: 'HUMAN', eventPersonId: w.guestPersonId })), 'another guest')
    await refusedAndUnchanged('FORBIDDEN', () => sign!.cancelClaim(input, ctxOf(human(randomUUID()))), 'non-owner')
    const ok = await sign!.cancelClaim(input, ctxOf({ kind: 'HUMAN', eventPersonId: w.helperPersonId }))
    assert.ok(ok.ok, JSON.stringify(ok))
  })

  // ── NEVER, the eight not covered by the approved documents (§12.177) ──────
  test('the eight uncovered commands: AI refused for the owner and with no organizer; nothing written', async () => {
    const w = await world()
    const flyer = { flyerId: 'f'.repeat(32), storagePath: `flyers/${'f'.repeat(32)}.jpg`, publicPath: `/f/${'f'.repeat(32)}`, width: 800, height: 1000 }
    const calls: [string, (a: ActorContext) => Promise<CommandResult<unknown>>][] = [
      ['createDraft', (a) => ev!.createDraft({ source: 'FLYER' }, ctxOf(a))],
      ['updateDraft', (a) => ev!.updateDraft({ draftId: w.draftId, patch: { title: 'AI title' } } as never, ctxOf(a))],
      ['claimDraft', (a) => ev!.claimDraft({ draftId: w.draftId, anonTokenHash: 'x'.repeat(64) }, ctxOf(a))],
      ['setPageLook', (a) => pageLook!.setPageLook({ draftId: w.draftId, look: 'DARK' }, ctxOf(a))],
      ['replaceEventSections', (a) => ev!.replaceEventSections({ eventId: w.eventId, sections: [] }, ctxOf(a))],
      ['beginFlyerRead', (a) => flyerBegin!.beginFlyerRead({ draftId: w.draftId, flyer, reserveMicros: 0, ipHash: 'i'.repeat(64), sessionHash: null } as never, ctxOf(a))],
      ['attachFlyer', (a) => flyerAttach!.attachFlyer({ draftId: w.draftId, flyer: { flyerId: flyer.flyerId, publicPath: flyer.publicPath }, reading: null, reservedMicros: 0, ipHash: 'i'.repeat(64), sessionHash: null } as never, ctxOf(a))],
      ['confirmFlyerReplacement', (a) => flyerConfirm!.confirmFlyerReplacement({ draftId: w.draftId, flyer, choice: 'REPLACE', values: {}, zone: null } as never, ctxOf(a))],
    ]
    for (const [name, call] of calls) {
      await refusedAndUnchanged('FORBIDDEN', () => call(agentFor(w.owner)), `${name}, AI for the owner`)
      await refusedAndUnchanged('FORBIDDEN', () => call(NO_ORGANIZER), `${name}, AI with no organizer`)
    }
  })

  test('setPageLook: unauthorized humans refused, nothing written; the owner succeeds (positive control for an uncovered command)', async () => {
    const w = await world()
    await refusedAndUnchanged('NOT_FOUND', () => pageLook!.setPageLook({ draftId: w.draftId, look: 'DARK' }, ctxOf(human(randomUUID()))), 'non-owner page look')
    await refusedAndUnchanged('NOT_FOUND', () => pageLook!.setPageLook({ draftId: w.draftId, look: 'DARK' }, ctxOf(signedOut)), 'signed-out page look')
    const ok = await pageLook!.setPageLook({ draftId: w.draftId, look: 'DARK' }, ctxOf(human(w.owner)))
    assert.ok(ok.ok, JSON.stringify(ok))
  })

  // ── ALLOWED WITH APPROVAL: still allowed, still owner-checked ──────────────
  test('the five allowed commands accept an AI acting for the owner, and refuse one acting for someone else', async () => {
    const w = await world()
    const stranger = randomUUID()
    await refusedAndUnchanged('FORBIDDEN', () => ev!.updateEvent({ eventId: w.eventId, patch: { title: 'Stranger' } }, ctxOf(agentFor(stranger))), 'AI update for a stranger')
    await refusedAndUnchanged('FORBIDDEN', () => ev!.updateEvent({ eventId: w.eventId, patch: { title: 'No one' } }, ctxOf(NO_ORGANIZER)), 'AI update, no organizer')
    const upd = await ev!.updateEvent({ eventId: w.eventId, patch: { description: 'Proposed by Daali, approved' } }, ctxOf(agentFor(w.owner)))
    assert.ok(upd.ok, JSON.stringify(upd))

    const made = await ev!.createEvent({ title: 'From an approved plan', startsAt: new Date(Date.now() + 30 * 86_400_000), timezone: 'America/New_York' }, ctxOf(agentFor(w.owner)))
    assert.ok(made.ok, JSON.stringify(made))
    created.events.push(made.data.eventId)
    await refusedAndUnchanged('FORBIDDEN', () => ev!.createEvent({ title: 'x', startsAt: new Date(Date.now() + 30 * 86_400_000), timezone: 'America/New_York' }, ctxOf(NO_ORGANIZER)), 'AI create, no organizer')

    await refusedAndUnchanged('FORBIDDEN', () => sign!.addSlot({ eventId: w.eventId, slotType: 'SHIFT', name: 'x', capacity: 1 }, ctxOf(agentFor(stranger))), 'AI addSlot for a stranger')
    const add = await sign!.addSlot({ eventId: w.eventId, slotType: 'ITEM', name: 'Cups', capacity: 2 }, ctxOf(agentFor(w.owner)))
    assert.ok(add.ok, JSON.stringify(add))
    const open = await sign!.setSheetOpen({ eventId: w.eventId, isOpen: false }, ctxOf(agentFor(w.owner)))
    assert.ok(open.ok, JSON.stringify(open))
    await refusedAndUnchanged('FORBIDDEN', () => sign!.removeSlot({ slotId: add.data.slotId }, ctxOf(agentFor(stranger))), 'AI removeSlot for a stranger')
    const rm = await sign!.removeSlot({ slotId: add.data.slotId }, ctxOf(agentFor(w.owner)))
    assert.ok(rm.ok, JSON.stringify(rm))
  })
})
