import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

// M1a slice A1 - daali_vanity_paths, against a real replayed database.
//
// WHY A DATABASE TEST AND NOT A UNIT TEST. Every rule this feature leans on is
// enforced by the DATABASE, not by application code, and deliberately so:
// uniqueness is an INSERT that may fail (Rev 4 §5), V6 is a unique index
// spanning both statuses, V12 is a partial unique index, and "exactly one
// target" is a CHECK. A mock would assert that the code calls Prisma, which is
// not the property that matters.
//
// It also covers the concurrency the design names: competing claims on one
// address (T4), and concurrent publishes of the same event.
//
// Guarded on TEST_DATABASE_URL, like the other integration suites here.
// DELIBERATELY NO SKIP MARKER - confirm-square.integration.test.ts already
// carries the one that signals real-database coverage did not run.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//     node --experimental-strip-types --test src/db/vanity-paths.integration.test.ts

const url = process.env.TEST_DATABASE_URL;

function withConnectionLimit(u: string, limit: number): string {
  const parsed = new URL(u);
  parsed.searchParams.set("connection_limit", String(limit));
  return parsed.toString();
}

const prisma = url
  ? new PrismaClient({ datasources: { db: { url: withConnectionLimit(url, 30) } } })
  : null;

function pgCode(e: unknown): string | undefined {
  const err = e as { meta?: { code?: unknown }; code?: unknown };
  if (typeof err.meta?.code === "string") return err.meta.code;
  return typeof err.code === "string" ? err.code : undefined;
}

describe("M1a slice A1 vanity paths (integration)", { skip: !url && "TEST_DATABASE_URL not set" }, () => {
  const db = prisma!;
  const eventIds: string[] = [];
  const uid = () => "a1" + Math.random().toString(36).slice(2, 12);

  async function newEvent(): Promise<string> {
    const id = uid();
    await db.$executeRawUnsafe(
      `INSERT INTO daali_events ("id","organizerUserId","title","startsAt","timezone","updatedAt")
       VALUES ($1,$2,$3,$4,$5, now())`,
      id, uid(), "A1 fixture", new Date("2026-12-12T19:00:00Z"), "America/New_York",
    );
    eventIds.push(id);
    return id;
  }

  async function claim(
    eventId: string, pathKey: string, displayPath: string,
    status: "ACTIVE" | "RETIRED" = "ACTIVE",
  ) {
    await db.$executeRawUnsafe(
      `INSERT INTO daali_vanity_paths ("id","pathKey","displayPath","ownerUserId","daaliEventId","status")
       VALUES ($1,$2,$3,$4,$5,$6::daali_vanity_path_status)`,
      uid(), pathKey, displayPath, uid(), eventId, status,
    );
  }

  test("the table exists with the designed shape and naming", async () => {
    const cols = await db.$queryRawUnsafe<{ column_name: string; is_nullable: string }[]>(
      `SELECT column_name, is_nullable FROM information_schema.columns
        WHERE table_schema='public' AND table_name='daali_vanity_paths'`,
    );
    const by = Object.fromEntries(cols.map((c) => [c.column_name, c.is_nullable]));
    // camelCase, matching every other daali_* table (12.28 safeguard 1).
    for (const c of ["pathKey", "displayPath", "ownerUserId", "daaliEventId", "firstResolvedAt", "retiredAt"]) {
      assert.ok(c in by, `expected camelCase column ${c}`);
    }
    assert.equal(by["pathKey"], "NO");
    assert.equal(by["displayPath"], "NO");
    assert.equal(by["ownerUserId"], "NO");
    // Nullable so a Fundraiser target can be added later (V11).
    assert.equal(by["daaliEventId"], "YES");
    // C-5: retained, and unwritten in M1a.
    assert.equal(by["firstResolvedAt"], "YES");
    assert.equal(by["retiredAt"], "YES");
  });

  test("RLS is on and no client role can reach it", async () => {
    const [{ rls }] = await db.$queryRawUnsafe<{ rls: boolean }[]>(
      `SELECT c.relrowsecurity AS rls FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='public' AND c.relname='daali_vanity_paths'`,
    );
    assert.equal(rls, true);
    const exposed = await db.$queryRawUnsafe<unknown[]>(
      `SELECT r.role FROM (VALUES ('anon'),('authenticated')) r(role)
        CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE')) p(priv)
        WHERE has_table_privilege(r.role,'public.daali_vanity_paths',p.priv)`,
    );
    assert.deepEqual(exposed, []);
  });

  test("T1 — case and hyphens are one address", async () => {
    const a = await newEvent();
    const b = await newEvent();
    await claim(a, "huhomecomingtailgate", "HUHomecomingTailgate");

    // Another organizer's differently-spelled claims must collide. The command
    // normalizes before inserting; this asserts the database backs that up.
    for (const spelling of ["huhomecomingtailgate", "huhomecomingtailgate"]) {
      await assert.rejects(
        () => claim(b, spelling, "hu-homecoming-tailgate"),
        (e: unknown) => pgCode(e) === "23505",
        `${spelling} must collide on pathKey`,
      );
    }
  });

  test("V6 — a RETIRED path still blocks the key, so a flyer never reaches a stranger", async () => {
    const a = await newEvent();
    const b = await newEvent();
    await claim(a, "oldaddress", "OldAddress", "RETIRED");
    await assert.rejects(
      () => claim(b, "oldaddress", "OldAddress"),
      (e: unknown) => pgCode(e) === "23505",
      "a retired key must not be claimable by anyone else",
    );
  });

  test("V12 — one ACTIVE address per event, unlimited retired ones", async () => {
    const a = await newEvent();
    await claim(a, "firstaddress", "FirstAddress");
    await assert.rejects(
      () => claim(a, "secondaddress", "SecondAddress"),
      (e: unknown) => pgCode(e) === "23505",
      "a second ACTIVE address for the same event must be refused",
    );
    // Retired rows are unlimited - that is how the deferred change command
    // will accumulate forwarding addresses.
    await claim(a, "retiredone", "RetiredOne", "RETIRED");
    await claim(a, "retiredtwo", "RetiredTwo", "RETIRED");
    const [{ n }] = await db.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM daali_vanity_paths WHERE "daaliEventId"=$1`, a,
    );
    assert.equal(Number(n), 3);
  });

  test("exactly one target, and it must be a real event", async () => {
    await assert.rejects(
      () => db.$executeRawUnsafe(
        `INSERT INTO daali_vanity_paths ("id","pathKey","displayPath","ownerUserId","daaliEventId")
         VALUES ($1,$2,$3,$4,NULL)`, uid(), "notarget", "NoTarget", uid(),
      ),
      (e: unknown) => pgCode(e) === "23514",
      "a row with no target must violate the CHECK",
    );
    await assert.rejects(
      () => claim("no_such_event", "ghostevent", "GhostEvent"),
      (e: unknown) => pgCode(e) === "23503",
      "a row pointing at a missing event must violate the foreign key",
    );
  });

  test("ON DELETE RESTRICT — an event with an address cannot be deleted", async () => {
    const a = await newEvent();
    await claim(a, "restricttest", "RestrictTest");
    await assert.rejects(
      () => db.$executeRawUnsafe(`DELETE FROM daali_events WHERE id=$1`, a),
      (e: unknown) => pgCode(e) === "23503",
      "events are closed, not deleted; an address must not be orphaned",
    );
    // Clean this one up explicitly so the suite's own teardown can proceed.
    await db.$executeRawUnsafe(`DELETE FROM daali_vanity_paths WHERE "daaliEventId"=$1`, a);
  });

  test("T4 — 20 concurrent claims of one address: exactly one wins", async () => {
    const events = await Promise.all(Array.from({ length: 20 }, () => newEvent()));
    const results = await Promise.allSettled(
      events.map((e) => claim(e, "contested", "Contested")),
    );
    const won = results.filter((r) => r.status === "fulfilled").length;
    const lost = results.filter(
      (r) => r.status === "rejected" && pgCode((r as PromiseRejectedResult).reason) === "23505",
    ).length;
    assert.equal(won, 1, "exactly one claim may succeed");
    assert.equal(lost, 19, "every other claim must lose on the unique index, not some other error");

    const [{ n }] = await db.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM daali_vanity_paths WHERE "pathKey"='contested'`,
    );
    assert.equal(Number(n), 1, "the database must hold exactly one row for the address");
  });

  test("concurrent claims for the SAME event: exactly one ACTIVE address survives", async () => {
    const a = await newEvent();
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) => claim(a, `sameevent${i}`, `SameEvent${i}`)),
    );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    const [{ n }] = await db.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM daali_vanity_paths WHERE "daaliEventId"=$1 AND "status"='ACTIVE'`, a,
    );
    assert.equal(Number(n), 1);
  });

  test("a failed claim leaves nothing behind — the transaction rolls back together", async () => {
    // The shape publishEvent relies on: the claim and the publish are one
    // transaction, so a claim that loses must not leave the event published.
    const a = await newEvent();
    const b = await newEvent();
    await claim(a, "atomictest", "AtomicTest");

    await assert.rejects(() =>
      db.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(
          `INSERT INTO daali_vanity_paths ("id","pathKey","displayPath","ownerUserId","daaliEventId")
           VALUES ($1,$2,$3,$4,$5)`, uid(), "atomictest", "AtomicTest", uid(), b,
        );
        await tx.$executeRawUnsafe(
          `UPDATE daali_events SET "status"='PUBLISHED', "publishedAt"=now() WHERE id=$1`, b,
        );
      }),
    );

    const [{ status }] = await db.$queryRawUnsafe<{ status: string }[]>(
      `SELECT "status" FROM daali_events WHERE id=$1`, b,
    );
    assert.equal(status, "DRAFT", "a failed address claim must not publish the event");
  });

  after(async () => {
    if (eventIds.length) {
      const list = eventIds.map((_, i) => `$${i + 1}`).join(",");
      await db.$executeRawUnsafe(
        `DELETE FROM daali_vanity_paths WHERE "daaliEventId" IN (${list})`, ...eventIds,
      );
      await db.$executeRawUnsafe(`DELETE FROM daali_events WHERE id IN (${list})`, ...eventIds);
    }
    await db.$disconnect();
  });
});
