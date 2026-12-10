import { test, describe, after, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";

// §12.129 end to end, through the real routes, on the DISPOSABLE test database
// only: the Publish step's command and checks (C-11, E1-1 to E1-3), the
// address (E1-4), RSVP and its private link (E2-1 to E2-5), the guest list
// export (E2-6), and the Tickets setting's own table (§12.129 migration).
// Sign-in is a stand-in; no request leaves the machine; no paid call.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/db/publish-rsvp-129.integration.test.ts
//   npm run test:db:down

const url = process.env.TEST_DATABASE_URL;
const prisma = url ? new PrismaClient({ datasources: { db: { url } } }) : null;
if (url) {
  process.env.ACCESS_TOKEN_SECRET ??= "e2-access-" + "0".repeat(32);
  process.env.APP_URL ??= "http://localhost:3010";
}

let currentUser: { id: string; email?: string } | null = null;
if (url) {
  mock.module("@/lib/supabase/server", {
    namedExports: {
      createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: currentUser }, error: null }) },
      }),
    },
  });
}

const draftRoute = url ? await import("../app/api/events/drafts/[draftId]/route.ts") : null;
const publishRoute = url ? await import("../app/api/events/[id]/publish/route.ts") : null;
const checkRoute = url ? await import("../app/api/vanity/check/route.ts") : null;
const rsvpRoute = url ? await import("../app/api/events/[id]/registrations/route.ts") : null;
const changeRoute = url ? await import("../app/api/rsvp/[token]/route.ts") : null;
const cancelRoute = url ? await import("../app/api/rsvp/[token]/cancel/route.ts") : null;
const exportRoute = url ? await import("../app/e/[slug]/guests/export/route.ts") : null;
const editorFields = url ? await import("../lib/events/editorFields.ts") : null;
const publicEvent = url ? await import("../lib/events/publicEvent.ts") : null;
const queue = url ? await import("../notifications/deliver.ts") : null;

const drafts: string[] = [];
const events: string[] = [];

const json = (body: unknown, headers: Record<string, string> = {}) => ({
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify(body),
});
const call = async (res: Response) => ({ status: res.status, body: await res.json().catch(() => null) });

/** A signed-in organizer's draft, saved complete with the form the editor sends - which converts it (A2). */
async function eventFor(userId: string, over: Record<string, unknown> = {}) {
  currentUser = { id: userId };
  const d = await prisma!.daaliEventDraft.create({
    data: { source: "FLYER", ownerUserId: userId, claimedAt: new Date() },
    select: { id: true },
  });
  drafts.push(d.id);
  const days = (over.startsInDays as number | undefined) ?? 9;
  const day = new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const fields = {
    ...editorFields!.EMPTY_FIELDS,
    title: "Ugly Sweater Party",
    date: day,
    start: "19:00",
    end: "23:00",
    timezone: "America/New_York",
    venueName: "The Loft",
    venueAddress: "310 Peters St SW, Atlanta, GA",
    ticketsOn: true,
    ticketsFree: true,
    capacity: "3",
    ...over,
  };
  const res = await draftRoute!.PATCH(
    new Request(`http://localhost/api/events/drafts/${d.id}`, { ...json(editorFields!.draftPatchBody(fields as never)), method: "PATCH" }),
    { params: Promise.resolve({ draftId: d.id }) },
  );
  const saved = await call(res);
  assert.ok(saved.status < 400, JSON.stringify(saved.body));
  const draft = await prisma!.daaliEventDraft.findUniqueOrThrow({ where: { id: d.id } });
  assert.ok(draft.eventId, "the complete draft converted");
  events.push(draft.eventId!);
  return { draftId: d.id, eventId: draft.eventId! };
}

async function publish(eventId: string, displayPath: string) {
  return call(await publishRoute!.POST(new Request(`http://localhost/api/events/${eventId}/publish`, json({ displayPath }, { "Idempotency-Key": randomUUID() })), { params: Promise.resolve({ id: eventId }) }));
}
async function rsvp(eventId: string, body: Record<string, unknown>) {
  return call(await rsvpRoute!.POST(new Request(`http://localhost/api/events/${eventId}/registrations`, json(body)), { params: Promise.resolve({ id: eventId }) }));
}
const tokenOf = (manageUrl: string) => manageUrl.split("/rsvp/")[1];
async function change(token: string, partySize: number) {
  return call(await changeRoute!.POST(new Request(`http://localhost/api/rsvp/${token}`, json({ partySize })), { params: Promise.resolve({ token }) }));
}
async function cancel(token: string) {
  return call(await cancelRoute!.POST(new Request(`http://localhost/api/rsvp/${token}/cancel`, json({})), { params: Promise.resolve({ token }) }));
}
const addr = () => "Sweater" + randomUUID().replace(/-/g, "").slice(0, 10);

describe("§12.129: publish, the address, RSVP and the guest list", { skip: url ? false : "TEST_DATABASE_URL not set" }, () => {
  after(async () => {
    if (events.length) {
      await prisma!.daaliVanityPath.deleteMany({ where: { daaliEventId: { in: events } } });
      await prisma!.daaliEvent.deleteMany({ where: { id: { in: events } } });
    }
    if (drafts.length) await prisma!.daaliEventDraft.deleteMany({ where: { id: { in: drafts } } });
    await prisma?.$disconnect();
  });

  test("the Tickets setting is written to its own table on save (migration 20261211000000)", async () => {
    const { draftId } = await eventFor(randomUUID());
    const row = await prisma!.daaliTicketSetting.findUnique({ where: { draftId } });
    assert.deepEqual({ on: row?.ticketsOn, free: row?.ticketsFree }, { on: true, free: true });
  });

  test("publish: refused with nothing for guests (§1.5), then published at the chosen address", async () => {
    const { eventId } = await eventFor(randomUUID(), { ticketsOn: false, ticketsFree: false, capacity: "" });
    const a = addr();
    const refused = await publish(eventId, a);
    assert.equal(refused.status, 422, JSON.stringify(refused.body));
    assert.deepEqual(refused.body.details, [{ field: "tickets", message: "Add pricing or mark as free RSVP." }]);
    assert.equal((await prisma!.daaliEvent.findUniqueOrThrow({ where: { id: eventId } })).status, "DRAFT");

    const { eventId: ok } = await eventFor(randomUUID());
    const done = await publish(ok, a);
    assert.equal(done.status, 200, JSON.stringify(done.body));
    const e = await prisma!.daaliEvent.findUniqueOrThrow({ where: { id: ok } });
    assert.equal(e.status, "PUBLISHED");
    const path = await prisma!.daaliVanityPath.findFirstOrThrow({ where: { daaliEventId: ok } });
    assert.equal(path.displayPath, a);
  });

  test("publish: a taken address and a reserved one, each said where it belongs (a short name is the checklist's: unit tests)", async () => {
    const a = addr();
    const first = await eventFor(randomUUID());
    assert.equal((await publish(first.eventId, a)).status, 200);
    const second = await eventFor(randomUUID());
    const taken = await publish(second.eventId, a.toLowerCase());
    assert.equal(taken.status, 409);
    assert.deepEqual(taken.body.details, [{ field: "displayPath", message: "That address is already taken. Try another." }]);

    const reserved = await publish(second.eventId, "events");
    assert.equal(reserved.body.message, "That address is reserved. Try another.");
  });

  test("the availability check says what publishing would say, and claims nothing (E1-1)", async () => {
    const a = addr();
    const free = await call(await checkRoute!.GET(new Request(`http://localhost/api/vanity/check?address=${a}`)));
    assert.deepEqual(free.body, { available: true, displayPath: a });
    const bad = await call(await checkRoute!.GET(new Request(`http://localhost/api/vanity/check?address=ab--c`)));
    assert.deepEqual(bad.body, { available: false, message: "Use one hyphen at a time." });
    assert.equal(await prisma!.daaliVanityPath.count({ where: { displayPath: a } }), 0);
  });

  test("RSVP: the private link is built from the stored slug; the same email cannot change it (§12.51 ruling 2)", async () => {
    const { eventId } = await eventFor(randomUUID());
    assert.equal((await publish(eventId, addr())).status, 200);
    const e = await prisma!.daaliEvent.findUniqueOrThrow({ where: { id: eventId } });

    const first = await rsvp(eventId, { name: "Jordan Williams", email: "jordan-129@example.com", partySize: 2, slug: "not-this-one" });
    assert.equal(first.status, 201, JSON.stringify(first.body));
    assert.ok(first.body.manageUrl.startsWith(`/e/${e.slug}/rsvp/`), "the stored slug, not the one sent");

    const again = await rsvp(eventId, { name: "Someone Else", email: "JORDAN-129@example.com", partySize: 1 });
    assert.equal(again.status, 409);
    assert.equal(again.body.error, "ALREADY_REGISTERED");
    const reg = await prisma!.daaliRegistration.findFirstOrThrow({ where: { eventId, status: "CONFIRMED" }, include: { person: true } });
    assert.equal(reg.partySize, 2, "the RSVP is unchanged");
    assert.equal(reg.person.name, "Jordan Williams", "the name is unchanged");

    // The confirmation is QUEUED by the RSVP and sent by the queue (T1), then
    // delivered (written to the log on dev: console provider).
    await queue!.drainNotifications();
    const sent = await prisma!.daaliNotificationDelivery.findFirstOrThrow({ where: { registrationId: reg.id } });
    assert.equal(sent.status, "sent", sent.lastError ?? "");
  });

  test("the private link: change in place within capacity; a failed increase changes nothing; cancel releases (§12.50)", async () => {
    const { eventId } = await eventFor(randomUUID()); // capacity 3
    assert.equal((await publish(eventId, addr())).status, 200);
    const a = await rsvp(eventId, { name: "Guest A", email: "a-129@example.com", partySize: 1 });
    const b = await rsvp(eventId, { name: "Guest B", email: "b-129@example.com", partySize: 1 });
    const ta = tokenOf(a.body.manageUrl);

    const up = await change(ta, 2);
    assert.equal(up.status, 200, JSON.stringify(up.body));
    const tooMany = await change(ta, 3);
    assert.equal(tooMany.status, 409);
    assert.equal(tooMany.body.details.seatsRemaining, 0);
    assert.equal((await prisma!.daaliRegistration.findUniqueOrThrow({ where: { id: a.body.registrationId } })).partySize, 2, "unchanged");

    // A's link touches A's RSVP only.
    assert.equal((await prisma!.daaliRegistration.findUniqueOrThrow({ where: { id: b.body.registrationId } })).partySize, 1);
    assert.equal((await change("not-a-real-token", 1)).status, 404);

    const gone = await cancel(ta);
    assert.equal(gone.status, 200, JSON.stringify(gone.body));
    assert.equal((await prisma!.daaliRegistration.findUniqueOrThrow({ where: { id: a.body.registrationId } })).status, "CANCELLED");
    assert.equal((await cancel(ta)).status, 200, "opening the link again is fine");

    // Cancelled, A may RSVP again.
    assert.equal((await rsvp(eventId, { name: "Guest A", email: "a-129@example.com", partySize: 1 })).status, 201);
  });

  test("the cutoff: after the start no new RSVP, no change, no guest cancel; the organizer still can (§12.51 ruling 3)", async () => {
    const owner = randomUUID();
    const { eventId } = await eventFor(owner);
    assert.equal((await publish(eventId, addr())).status, 200);
    const a = await rsvp(eventId, { name: "Guest A", email: "late-129@example.com", partySize: 1 });
    const ta = tokenOf(a.body.manageUrl);
    await prisma!.daaliEvent.update({ where: { id: eventId }, data: { startsAt: new Date(Date.now() - 60_000) } });

    const late = await rsvp(eventId, { name: "Guest B", email: "late-b-129@example.com", partySize: 1 });
    assert.equal(late.body.error, "CHANGES_CLOSED");
    assert.equal(late.body.message, "RSVPs are closed.");
    assert.equal((await change(ta, 2)).body.error, "CHANGES_CLOSED");
    assert.equal((await cancel(ta)).body.error, "CHANGES_CLOSED");
    assert.equal(await prisma!.daaliEventPerson.count({ where: { eventId, identityKey: "late-b-129@example.com" } }), 0);

    const view = await publicEvent!.loadPublicEvent(eventId);
    assert.equal(view?.rsvp, "CLOSED");
  });

  test("the guest list export: the owner only, in the approved format (§12.6)", async () => {
    const owner = randomUUID();
    const { eventId } = await eventFor(owner);
    const a = addr();
    assert.equal((await publish(eventId, a)).status, 200);
    await rsvp(eventId, { name: "=cmd", email: "csv-129@example.com", partySize: 2 });
    const e = await prisma!.daaliEvent.findUniqueOrThrow({ where: { id: eventId } });

    currentUser = { id: randomUUID() };
    const stranger = await exportRoute!.GET(new Request("http://localhost/x"), { params: Promise.resolve({ slug: e.slug! }) });
    assert.equal(stranger.status, 404);

    currentUser = { id: owner };
    const res = await exportRoute!.GET(new Request("http://localhost/x"), { params: Promise.resolve({ slug: e.slug! }) });
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-disposition") ?? "", new RegExp(`filename="guests-${a}-\\d{4}-\\d{2}-\\d{2}\\.csv"`));
    const bytes = new Uint8Array(await res.arrayBuffer());
    assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf], "UTF-8 with BOM");
    const text = new TextDecoder().decode(bytes.slice(3));
    assert.ok(text.startsWith("Name,Email,Registration,Quantity,Status,Date registered\r\n"));
    assert.ok(text.includes("'=cmd,csv-129@example.com,Free RSVP,2,Confirmed,"), text);
  });
});
