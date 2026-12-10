import { test, describe, after, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";

// §12.139 item 2: a signed-in host's published events on the Events main page.
// Through the real save and publish routes, on the DISPOSABLE test database
// only. Sign-in is a stand-in; no request leaves the machine; no paid call.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/db/published-events-139.integration.test.ts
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
const publishedDb = url ? await import("./publishedEvents.ts") : null;
const cardsLib = url ? await import("../lib/events/publishedEvents.ts") : null;

const drafts: string[] = [];
const events: string[] = [];

/** A host's complete draft, saved as the editor saves it, which makes it an event. */
async function eventFor(userId: string, title: string) {
  currentUser = { id: userId };
  const d = await prisma!.daaliEventDraft.create({
    data: { source: "FLYER", ownerUserId: userId, claimedAt: new Date() },
    select: { id: true },
  });
  drafts.push(d.id);
  const fields = {
    ...editorFields!.EMPTY_FIELDS,
    title,
    date: "2027-03-13",
    start: "12:00",
    end: "20:00",
    timezone: "America/New_York",
    venueName: "West Village",
    ticketsOn: true,
    ticketsFree: true,
    capacity: "50",
  };
  const res = await draftRoute!.PATCH(
    new Request(`http://localhost/api/events/drafts/${d.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(editorFields!.draftPatchBody(fields as never)),
    }),
    { params: Promise.resolve({ draftId: d.id }) },
  );
  assert.ok(res.status < 400, String(res.status));
  const row = await prisma!.daaliEventDraft.findUniqueOrThrow({ where: { id: d.id } });
  assert.ok(row.eventId);
  events.push(row.eventId!);
  return row.eventId!;
}

async function publish(eventId: string, displayPath: string) {
  const res = await publishRoute!.POST(
    new Request(`http://localhost/api/events/${eventId}/publish`, {
      method: "POST",
      headers: { "content-type": "application/json", "Idempotency-Key": randomUUID() },
      body: JSON.stringify({ displayPath }),
    }),
    { params: Promise.resolve({ id: eventId }) },
  );
  assert.equal(res.status, 200, JSON.stringify(await res.clone().json().catch(() => null)));
}

const addr = () => "BarFest" + randomUUID().replace(/-/g, "").slice(0, 10);

describe("§12.139: the host's published events on the main page", { skip: url ? false : "TEST_DATABASE_URL not set" }, () => {
  after(async () => {
    if (events.length) {
      await prisma!.daaliVanityPath.deleteMany({ where: { daaliEventId: { in: events } } });
      await prisma!.daaliEvent.deleteMany({ where: { id: { in: events } } });
    }
    if (drafts.length) await prisma!.daaliEventDraft.deleteMany({ where: { id: { in: drafts } } });
    await prisma?.$disconnect();
  });

  test("their own published events only, with name, date and the address the card opens", async () => {
    const host = randomUUID();
    const other = randomUUID();
    const mine = await eventFor(host, "WEST VILLAGE Winter Bar Fest");
    const a = addr();
    await publish(mine, a);
    await eventFor(host, "Not published yet");
    const theirs = await eventFor(other, "Someone else's event");
    await publish(theirs, addr());

    const cards = cardsLib!.publishedEventCards(await publishedDb!.findPublishedForOwner(host));
    assert.equal(cards.length, 1);
    assert.deepEqual(
      { eventId: cards[0].eventId, href: cards[0].href, name: cards[0].name, dateLine: cards[0].dateLine },
      { eventId: mine, href: `/${a}`, name: "WEST VILLAGE Winter Bar Fest", dateLine: "Saturday, March 13, 2027" },
    );
    assert.deepEqual(await publishedDb!.findPublishedForOwner(null), []);
  });
});
