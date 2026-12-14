import { test, describe, after, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";

// MY EVENTS (§12.142, plan accepted §12.143): what a host owns, and nothing
// anyone else owns. Through the real save and publish routes, on the
// DISPOSABLE test database only. Sign-in is a stand-in; no request leaves the
// machine; no paid call.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/db/my-events-143.integration.test.ts
//   npm run test:db:down

const url = process.env.TEST_DATABASE_URL;
const prisma = url ? new PrismaClient({ datasources: { db: { url } } }) : null;

let currentUser: { id: string } | null = null;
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
const editorFields = url ? await import("../lib/events/editorFields.ts") : null;
const ownedDb = url ? await import("./myEvents.ts") : null;
const lib = url ? await import("../lib/events/myEvents.ts") : null;
const publicEvent = url ? await import("../lib/events/publicEvent.ts") : null;
const liveProps = url ? await import("../lib/events/livePageProps.ts") : null;

const drafts: string[] = [];
const events: string[] = [];

async function newDraft(userId: string, fields: Record<string, unknown> | null) {
  currentUser = { id: userId };
  const d = await prisma!.daaliEventDraft.create({
    data: { source: "FLYER", ownerUserId: userId, claimedAt: new Date() },
    select: { id: true },
  });
  drafts.push(d.id);
  if (fields) {
    const res = await draftRoute!.PATCH(
      new Request(`http://localhost/api/events/drafts/${d.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(editorFields!.draftPatchBody({ ...editorFields!.EMPTY_FIELDS, ...fields } as never)),
      }),
      { params: Promise.resolve({ draftId: d.id }) },
    );
    assert.ok(res.status < 400, String(res.status));
  }
  const row = await prisma!.daaliEventDraft.findUniqueOrThrow({ where: { id: d.id } });
  if (row.eventId) events.push(row.eventId);
  return { draftId: d.id, eventId: row.eventId };
}

const complete = (title: string, date: string) => ({
  title, date, start: "12:00", end: "20:00", timezone: "America/New_York", venueName: "West Village",
  ticketsOn: true, ticketsFree: true, capacity: "50",
});

async function publish(eventId: string, displayPath: string) {
  const res = await publishRoute!.POST(
    new Request(`http://localhost/api/events/${eventId}/publish`, {
      method: "POST",
      headers: { "content-type": "application/json", "Idempotency-Key": randomUUID() },
      body: JSON.stringify({ displayPath }),
    }),
    { params: Promise.resolve({ id: eventId }) },
  );
  assert.equal(res.status, 200);
}

const addr = () => "MyEv" + randomUUID().replace(/-/g, "").slice(0, 10);

describe("§12.143: My Events and the Edit event link", { skip: url ? false : "TEST_DATABASE_URL not set" }, () => {
  after(async () => {
    if (events.length) {
      await prisma!.daaliVanityPath.deleteMany({ where: { daaliEventId: { in: events } } });
      await prisma!.daaliEvent.deleteMany({ where: { id: { in: events } } });
    }
    if (drafts.length) await prisma!.daaliEventDraft.deleteMany({ where: { id: { in: drafts } } });
    await prisma?.$disconnect();
  });

  test("everything the host owns, in its filter, and nothing of anyone else's", async () => {
    const host = randomUUID();
    const other = randomUUID();
    // A SET "TODAY" (§12.180), not the real date: this test's events are fixed
    // on Mar 13, 2027 and Dec 31, 2027, and would group as PAST once those pass.
    const now = new Date("2026-12-14T17:00:00Z");

    const pub = await newDraft(host, complete("WEST VILLAGE Winter Bar Fest", "2027-03-13"));
    const a = addr();
    await publish(pub.eventId!, a);
    const unpublished = await newDraft(host, complete("New Year's Eve Celebration", "2027-12-31"));
    const plain = await newDraft(host, { title: "Skyline All-White Day Party" });
    const theirs = await newDraft(other, complete("Someone else's event", "2027-03-14"));
    await publish(theirs.eventId!, addr());

    const list = lib!.myEvents(await ownedDb!.findOwnedEvents(host, now), now);
    assert.deepEqual(list.map((e) => e.name).sort(), ["New Year's Eve Celebration", "Skyline All-White Day Party", "WEST VILLAGE Winter Bar Fest"]);
    const by = (n: string) => list.find((e) => e.name === n)!;
    assert.deepEqual(
      { group: by("WEST VILLAGE Winter Bar Fest").group, action: by("WEST VILLAGE Winter Bar Fest").action, del: by("WEST VILLAGE Winter Bar Fest").deleteDraftId },
      { group: "PUBLISHED", action: { label: "Manage", href: `/${a}` }, del: null },
    );
    assert.deepEqual(
      { group: by("New Year's Eve Celebration").group, action: by("New Year's Eve Celebration").action, del: by("New Year's Eve Celebration").deleteDraftId },
      { group: "DRAFTS", action: { label: "Continue setup", href: `/events/drafts/${unpublished.draftId}` }, del: unpublished.draftId },
    );
    assert.equal(by("Skyline All-White Day Party").date, "No date yet");
    assert.equal(by("Skyline All-White Day Party").deleteDraftId, plain.draftId);
    // The most recently changed is the Recent event.
    assert.equal(lib!.recentEvent(list)?.name, "Skyline All-White Day Party");
    // Signed out: nothing.
    assert.deepEqual(await ownedDb!.findOwnedEvents(null, now), []);
  });

  test('"Edit event" on the event page: the owner only, to the existing editor', async () => {
    const host = randomUUID();
    const ev = await newDraft(host, complete("Edit Me", "2027-04-10"));
    await publish(ev.eventId!, addr());
    const loaded = await publicEvent!.loadPublicEvent(ev.eventId!);
    assert.ok(loaded);
    const opts = { origin: "http://localhost:3010" };
    assert.equal(liveProps!.livePageProps(loaded!, { ...opts, ownerUserId: host }).editLink, `/events/drafts/${ev.draftId}`);
    assert.equal(liveProps!.livePageProps(loaded!, { ...opts, ownerUserId: randomUUID() }).editLink, null);
    assert.equal(liveProps!.livePageProps(loaded!, { ...opts, ownerUserId: null }).editLink, null);
  });
});
