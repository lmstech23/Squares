import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";

// §12.169 decision 3, acceptance requirement 2: the first-visit helper, on the
// DISPOSABLE test database only.
//   1. An existing first-visit timestamp cannot be overwritten.
//   2. Concurrent visits cannot produce conflicting results.
//   3. No unrelated fields can be modified.
//   4. A failure to record the visit does not prevent the public event page
//      from rendering - proven with a REAL database failure (a trigger that
//      refuses the update) through the exact call the page makes, after which
//      the page's next step (loading the event it renders) still works; and
//      the page's source is checked to make that call and no other write.
//      (Node's test runner cannot load the page's .tsx file itself.)
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:***@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/db/vanity-first-visit.integration.test.ts
//   npm run test:db:down

const url = process.env.TEST_DATABASE_URL;
const prisma = url ? new PrismaClient({ datasources: { db: { url } } }) : null;
const helper = url ? await import("./vanityFirstVisit.ts") : null;
const publicEvent = url ? await import("../lib/events/publicEvent.ts") : null;

const events: string[] = [];

/** A published event with an ACTIVE page address, firstResolvedAt as given. */
async function publishedWithAddress(firstResolvedAt: Date | null = null) {
  const owner = randomUUID();
  const e = await prisma!.daaliEvent.create({
    data: {
      organizerUserId: owner, title: "First Visit Party", slug: "fv-" + randomUUID().slice(0, 12),
      startsAt: new Date(Date.now() + 9 * 86_400_000), timezone: "America/New_York",
      status: "PUBLISHED", publishedAt: new Date(),
    },
    select: { id: true },
  });
  events.push(e.id);
  const display = "FirstVisit" + randomUUID().replace(/-/g, "").slice(0, 10);
  const pathKey = display.toLowerCase();
  await prisma!.daaliVanityPath.create({
    data: { pathKey, displayPath: display, ownerUserId: owner, daaliEventId: e.id, firstResolvedAt },
  });
  return { eventId: e.id, pathKey, display };
}

const row = (pathKey: string) =>
  prisma!.$queryRaw<Record<string, unknown>[]>`SELECT * FROM daali_vanity_paths WHERE "pathKey" = ${pathKey}`.then((r) => r[0]);

describe("§12.169 decision 3: the first-visit helper", { skip: url ? false : "TEST_DATABASE_URL not set" }, () => {
  after(async () => {
    await prisma!.$executeRawUnsafe(`DROP TRIGGER IF EXISTS fv_refuse ON daali_vanity_paths`);
    await prisma!.$executeRawUnsafe(`DROP FUNCTION IF EXISTS fv_refuse()`);
    if (events.length) {
      await prisma!.daaliVanityPath.deleteMany({ where: { daaliEventId: { in: events } } });
      await prisma!.daaliEvent.deleteMany({ where: { id: { in: events } } });
    }
    await prisma?.$disconnect();
  });

  test("records the first visit once, and an existing timestamp is never overwritten", async () => {
    const { pathKey } = await publishedWithAddress(null);
    assert.equal(await helper!.recordFirstVisit(pathKey, prisma!), true, "the first visit is recorded");
    const first = (await row(pathKey)).firstResolvedAt as Date;
    assert.ok(first instanceof Date);
    assert.equal(await helper!.recordFirstVisit(pathKey, prisma!), false, "a second visit records nothing");
    assert.equal(((await row(pathKey)).firstResolvedAt as Date).getTime(), first.getTime());

    const earlier = new Date("2026-12-01T12:00:00.000Z");
    const { pathKey: set } = await publishedWithAddress(earlier);
    assert.equal(await helper!.recordFirstVisit(set, prisma!), false);
    assert.equal(((await row(set)).firstResolvedAt as Date).getTime(), earlier.getTime(), "an existing timestamp is untouched");
  });

  test("concurrent first visits: exactly one records it; every visitor sees the same timestamp", async () => {
    const { pathKey } = await publishedWithAddress(null);
    const results = await Promise.all(Array.from({ length: 25 }, () => helper!.recordFirstVisit(pathKey, prisma!)));
    assert.equal(results.filter(Boolean).length, 1, `exactly one winner, got ${results.filter(Boolean).length}`);
    const stamped = ((await row(pathKey)).firstResolvedAt as Date).getTime();
    const again = await Promise.all(Array.from({ length: 10 }, () => helper!.recordFirstVisit(pathKey, prisma!)));
    assert.ok(again.every((r) => r === false));
    assert.equal(((await row(pathKey)).firstResolvedAt as Date).getTime(), stamped, "no later visit changes it");
  });

  test("no other column of the row, and no other row, is modified", async () => {
    const a = await publishedWithAddress(null);
    const b = await publishedWithAddress(null);
    const beforeA = await row(a.pathKey);
    const beforeB = await row(b.pathKey);
    await helper!.recordFirstVisit(a.pathKey, prisma!);
    const afterA = await row(a.pathKey);
    for (const k of Object.keys(beforeA)) {
      if (k === "firstResolvedAt") continue;
      assert.deepEqual(afterA[k], beforeA[k], `column ${k} unchanged`);
    }
    assert.notEqual(afterA.firstResolvedAt, null);
    assert.deepEqual(await row(b.pathKey), beforeB, "another address's row is untouched");
  });

  test("a failure to record the visit does not stop the public page from rendering", async () => {
    // The wrapper itself: a recorder that throws is logged, never re-thrown.
    await assert.doesNotReject(() => helper!.recordFirstVisitSafely("x", async () => { throw new Error("database down") }));

    // The database REFUSING the write, for this one row (a trigger).
    const { eventId, pathKey } = await publishedWithAddress(null);
    await prisma!.$executeRawUnsafe(`DROP TRIGGER IF EXISTS fv_refuse ON daali_vanity_paths`);
    await prisma!.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION fv_refuse() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'first-visit write refused (test)'; END $$ LANGUAGE plpgsql`);
    await prisma!.$executeRawUnsafe(`CREATE TRIGGER fv_refuse BEFORE UPDATE ON daali_vanity_paths
      FOR EACH ROW WHEN (NEW."pathKey" = '${pathKey}') EXECUTE FUNCTION fv_refuse()`);
    await assert.rejects(() => helper!.recordFirstVisit(pathKey, prisma!), /refused/, "the write really fails");

    // The exact call the page makes, with the real recorder: it does not throw.
    await assert.doesNotReject(() => helper!.recordFirstVisitSafely(pathKey));
    // The page's next step - loading the event it renders - still works.
    const ev = await publicEvent!.loadPublicEvent(eventId);
    assert.equal(ev?.title, "First Visit Party");
    assert.equal((await row(pathKey)).firstResolvedAt, null, "the visit was not recorded, and nothing broke");

    await prisma!.$executeRawUnsafe(`DROP TRIGGER fv_refuse ON daali_vanity_paths`);
    // Once the failure is gone, the next visit records it.
    await helper!.recordFirstVisitSafely(pathKey);
    assert.notEqual((await row(pathKey)).firstResolvedAt, null);

    // The page itself: it records the visit only through the safe call, makes
    // no write of its own, and renders the guest page after it.
    const src = readFileSync("src/app/[vanity]/page.tsx", "utf8");
    assert.match(src, /await recordFirstVisitSafely\(row\.pathKey\)/);
    assert.doesNotMatch(src, /\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\(|\$executeRaw/, "no write in the page");
    assert.ok(src.indexOf("recordFirstVisitSafely(row.pathKey)") < src.indexOf("<LiveGuestPage"), "the page renders after the call");
  });
});
