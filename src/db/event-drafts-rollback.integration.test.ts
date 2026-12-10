import { test, describe, after, mock } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

// WRITE-THEN-FAIL ROLLBACK, PINNED PER COMMAND - M1a slice A2 (addendum 12.41
// and 12.43, ruling 4).
//
// WHY THIS FILE IS SEPARATE. `runCommand` COMMITS a transaction whose callback
// RETURNS a failure (open engineering item 1), so every A2 command that writes
// before it can fail must THROW instead of returning - the A1 publishEvent
// pattern. Proving that needs a failure injected AFTER the write, which means
// mocking the conversion the save and the claim both call. A mock must be
// registered before the module under test is imported, so this cannot share a
// process with the main suite, which imports the real thing.
//
// WHAT EACH TEST ASSERTS: not the error, but that NOTHING SURVIVED. If a
// command ever returns a failure from inside execute instead of throwing, the
// half-written row is what fails these tests.

const url = process.env.TEST_DATABASE_URL;
const prisma = url ? new PrismaClient({ datasources: { db: { url } } }) : null;

if (url && !process.env.ANON_DRAFT_IP_HASH_SECRET) {
  process.env.ANON_DRAFT_IP_HASH_SECRET = "a2-rollback-secret-" + "0".repeat(32);
}
// The anonymous draft token is signed with this secret, as in the main drafts
// suite; without it every anonymous draft here failed to start (§12.137).
if (url && !process.env.ANON_DRAFT_TOKEN_SECRET) {
  process.env.ANON_DRAFT_TOKEN_SECRET = "a2-token-secret-" + "0".repeat(32);
}

/** Flipped by a test: the conversion fails AFTER the command has written. */
let conversionExplodes = false;

if (url) {
  const real = await import("../commands/events/convertDraft.ts");
  mock.module("@/commands/events/convertDraft", {
    namedExports: {
      convertLockedDraft: async (...args: Parameters<typeof real.convertLockedDraft>) => {
        if (conversionExplodes) throw new Error("injected conversion failure");
        return real.convertLockedDraft(...args);
      },
    },
  });
}

const commands = url ? await import("../commands/events/index.ts") : null;
const draftToken = url ? await import("../domain/draftToken.ts") : null;

describe("A2 write-then-fail rollback (integration)", { skip: !url && "TEST_DATABASE_URL not set" }, () => {
  const db = prisma!;
  const uid = () => "rb" + Math.random().toString(36).slice(2, 12);
  const draftIds: string[] = [];
  const eventIds: string[] = [];

  after(async () => {
    if (!url) return;
    if (draftIds.length) {
      await db.$executeRawUnsafe(`DELETE FROM daali_event_drafts WHERE "id" = ANY($1::text[])`, draftIds);
    }
    if (eventIds.length) {
      await db.$executeRawUnsafe(`DELETE FROM daali_vanity_paths WHERE "daaliEventId" = ANY($1::text[])`, eventIds);
      await db.$executeRawUnsafe(`DELETE FROM daali_events WHERE "id" = ANY($1::text[])`, eventIds);
    }
    await db.$disconnect();
  });

  async function row(id: string) {
    const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT * FROM daali_event_drafts WHERE "id" = $1`, id,
    );
    return rows[0] ?? null;
  }

  /** An anonymous draft, complete, not yet converted. */
  async function anonymousCompleteDraft(): Promise<{ id: string; token: string; hash: string }> {
    // Derived, as the route derives it: there is no random token any more.
    const token = draftToken!.deriveDraftToken("rb-" + Math.random().toString(36).slice(2) + "-fixture-key");
    const hash = draftToken!.hashDraftToken(token);
    const id = uid();
    await db.$executeRawUnsafe(
      `INSERT INTO daali_event_drafts
         ("id","source","anonTokenHash","expiresAt","title","startsAt","timezone","lastSavedAt","updatedAt")
       VALUES ($1,'FLYER'::daali_event_draft_source,$2,$3,$4,$5,$6,$7,$7)`,
      id, hash, new Date(Date.now() + 7 * 86400000),
      "Rollback fixture", new Date("2026-12-12T19:00:00Z"), "America/New_York", new Date(),
    );
    draftIds.push(id);
    return { id, token, hash };
  }

  async function makeOwned(id: string, user: string) {
    await db.$executeRawUnsafe(
      `UPDATE daali_event_drafts
          SET "ownerUserId" = $2, "claimedAt" = $3, "anonTokenHash" = NULL, "expiresAt" = NULL
        WHERE "id" = $1`, id, user, new Date(),
    );
  }

  test("updateDraft: a failure AFTER the save rolls the save back", async () => {
    const user = uid();
    const { id } = await anonymousCompleteDraft();
    await makeOwned(id, user);
    const before = await row(id);

    conversionExplodes = true;
    try {
      await assert.rejects(
        commands!.updateDraft(
          { draftId: id, patch: { venueName: "Written then rolled back" } },
          { actor: { kind: "HUMAN", userId: user } },
        ),
        /injected conversion failure/,
      );
    } finally {
      conversionExplodes = false;
    }

    const after2 = await row(id);
    assert.equal(after2!.venueName, null, "THE SAVE SURVIVED A FAILED CONVERSION");
    assert.equal(after2!.eventId, null);
    assert.equal(
      (after2!.lastSavedAt as Date).toISOString(),
      (before!.lastSavedAt as Date).toISOString(),
      "lastSavedAt moved although the save rolled back",
    );
    assert.equal(await db.daaliEvent.count({ where: { organizerUserId: user } }), 0, "a half-made event committed");
  });

  test("claimDraft: a failure AFTER the claim rolls the claim back", async () => {
    const user = uid();
    const { id, hash } = await anonymousCompleteDraft();

    conversionExplodes = true;
    try {
      await assert.rejects(
        commands!.claimDraft(
          { draftId: id, anonTokenHash: hash },
          { actor: { kind: "HUMAN", userId: user } },
        ),
        /injected conversion failure/,
      );
    } finally {
      conversionExplodes = false;
    }

    const after2 = await row(id);
    assert.equal(after2!.ownerUserId, null, "THE CLAIM SURVIVED A FAILED CONVERSION");
    assert.equal(after2!.anonTokenHash, hash, "the token hash was retired by a rolled-back claim");
    assert.ok(after2!.expiresAt !== null, "the expiry was cleared by a rolled-back claim");
    assert.equal(after2!.claimedAt, null);
    assert.equal(await db.daaliEvent.count({ where: { organizerUserId: user } }), 0);
  });

  test("and with the conversion working, the same claim commits all four effects", async () => {
    const user = uid();
    const { id, hash } = await anonymousCompleteDraft();

    const result = await commands!.claimDraft(
      { draftId: id, anonTokenHash: hash },
      { actor: { kind: "HUMAN", userId: user } },
    );
    assert.equal(result.ok, true);
    if (result.ok && result.data.eventId) eventIds.push(result.data.eventId);

    const after2 = await row(id);
    assert.equal(after2!.ownerUserId, user);
    assert.equal(after2!.anonTokenHash, null);
    assert.equal(after2!.expiresAt, null);
    assert.ok(after2!.eventId !== null);
  });

  test("deleteDraft fails BEFORE it writes, so there is nothing to roll back", async () => {
    // §12.127 small detail 6: a converted draft is still deletable until it is
    // PUBLISHED, so the refusal this checks is a published event's.
    const user = uid();
    const { id } = await anonymousCompleteDraft();
    await makeOwned(id, user);

    const converted = await commands!.updateDraft(
      { draftId: id, patch: {} },
      { actor: { kind: "HUMAN", userId: user } },
    );
    assert.equal(converted.ok, true);
    const eventId = converted.ok ? converted.data.eventId : null;
    assert.ok(eventId, "the complete draft converted");
    eventIds.push(eventId!);
    await prisma!.daaliEvent.update({ where: { id: eventId! }, data: { status: "PUBLISHED", publishedAt: new Date() } });

    const refused = await commands!.deleteDraft({ draftId: id }, { actor: { kind: "HUMAN", userId: user } });
    assert.equal(refused.ok, false);
    if (!refused.ok) assert.equal(refused.code, "ILLEGAL_TRANSITION");
    assert.ok(await row(id), "a refused delete removed the row anyway");
    assert.ok(await prisma!.daaliEvent.findUnique({ where: { id: eventId! } }), "a refused delete removed the event anyway");
  });

  test("createDraft: a refused create leaves no row and no extra allowance", async () => {
    const quota = await import("./anonDraftQuota.ts");
    const ip = "198.51.100.77";
    const ipHash = quota.hashIp(ip);
    const day = quota.utcWindowDay(new Date());
    const limit = quota.anonDraftLimit();
    await db.$executeRawUnsafe(
      `INSERT INTO daali_anon_draft_quota ("ipHash","windowDay","count","updatedAt")
       VALUES ($1,$2::date,$3,$4) ON CONFLICT ("ipHash","windowDay") DO UPDATE SET "count" = $3`,
      ipHash, day, limit, new Date(),
    );

    const before = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_event_drafts`,
    );
    // Derived, as the route derives it: there is no random token any more.
    const token = draftToken!.deriveDraftToken("rb-" + Math.random().toString(36).slice(2) + "-fixture-key");
    const refused = await commands!.createDraft(
      { source: "FLYER", anonTokenHash: draftToken!.hashDraftToken(token), ipHash },
      { actor: { kind: "HUMAN" } },
    );
    assert.equal(refused.ok, false);
    if (!refused.ok) assert.equal(refused.code, "RATE_LIMITED");

    const after2 = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_event_drafts`,
    );
    assert.equal(Number(after2[0].count), Number(before[0].count), "a refused create left a row");
    const counted = await db.$queryRawUnsafe<{ count: number }[]>(
      `SELECT "count" FROM daali_anon_draft_quota WHERE "ipHash" = $1 AND "windowDay" = $2::date`,
      ipHash, day,
    );
    assert.equal(Number(counted[0].count), limit, "the refused attempt inflated the counter");
    await db.$executeRawUnsafe(`DELETE FROM daali_anon_draft_quota WHERE "ipHash" = $1`, ipHash);
  });
});
