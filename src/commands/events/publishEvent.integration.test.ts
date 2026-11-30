import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { publishEvent } from "@/commands/events/publishEvent";
import { fail, type ActorContext } from "@/lib/commands/types";
import { runCommand } from "@/lib/commands/runCommand";

// M1a slice A1 — the REAL publishEvent against a real replayed database.
//
// WHY THIS FILE EXISTS. vanity-paths.integration.test.ts proves the database
// rules by inserting rows directly. That is necessary and not sufficient: it
// cannot prove the COMMAND leaves the right state behind when something fails
// halfway. The bug this suite was written for could not be seen any other way —
// `runCommand` wraps `execute` in `prisma.$transaction`, which COMMITS when the
// callback RESOLVES, so returning a failure after the claim committed the
// claim and left a public address owned by an unpublished event.
//
// Every test here therefore asserts BOTH sides: what the caller is told, and
// what the database is left holding.
//
// Needs the alias loader, because the command imports '@/...':
//   npm run test:db:up
//   TEST_DATABASE_URL=... node --experimental-strip-types \
//     --import ./scripts/test-alias-only.mjs --test \
//     src/commands/events/publishEvent.integration.test.ts

const url = process.env.TEST_DATABASE_URL;

function withConnectionLimit(u: string, limit: number): string {
  const parsed = new URL(u);
  parsed.searchParams.set("connection_limit", String(limit));
  return parsed.toString();
}

const prisma = url
  ? new PrismaClient({ datasources: { db: { url: withConnectionLimit(url, 30) } } })
  : null;

describe("publishEvent with a page address (integration)", { skip: !url && "TEST_DATABASE_URL not set" }, () => {
  const db = prisma!;
  const eventIds: string[] = [];
  const uid = () => "pe" + Math.random().toString(36).slice(2, 12);
  const human = (userId: string): ActorContext => ({ kind: "HUMAN", userId });

  async function newDraft(ownerUserId = uid()): Promise<{ id: string; owner: string }> {
    const id = uid();
    await db.$executeRawUnsafe(
      `INSERT INTO daali_events ("id","organizerUserId","title","startsAt","timezone","updatedAt")
       VALUES ($1,$2,$3,$4,$5, now())`,
      id, ownerUserId, "Skyline All-White Day Party",
      new Date("2026-12-12T19:00:00Z"), "America/New_York",
    );
    eventIds.push(id);
    return { id, owner: ownerUserId };
  }

  const stateOf = async (id: string) => {
    const [row] = await db.$queryRawUnsafe<{ status: string; slug: string | null }[]>(
      `SELECT "status", "slug" FROM daali_events WHERE id=$1`, id,
    );
    return row;
  };
  const pathsFor = async (id: string) =>
    db.$queryRawUnsafe<{ pathKey: string; displayPath: string; status: string }[]>(
      `SELECT "pathKey","displayPath","status" FROM daali_vanity_paths WHERE "daaliEventId"=$1`, id,
    );
  const rowsForKey = async (key: string) => {
    const [r] = await db.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM daali_vanity_paths WHERE "pathKey"=$1`, key,
    );
    return Number(r.n);
  };

  // ── the happy path ──────────────────────────────────────────────────────
  test("success commits BOTH the publish and the claim", async () => {
    const { id, owner } = await newDraft();
    const res = await publishEvent(
      { eventId: id, displayPath: "SkylineAllWhite" },
      { actor: human(owner) },
    );
    assert.equal(res.ok, true, JSON.stringify(res));
    if (!res.ok) return;

    assert.equal(res.data.vanityPath, "SkylineAllWhite", "casing must survive for the flyer");
    assert.ok(res.data.slug, "the generated slug is still assigned and returned");
    assert.ok(res.data.slug.startsWith("skyline-all-white-day-party-"), res.data.slug);

    const ev = await stateOf(id);
    assert.equal(ev.status, "PUBLISHED");
    assert.equal(ev.slug, res.data.slug, "the slug is an independent path, not the address");

    const paths = await pathsFor(id);
    assert.equal(paths.length, 1);
    assert.equal(paths[0].pathKey, "skylineallwhite", "stored normalized");
    assert.equal(paths[0].displayPath, "SkylineAllWhite", "stored as typed");
    assert.equal(paths[0].status, "ACTIVE");
  });

  // ── the bug this suite exists for ───────────────────────────────────────
  test("address taken: the event stays DRAFT and NO vanity row is left behind", async () => {
    const first = await newDraft();
    const ok1 = await publishEvent(
      { eventId: first.id, displayPath: "ContestedAddress" },
      { actor: human(first.owner) },
    );
    assert.equal(ok1.ok, true);

    const second = await newDraft();
    const res = await publishEvent(
      { eventId: second.id, displayPath: "contested-address" }, // same key, different spelling
      { actor: human(second.owner) },
    );

    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.equal(res.code, "VANITY_PATH_TAKEN");

    const ev = await stateOf(second.id);
    assert.equal(ev.status, "DRAFT", "a failed claim must not publish the event");
    assert.equal(ev.slug, null, "and must not assign a slug");
    assert.deepEqual(await pathsFor(second.id), [], "and must leave no claimed address");
    assert.equal(await rowsForKey("contestedaddress"), 1, "only the winner's row exists");
  });

  // ── the two unique indexes mean opposite things ─────────────────────────
  test("two concurrent publishes of the SAME event do not report 'address taken'", async () => {
    const { id, owner } = await newDraft();
    const results = await Promise.all([
      publishEvent({ eventId: id, displayPath: "RaceOne" }, { actor: human(owner) }),
      publishEvent({ eventId: id, displayPath: "RaceTwo" }, { actor: human(owner) }),
    ]);

    const wins = results.filter((r) => r.ok);
    const losses = results.filter((r) => !r.ok);
    assert.equal(wins.length + losses.length, 2);

    // Whoever loses must NOT be told their address is taken — it is not. Their
    // event is simply being published twice at once.
    for (const l of losses) {
      if (l.ok) continue;
      assert.notEqual(
        l.code, "VANITY_PATH_TAKEN",
        "a same-event race must not masquerade as an address collision",
      );
      assert.equal(l.code, "CONFLICT");
    }

    const paths = await pathsFor(id);
    assert.equal(paths.length, 1, "exactly one address survives");
    assert.equal(paths.filter((p) => p.status === "ACTIVE").length, 1);
    const ev = await stateOf(id);
    assert.equal(ev.status, "PUBLISHED");
  });

  // ── the double click ────────────────────────────────────────────────────
  test("a double click — same event, same address, twice at once — publishes once and tells both callers so", async () => {
    // The realistic accident, not an exotic race. The second INSERT blocks on
    // the unique index until the first transaction finishes, then raises. Which
    // index raises is PostgreSQL's choice; either way the cause is the same
    // event, so neither caller may be told that somebody else holds the
    // address. The answer is read AFTER the rollback, because inside the aborted
    // transaction PostgreSQL answers 25P02 to every query.
    const { id, owner } = await newDraft();
    const results = await Promise.all([
      publishEvent({ eventId: id, displayPath: "DoubleClickDay" }, { actor: human(owner) }),
      publishEvent({ eventId: id, displayPath: "DoubleClickDay" }, { actor: human(owner) }),
    ]);

    for (const r of results) {
      if (!r.ok) {
        assert.notEqual(
          r.code, "VANITY_PATH_TAKEN",
          "the organizer's own double click must never be reported as somebody else's address",
        );
      }
      assert.equal(r.ok, true, `both callers asked for exactly what happened: ${JSON.stringify(r)}`);
    }
    if (!results[0].ok || !results[1].ok) return;

    assert.deepEqual(
      results[1].data, results[0].data,
      "both callers are told the same committed truth, not two different stories",
    );
    assert.equal(results[0].data.vanityPath, "DoubleClickDay");

    // exactly one claim, no duplicates, no orphans
    const paths = await pathsFor(id);
    assert.equal(paths.length, 1, "exactly one vanity row for the event");
    assert.equal(paths[0].status, "ACTIVE");
    assert.equal(paths[0].pathKey, "doubleclickday");
    assert.equal(await rowsForKey("doubleclickday"), 1, "the address is claimed exactly once");

    const ev = await stateOf(id);
    assert.equal(ev.status, "PUBLISHED", "the event is published");
    assert.equal(ev.slug, results[0].data.slug, "with the slug both callers were given");
  });

  test("two DIFFERENT events competing for one address: one wins, the loser is clean", async () => {
    const a = await newDraft();
    const b = await newDraft();
    const [ra, rb] = await Promise.all([
      publishEvent({ eventId: a.id, displayPath: "OnlyOneWins" }, { actor: human(a.owner) }),
      publishEvent({ eventId: b.id, displayPath: "OnlyOneWins" }, { actor: human(b.owner) }),
    ]);

    const wins = [ra, rb].filter((r) => r.ok);
    assert.equal(wins.length, 1, "exactly one event may take the address");
    assert.equal(await rowsForKey("onlyonewins"), 1);

    const loserId = ra.ok ? b.id : a.id;
    const loser = [ra, rb].find((r) => !r.ok)!;
    assert.equal(loser.ok, false);
    if (!loser.ok) assert.equal(loser.code, "VANITY_PATH_TAKEN");
    const ev = await stateOf(loserId);
    assert.equal(ev.status, "DRAFT", "the loser must remain unpublished");
    assert.deepEqual(await pathsFor(loserId), []);
  });

  // ── authorization ───────────────────────────────────────────────────────
  test("a non-owner is refused and claims nothing", async () => {
    const { id } = await newDraft();
    const res = await publishEvent(
      { eventId: id, displayPath: "StrangerAddress" },
      { actor: human(uid()) }, // somebody else
    );
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.code, "FORBIDDEN");

    assert.equal(await rowsForKey("strangeraddress"), 0, "no address may be claimed");
    const ev = await stateOf(id);
    assert.equal(ev.status, "DRAFT");
  });

  // ── idempotency ─────────────────────────────────────────────────────────
  test("the same idempotency key replays the same result, claiming once", async () => {
    const { id, owner } = await newDraft();
    const key = uid();
    const first = await publishEvent(
      { eventId: id, displayPath: "ReplayAddress" },
      { actor: human(owner), idempotencyKey: key },
    );
    const second = await publishEvent(
      { eventId: id, displayPath: "ReplayAddress" },
      { actor: human(owner), idempotencyKey: key },
    );
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    if (first.ok && second.ok) {
      assert.deepEqual(second.data, first.data, "a replay returns the recorded payload");
    }
    assert.equal(await rowsForKey("replayaddress"), 1, "the address is claimed exactly once");
  });

  test("the same key with a DIFFERENT address conflicts, and claims nothing new", async () => {
    // NOTE ON THE CODE. runCommand's own IDEMPOTENCY_KEY_CONFLICT is
    // STRUCTURALLY UNREACHABLE for this command: the key is recorded only on
    // success, success means the event is published, and the published event
    // short-circuits before runCommand is ever called. The protection it exists
    // to give — never tell a caller their work happened when it did not — is
    // enforced by publishEvent's own address comparison instead, and that is
    // what this asserts. The important property is identical: a caller asking
    // for a different address is NOT told ok, and nothing of theirs is claimed.
    const { id, owner } = await newDraft();
    const key = uid();
    const first = await publishEvent(
      { eventId: id, displayPath: "KeyFirstAddress" },
      { actor: human(owner), idempotencyKey: key },
    );
    assert.equal(first.ok, true);

    const second = await publishEvent(
      { eventId: id, displayPath: "KeySecondAddress" },
      { actor: human(owner), idempotencyKey: key },
    );
    assert.equal(second.ok, false, "a different address must never report success");
    if (!second.ok) assert.equal(second.code, "CONFLICT");
    assert.equal(await rowsForKey("keysecondaddress"), 0, "the second address must not be claimed");
    assert.equal(await rowsForKey("keyfirstaddress"), 1);

    // And without any idempotency key at all, the same protection holds.
    const third = await publishEvent(
      { eventId: id, displayPath: "KeyThirdAddress" },
      { actor: human(owner) },
    );
    assert.equal(third.ok, false);
    assert.equal(await rowsForKey("keythirdaddress"), 0);
  });

  // ── refused before anything opens a transaction ─────────────────────────
  test("invalid and reserved addresses never reach the database", async () => {
    const cases: [string, string][] = [
      ["sky line", "VANITY_PATH_INVALID"],
      ["sky.line", "VANITY_PATH_INVALID"],
      ["-leading", "VANITY_PATH_INVALID"],
      ["abc", "VANITY_PATH_INVALID"],
      ["", "VANITY_PATH_INVALID"],
      ["login", "VANITY_PATH_RESERVED"],
      ["merch", "VANITY_PATH_RESERVED"],
      ["sign-in", "VANITY_PATH_RESERVED"],
    ];
    const before = await db.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM daali_vanity_paths`,
    );

    for (const [displayPath, code] of cases) {
      const { id, owner } = await newDraft();
      const res = await publishEvent({ eventId: id, displayPath }, { actor: human(owner) });
      assert.equal(res.ok, false, `${JSON.stringify(displayPath)} must be refused`);
      if (!res.ok) assert.equal(res.code, code, `${JSON.stringify(displayPath)}`);
      const ev = await stateOf(id);
      assert.equal(ev.status, "DRAFT", `${JSON.stringify(displayPath)} must not publish`);
    }

    const after_ = await db.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM daali_vanity_paths`,
    );
    assert.equal(
      Number(after_[0].n), Number(before[0].n),
      "not one vanity row may be written by a refused address",
    );
  });

  // ── the hazard itself, demonstrated ─────────────────────────────────────
  test("runCommand COMMITS a returned failure — which is why publishEvent throws", async () => {
    // This is not a test of publishEvent. It pins the behaviour publishEvent
    // works around, so that if runCommand is ever changed to roll back on a
    // returned failure, this test fails and the sentinel in publishEvent can be
    // removed deliberately rather than discovered later.
    //
    // prisma.$transaction(fn) commits when fn RESOLVES. runCommand returns a
    // failed CommandResult normally, so anything `execute` already wrote is
    // committed with it.
    const { id } = await newDraft();
    const marker = "rollbackproof";

    const res = await runCommand<{ eventId: string }, { eventId: string }>({
      name: "publishEventRollbackProof",
      input: { eventId: id },
      ctx: { actor: human(uid()), idempotencyKey: uid() },
      eventId: id,
      execute: async (tx) => {
        await tx.daaliVanityPath.create({
          data: {
            pathKey: marker, displayPath: marker,
            ownerUserId: uid(), daaliEventId: id, status: "ACTIVE",
          },
        });
        return fail("CONFLICT", "deliberate failure after a write");
      },
    });

    assert.equal(res.ok, false, "the caller is told it failed");
    assert.equal(
      await rowsForKey(marker), 1,
      "and yet the write SURVIVED — a returned failure commits. This is the hazard.",
    );

    // Throwing, by contrast, rolls the same write back.
    const thrown = await runCommand<{ eventId: string }, { eventId: string }>({
      name: "publishEventRollbackProof2",
      input: { eventId: id },
      ctx: { actor: human(uid()), idempotencyKey: uid() },
      eventId: id,
      execute: async (tx) => {
        await tx.daaliVanityPath.create({
          data: {
            pathKey: marker + "two", displayPath: marker + "two",
            ownerUserId: uid(), daaliEventId: id, status: "RETIRED",
          },
        });
        throw new Error("deliberate throw after a write");
      },
    }).then(() => "resolved", () => "threw");

    assert.equal(thrown, "threw");
    assert.equal(
      await rowsForKey(marker + "two"), 0,
      "a throw rolls the write back — which is what publishEvent relies on",
    );
  });

  after(async () => {
    if (eventIds.length) {
      const list = eventIds.map((_, i) => `$${i + 1}`).join(",");
      await db.$executeRawUnsafe(
        `DELETE FROM daali_command_executions WHERE "eventId" IN (${list})`, ...eventIds,
      );
      await db.$executeRawUnsafe(
        `DELETE FROM daali_vanity_paths WHERE "daaliEventId" IN (${list})`, ...eventIds,
      );
      await db.$executeRawUnsafe(`DELETE FROM daali_events WHERE id IN (${list})`, ...eventIds);
    }
    await db.$disconnect();
  });
});
