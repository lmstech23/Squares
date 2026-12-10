import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";

// G-46 (ruling 11; M1a completion plan §5): when an RSVP is refused, does the
// guest's person record stay behind? Written to the plan's steps, through the
// real public route, on the DISPOSABLE test database only.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/db/rsvp-g46.integration.test.ts
//   npm run test:db:down

const url = process.env.TEST_DATABASE_URL;
const prisma = url ? new PrismaClient({ datasources: { db: { url } } }) : null;
if (url && !process.env.ACCESS_TOKEN_SECRET) process.env.ACCESS_TOKEN_SECRET = "g46-access-" + "0".repeat(32);

const route = url ? await import("../app/api/events/[id]/registrations/route.ts") : null;

const made: string[] = [];

async function publishedEvent(opts: { capacity: number | null; status?: "PUBLISHED" | "DRAFT"; startsInDays?: number }) {
  const id = "cmg46" + randomUUID().replace(/-/g, "").slice(0, 20);
  const slug = "g46-" + id.slice(-10);
  await prisma!.daaliEvent.create({
    data: {
      id,
      organizerUserId: randomUUID(),
      title: "G-46 regression",
      slug,
      startsAt: new Date(Date.now() + (opts.startsInDays ?? 7) * 86_400_000),
      timezone: "America/New_York",
      status: opts.status ?? "PUBLISHED",
      publishedAt: (opts.status ?? "PUBLISHED") === "PUBLISHED" ? new Date() : null,
      capacity: opts.capacity,
    },
  });
  made.push(id);
  return { id, slug };
}

async function rsvp(eventId: string, slug: string, body: Record<string, unknown>) {
  const res = await route!.POST(
    new Request(`http://localhost/api/events/${eventId}/registrations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, ...body }),
    }),
    { params: Promise.resolve({ id: eventId }) },
  );
  return { status: res.status, body: await res.json() };
}

async function traces(eventId: string, email: string) {
  const people = await prisma!.daaliEventPerson.findMany({ where: { eventId, identityKey: email.trim().toLowerCase() } });
  const regs = await prisma!.daaliRegistration.count({ where: { eventId, eventPersonId: { in: people.map((p) => p.id) } } });
  const notes = await prisma!.daaliNotificationDelivery.count({ where: { eventPersonId: { in: people.map((p) => p.id) } } });
  return { people: people.length, regs, notes };
}

async function seats(eventId: string) {
  const r = await prisma!.daaliRegistration.aggregate({ where: { eventId, status: "CONFIRMED" }, _sum: { partySize: true } });
  return r._sum.partySize ?? 0;
}

describe("G-46: a refused RSVP leaves nothing behind", { skip: url ? false : "TEST_DATABASE_URL not set" }, () => {
  after(async () => {
    if (made.length) await prisma!.daaliEvent.deleteMany({ where: { id: { in: made } } });
    await prisma?.$disconnect();
  });

  test("refused at capacity: no person, no registration, no notification, counts unchanged", async () => {
    const { id, slug } = await publishedEvent({ capacity: 2 });
    const a = await rsvp(id, slug, { name: "Guest A", email: "a-g46@example.com", partySize: 2 });
    assert.equal(a.status, 201, JSON.stringify(a.body));
    const before = await seats(id);

    const b = await rsvp(id, slug, { name: "Guest B", email: "b-g46@example.com", partySize: 1 });
    assert.equal(b.status, 409, JSON.stringify(b.body));

    assert.deepEqual(await traces(id, "b-g46@example.com"), { people: 0, regs: 0, notes: 0 }, "B left a trace");
    assert.equal(await seats(id), before, "the counts changed");
  });

  test("refused because the event is not published: nothing behind", async () => {
    const { id, slug } = await publishedEvent({ capacity: 10, status: "DRAFT" });
    const b = await rsvp(id, slug, { name: "Guest B", email: "b2-g46@example.com", partySize: 1 });
    assert.equal(b.status, 409, JSON.stringify(b.body));
    assert.deepEqual(await traces(id, "b2-g46@example.com"), { people: 0, regs: 0, notes: 0 });
  });

  test("refused for an invalid email or a party over 20: nothing behind", async () => {
    const { id, slug } = await publishedEvent({ capacity: null });
    const bad = await rsvp(id, slug, { name: "Guest C", email: "not-an-email", partySize: 1 });
    assert.equal(bad.status, 422);
    const big = await rsvp(id, slug, { name: "Guest D", email: "d-g46@example.com", partySize: 21 });
    assert.equal(big.status, 422);
    assert.deepEqual(await traces(id, "d-g46@example.com"), { people: 0, regs: 0, notes: 0 });
    assert.equal(await prisma!.daaliEventPerson.count({ where: { eventId: id } }), 0);
  });
});
