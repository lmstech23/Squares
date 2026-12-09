import { test, describe, after, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";

// M1a slice A2 - drafts before sign-in, against a real replayed database.
//
// WHY A DATABASE TEST. Nearly every guarantee this slice makes is enforced by
// the database or by concurrency, not by a branch in application code: exactly
// one ownership mechanism is a CHECK, "anonymous means an expiry" is a CHECK,
// one-event-per-draft is a row lock with a unique index behind it, and the
// per-IP limit is an insert-or-increment. A mock would assert that the code
// calls Prisma, which is not the property that matters.
//
// IT EXERCISES THE COMMANDS AND THE ROUTE HANDLERS (12.42, ruling 7), not SQL
// equivalents of them. Only Supabase auth is faked, because createClient()
// calls next/headers cookies(), which throws outside a request scope.
// Everything else - Prisma, the transactions, the constraints, the cookies the
// handlers set - is real.
//
// Guarded on TEST_DATABASE_URL, like the other integration suites here.
// DELIBERATELY NO SKIP MARKER - confirm-square.integration.test.ts already
// carries the one that signals real-database coverage did not run.
//
//   npm run test:db:up
//   DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//   DIRECT_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//   TEST_DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//   ANON_DRAFT_IP_HASH_SECRET=0123456789abcdef0123456789abcdef \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test \
//       src/db/event-drafts.integration.test.ts

const url = process.env.TEST_DATABASE_URL;

function withConnectionLimit(u: string, limit: number): string {
  const parsed = new URL(u);
  parsed.searchParams.set("connection_limit", String(limit));
  return parsed.toString();
}

const prisma = url
  ? new PrismaClient({ datasources: { db: { url: withConnectionLimit(url, 30) } } })
  : null;

// The hashing secret is required by design: a missing one fails the request
// rather than disabling the limit. The suite supplies one when the harness has
// not.
// Both secrets are required by design: a missing one fails the request rather
// than disabling anything (12.44, ruling 5). The suite supplies them when the
// harness has not.
if (url && !process.env.ANON_DRAFT_IP_HASH_SECRET) {
  process.env.ANON_DRAFT_IP_HASH_SECRET = "a2-ip-secret-" + "0".repeat(32);
}
if (url && !process.env.ANON_DRAFT_TOKEN_SECRET) {
  process.env.ANON_DRAFT_TOKEN_SECRET = "a2-token-secret-" + "0".repeat(32);
}

/** The session the handlers see. Mutable, so a test can sign in and out. */
let currentUser: { id: string } | null = null;
/** Set by the callback tests: what a cancelled or failed sign-in looks like. */
let exchangeFails = false;

if (url) {
  mock.module("@/lib/supabase/server", {
    namedExports: {
      createClient: async () => ({
        auth: {
          getUser: async () => ({ data: { user: currentUser }, error: null }),
          exchangeCodeForSession: async () =>
            exchangeFails
              ? { data: { user: null }, error: { message: "sign-in was cancelled" } }
              : { data: { user: currentUser }, error: null },
        },
      }),
    },
  });
}

const draftsRoute = url ? await import("../app/api/events/drafts/route.ts") : null;
const draftRoute = url ? await import("../app/api/events/drafts/[draftId]/route.ts") : null;
const cronRoute = url ? await import("../app/api/cron/expire-drafts/route.ts") : null;
const commands = url ? await import("../commands/events/index.ts") : null;
const callbackRoute = url ? await import("../app/auth/callback/route.ts") : null;
const draftToken = url ? await import("../domain/draftToken.ts") : null;
const quota = url ? await import("./anonDraftQuota.ts") : null;

describe("M1a slice A2 drafts before sign-in (integration)", { skip: !url && "TEST_DATABASE_URL not set" }, () => {
  const db = prisma!;
  const DRAFT_COOKIE = "daali_draft";
  const uid = () => "a2" + Math.random().toString(36).slice(2, 12);

  const draftIds: string[] = [];
  const eventIds: string[] = [];
  const ipHashes: string[] = [];

  after(async () => {
    if (!url) return;
    // Drafts first: a converted one points at an event.
    if (draftIds.length) {
      await db.$executeRawUnsafe(
        `DELETE FROM daali_event_drafts WHERE "id" = ANY($1::text[])`, draftIds,
      );
    }
    if (eventIds.length) {
      // A1's RESTRICT on a claimed address comes first: one test publishes, and
      // an event with an address cannot be deleted while it holds one. Getting
      // this order wrong is how a cleanup hook fails with 23503 while every
      // test passes - which is the defect scripts/ci-suite.sh exists to catch.
      await db.$executeRawUnsafe(
        `DELETE FROM daali_vanity_paths WHERE "daaliEventId" = ANY($1::text[])`, eventIds,
      );
      await db.$executeRawUnsafe(
        `DELETE FROM daali_events WHERE "id" = ANY($1::text[])`, eventIds,
      );
    }
    if (ipHashes.length) {
      await db.$executeRawUnsafe(
        `DELETE FROM daali_anon_draft_quota WHERE "ipHash" = ANY($1::text[])`, ipHashes,
      );
    }
    await db.$disconnect();
  });

  /** A request carrying a platform address header, and optionally a cookie. */
  function request(
    path: string,
    init: { method?: string; body?: unknown; token?: string | null; ip?: string; idempotencyKey?: string } = {},
  ): Request {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (init.token) headers.cookie = `${DRAFT_COOKIE}=${init.token}`;
    if (init.idempotencyKey) headers["Idempotency-Key"] = init.idempotencyKey;
    headers["x-vercel-forwarded-for"] = init.ip ?? "203.0.113." + Math.floor(Math.random() * 250 + 1);
    return new Request("https://daali.app" + path, {
      method: init.method ?? "GET",
      headers,
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    });
  }

  function cookieFrom(res: Response): { value: string | undefined; maxAge: number | undefined } {
    const c = (res as unknown as { cookies: { get: (n: string) => { value: string } | undefined } }).cookies.get(DRAFT_COOKIE);
    const header = res.headers.get("set-cookie") ?? "";
    const m = /Max-Age=(-?\d+)/i.exec(header);
    return { value: c?.value, maxAge: m ? Number(m[1]) : undefined };
  }

  /** POST /api/events/drafts, through the handler. */
  async function startDraft(
    opts: {
      user?: string | null; token?: string | null; ip?: string; source?: string;
      /** A strong key is minted unless one is given. `null` sends none. */
      idempotencyKey?: string | null;
      body?: unknown;
    } = {},
  ) {
    currentUser = opts.user ? { id: opts.user } : null;
    const key = opts.idempotencyKey === null
      ? undefined
      : (opts.idempotencyKey ?? randomUUID());
    const res = await draftsRoute!.POST(
      request("/api/events/drafts", {
        method: "POST",
        body: opts.body !== undefined ? opts.body : opts.source ? { source: opts.source } : {},
        token: opts.token ?? null,
        ip: opts.ip,
        ...(key ? { idempotencyKey: key } : {}),
      }),
    );
    const json = (await res.clone().json()) as Record<string, unknown>;
    if (typeof json.draftId === "string") draftIds.push(json.draftId);
    return { status: res.status, json, cookie: cookieFrom(res) };
  }

  async function getDraft(draftId: string, opts: { user?: string | null; token?: string | null } = {}) {
    currentUser = opts.user ? { id: opts.user } : null;
    const res = await draftRoute!.GET(request(`/api/events/drafts/${draftId}`, { token: opts.token ?? null }), {
      params: Promise.resolve({ draftId }),
    });
    return { status: res.status, json: (await res.clone().json()) as Record<string, unknown>, cookie: cookieFrom(res) };
  }

  async function saveDraft(
    draftId: string,
    body: Record<string, unknown>,
    opts: { user?: string | null; token?: string | null } = {},
  ) {
    currentUser = opts.user ? { id: opts.user } : null;
    const res = await draftRoute!.PATCH(
      request(`/api/events/drafts/${draftId}`, { method: "PATCH", body, token: opts.token ?? null }),
      { params: Promise.resolve({ draftId }) },
    );
    const json = (await res.clone().json()) as Record<string, unknown>;
    if (typeof json.eventId === "string") eventIds.push(json.eventId);
    return { status: res.status, json, cookie: cookieFrom(res) };
  }

  async function removeDraft(draftId: string, opts: { user?: string | null; token?: string | null } = {}) {
    currentUser = opts.user ? { id: opts.user } : null;
    const res = await draftRoute!.DELETE(
      request(`/api/events/drafts/${draftId}`, { method: "DELETE", token: opts.token ?? null }),
      { params: Promise.resolve({ draftId }) },
    );
    return { status: res.status, json: (await res.clone().json()) as Record<string, unknown> };
  }

  /**
   * Put a network at a known count for today, and remember it for cleanup.
   *
   * CALLED BEFORE EVERY TEST THAT USES AN EXPLICIT ADDRESS. The quota table is
   * keyed by UTC day, so a row survives between runs of this suite - and a
   * previous run that stopped early can leave a network at its ceiling, which
   * then refuses the FIRST create of the next run. Starting from a known count
   * is what makes these tests independent of yesterday.
   */
  async function setQuotaFor(ip: string, count: number): Promise<string> {
    const ipHash = quota!.hashIp(ip);
    if (!ipHashes.includes(ipHash)) ipHashes.push(ipHash);
    await db.$executeRawUnsafe(
      `INSERT INTO daali_anon_draft_quota ("ipHash","windowDay","count","updatedAt")
       VALUES ($1, $2::date, $3, now())
       ON CONFLICT ("ipHash","windowDay") DO UPDATE SET "count" = $3`,
      ipHash, quota!.utcWindowDay(new Date()), count,
    );
    return ipHash;
  }

  async function quotaCountFor(ipHash: string): Promise<number> {
    const rows = await db.$queryRawUnsafe<{ count: number }[]>(
      `SELECT "count" FROM daali_anon_draft_quota WHERE "ipHash" = $1 AND "windowDay" = $2::date`,
      ipHash, quota!.utcWindowDay(new Date()),
    );
    return Number(rows[0]?.count ?? 0);
  }

  async function row(draftId: string) {
    const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT * FROM daali_event_drafts WHERE "id" = $1`, draftId,
    );
    return rows[0] ?? null;
  }

  /**
   * The complete set of details an M1a editor can SEND, for the mapping test.
   *
   * NO COVER FIELDS. A2 accepts none from a browser (12.43, ruling 1), so a
   * fixture carrying them would be testing a request the API refuses. The cover
   * is written the way the upload slice will write it - server-side - in the
   * tests that cover it.
   */
  const COMPLETE = {
    title: "HU Homecoming Tailgate",
    startsAt: "2026-12-12T19:00:00.000Z",
    endsAt: "2026-12-13T01:00:00.000Z",
    timezone: "America/New_York",
    timezoneSource: "MANUAL",
    venueName: "The Yard",
    venueAddress: "2400 Sixth St NW, Washington, DC",
    description: "Food, music and the game on the big screen.",
    capacity: 150,
    additionalInfo: "Parking is on Fourth Street.",
    titleFont: "CONDENSED",
    pageTheme: "CUSTOM",
    pageCustomColor: "#1D4ED8",
    details: {
      sections: [
        { name: "Cabana", guestCount: 8, priceCents: 25000, quantity: 2, sortOrder: 1 },
        { name: null, guestCount: 4, priceCents: 10000, quantity: 1, sortOrder: 0 },
      ],
    },
    detailsVersion: 1,
  };

  // ------------------------------------------------------------- the tables ---

  test("both tables exist with the designed shape and camelCase naming", async () => {
    const cols = await db.$queryRawUnsafe<{ table_name: string; column_name: string; is_nullable: string }[]>(
      `SELECT table_name, column_name, is_nullable FROM information_schema.columns
        WHERE table_schema='public'
          AND table_name IN ('daali_event_drafts','daali_anon_draft_quota')`,
    );
    const drafts = Object.fromEntries(
      cols.filter((c) => c.table_name === "daali_event_drafts").map((c) => [c.column_name, c.is_nullable]),
    );
    for (const c of ["ownerUserId", "anonTokenHash", "claimedAt", "eventId", "convertedAt",
      "expiresAt", "lastSavedAt", "additionalInfo", "coverImageUrl", "pageCustomColor",
      "details", "detailsVersion"]) {
      assert.ok(c in drafts, `expected camelCase column ${c}`);
    }
    // Every mirrored column is nullable: a draft may be half-finished.
    assert.equal(drafts["title"], "YES");
    assert.equal(drafts["startsAt"], "YES");
    assert.equal(drafts["timezone"], "YES");
    const q = cols.filter((c) => c.table_name === "daali_anon_draft_quota").map((c) => c.column_name).sort();
    assert.deepEqual(q, ["count", "ipHash", "updatedAt", "windowDay"]);
  });

  test("the CHECKs that carry the rulings are present, by name", async () => {
    const found = await db.$queryRawUnsafe<{ conname: string }[]>(
      `SELECT conname FROM pg_constraint
        WHERE conrelid IN ('daali_event_drafts'::regclass, 'daali_anon_draft_quota'::regclass)
          AND contype = 'c'`,
    );
    const names = found.map((f) => f.conname);
    for (const c of [
      "daali_event_drafts_one_owner",
      "daali_event_drafts_claim_complete",
      "daali_event_drafts_expiry_matches_owner",
      "daali_event_drafts_conversion_complete",
      "daali_event_drafts_event_needs_owner",
      "daali_event_drafts_cover_complete",
      "daali_event_drafts_page_custom_color",
      "daali_anon_draft_quota_count_nonnegative",
    ]) {
      assert.ok(names.includes(c), `expected CHECK ${c}`);
    }
  });

  test("EXACTLY one ownership mechanism: the database refuses both and neither", async () => {
    const both = db.$executeRawUnsafe(
      `INSERT INTO daali_event_drafts ("id","source","ownerUserId","anonTokenHash","claimedAt","expiresAt","updatedAt")
       VALUES ($1,'FLYER'::daali_event_draft_source,$2,$3, now(), now() + interval '7 days', now())`,
      uid(), uid(), uid(),
    );
    await assert.rejects(both, /one_owner|constraint/i);

    const neither = db.$executeRawUnsafe(
      `INSERT INTO daali_event_drafts ("id","source","updatedAt") VALUES ($1,'FLYER'::daali_event_draft_source, now())`,
      uid(),
    );
    await assert.rejects(neither, /one_owner|constraint/i);
  });

  test("an unowned draft can never carry an event, and a claimed one never an expiry", async () => {
    const id = uid();
    await db.$executeRawUnsafe(
      `INSERT INTO daali_events ("id","organizerUserId","title","startsAt","timezone","updatedAt")
       VALUES ($1,$2,'A2 fixture',$3,'America/New_York', now())`,
      id, uid(), new Date("2026-12-12T19:00:00Z"),
    );
    eventIds.push(id);

    await assert.rejects(
      db.$executeRawUnsafe(
        `INSERT INTO daali_event_drafts ("id","source","anonTokenHash","expiresAt","eventId","convertedAt","updatedAt")
         VALUES ($1,'FLYER'::daali_event_draft_source,$2, now() + interval '7 days', $3, now(), now())`,
        uid(), uid(), id,
      ),
      /event_needs_owner|constraint/i,
    );

    await assert.rejects(
      db.$executeRawUnsafe(
        `INSERT INTO daali_event_drafts ("id","source","ownerUserId","claimedAt","expiresAt","updatedAt")
         VALUES ($1,'FLYER'::daali_event_draft_source,$2, now(), now() + interval '7 days', now())`,
        uid(), uid(),
      ),
      /expiry_matches_owner|constraint/i,
    );
  });

  test("CONTAINMENT: RLS on, no client privileges, no PUBLIC grant", async () => {
    const rls = await db.$queryRawUnsafe<{ relname: string; relrowsecurity: boolean }[]>(
      `SELECT relname, relrowsecurity FROM pg_class
        WHERE relname IN ('daali_event_drafts','daali_anon_draft_quota')`,
    );
    assert.equal(rls.length, 2);
    for (const t of rls) assert.equal(t.relrowsecurity, true, `${t.relname} has RLS disabled`);

    const exposed = await db.$queryRawUnsafe<{ relname: string; role: string; priv: string }[]>(
      `SELECT c.relname, r.role, p.priv FROM pg_class c
        CROSS JOIN (VALUES ('anon'),('authenticated')) AS r(role)
        CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE')) AS p(priv)
        WHERE c.relname IN ('daali_event_drafts','daali_anon_draft_quota')
          AND has_table_privilege(r.role, c.oid, p.priv)`,
    );
    assert.deepEqual(exposed, [], "a client role holds a privilege on an A2 table");

    const toPublic = await db.$queryRawUnsafe<{ relname: string }[]>(
      `SELECT DISTINCT c.relname FROM pg_class c
        CROSS JOIN LATERAL aclexplode(c.relacl) a
        WHERE c.relname IN ('daali_event_drafts','daali_anon_draft_quota') AND a.grantee = 0`,
    );
    assert.deepEqual(toPublic, [], "an A2 table grants PUBLIC");

    const policies = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM pg_policies
        WHERE tablename IN ('daali_event_drafts','daali_anon_draft_quota')`,
    );
    assert.equal(Number(policies[0].count), 0, "no client policy belongs on a server-only table");
  });

  // ------------------------------------------- anonymous creation and access ---

  test("an anonymous organizer starts a draft with no session, and gets one cookie", async () => {
    const started = await startDraft();
    assert.equal(started.status, 201);
    assert.equal(started.json.claimed, false);
    assert.ok(typeof started.json.draftId === "string");
    assert.ok(started.cookie.value, "no draft cookie was set");
    assert.equal(started.cookie.maxAge, 604800);
    const header = String(started.json.expiresAt);
    assert.ok(header.endsWith("Z"), "an anonymous draft has an expiry");

    // The token is NOT what is stored.
    const stored = await row(String(started.json.draftId));
    assert.notEqual(stored!.anonTokenHash, started.cookie.value);
    assert.equal(stored!.anonTokenHash, draftToken!.hashDraftToken(started.cookie.value!));
    assert.equal(stored!.ownerUserId, null);
  });

  test("the cookie reads the draft back; THE ID ALONE AUTHORIZES NOTHING", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);

    const withCookie = await getDraft(id, { token: started.cookie.value });
    assert.equal(withCookie.status, 200);
    assert.equal(withCookie.json.draftId, id);

    const withoutCookie = await getDraft(id);
    assert.equal(withoutCookie.status, 404);
    assert.equal(withoutCookie.json.error, "NOT_FOUND");
  });

  test("another signed-in organizer cannot read, save or delete it, and is told NOT_FOUND", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const stranger = uid();

    assert.equal((await getDraft(id, { user: stranger })).status, 404);
    assert.equal((await saveDraft(id, { title: "Mine now" }, { user: stranger })).status, 404);
    assert.equal((await removeDraft(id, { user: stranger })).status, 404);

    // Untouched.
    const stored = await row(id);
    assert.equal(stored!.title, null);
    assert.equal(stored!.ownerUserId, null);
  });

  // §12.57 opened MANUAL - "Build it yourself". The enum has carried all three
  // values since this slice's own migration, so that took no schema change:
  // what refused it was the route's guard and the command's.
  test("a path that is not built is refused with no row", async () => {
    const before = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_event_drafts`,
    );
    // The empty string and a wrong case go through `body` on purpose: the
    // helper treats a falsy `source` as "send none", which is FLYER.
    for (const source of ["DESCRIBED", "COPY", "", "flyer", "MANUAL "]) {
      const res = await startDraft({ body: { source } });
      assert.equal(res.status, 422, JSON.stringify(source));
      assert.equal(res.json.error, "VALIDATION_FAILED");
    }
    const after2 = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_event_drafts`,
    );
    assert.equal(Number(after2[0].count), Number(before[0].count), "a refused path created a row");
  });

  test("MANUAL is accepted and stored - Build it yourself (§12.57)", async () => {
    const res = await startDraft({ source: "MANUAL" });
    assert.equal(res.status, 201, JSON.stringify(res.json));
    const id = String(res.json.draftId);

    const stored = await db.$queryRawUnsafe<{ source: string; title: string | null }[]>(
      `SELECT "source"::text AS source, "title" FROM daali_event_drafts WHERE "id" = $1`, id,
    );
    assert.equal(stored[0].source, "MANUAL", "the entry path is kept, not rewritten to FLYER");
    assert.equal(stored[0].title, null, "and the draft starts empty, like any other");
  });

  test("FLYER is still what an absent source means", async () => {
    const res = await startDraft();
    assert.equal(res.status, 201);
    const id = String(res.json.draftId);
    const stored = await db.$queryRawUnsafe<{ source: string }[]>(
      `SELECT "source"::text AS source FROM daali_event_drafts WHERE "id" = $1`, id,
    );
    assert.equal(stored[0].source, "FLYER");
  });

  // ------------------------------------------------------ saving and expiry ---

  test("a save stores the fields and REFRESHES BOTH the row expiry and the cookie", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const first = await row(id);

    const saved = await saveDraft(id, { title: "Tailgate", venueName: "The Yard" }, { token: started.cookie.value });
    assert.equal(saved.status, 200);
    assert.equal(saved.cookie.value, started.cookie.value, "the same token is re-issued");
    assert.equal(saved.cookie.maxAge, 604800, "the cookie lifetime was not refreshed with the row");

    const after2 = await row(id);
    assert.equal(after2!.title, "Tailgate");
    assert.equal(after2!.venueName, "The Yard");
    assert.ok((after2!.expiresAt as Date) > (first!.expiresAt as Date), "the row expiry did not slide forward");
    assert.ok(after2!.lastSavedAt !== null);
    // The row expiry and the cookie lifetime describe the same seven days.
    const slid = (after2!.expiresAt as Date).getTime() - (after2!.lastSavedAt as Date).getTime();
    assert.equal(Math.round(slid / 1000), saved.cookie.maxAge);
  });

  test("READING EXTENDS NOTHING - neither the row nor the cookie", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    await saveDraft(id, { title: "Read me" }, { token: started.cookie.value });
    const before = await row(id);

    const read = await getDraft(id, { token: started.cookie.value });
    assert.equal(read.status, 200);
    assert.equal(read.cookie.value, undefined, "a read re-issued the cookie");

    const after2 = await row(id);
    assert.equal((after2!.expiresAt as Date).getTime(), (before!.expiresAt as Date).getTime());
  });

  test("an EXPIRED anonymous draft is gone to every path, cleanup or no cleanup", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    await db.$executeRawUnsafe(
      `UPDATE daali_event_drafts SET "expiresAt" = now() - interval '1 minute' WHERE "id" = $1`, id,
    );

    assert.equal((await getDraft(id, { token: started.cookie.value })).status, 404);
    assert.equal((await saveDraft(id, { title: "revive me" }, { token: started.cookie.value })).status, 404);

    const user = uid();
    const claim = await commands!.claimDraft(
      { draftId: id, anonTokenHash: draftToken!.hashDraftToken(started.cookie.value!) },
      { actor: { kind: "HUMAN", userId: user } },
    );
    assert.equal(claim.ok, false);
    if (!claim.ok) assert.equal(claim.code, "NOT_FOUND");

    // Still expired and still unowned: nothing revived it.
    const stored = await row(id);
    assert.equal(stored!.ownerUserId, null);
    assert.equal(stored!.title, null);
  });

  test("a SIGNED-IN draft has no expiry and stays readable", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    assert.equal(started.json.claimed, true);
    assert.equal(started.json.expiresAt, null);
    assert.equal(started.cookie.value, undefined, "a signed-in create set a draft cookie");

    const stored = await row(id);
    assert.equal(stored!.expiresAt, null);
    assert.equal(stored!.anonTokenHash, null);
    assert.equal(stored!.ownerUserId, user);

    assert.equal((await getDraft(id, { user })).status, 200);
  });

  // --------------------------------------------------------------- the claim ---

  test("signing in claims the draft: owner set, hash retired, expiry cleared, cookie cleared", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    await saveDraft(id, { title: "Keep me" }, { token: started.cookie.value });

    const user = uid();
    const seen = await getDraft(id, { user, token: started.cookie.value });
    assert.equal(seen.status, 200);
    assert.equal(seen.json.claimed, true);
    assert.equal(seen.json.title, "Keep me", "the draft lost its work on sign-in");
    assert.equal(seen.cookie.maxAge, 0, "the cookie was not cleared after the claim");

    const stored = await row(id);
    assert.equal(stored!.ownerUserId, user);
    assert.equal(stored!.anonTokenHash, null, "the anonymous token hash was not retired");
    assert.equal(stored!.expiresAt, null, "a claimed draft must not keep an expiry");
    assert.ok(stored!.claimedAt !== null);
  });

  test("THE OLD COOKIE AUTHORIZES NOTHING after the claim", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const token = started.cookie.value!;
    const user = uid();
    await getDraft(id, { user, token });

    // Same cookie, no session: the hash is gone, so nothing matches it.
    assert.equal((await getDraft(id, { token })).status, 404);
    assert.equal((await saveDraft(id, { title: "sneaky" }, { token })).status, 404);

    const stored = await row(id);
    assert.equal(stored!.title, null);
  });

  test("two tabs finishing sign-in together converge on ONE claimed draft", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const token = started.cookie.value!;
    const user = uid();
    const hash = draftToken!.hashDraftToken(token);

    const [a, b] = await Promise.all([
      commands!.claimDraft({ draftId: id, anonTokenHash: hash }, { actor: { kind: "HUMAN", userId: user } }),
      commands!.claimDraft({ draftId: id, anonTokenHash: hash }, { actor: { kind: "HUMAN", userId: user } }),
    ]);
    assert.equal(a.ok, true);
    assert.equal(b.ok, true);
    if (a.ok && b.ok) {
      assert.equal(a.data.draftId, b.data.draftId);
      // Exactly one of them did the claiming; the other replayed it.
      assert.equal([a.data.alreadyClaimed, b.data.alreadyClaimed].filter(Boolean).length, 1);
    }
    const stored = await row(id);
    assert.equal(stored!.ownerUserId, user);
  });

  test("a stranger cannot claim a draft that is already somebody's", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const hash = draftToken!.hashDraftToken(started.cookie.value!);
    const owner = uid();
    await commands!.claimDraft({ draftId: id, anonTokenHash: hash }, { actor: { kind: "HUMAN", userId: owner } });

    const stranger = await commands!.claimDraft(
      { draftId: id, anonTokenHash: hash },
      { actor: { kind: "HUMAN", userId: uid() } },
    );
    assert.equal(stranger.ok, false);
    if (!stranger.ok) assert.equal(stranger.code, "NOT_FOUND");
    const stored = await row(id);
    assert.equal(stored!.ownerUserId, owner);
  });

  test("a wrong token claims nothing", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const result = await commands!.claimDraft(
      { draftId: id, anonTokenHash: draftToken!.hashDraftToken("not-the-token") },
      { actor: { kind: "HUMAN", userId: uid() } },
    );
    assert.equal(result.ok, false);
    const stored = await row(id);
    assert.equal(stored!.ownerUserId, null);
  });

  test("a failed or cancelled sign-in leaves the draft byte for byte as it was", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    await saveDraft(id, { title: "Still here", venueName: "The Yard" }, { token: started.cookie.value });
    const before = await row(id);

    // What a cancelled OAuth attempt amounts to on this path: requests arriving
    // with no session at all. Nothing claims, nothing deletes, nothing changes.
    await getDraft(id, { token: started.cookie.value });
    const claim = await commands!.claimDraft(
      { draftId: id, anonTokenHash: draftToken!.hashDraftToken(started.cookie.value!) },
      { actor: { kind: "HUMAN" } },
    );
    assert.equal(claim.ok, false);
    if (!claim.ok) assert.equal(claim.code, "UNAUTHENTICATED");

    const after2 = await row(id);
    assert.deepEqual(
      { t: after2!.title, v: after2!.venueName, o: after2!.ownerUserId, h: after2!.anonTokenHash },
      { t: before!.title, v: before!.venueName, o: before!.ownerUserId, h: before!.anonTokenHash },
    );
  });

  // ---------------------------------------------------------- the conversion ---

  test("an anonymous COMPLETE draft creates NO event: there is no owner to record", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const saved = await saveDraft(id, COMPLETE, { token: started.cookie.value });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.converted, false);
    assert.equal(saved.json.eventId, null);

    const stored = await row(id);
    assert.equal(stored!.eventId, null);
    assert.equal(stored!.title, COMPLETE.title, "the details stay in the draft until conversion");
  });

  test("CLAIMING an already-complete draft converts it in the SAME request", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    await saveDraft(id, COMPLETE, { token: started.cookie.value });

    const user = uid();
    const seen = await getDraft(id, { user, token: started.cookie.value });
    assert.equal(seen.status, 200);
    assert.ok(typeof seen.json.eventId === "string", "the claim did not convert a complete draft");
    eventIds.push(String(seen.json.eventId));

    const event = await db.daaliEvent.findUnique({ where: { id: String(seen.json.eventId) } });
    assert.equal(event!.organizerUserId, user);
    assert.equal(event!.status, "DRAFT");
  });

  test("a COMPLETE SAVE by an authenticated owner converts in the same request", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);

    const saved = await saveDraft(id, COMPLETE, { user });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.converted, true);
    assert.ok(typeof saved.json.eventId === "string");

    const stored = await row(id);
    assert.equal(stored!.eventId, saved.json.eventId);
    assert.ok(stored!.convertedAt !== null);
  });

  test("EVERY APPROVED FIELD survives conversion, including sections and page style", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    // The cover arrives the only way it can in A2: written server-side, as the
    // upload slice will write it. Everything else comes through the save API.
    await db.$executeRawUnsafe(
      `UPDATE daali_event_drafts
          SET "coverImageUrl" = $2, "coverImageWidth" = 1200, "coverImageHeight" = 1600,
              "coverSource" = 'FLYER'::daali_event_cover_source
        WHERE "id" = $1`,
      id, "https://example.test/flyer.jpg",
    );
    const saved = await saveDraft(id, COMPLETE, { user });
    const eventId = String(saved.json.eventId);

    const event = await db.daaliEvent.findUnique({
      where: { id: eventId },
      include: { sections: { orderBy: { sortOrder: "asc" } } },
    });

    assert.equal(event!.title, COMPLETE.title);
    assert.equal(event!.startsAt.toISOString(), COMPLETE.startsAt);
    assert.equal(event!.endsAt!.toISOString(), COMPLETE.endsAt);
    assert.equal(event!.timezone, COMPLETE.timezone);
    assert.equal(event!.timezoneSource, COMPLETE.timezoneSource);
    assert.equal(event!.venueName, COMPLETE.venueName);
    assert.equal(event!.venueAddress, COMPLETE.venueAddress);
    assert.equal(event!.description, COMPLETE.description);
    assert.equal(event!.capacity, COMPLETE.capacity);
    assert.equal(event!.additionalInfo, COMPLETE.additionalInfo);
    assert.equal(event!.coverImageUrl, "https://example.test/flyer.jpg");
    assert.equal(event!.coverImageWidth, 1200);
    assert.equal(event!.coverImageHeight, 1600);
    assert.equal(event!.coverSource, "FLYER");
    assert.equal(event!.titleFont, COMPLETE.titleFont);
    assert.equal(event!.pageTheme, COMPLETE.pageTheme);
    assert.equal(event!.pageCustomColor, COMPLETE.pageCustomColor);

    // Sections become rows, in the editor's order.
    assert.equal(event!.sections.length, 2);
    assert.deepEqual(
      event!.sections.map((s) => [s.name, s.guestCount, s.priceCents, s.quantity, s.sortOrder]),
      [[null, 4, 10000, 1, 0], ["Cabana", 8, 25000, 2, 1]],
    );
  });

  test("an event with no page style set keeps the approved defaults", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    const saved = await saveDraft(id, {
      title: "Plain start", startsAt: COMPLETE.startsAt, timezone: COMPLETE.timezone,
    }, { user });
    const event = await db.daaliEvent.findUnique({ where: { id: String(saved.json.eventId) } });
    assert.equal(event!.titleFont, "CLEAN");
    assert.equal(event!.pageTheme, "DAALI_BLUE");
    assert.equal(event!.timezoneSource, "AUTO");
  });

  test("CONCURRENT CONVERSION produces exactly one event", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    // A complete draft that has not been converted yet: saved while anonymous
    // is impossible for an owned draft, so the fields go in by hand.
    await db.$executeRawUnsafe(
      `UPDATE daali_event_drafts
          SET "title"=$2, "startsAt"=$3, "timezone"=$4, "lastSavedAt"=now(), "updatedAt"=now()
        WHERE "id"=$1`,
      id, COMPLETE.title, new Date(COMPLETE.startsAt), COMPLETE.timezone,
    );

    const [a, b] = await Promise.all([
      saveDraft(id, { venueName: "One" }, { user }),
      saveDraft(id, { venueName: "Two" }, { user }),
    ]);

    const ids = [a.json.eventId, b.json.eventId].filter((v) => typeof v === "string");
    assert.ok(ids.length >= 1, "neither request converted the draft");
    assert.equal(new Set(ids).size, 1, "two different events were created from one draft");

    const events = await db.daaliEvent.count({ where: { id: { in: ids.map(String) } } });
    assert.equal(events, 1);
    const orphans = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_events e
        WHERE e."organizerUserId" = $1 AND NOT EXISTS (
          SELECT 1 FROM daali_event_drafts d WHERE d."eventId" = e."id")`,
      user,
    );
    assert.equal(Number(orphans[0].count), 0, "an event was created that no draft points at");
  });

  test("a SAVE THAT ARRIVES AFTER CONVERSION is told where its work belongs", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    const saved = await saveDraft(id, COMPLETE, { user });
    const eventId = String(saved.json.eventId);

    const late = await saveDraft(id, { title: "Renamed after conversion" }, { user });
    assert.equal(late.status, 409);
    assert.equal(late.json.error, "DRAFT_CONVERTED");
    assert.deepEqual(late.json.details, { eventId });

    // The draft is NOT written again, and nothing of the save was lost silently:
    // the caller holds both the event id and its own payload.
    const stored = await row(id);
    assert.equal(stored!.title, COMPLETE.title);
  });

  test("after conversion the EVENT is where editing happens, and it works", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    const saved = await saveDraft(id, COMPLETE, { user });
    const eventId = String(saved.json.eventId);

    const updated = await commands!.updateEvent(
      { eventId, patch: { title: "Renamed on the event" } },
      { actor: { kind: "HUMAN", userId: user } },
    );
    assert.equal(updated.ok, true);
    const event = await db.daaliEvent.findUnique({ where: { id: eventId } });
    assert.equal(event!.title, "Renamed on the event");

    // And the draft row is untouched provenance.
    const stored = await row(id);
    assert.equal(stored!.title, COMPLETE.title);
    assert.equal(stored!.eventId, eventId);
  });

  // ------------------------------------------------- replacement and deletion ---

  test("a NEW flyer from the landing page gives a CLEAN draft and discards the old one", async () => {
    const ip = "198.51.100.21";
    await setQuotaFor(ip, 0);
    const first = await startDraft({ ip });
    const firstId = String(first.json.draftId);
    await saveDraft(firstId, COMPLETE, { token: first.cookie.value });

    const second = await startDraft({ token: first.cookie.value, ip });
    const secondId = String(second.json.draftId);
    assert.equal(second.status, 201);
    assert.equal(second.json.replacedPrevious, true);
    assert.notEqual(secondId, firstId);
    assert.notEqual(second.cookie.value, first.cookie.value, "the browser kept the old token");

    // NOTHING is inherited.
    const fresh = await row(secondId);
    for (const field of ["title", "startsAt", "venueName", "venueAddress", "description",
      "capacity", "additionalInfo", "coverImageUrl", "pageCustomColor", "details"]) {
      assert.equal(fresh![field], null, `${field} was inherited by the replacement draft`);
    }
    assert.equal(fresh!.titleFont, null);
    assert.equal(fresh!.pageTheme, null);

    // And the previous one is gone.
    assert.equal(await row(firstId), null);
  });

  test("A FAILED REPLACEMENT PRESERVES THE PREVIOUS DRAFT", async () => {
    const ip = "198.51.100.22";
    const ipHash = await setQuotaFor(ip, 0);

    const first = await startDraft({ ip });
    const firstId = String(first.json.draftId);
    await saveDraft(firstId, { title: "Do not lose me" }, { token: first.cookie.value });

    // Put this network at its ceiling, so the replacement cannot be created.
    const limit = quota!.anonDraftLimit();
    await setQuotaFor(ip, limit);

    const refused = await startDraft({ token: first.cookie.value, ip });
    assert.equal(refused.status, 429);
    assert.equal(refused.json.error, "RATE_LIMITED");
    assert.equal(refused.cookie.value, undefined, "a refused replacement replaced the cookie");

    // The previous draft and its work are still there.
    const stored = await row(firstId);
    assert.ok(stored, "the previous draft was discarded by a failed replacement");
    assert.equal(stored!.title, "Do not lose me");
  });

  test("a CLAIMED draft is never discarded by a replacement", async () => {
    const ip = "198.51.100.23";
    await setQuotaFor(ip, 0);
    const first = await startDraft({ ip });
    const firstId = String(first.json.draftId);
    const token = first.cookie.value!;
    const user = uid();
    await getDraft(firstId, { user, token });   // claims it

    // The browser still sends the old cookie. It must not take the claimed row
    // with it, and the signed-in organizer keeps both drafts.
    const second = await startDraft({ token, ip });
    assert.equal(second.status, 201);
    assert.equal(second.json.replacedPrevious, false);

    const stored = await row(firstId);
    assert.ok(stored, "a claimed draft was discarded");
    assert.equal(stored!.ownerUserId, user);
  });

  test("the owner deletes an unfinished draft, and it is gone", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);

    const removed = await removeDraft(id, { user });
    assert.equal(removed.status, 200);
    assert.equal(removed.json.deleted, true);
    assert.equal(await row(id), null);
    assert.equal((await getDraft(id, { user })).status, 404);
  });

  test("a CONVERTED but unpublished draft is deleted, event and all (§12.127 detail 6); a published one is not", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    const saved = await saveDraft(id, COMPLETE, { user });
    const eventId = String(saved.json.eventId);

    const removed = await removeDraft(id, { user });
    assert.equal(removed.status, 200);
    assert.equal(await row(id), null, "the draft row went with its event");
    const left = await db.$queryRawUnsafe<{ count: bigint }[]>(`SELECT count(*) FROM daali_events WHERE "id" = $1`, eventId);
    assert.equal(Number(left[0].count), 0, "the unpublished event is gone");

    const started2 = await startDraft({ user });
    const id2 = String(started2.json.draftId);
    const saved2 = await saveDraft(id2, COMPLETE, { user });
    await db.$executeRawUnsafe(
      `UPDATE daali_events SET "status" = 'PUBLISHED', "publishedAt" = now() WHERE "id" = $1`,
      String(saved2.json.eventId),
    );
    const refused = await removeDraft(id2, { user });
    assert.equal(refused.status, 409);
    assert.equal(refused.json.error, "ILLEGAL_TRANSITION");
    assert.ok(await row(id2), "a published event's draft row stays");
  });

  test("DELETING THE DRAFT EVENT takes its draft row with it, leaving no orphan", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    const saved = await saveDraft(id, COMPLETE, { user });
    const eventId = String(saved.json.eventId);

    // The host area's trash can, which is a later slice. What A2 owes it is the
    // cascade: this delete must not be blocked, and must leave nothing behind.
    await db.$executeRawUnsafe(`DELETE FROM daali_events WHERE "id" = $1`, eventId);

    assert.equal(await row(id), null, "the draft row outlived its event");
    const orphan = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_event_drafts WHERE "eventId" = $1`, eventId,
    );
    assert.equal(Number(orphan[0].count), 0);
  });

  test("a PUBLISHED event with a claimed address still refuses to be deleted", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    const saved = await saveDraft(id, COMPLETE, { user });
    const eventId = String(saved.json.eventId);

    const published = await commands!.publishEvent(
      { eventId, displayPath: "a2test" + Math.random().toString(36).slice(2, 8) },
      { actor: { kind: "HUMAN", userId: user } },
    );
    assert.equal(published.ok, true);

    // A1's RESTRICT on the address is untouched by A2's cascade.
    await assert.rejects(
      db.$executeRawUnsafe(`DELETE FROM daali_events WHERE "id" = $1`, eventId),
      /violates foreign key constraint|RESTRICT/i,
    );
    assert.ok(await row(id));
  });

  // ---------------------------------------------------- cleanup and the quota ---

  test("the cleanup endpoint refuses a caller with no secret", async () => {
    const had = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "a2-cron-secret";
    try {
      const noHeader = await cronRoute!.GET(new Request("https://daali.app/api/cron/expire-drafts"));
      assert.equal(noHeader.status, 401);
      const wrong = await cronRoute!.GET(
        new Request("https://daali.app/api/cron/expire-drafts", { headers: { authorization: "Bearer nope" } }),
      );
      assert.equal(wrong.status, 401);
    } finally {
      if (had === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = had;
    }
  });

  test("with no secret configured, the endpoint refuses everyone rather than everybody", async () => {
    const had = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    try {
      const res = await cronRoute!.GET(
        new Request("https://daali.app/api/cron/expire-drafts", { headers: { authorization: "Bearer anything" } }),
      );
      assert.equal(res.status, 401);
    } finally {
      if (had !== undefined) process.env.CRON_SECRET = had;
    }
  });

  test("CLEANUP DELETES EXPIRED ANONYMOUS ROWS ONLY", async () => {
    const user = uid();
    const expired = await startDraft();
    const expiredId = String(expired.json.draftId);
    await db.$executeRawUnsafe(
      `UPDATE daali_event_drafts SET "expiresAt" = now() - interval '1 day' WHERE "id" = $1`, expiredId,
    );

    const live = await startDraft();
    const liveId = String(live.json.draftId);

    const signedIn = await startDraft({ user });
    const signedInId = String(signedIn.json.draftId);

    const convertedOwner = uid();
    const convertedStart = await startDraft({ user: convertedOwner });
    const convertedId = String(convertedStart.json.draftId);
    const convertedSave = await saveDraft(convertedId, COMPLETE, { user: convertedOwner });
    const convertedEventId = String(convertedSave.json.eventId);

    const had = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "a2-cron-secret";
    let body: Record<string, unknown>;
    try {
      const res = await cronRoute!.GET(
        new Request("https://daali.app/api/cron/expire-drafts", {
          headers: { authorization: "Bearer a2-cron-secret" },
        }),
      );
      assert.equal(res.status, 200);
      body = (await res.json()) as Record<string, unknown>;
    } finally {
      if (had === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = had;
    }

    assert.ok(Number(body.deletedAnonymousDrafts) >= 1);
    assert.equal(await row(expiredId), null, "the expired anonymous draft survived");
    assert.ok(await row(liveId), "a live anonymous draft was deleted");
    assert.ok(await row(signedInId), "A SIGNED-IN DRAFT WAS DELETED BY CLEANUP");
    assert.ok(await row(convertedId), "a converted draft was deleted by cleanup");
    assert.ok(await db.daaliEvent.findUnique({ where: { id: convertedEventId } }), "cleanup deleted an event");
    assert.equal((await getDraft(signedInId, { user })).status, 200);
  });

  test("the draft after the ceiling is refused, and no row is created", async () => {
    const ip = "198.51.100.31";
    const limit = quota!.anonDraftLimit();
    const ipHash = await setQuotaFor(ip, limit - 1);

    const last = await startDraft({ ip });
    assert.equal(last.status, 201, "the last allowed draft was refused");

    const over = await startDraft({ ip });
    assert.equal(over.status, 429);
    assert.equal(over.json.error, "RATE_LIMITED");
    assert.equal((over.json.details as { limit: number }).limit, limit);
    assert.equal(over.cookie.value, undefined, "a refused create still set a cookie");

    // The refused attempt wrote nothing, and its own increment rolled back.
    assert.equal(await quotaCountFor(ipHash), limit, "a refused attempt inflated the counter");

    // And it stays refused: the ceiling is committed.
    assert.equal((await startDraft({ ip })).status, 429);
  });

  test("A SIGNED-IN ORGANIZER IS EXEMPT from the per-IP creation limit", async () => {
    const ip = "198.51.100.32";
    const over = quota!.anonDraftLimit() + 50;
    const ipHash = await setQuotaFor(ip, over);

    const user = uid();
    for (let i = 0; i < 3; i++) {
      assert.equal((await startDraft({ user, ip })).status, 201, "a signed-in create was rate limited");
    }
    assert.equal(await quotaCountFor(ipHash), over, "a signed-in create touched the quota");
  });

  test("CONCURRENT anonymous creates cannot exceed the ceiling", async () => {
    const ip = "198.51.100.33";
    const limit = quota!.anonDraftLimit();
    const ipHash = await setQuotaFor(ip, limit - 2);

    const results = await Promise.all([
      startDraft({ ip }), startDraft({ ip }), startDraft({ ip }),
      startDraft({ ip }), startDraft({ ip }),
    ]);
    assert.equal(results.filter((r) => r.status === 201).length, 2, "more than two got through");
    assert.equal(results.filter((r) => r.status === 429).length, 3);
    assert.equal(await quotaCountFor(ipHash), limit);
  });

  test("an unsupported details version is refused, and the draft is unchanged", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    await saveDraft(id, { title: "Versioned" }, { token: started.cookie.value });

    const refused = await saveDraft(
      id, { details: { sections: [] }, detailsVersion: 2 }, { token: started.cookie.value },
    );
    assert.equal(refused.status, 422);
    assert.equal(refused.json.error, "VALIDATION_FAILED");

    const stored = await row(id);
    assert.equal(stored!.title, "Versioned");
    assert.equal(stored!.details, null);
  });
  // ------------------------------- 12.43 ruling 1: the cover belongs to upload ---

  test("the save API REJECTS browser-supplied cover fields, and stores none of them", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);

    for (const body of [
      { coverImageUrl: "https://evil.test/anything.jpg" },
      { coverImageWidth: 1200, coverImageHeight: 1600 },
      { coverSource: "FLYER" },
      { title: "Tailgate", coverImageUrl: "not even a url" },
    ]) {
      const res = await saveDraft(id, body, { token: started.cookie.value });
      assert.equal(res.status, 422, JSON.stringify(body));
      assert.equal(res.json.error, "VALIDATION_FAILED");
      const fields = (res.json.details as { field: string }[]).map((d) => d.field);
      assert.ok(
        fields.some((f) => f.startsWith("coverImage") || f === "coverSource"),
        "the rejection did not name the cover field: " + JSON.stringify(fields),
      );
    }

    const stored = await row(id);
    assert.equal(stored!.coverImageUrl, null);
    assert.equal(stored!.coverImageWidth, null);
    assert.equal(stored!.coverImageHeight, null);
    assert.equal(stored!.coverSource, null);
    // The rejected save wrote nothing at all, not even the fields beside it.
    assert.equal(stored!.title, null);
  });

  test("the draft cover CHECK matches the event's: all four together, or none", async () => {
    const bad: [string, string][] = [
      ["url only", `"coverImageUrl" = 'https://x.test/a.jpg'`],
      ["url and width", `"coverImageUrl" = 'https://x.test/a.jpg', "coverImageWidth" = 1200`],
      ["dimensions only", `"coverImageWidth" = 1200, "coverImageHeight" = 1600`],
      ["source only", `"coverSource" = 'FLYER'::daali_event_cover_source`],
      ["zero width", `"coverImageUrl" = 'https://x.test/a.jpg', "coverImageWidth" = 0, "coverImageHeight" = 1600, "coverSource" = 'FLYER'::daali_event_cover_source`],
    ];
    const started = await startDraft();
    const id = String(started.json.draftId);

    for (const [label, assignment] of bad) {
      await assert.rejects(
        db.$executeRawUnsafe(`UPDATE daali_event_drafts SET ${assignment} WHERE "id" = $1`, id),
        /cover_complete|constraint/i,
        label,
      );
    }

    await db.$executeRawUnsafe(
      `UPDATE daali_event_drafts
          SET "coverImageUrl" = 'https://x.test/a.jpg', "coverImageWidth" = 1200,
              "coverImageHeight" = 1600, "coverSource" = 'FLYER'::daali_event_cover_source
        WHERE "id" = $1`, id,
    );
    const stored = await row(id);
    assert.equal(stored!.coverImageWidth, 1200);
  });

  test("a cover written by a trusted path survives conversion unchanged", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    await db.$executeRawUnsafe(
      `UPDATE daali_event_drafts
          SET "coverImageUrl" = 'https://x.test/flyer.jpg', "coverImageWidth" = 1200,
              "coverImageHeight" = 1600, "coverSource" = 'FLYER'::daali_event_cover_source
        WHERE "id" = $1`, id,
    );
    const saved = await saveDraft(id, {
      title: COMPLETE.title, startsAt: COMPLETE.startsAt, timezone: COMPLETE.timezone,
    }, { user });
    assert.equal(saved.status, 200);
    const event = await db.daaliEvent.findUnique({ where: { id: String(saved.json.eventId) } });
    assert.equal(event!.coverImageUrl, "https://x.test/flyer.jpg");
    assert.equal(event!.coverImageWidth, 1200);
    assert.equal(event!.coverImageHeight, 1600);
    assert.equal(event!.coverSource, "FLYER");
  });

  // ------------------------- 12.43 ruling 2: limits and controlled errors ---

  test("oversized text is refused per field, not stored and not truncated", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const long = (n: number) => "x".repeat(n);

    const cases: [string, Record<string, unknown>][] = [
      ["title", { title: long(141) }],
      ["venueName", { venueName: long(201) }],
      ["venueAddress", { venueAddress: long(301) }],
      ["description", { description: long(5001) }],
      ["additionalInfo", { additionalInfo: long(5001) }],
      ["timezone", { timezone: long(65) }],
    ];
    for (const [field, body] of cases) {
      const res = await saveDraft(id, body, { token: started.cookie.value });
      assert.equal(res.status, 422, field);
      const fields = (res.json.details as { field: string }[]).map((d) => d.field);
      assert.ok(fields.includes(field), field + " was not named: " + JSON.stringify(fields));
    }
    const stored = await row(id);
    assert.equal(stored!.title, null);
    assert.equal(stored!.venueName, null);
  });

  test("numbers beyond their column are field errors, never database errors", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);

    const cases: [string, Record<string, unknown>][] = [
      ["capacity", { capacity: 2147483648 }],
      ["capacity", { capacity: 1000001 }],
      ["details.sections[0].priceCents", { details: { sections: [{ guestCount: 2, priceCents: 2147483647 }] } }],
      ["details.sections[0].guestCount", { details: { sections: [{ guestCount: 100000, priceCents: 0 }] } }],
      ["details.sections[0].quantity", { details: { sections: [{ guestCount: 2, priceCents: 0, quantity: 100000 }] } }],
    ];
    for (const [field, body] of cases) {
      const res = await saveDraft(id, body, { token: started.cookie.value });
      assert.equal(res.status, 422, field + " " + JSON.stringify(res.json));
      assert.equal(res.json.error, "VALIDATION_FAILED");
      const fields = (res.json.details as { field: string }[]).map((d) => d.field);
      assert.ok(fields.includes(field), field + " was not named: " + JSON.stringify(fields));
    }
    const stored = await row(id);
    assert.equal(stored!.capacity, null);
    assert.equal(stored!.details, null);
  });

  test("a date outside the supported range is refused", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    for (const startsAt of ["1900-01-01T00:00:00.000Z", "2300-01-01T00:00:00.000Z"]) {
      const res = await saveDraft(id, { startsAt }, { token: started.cookie.value });
      assert.equal(res.status, 422, startsAt);
      const fields = (res.json.details as { field: string }[]).map((d) => d.field);
      assert.ok(fields.includes("startsAt"));
    }
  });

  test("the approved maximum of fifty sections is still accepted", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const sections = Array.from({ length: 50 }, (_, i) => ({
      name: "Cabana " + i, guestCount: 8, priceCents: 25000, quantity: 2, sortOrder: i,
    }));
    const res = await saveDraft(id, { details: { sections } }, { token: started.cookie.value });
    assert.equal(res.status, 200, JSON.stringify(res.json).slice(0, 300));
  });

  test("AN OVERSIZED REQUEST BODY IS REFUSED before it is parsed", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const res = await saveDraft(id, { description: "x".repeat(200000) }, { token: started.cookie.value });
    assert.equal(res.status, 413, JSON.stringify(res.json).slice(0, 200));
    assert.equal(res.json.error, "PAYLOAD_TOO_LARGE");
    const stored = await row(id);
    assert.equal(stored!.description, null);
  });

  test("an unknown field is ignored; a wrong-typed one is a field error", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const fine = await saveDraft(id, { title: "Fine", nonsense: { deep: true } }, { token: started.cookie.value });
    assert.equal(fine.status, 200);
    const bad = await saveDraft(id, { capacity: "lots" }, { token: started.cookie.value });
    assert.equal(bad.status, 422);
    assert.equal(bad.json.error, "VALIDATION_FAILED");
  });

  // --------------------------- 12.43 ruling 3: a lost response and a retry ---

  test("A RETRY AFTER A LOST RESPONSE recovers a cookie that works", async () => {
    const ip = "198.51.100.41";
    const ipHash = await setQuotaFor(ip, 0);
    const key = "a2-idem-" + randomUUID();

    // The first request commits. Its response never reaches the browser, so the
    // cookie is lost with it.
    const first = await startDraft({ ip, idempotencyKey: key });
    assert.equal(first.status, 201);
    const draftId = String(first.json.draftId);
    assert.equal(await quotaCountFor(ipHash), 1);

    // The browser retries with the same key and no cookie.
    const retry = await startDraft({ ip, idempotencyKey: key });
    assert.ok(retry.status === 200 || retry.status === 201, "retry status " + retry.status);
    assert.equal(retry.json.draftId, draftId, "the retry returned a different draft");
    assert.ok(retry.cookie.value, "the retry set no cookie, so the draft stays unreachable");

    // THE RECOVERED COOKIE AUTHORIZES THE DRAFT IT NAMES.
    const read = await getDraft(draftId, { token: retry.cookie.value });
    assert.equal(read.status, 200, "the recovered cookie does not authorize the draft");
    assert.equal(read.json.draftId, draftId);

    // No duplicate, and the allowance was consumed once.
    const rows = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_event_drafts WHERE "anonTokenHash" = $1`,
      draftToken!.hashDraftToken(retry.cookie.value!),
    );
    assert.equal(Number(rows[0].count), 1, "the retry created a second draft");
    assert.equal(await quotaCountFor(ipHash), 1, "the retry consumed another allowance");
  });

  test("NEITHER THE TOKEN NOR THE REQUEST KEY IS STORED IN PLAINTEXT", async () => {
    const key = "a2-idem-" + randomUUID();
    const started = await startDraft({ ip: "198.51.100.42", idempotencyKey: key });
    const token = started.cookie.value!;
    const id = String(started.json.draftId);

    const stored = await row(id);
    assert.notEqual(stored!.anonTokenHash, token);
    assert.equal(stored!.anonTokenHash, draftToken!.hashDraftToken(token));

    // THE RAW KEY NEVER REACHES THE COMMAND RECORD (12.44, ruling 2): the
    // runner is given its digest, because the raw key can mint this cookie.
    const byRawKey = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_command_executions WHERE "idempotencyKey" = $1`, key,
    );
    assert.equal(Number(byRawKey[0].count), 0, "the raw request key was stored");

    const digest = draftToken!.requestKeyDigest(key);
    const executions = await db.$queryRawUnsafe<{ result: unknown; inputHash: string }[]>(
      `SELECT "result", "inputHash" FROM daali_command_executions WHERE "idempotencyKey" = $1`, digest,
    );
    assert.ok(executions.length >= 1, "no command execution was recorded for the digest");
    for (const e of executions) {
      const text = JSON.stringify(e);
      assert.ok(!text.includes(token), "the plaintext token was recorded");
      assert.ok(!text.includes(key), "the plaintext request key was recorded");
    }
  });

  test("two different keys give two different drafts and two different tokens", async () => {
    const ip = "198.51.100.43";
    await setQuotaFor(ip, 0);
    const a = await startDraft({ ip, idempotencyKey: "a2-idem-" + randomUUID() });
    const b = await startDraft({ ip, idempotencyKey: "a2-idem-" + randomUUID() });
    assert.notEqual(a.json.draftId, b.json.draftId);
    assert.notEqual(a.cookie.value, b.cookie.value);
  });

  test("a retried replacement does not discard twice, and keeps one live draft", async () => {
    const ip = "198.51.100.44";
    await setQuotaFor(ip, 0);
    const first = await startDraft({ ip });
    const firstId = String(first.json.draftId);
    const key = "a2-idem-" + randomUUID();

    const replaced = await startDraft({ ip, token: first.cookie.value, idempotencyKey: key });
    assert.equal(replaced.status, 201);
    assert.equal(await row(firstId), null, "the previous draft was not discarded");

    // The same retry again: the old draft is already gone, and this must not
    // fail or create a second one.
    const retry = await startDraft({ ip, token: first.cookie.value, idempotencyKey: key });
    assert.equal(retry.json.draftId, replaced.json.draftId);
    const read = await getDraft(String(retry.json.draftId), { token: retry.cookie.value });
    assert.equal(read.status, 200);
  });

  // ----------------- 12.43 ruling 4: sign-in failure, at the callback itself ---

  /** The callback, with the code exchange refused - a cancelled or failed login. */
  async function failedCallback(next?: string) {
    exchangeFails = true;
    try {
      const url = "https://daali.app/auth/callback?code=whatever" +
        (next ? "&next=" + encodeURIComponent(next) : "");
      const res = await callbackRoute!.GET(new Request(url));
      return { status: res.status, location: res.headers.get("location") ?? "" };
    } finally {
      exchangeFails = false;
    }
  }

  test("a FAILED Board sign-in comes back to sign-in STILL CARRYING the board", async () => {
    const board = "/host/boards/3f2504e0-4f89-11d3-9a0c-0305e82c3301";
    const res = await failedCallback(board);
    assert.equal(res.status, 307);
    assert.ok(res.location.includes("/sign-in?error=auth"), res.location);
    assert.ok(res.location.includes(encodeURIComponent(board)), res.location);
  });

  test("a FAILED Game Day sign-in keeps the access link too", async () => {
    const gameday = "/gameday/" + "b".repeat(22);
    const res = await failedCallback(gameday);
    assert.equal(res.status, 307);
    assert.ok(res.location.includes(encodeURIComponent(gameday)), res.location);
  });

  test("a failed sign-in with no next still lands on sign-in, as it always did", async () => {
    const res = await failedCallback();
    assert.equal(res.status, 307);
    assert.ok(res.location.endsWith("/sign-in?error=auth"), res.location);
  });

  test("A MALICIOUS next IS NOT CARRIED BACK: it is revalidated on the way out", async () => {
    for (const bad of ["//evil.com", "/\evil.com", "https://evil.com/x", "%252f%252fevil.com", "/host/boards/new"]) {
      const res = await failedCallback(bad);
      assert.ok(res.location.endsWith("/sign-in?error=auth"), bad + " -> " + res.location);
      assert.ok(!res.location.includes("evil.com"), bad + " -> " + res.location);
    }
  });

  test("a failed sign-in carries an Events draft back, once the editor exists", async () => {
    const draft = "/events/drafts/" + "c".repeat(25);
    const res = await failedCallback(draft);
    assert.ok(res.location.includes(encodeURIComponent(draft)), res.location);
  });

  // ------------- 12.43 ruling 4: both orderings of a save and a conversion ---

  test("ORDERING A: the save that completes the draft is the one that converts", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    await saveDraft(id, { venueName: "The Yard" }, { user });

    // This save completes it, so this request converts - and what it wrote in
    // the same breath is on the event, not left behind on the draft.
    const completing = await saveDraft(id, {
      title: COMPLETE.title, startsAt: COMPLETE.startsAt, timezone: COMPLETE.timezone,
      description: "written by the completing save",
    }, { user });
    assert.equal(completing.json.converted, true);

    const event = await db.daaliEvent.findUnique({ where: { id: String(completing.json.eventId) } });
    assert.equal(event!.description, "written by the completing save");
    assert.equal(event!.venueName, "The Yard");
  });

  test("ORDERING B: a save that loses the race keeps its work, by replaying it", async () => {
    const user = uid();
    const started = await startDraft({ user });
    const id = String(started.json.draftId);
    // Complete, not yet converted.
    await db.$executeRawUnsafe(
      `UPDATE daali_event_drafts
          SET "title"=$2, "startsAt"=$3, "timezone"=$4, "lastSavedAt"=$5, "updatedAt"=$5
        WHERE "id"=$1`,
      id, COMPLETE.title, new Date(COMPLETE.startsAt), COMPLETE.timezone, new Date(),
    );

    // Two real requests at once. The row lock serializes them, so one converts
    // and the other finds a converted draft.
    const [a, b] = await Promise.all([
      saveDraft(id, { venueName: "First" }, { user }),
      saveDraft(id, { description: "Second" }, { user }),
    ]);

    const converted = [a, b].filter((r) => r.status === 200 && r.json.converted === true);
    const late = [a, b].filter((r) => r.status === 409);
    assert.equal(converted.length + late.length, 2, JSON.stringify([a.json, b.json]));
    assert.equal(converted.length, 1, "exactly one request should have converted");

    const eventId = String(converted[0].json.eventId);
    const events = await db.daaliEvent.count({ where: { id: eventId } });
    assert.equal(events, 1);

    if (late.length === 1) {
      // THE LOSER WAS NOT SILENTLY DROPPED. It holds the event id, so its own
      // payload still has somewhere to go - and it goes there.
      assert.equal(late[0].json.error, "DRAFT_CONVERTED");
      assert.deepEqual(late[0].json.details, { eventId });
      const replay = await commands!.updateEvent(
        { eventId, patch: { description: "Second" } },
        { actor: { kind: "HUMAN", userId: user } },
      );
      assert.equal(replay.ok, true);
      const event = await db.daaliEvent.findUnique({ where: { id: eventId } });
      assert.equal(event!.description, "Second");
    } else {
      // Both landed before the conversion: then both are on the event already.
      const event = await db.daaliEvent.findUnique({ where: { id: eventId } });
      assert.ok(event!.venueName === "First" || event!.description === "Second");
    }
  });

  test("the expiry boundary: one millisecond either side of it", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const token = started.cookie.value!;
    const hash = draftToken!.hashDraftToken(token);

    const cutoff = new Date("2026-12-07T12:00:00.000Z");
    await db.$executeRawUnsafe(
      `UPDATE daali_event_drafts SET "expiresAt" = $2 WHERE "id" = $1`, id, cutoff,
    );

    // A millisecond before: still the organizer's draft.
    const before = await commands!.updateDraft(
      { draftId: id, anonTokenHash: hash, patch: { title: "In time" } },
      { actor: { kind: "HUMAN" }, now: new Date(cutoff.getTime() - 1) },
    );
    assert.equal(before.ok, true, JSON.stringify(before));

    // THAT SAVE SLID THE EXPIRY FORWARD, which is the whole design - so the
    // boundary has to be put back before probing the other side of it.
    await db.$executeRawUnsafe(
      `UPDATE daali_event_drafts SET "expiresAt" = $2 WHERE "id" = $1`, id, cutoff,
    );

    // Exactly at it: expired. `<= now` is the rule, so the boundary is gone.
    const at = await commands!.updateDraft(
      { draftId: id, anonTokenHash: hash, patch: { title: "Too late" } },
      { actor: { kind: "HUMAN" }, now: cutoff },
    );
    assert.equal(at.ok, false);
    if (!at.ok) assert.equal(at.code, "NOT_FOUND");

    // And a millisecond after. (The refused save above changed nothing, so the
    // boundary is still where it was put.)
    const after2 = await commands!.updateDraft(
      { draftId: id, anonTokenHash: hash, patch: { title: "Even later" } },
      { actor: { kind: "HUMAN" }, now: new Date(cutoff.getTime() + 1) },
    );
    assert.equal(after2.ok, false);

    const stored = await row(id);
    assert.equal(stored!.title, "In time");
  });

  test("a save slides the expiry from the save's own clock, not the database's", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const hash = draftToken!.hashDraftToken(started.cookie.value!);
    const at = new Date("2026-12-01T09:00:00.000Z");

    const saved = await commands!.updateDraft(
      { draftId: id, anonTokenHash: hash, patch: { title: "Clocked" } },
      { actor: { kind: "HUMAN" }, now: at },
    );
    assert.equal(saved.ok, true);
    if (saved.ok) {
      assert.equal(saved.data.expiresAt, "2026-12-08T09:00:00.000Z");
      assert.equal(saved.data.maxAgeSeconds, 604800);
    }
    const stored = await row(id);
    assert.equal((stored!.expiresAt as Date).toISOString(), "2026-12-08T09:00:00.000Z");
    assert.equal((stored!.lastSavedAt as Date).toISOString(), at.toISOString());
    // The row's expiry is exactly the cookie's lifetime past the save instant.
    assert.equal(
      (stored!.expiresAt as Date).getTime() - (stored!.lastSavedAt as Date).getTime(),
      604800 * 1000,
    );
  });

  // ------------- 12.44 ruling 1: a retry from a DIFFERENT NETWORK succeeds ---

  test("A RETRY FROM A DIFFERENT IP RECOVERS THE SAME DRAFT", async () => {
    const wifi = "198.51.100.51";
    const cellular = "203.0.113.151";
    const wifiHash = await setQuotaFor(wifi, 0);
    const cellularHash = await setQuotaFor(cellular, 0);
    const key = randomUUID();

    // The organizer starts a draft on Wi-Fi. The response is lost in transit,
    // so the browser never receives the cookie.
    const first = await startDraft({ ip: wifi, idempotencyKey: key });
    assert.equal(first.status, 201);
    const draftId = String(first.json.draftId);
    assert.equal(await quotaCountFor(wifiHash), 1);

    // The phone drops to cellular and the browser retries with the same key and
    // no cookie. Before 12.44 this was a 409: the address was part of what the
    // runner matched a retry against.
    const retry = await startDraft({ ip: cellular, idempotencyKey: key });
    assert.ok(retry.status === 200 || retry.status === 201, "retry status " + retry.status);
    assert.equal(retry.json.draftId, draftId, "a different network returned a different draft");
    assert.ok(retry.cookie.value, "the retry set no cookie");

    // THE RECOVERED COOKIE OPENS THE DRAFT.
    const read = await getDraft(draftId, { token: retry.cookie.value });
    assert.equal(read.status, 200, "the recovered cookie does not authorize the draft");
    assert.equal(read.json.draftId, draftId);

    // NO DUPLICATE.
    const rows = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_event_drafts WHERE "anonTokenHash" = $1`,
      draftToken!.hashDraftToken(retry.cookie.value!),
    );
    assert.equal(Number(rows[0].count), 1, "the retry created a second draft");

    // NO EXTRA ALLOWANCE, on either network.
    assert.equal(await quotaCountFor(wifiHash), 1, "the first network was charged twice");
    assert.equal(await quotaCountFor(cellularHash), 0, "the retry consumed an allowance on the new network");
  });

  test("the quota still counts by address: a NEW draft elsewhere is charged there", async () => {
    const other = "203.0.113.152";
    const otherHash = await setQuotaFor(other, 0);
    const fresh = await startDraft({ ip: other, idempotencyKey: randomUUID() });
    assert.equal(fresh.status, 201);
    assert.equal(await quotaCountFor(otherHash), 1);
  });

  // ------------------- 12.44 ruling 2: the key is a recovery credential ---

  test("an anonymous create with NO request key is refused, and writes nothing", async () => {
    const before = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_event_drafts`,
    );
    const res = await startDraft({ idempotencyKey: null, ip: "198.51.100.61" });
    assert.equal(res.status, 422, JSON.stringify(res.json));
    assert.equal(res.json.error, "VALIDATION_FAILED");
    const fields = (res.json.details as { field: string }[]).map((d) => d.field);
    assert.deepEqual(fields, ["Idempotency-Key"]);
    assert.equal(res.cookie.value, undefined);
    const after2 = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_event_drafts`,
    );
    assert.equal(Number(after2[0].count), Number(before[0].count));
  });

  test("A WEAK OR MALFORMED KEY IS REFUSED before any row exists", async () => {
    const weak = ["1", "draft", "draft-2", "00000000-0000-0000-0000-000000000000",
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "3f2504e0-4f89-11d3-9a0c-0305e82c3301", "short"];
    for (const k of weak) {
      const res = await startDraft({ idempotencyKey: k, ip: "198.51.100.62" });
      assert.equal(res.status, 422, k + " was accepted");
      assert.equal(res.cookie.value, undefined, k + " got a cookie");
    }
  });

  test("a signed-in create needs no key at all", async () => {
    const user = uid();
    const res = await startDraft({ user, idempotencyKey: null });
    assert.equal(res.status, 201);
    assert.equal(res.cookie.value, undefined, "a signed-in create set a draft cookie");
  });

  test("A DIFFERENT KEY CANNOT RECOVER ANOTHER ORGANIZER'S DRAFT", async () => {
    const ip = "198.51.100.63";
    await setQuotaFor(ip, 0);
    const mine = await startDraft({ ip, idempotencyKey: randomUUID() });
    const mineId = String(mine.json.draftId);
    await saveDraft(mineId, { title: "Mine" }, { token: mine.cookie.value });

    const theirs = await startDraft({ ip, idempotencyKey: randomUUID() });
    assert.notEqual(theirs.json.draftId, mineId);

    assert.equal((await getDraft(mineId, { token: theirs.cookie.value })).status, 404);
    assert.equal((await getDraft(String(theirs.json.draftId), { token: mine.cookie.value })).status, 404);

    const stored = await row(mineId);
    assert.equal(stored!.title, "Mine");
  });

  test("a CLAIMED draft cannot regain ANONYMOUS access through its old create", async () => {
    const key = randomUUID();
    const started = await startDraft({ ip: "198.51.100.64", idempotencyKey: key });
    const id = String(started.json.draftId);
    const token = started.cookie.value!;
    const user = uid();
    await getDraft(id, { user, token });

    const replay = await startDraft({ ip: "198.51.100.64", idempotencyKey: key });
    assert.equal(replay.json.draftId, id);
    assert.equal(replay.cookie.value, undefined, "a claimed draft handed back an anonymous cookie");
    assert.equal((await getDraft(id, { token })).status, 404);
  });

  test("a DELETED draft cannot be resurrected by replaying its create", async () => {
    const key = randomUUID();
    const user = uid();
    const started = await startDraft({ ip: "198.51.100.65", idempotencyKey: key });
    const id = String(started.json.draftId);
    const token = started.cookie.value!;
    await getDraft(id, { user, token });
    assert.equal((await removeDraft(id, { user })).status, 200);

    const replay = await startDraft({ ip: "198.51.100.65", idempotencyKey: key });
    assert.equal(replay.cookie.value, undefined, "a deleted draft handed back a cookie");
    assert.equal((await getDraft(id, { token })).status, 404);
    assert.equal(await row(id), null);
  });

  test("an EXPIRED draft cannot be reopened by replaying its create", async () => {
    const key = randomUUID();
    const started = await startDraft({ ip: "198.51.100.66", idempotencyKey: key });
    const id = String(started.json.draftId);
    const token = started.cookie.value!;
    await db.$executeRawUnsafe(
      `UPDATE daali_event_drafts SET "expiresAt" = $2 WHERE "id" = $1`, id, new Date(Date.now() - 60000),
    );

    const replay = await startDraft({ ip: "198.51.100.66", idempotencyKey: key });
    assert.equal(replay.cookie.value, undefined, "an expired draft handed back a cookie");
    assert.equal((await getDraft(id, { token })).status, 404);
  });

  // -------------------- 12.44 ruling 4: a malformed save changes nothing ---

  test("A MALFORMED SAVE BODY IS REFUSED and touches nothing at all", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const token = started.cookie.value!;
    await saveDraft(id, { title: "Saved properly" }, { token });
    const before = await row(id);

    for (const bad of ["{ not json", "[1,2,3]", '"a string"', "null", "42"]) {
      const res = await draftRoute!.PATCH(
        new Request("https://daali.app/api/events/drafts/" + id, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", cookie: DRAFT_COOKIE + "=" + token },
          body: bad,
        }),
        { params: Promise.resolve({ draftId: id }) },
      );
      assert.equal(res.status, 400, bad);
      const json = (await res.json()) as Record<string, unknown>;
      assert.equal(json.error, "MALFORMED_BODY", bad);
      assert.equal(res.headers.get("set-cookie"), null, bad + " re-issued the cookie");
    }

    // NOTHING MOVED: not the fields, not the save time, not the expiry.
    const after2 = await row(id);
    assert.equal(after2!.title, "Saved properly");
    assert.equal((after2!.lastSavedAt as Date).toISOString(), (before!.lastSavedAt as Date).toISOString());
    assert.equal((after2!.expiresAt as Date).toISOString(), (before!.expiresAt as Date).toISOString());
    assert.equal((after2!.updatedAt as Date).toISOString(), (before!.updatedAt as Date).toISOString());
  });

  test("a malformed create body is refused too", async () => {
    const res = await draftsRoute!.POST(
      new Request("https://daali.app/api/events/drafts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": randomUUID(),
          "x-forwarded-for": "198.51.100.67",
        },
        body: "{ oops",
      }),
    );
    assert.equal(res.status, 400);
    const json = (await res.json()) as Record<string, unknown>;
    assert.equal(json.error, "MALFORMED_BODY");
  });

  test("an empty save body is still a legitimate no-op save", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const before = await row(id);
    const res = await saveDraft(id, {}, { token: started.cookie.value });
    assert.equal(res.status, 200);
    const after2 = await row(id);
    assert.ok((after2!.expiresAt as Date) >= (before!.expiresAt as Date));
  });

  // ------------ 12.45: a body that cannot be READ is refused, not read as empty ---

  /** A request whose body stream errors part-way: a dropped connection. */
  function unreadable(path: string, method: string, token?: string): Request {
    const body = new ReadableStream({
      start(controller) {
        controller.error(new Error("connection dropped mid-body"));
      },
    });
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Idempotency-Key": randomUUID(),
      "x-forwarded-for": "198.51.100.71",
    };
    if (token) headers.cookie = DRAFT_COOKIE + "=" + token;
    return new Request("https://daali.app" + path, {
      method,
      headers,
      body,
      // Required by undici for a streaming request body.
      duplex: "half",
    } as RequestInit);
  }

  test("A SAVE WHOSE BODY CANNOT BE READ is refused and touches nothing", async () => {
    const started = await startDraft();
    const id = String(started.json.draftId);
    const token = started.cookie.value!;
    await saveDraft(id, { title: "Still mine" }, { token });
    const before = await row(id);

    const res = await draftRoute!.PATCH(
      unreadable("/api/events/drafts/" + id, "PATCH", token),
      { params: Promise.resolve({ draftId: id }) },
    );

    assert.equal(res.status, 400, "an unreadable body was not refused");
    const json = (await res.json()) as Record<string, unknown>;
    assert.equal(json.error, "MALFORMED_BODY");
    assert.equal(res.headers.get("set-cookie"), null, "the cookie was refreshed");

    // NOTHING MOVED: not a field, not a timestamp, not the expiry.
    const after2 = await row(id);
    assert.equal(after2!.title, "Still mine");
    assert.equal((after2!.lastSavedAt as Date).toISOString(), (before!.lastSavedAt as Date).toISOString());
    assert.equal((after2!.expiresAt as Date).toISOString(), (before!.expiresAt as Date).toISOString());
    assert.equal((after2!.updatedAt as Date).toISOString(), (before!.updatedAt as Date).toISOString());
  });

  test("a CREATE whose body cannot be read is refused, and creates no draft", async () => {
    const before = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_event_drafts`,
    );

    const res = await draftsRoute!.POST(unreadable("/api/events/drafts", "POST"));

    assert.equal(res.status, 400, "an unreadable body was not refused");
    const json = (await res.json()) as Record<string, unknown>;
    assert.equal(json.error, "MALFORMED_BODY");
    assert.equal(res.headers.get("set-cookie"), null, "a cookie was issued for a refused create");

    const after2 = await db.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM daali_event_drafts`,
    );
    assert.equal(Number(after2[0].count), Number(before[0].count), "a refused create left a row");
  });

});
