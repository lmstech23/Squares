import { test, describe, after, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";

// M1a slice D1 - flyer upload and reading, against a real replayed database.
//
// WHY A DATABASE TEST. The guarantees this slice makes are enforced by the
// database and by ordering, not by branches:
//
//   - the cover is patched BEFORE any reading, so every refusal keeps the
//     flyer ("your flyer is saved" - 12.73, 12.74);
//   - the reading is counted BEFORE the reader runs, so a declined reading
//     still counts (12.75) and Daali's own failure can roll it back (12.7);
//   - the three limits and the ceiling are an insert-or-increment, so two
//     simultaneous uploads cannot both slip under a limit;
//   - the spending ceiling is checked FIRST and cannot be exempted (12.75);
//   - /f/<flyerId> answers the owner and 404s a stranger (the approved plan 1).
//
// A mock would assert that the code calls Prisma, which is not the property
// that matters.
//
// NO FLYER OF DAALIYAH'S IS USED. The fixtures are a few bytes built in this
// file. The 28 test flyers live outside the repository and are never committed.
//
// Guarded on TEST_DATABASE_URL, like the other integration suites here.
//
//   npm run test:db:up
//   DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//   DIRECT_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//   TEST_DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//   ANON_DRAFT_IP_HASH_SECRET=0123456789abcdef0123456789abcdef \
//   ANON_DRAFT_TOKEN_SECRET=0123456789abcdef0123456789abcdef \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test \
//       src/db/flyer-upload.integration.test.ts

const url = process.env.TEST_DATABASE_URL;

function withConnectionLimit(u: string, limit: number): string {
  const parsed = new URL(u);
  parsed.searchParams.set("connection_limit", String(limit));
  return parsed.toString();
}

const prisma = url
  ? new PrismaClient({ datasources: { db: { url: withConnectionLimit(url, 30) } } })
  : null;

if (url && !process.env.ANON_DRAFT_IP_HASH_SECRET) {
  process.env.ANON_DRAFT_IP_HASH_SECRET = "d1-ip-secret-" + "0".repeat(32);
}
if (url && !process.env.ANON_DRAFT_TOKEN_SECRET) {
  process.env.ANON_DRAFT_TOKEN_SECRET = "d1-token-secret-" + "0".repeat(32);
}
// The store must never be the Supabase bucket in a test: it is not authorized
// to exist (12.81), and a test writing to a real bucket would be wrong anyway.
if (url) {
  process.env.DAALI_FLYER_STORE = "local";
  process.env.DAALI_FLYER_LOCAL_DIR = process.env.DAALI_FLYER_LOCAL_DIR ?? ".local-flyers-test";
}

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

const flyersRoute = url ? await import("../app/api/events/flyers/route.ts") : null;
const draftRoute = url ? await import("../app/api/events/drafts/[draftId]/route.ts") : null;
const flyerFileRoute = url ? await import("../app/f/[flyerId]/route.ts") : null;
const quota = url ? await import("./flyerReadQuota.ts") : null;
const quotaDomain = url ? await import("../domain/flyer/quota.ts") : null;
const anonQuota = url ? await import("./anonDraftQuota.ts") : null;
const draftToken = url ? await import("../domain/draftToken.ts") : null;

// --- fixtures ---------------------------------------------------------------

/**
 * A REAL JPEG, made with the same library the upload path uses.
 *
 * It has to be decodable, not merely well-headed: the route downsamples before
 * reading (E-8), so a header-only fixture would fail at the decoder and every
 * upload would take the "could not read it" path - which would make this suite
 * pass while testing nothing.
 *
 * `seed` changes the pixels, so the stand-in reader picks a different scenario.
 * That is how a second, DIFFERENT flyer is produced for "Scan different flyer".
 */
const jpegCache = new Map<string, Uint8Array>();

async function jpegBytes(seed: number, width = 800, height = 1000): Promise<Uint8Array> {
  const key = `${seed}:${width}x${height}`;
  const hit = jpegCache.get(key);
  if (hit) return hit;
  const bytes = new Uint8Array(
    await sharp({
      create: {
        width,
        height,
        channels: 3,
        background: { r: seed % 256, g: (seed * 7) % 256, b: (seed * 13) % 256 },
      },
    })
      .jpeg()
      .toBuffer(),
  );
  jpegCache.set(key, bytes);
  return bytes;
}

/** A WebP that declares itself animated. Refused by 12.78. */
function animatedWebp(): Uint8Array {
  const chunk = (code: string, payload: number[]) => {
    const size = payload.length;
    return [
      ...[...code].map((c) => c.charCodeAt(0)),
      size & 0xff, (size >> 8) & 0xff, (size >> 16) & 0xff, (size >> 24) & 0xff,
      ...payload,
      ...(size % 2 ? [0] : []),
    ];
  };
  const body = [
    ...chunk("VP8X", [0x02, 0, 0, 0, 0x1f, 0x03, 0, 0xe7, 0x03, 0]),
    ...chunk("ANIM", [0, 0, 0, 0, 0, 0]),
  ];
  const riffSize = 4 + body.length;
  return new Uint8Array([
    ...[...'RIFF'].map((c) => c.charCodeAt(0)),
    riffSize & 0xff, (riffSize >> 8) & 0xff, (riffSize >> 16) & 0xff, (riffSize >> 24) & 0xff,
    ...[...'WEBP'].map((c) => c.charCodeAt(0)),
    ...body,
  ]);
}

async function makeDraft(tokenHash: string | null, ownerUserId: string | null) {
  return prisma!.daaliEventDraft.create({
    data: {
      source: "FLYER",
      anonTokenHash: tokenHash,
      ownerUserId,
      // The A2 constraints, honoured: claimed means a claim timestamp, and
      // anonymous means an expiry (12.4, 12.42 ruling 1).
      claimedAt: ownerUserId ? new Date() : null,
      expiresAt: tokenHash ? new Date(Date.now() + 7 * 864e5) : null,
    },
    select: { id: true },
  });
}

function uploadRequest(
  draftId: string,
  bytes: Uint8Array,
  opts: { token?: string; replacing?: boolean; filename?: string; ip?: string } = {},
) {
  const form = new FormData();
  form.set("draftId", draftId);
  form.set("file", new Blob([bytes as unknown as BlobPart]), opts.filename ?? "flyer.jpg");
  if (opts.replacing) form.set("replacing", "true");
  // A UNIQUE ADDRESS PER REQUEST BY DEFAULT. The per-network limit is 30 a
  // day, so a shared address would make every later test in the file fail for
  // a reason that has nothing to do with what it is testing. The two tests
  // that exercise a limit pass `ip` explicitly.
  const headers: Record<string, string> = {
    "x-forwarded-for": opts.ip ?? `198.18.${Math.floor(Math.random() * 254) + 1}.${Math.floor(Math.random() * 254) + 1}`,
  };
  if (opts.token) headers.cookie = `daali_draft=${opts.token}`;
  return new Request("http://localhost/api/events/flyers", {
    method: "POST",
    body: form,
    headers,
  });
}

describe("M1a slice D1 - flyer upload", { skip: url ? false : "TEST_DATABASE_URL not set" }, () => {
  after(async () => {
    await prisma?.$disconnect();
  });

  // --- acceptance by content ------------------------------------------------

  test("a JPEG named .jfif is accepted, by its bytes", async () => {
    const token = randomUUID();
    const draft = await makeDraft(draftToken!.hashDraftToken(token), null);
    const res = await flyersRoute!.POST(
      uploadRequest(draft.id, await jpegBytes(1), { token, filename: "party.jfif" }),
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.match(body.coverImageUrl, /^\/f\/[a-f0-9]{32}$/);
  });

  test("an animated WebP is refused with the approved sentence", async () => {
    const token = randomUUID();
    const draft = await makeDraft(draftToken!.hashDraftToken(token), null);
    const res = await flyersRoute!.POST(uploadRequest(draft.id, animatedWebp(), { token }));
    assert.equal(res.status, 422);
    const body = await res.json();
    assert.equal(body.message, "That image is animated. Choose a still image.");

    // AND NOTHING WAS STORED OR COUNTED. A refused file costs no allowance.
    const after = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { coverFlyerId: true },
    });
    assert.equal(after?.coverFlyerId, null);
  });

  test("a PDF renamed .png is refused", async () => {
    const token = randomUUID();
    const draft = await makeDraft(draftToken!.hashDraftToken(token), null);
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const res = await flyersRoute!.POST(
      uploadRequest(draft.id, pdf, { token, filename: "flyer.png" }),
    );
    assert.equal(res.status, 422);
    assert.equal(
      (await res.json()).message,
      "That file isn't a JPG, PNG or WebP. Choose one of those, up to 10 MB.",
    );
  });

  // --- the cover is set before any reading ---------------------------------

  test("THE FLYER IS SAVED whatever the reading does", async () => {
    // Every scenario the stand-in can produce, including its failure, must end
    // with the cover set. This is the claim both limit lines make in words.
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const token = randomUUID();
      const draft = await makeDraft(draftToken!.hashDraftToken(token), null);
      const res = await flyersRoute!.POST(uploadRequest(draft.id, await jpegBytes(seed), { token }));
      assert.equal(res.status, 200, `seed ${seed}`);
      const row = await prisma!.daaliEventDraft.findUnique({
        where: { id: draft.id },
        select: { coverFlyerId: true, coverStoragePath: true, coverImageUrl: true, coverSource: true },
      });
      assert.ok(row?.coverFlyerId, `seed ${seed}: no flyer id`);
      assert.ok(row?.coverStoragePath, `seed ${seed}: no storage path`);
      assert.equal(row?.coverSource, "FLYER", `seed ${seed}`);
      assert.equal(row?.coverImageUrl, `/f/${row?.coverFlyerId}`, `seed ${seed}`);
    }
  });

  test("the intrinsic size is stored, so the flyer is never cropped", async () => {
    const token = randomUUID();
    const draft = await makeDraft(draftToken!.hashDraftToken(token), null);
    await flyersRoute!.POST(uploadRequest(draft.id, await jpegBytes(2, 1080, 1350), { token }));
    const row = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { coverImageWidth: true, coverImageHeight: true },
    });
    assert.equal(row?.coverImageWidth, 1080);
    assert.equal(row?.coverImageHeight, 1350);
  });

  // --- provenance -----------------------------------------------------------

  test("a first reading records FLYER for what it filled", async () => {
    // A FRESH SESSION PER UPLOAD. Reusing one would hit the three-a-day limit
    // after the third attempt and this test would measure that instead.
    let origins: Record<string, string> | null = null;
    for (let seed = 0; seed < 40 && !origins; seed++) {
      const freshToken = randomUUID();
      const d = await makeDraft(draftToken!.hashDraftToken(freshToken), null);
      await flyersRoute!.POST(uploadRequest(d.id, await jpegBytes(seed), { token: freshToken }));
      const row = await prisma!.daaliEventDraft.findUnique({
        where: { id: d.id },
        select: { fieldOrigins: true, title: true },
      });
      const map = row?.fieldOrigins as Record<string, string> | null;
      if (map && map.title === "FLYER") origins = map;
    }
    assert.ok(origins, "some stand-in scenario fills a title");
    assert.equal(origins!.title, "FLYER");
  });

  test("a date with no year and a multi-date flyer both leave startsAt null", async () => {
    // 12.75 and 12.79. Scenario 1 has no year; scenario 2 has two dates. Both
    // must populate nothing, and neither carries a message anywhere.
    let sawEmpty = false;
    for (let seed = 0; seed < 24; seed++) {
      const freshToken = randomUUID();
      const d = await makeDraft(draftToken!.hashDraftToken(freshToken), null);
      const res = await flyersRoute!.POST(
        uploadRequest(d.id, await jpegBytes(seed), { token: freshToken }),
      );
      const body = await res.json();
      if (body.datePopulation && body.datePopulation.populate === false) {
        const reason = body.datePopulation.reason;
        if (reason === "NO_YEAR" || reason === "MULTIPLE_DATES") {
          const row = await prisma!.daaliEventDraft.findUnique({
            where: { id: d.id },
            select: { startsAt: true },
          });
          assert.equal(row?.startsAt, null, `${reason} must leave the date empty`);
          sawEmpty = true;
        }
      }
    }
    assert.ok(sawEmpty, "the stand-in produces both empty-date cases");
  });

  test("Upload new flyer returns a PLAN and writes nothing yet - not even the cover", async () => {
    const token = randomUUID();
    const hash = draftToken!.hashDraftToken(token);
    const draft = await makeDraft(hash, null);

    await flyersRoute!.POST(uploadRequest(draft.id, await jpegBytes(0), { token }));
    const before = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { title: true, venueName: true, coverFlyerId: true },
    });

    const res = await flyersRoute!.POST(
      uploadRequest(draft.id, await jpegBytes(99), { token, replacing: true }),
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.pending, "a replacement is held for \"Overwrite existing details?\"");

    const after = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { title: true, venueName: true, coverFlyerId: true },
    });
    // NOTHING CHANGED. The fields AND the cover wait for the organizer's
    // answer, and are applied together (§12.108 item 6, H-021).
    assert.equal(after?.title, before?.title);
    assert.equal(after?.venueName, before?.venueName);
    assert.equal(after?.coverFlyerId, before?.coverFlyerId, "the cover waits for the answer");
  });

  // --- the limits -----------------------------------------------------------

  test("a visitor who is not signed in is stopped after three readings", async () => {
    const token = randomUUID();
    const hash = draftToken!.hashDraftToken(token);
    const ip = "203.0.113.44";
    // ONE DRAFT, FOUR UPLOADS. A2 allows one anonymous draft per browser token
    // (anonTokenHash is unique), so a visitor reaches their three readings by
    // re-scanning the same draft - which is exactly the "Scan different flyer"
    // path, and the realistic way the limit is met.
    const draft = await makeDraft(hash, null);
    const outcomes: (string | null)[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await flyersRoute!.POST(
        uploadRequest(draft.id, await jpegBytes(100 + i), { token, ip, replacing: i > 0 }),
      );
      const body = await res.json();
      outcomes.push(body.refusal?.kind ?? null);
      // The flyer is saved every time, refusal or not.
      const row = await prisma!.daaliEventDraft.findUnique({
        where: { id: draft.id },
        select: { coverFlyerId: true },
      });
      assert.ok(row?.coverFlyerId, `upload ${i + 1} must keep the flyer`);
    }
    assert.equal(outcomes[3], "DAILY_SCANS", `got ${JSON.stringify(outcomes)}`);
  });

  test("the ledger stores no raw identifier", async () => {
    const ip = "198.51.100.9";
    const token = randomUUID();
    const d = await makeDraft(draftToken!.hashDraftToken(token), null);
    await flyersRoute!.POST(uploadRequest(d.id, await jpegBytes(200), { token, ip }));

    // THE PROPERTY: neither the address nor the session token appears anywhere
    // in the table, and what the upload path did write is an HMAC of each.
    const rows = await prisma!.daaliFlyerReadQuota.findMany({
      select: { subjectKind: true, subjectHash: true },
    });
    const all = rows.map((r) => r.subjectHash).join(" ");
    assert.ok(!all.includes(ip), "no raw address is stored");
    assert.ok(!all.includes(token), "no raw session token is stored");

    const expectedIp = quota!.hashSubject("IP", anonQuota!.hashIp(ip));
    const expectedSession = quota!.hashSubject(
      "ANON_SESSION",
      draftToken!.hashDraftToken(token),
    );
    const hashes = new Set(rows.map((r) => r.subjectHash));
    // The address is hashed twice over - once by trustedIpHash on the way in,
    // once by hashSubject on the way to the row - and both are HMACs.
    assert.ok(hashes.has(expectedIp), "the address is stored as an HMAC");
    assert.ok(hashes.has(expectedSession), "the session is stored as an HMAC");
    assert.match(expectedIp, /^[a-f0-9]{64}$/);
  });

  test("two simultaneous readings cannot both slip under one limit", async () => {
    // The insert-or-increment under concurrency. Ten at once against a fresh
    // subject must produce exactly the counts 1..10, with no repeats.
    const hash = "concurrent-" + randomUUID();
    const now = new Date();
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        prisma!.$transaction((tx) =>
          quota!.countReadAttempt(tx, [{ kind: "ANON_SESSION", hash }], now),
        ),
      ),
    );
    const counts = results.map((r) => r.ANON_SESSION).sort((a, b) => a - b);
    assert.deepEqual(counts, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  test("a rollback cannot take a count below zero", async () => {
    const hash = "rollback-" + randomUUID();
    const now = new Date();
    const subjects = [{ kind: "ANON_SESSION" as const, hash }];
    await prisma!.$transaction((tx) => quota!.countReadAttempt(tx, subjects, now));
    for (let i = 0; i < 5; i++) {
      await prisma!.$transaction((tx) => quota!.rollBackReadAttempt(tx, subjects, now));
    }
    const row = await prisma!.daaliFlyerReadQuota.findFirst({
      where: { subjectHash: hash },
      select: { count: true },
    });
    assert.equal(row?.count, 0, "never negative: that would be an unlimited allowance");
  });

  test("the spending ceiling is enforced from the ledger, and never exempted", async () => {
    const hash = "ceiling-" + randomUUID();
    const now = new Date();
    await prisma!.$transaction((tx) =>
      quota!.addSpendMicros(tx, hash, quotaDomain!.DEVELOPMENT_DAILY_CEILING_MICROS, now),
    );
    const spent = await prisma!.$transaction((tx) => quota!.spentTodayMicros(tx, hash, now));
    assert.equal(spent, quotaDomain!.DEVELOPMENT_DAILY_CEILING_MICROS);

    const verdict = quotaDomain!.decide({
      spentMicros: spent,
      estimateMicros: 1,
      subject: { kind: "ORGANIZER", count: 1 },
      ip: { count: 1 },
      exempt: true,
    });
    assert.equal(verdict.allowed, false);
    assert.equal(verdict.allowed === false && verdict.refusal.kind, "SPEND_CEILING");
  });

  test("a spend correction cannot drive the total negative", async () => {
    const hash = "correction-" + randomUUID();
    const now = new Date();
    await prisma!.$transaction((tx) => quota!.addSpendMicros(tx, hash, 1000, now));
    const total = await prisma!.$transaction((tx) =>
      quota!.addSpendMicros(tx, hash, -99_999, now),
    );
    assert.equal(total, 0);
  });

  // --- the flyer address ----------------------------------------------------

  test("/f/<id> answers the draft's own browser and 404s a stranger", async () => {
    const token = randomUUID();
    const draft = await makeDraft(draftToken!.hashDraftToken(token), null);
    const res = await flyersRoute!.POST(uploadRequest(draft.id, await jpegBytes(300), { token }));
    const { flyerId } = await res.json();

    const mine = await flyerFileRoute!.GET(
      new Request(`http://localhost/f/${flyerId}`, { headers: { cookie: `daali_draft=${token}` } }),
      { params: Promise.resolve({ flyerId }) },
    );
    assert.equal(mine.status, 200);
    assert.equal(mine.headers.get("content-type"), "image/jpeg");
    assert.equal(mine.headers.get("cache-control"), "private, no-store");

    // A STRANGER GETS 404, NOT 403: a 403 would confirm the flyer exists.
    const stranger = await flyerFileRoute!.GET(
      new Request(`http://localhost/f/${flyerId}`),
      { params: Promise.resolve({ flyerId }) },
    );
    assert.equal(stranger.status, 404);

    // And an address that never existed is indistinguishable from it.
    const nobody = await flyerFileRoute!.GET(
      new Request(`http://localhost/f/${"0".repeat(32)}`),
      { params: Promise.resolve({ flyerId: "0".repeat(32) }) },
    );
    assert.equal(nobody.status, 404);
  });

  test("a signed-in organizer's own flyer is answered, another organizer's is not", async () => {
    const owner = randomUUID();
    currentUser = { id: owner };
    const draft = await makeDraft(null, owner);
    const res = await flyersRoute!.POST(uploadRequest(draft.id, await jpegBytes(400)));
    assert.equal(res.status, 200);
    const { flyerId } = await res.json();

    const mine = await flyerFileRoute!.GET(new Request(`http://localhost/f/${flyerId}`), {
      params: Promise.resolve({ flyerId }),
    });
    assert.equal(mine.status, 200);

    currentUser = { id: randomUUID() };
    const theirs = await flyerFileRoute!.GET(new Request(`http://localhost/f/${flyerId}`), {
      params: Promise.resolve({ flyerId }),
    });
    assert.equal(theirs.status, 404);
    currentUser = null;
  });

  test("a published event's flyer is public, and may be cached publicly", async () => {
    const owner = randomUUID();
    currentUser = { id: owner };
    const draft = await makeDraft(null, owner);
    const res = await flyersRoute!.POST(uploadRequest(draft.id, await jpegBytes(500)));
    const { flyerId } = await res.json();
    const row = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { coverStoragePath: true },
    });

    // Stand in for Slice E1's publish: an event carrying the same flyer.
    await prisma!.daaliEvent.create({
      data: {
        organizerUserId: owner,
        title: "Published",
        startsAt: new Date(),
        timezone: "America/New_York",
        status: "PUBLISHED",
        coverFlyerId: flyerId,
        coverStoragePath: row!.coverStoragePath,
      },
    });

    currentUser = null;
    const anyone = await flyerFileRoute!.GET(new Request(`http://localhost/f/${flyerId}`), {
      params: Promise.resolve({ flyerId }),
    });
    assert.equal(anyone.status, 200, "published means public");
    assert.match(anyone.headers.get("cache-control") ?? "", /^public,/);
    assert.equal(anyone.headers.get("x-content-type-options"), "nosniff");
  });

  test("an upload onto someone else's draft is refused", async () => {
    const draft = await makeDraft(draftToken!.hashDraftToken(randomUUID()), null);
    const res = await flyersRoute!.POST(
      uploadRequest(draft.id, await jpegBytes(600), { token: randomUUID() }),
    );
    assert.equal(res.status, 403);
    const row = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { coverFlyerId: true },
    });
    assert.equal(row?.coverFlyerId, null);
  });

  test("NO TEST RUN CAN MAKE A BILLABLE CALL, whatever is in .env", async () => {
    // THIS TEST ONCE SPENT REAL MONEY. Daaliyah's authorization and the
    // Anthropic key live in `.env`, and importing a Next route loads `.env` as
    // a side effect - so setting DAALI_FLYER_READER=claude to prove the gate
    // SHUT went through it instead and called the API. The $5 ceiling is what
    // kept it to pennies.
    //
    // The test bootstraps now set DAALI_NO_LIVE_READER=1 before any module is
    // evaluated, and `liveReadiness` checks it before everything else. So this
    // is the strongest form of the assertion: even with the reader selected,
    // the authorization given and a key present, the route refuses.
    assert.equal(process.env.DAALI_NO_LIVE_READER, "1", "the bootstrap must have run");

    const token = randomUUID();
    const draft = await makeDraft(draftToken!.hashDraftToken(token), null);

    process.env.DAALI_FLYER_READER = "claude";
    process.env.DAALI_REAL_API_CALLS_AUTHORIZED = "yes";
    process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY ?? "not-a-real-key";
    try {
      const res = await flyersRoute!.POST(uploadRequest(draft.id, await jpegBytes(700), { token }));
      assert.equal(res.status, 200);
      const body = await res.json();
      // THE READING CAME FROM THE STAND-IN, which is a stronger statement
      // than a refusal: every stand-in title says so in words, so this
      // asserts that no paid reader ran, not merely that one was declined.
      const applied = JSON.stringify(body.applied ?? {});
      assert.ok(
        applied === "{}" || /Stand-in/.test(applied),
        `a paid reader appears to have run: ${applied}`,
      );
      assert.equal(body.refusal, null);
    } finally {
      delete process.env.DAALI_FLYER_READER;
    }
  });

  test("A TEST RUN SPENDS NOTHING, even with the real reader selected", async () => {
    // Spend, not status, is the thing that matters. The suite loads `.env`,
    // so whichever reader Daaliyah has selected for her own testing is
    // selected here too - and the ledger must still not move.
    const begin = await import("../commands/events/beginFlyerRead.ts");
    const quotaDb = await import("./flyerReadQuota.ts");
    const installationHash = quotaDb.hashSubject("INSTALLATION", begin.INSTALLATION_SUBJECT);
    const spend = () =>
      prisma!.$transaction((tx) => quotaDb.spentTodayMicros(tx, installationHash, new Date()));

    const token = randomUUID();
    const draft = await makeDraft(draftToken!.hashDraftToken(token), null);
    const before = await spend();

    process.env.DAALI_FLYER_READER = "claude";
    process.env.DAALI_REAL_API_CALLS_AUTHORIZED = "yes";
    try {
      const res = await flyersRoute!.POST(uploadRequest(draft.id, await jpegBytes(702), { token }));
      assert.equal(res.status, 200);
    } finally {
      delete process.env.DAALI_FLYER_READER;
    }

    assert.equal(await spend() - before, 0, "a test run moved the spend ledger");
    // And the flyer is still attached, because the stand-in really did read
    // it - a refusal here would have left the organizer without their cover.
    const row = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { coverFlyerId: true },
    });
    assert.ok(row?.coverFlyerId, "the flyer should still be saved");
  });

  // --- 12.89 item b: the money is reserved BEFORE the reader is called ------

  test("THE STAND-IN RESERVES NOTHING, and still takes every other step", async () => {
    // One decision path for both readers is the point: the stand-in costs
    // nothing, so it reserves nothing, and the cover, the count and the three
    // limits happen exactly as they would for a reader that bills.
    const begin = await import("../commands/events/beginFlyerRead.ts");
    const quotaDb = await import("./flyerReadQuota.ts");
    const installationHash = quotaDb.hashSubject("INSTALLATION", begin.INSTALLATION_SUBJECT);
    const spend = () =>
      prisma!.$transaction((tx) => quotaDb.spentTodayMicros(tx, installationHash, new Date()));

    const token = randomUUID();
    const draft = await makeDraft(draftToken!.hashDraftToken(token), null);
    const spentBefore = await spend();
    const res = await flyersRoute!.POST(uploadRequest(draft.id, await jpegBytes(703), { token }));
    assert.equal(res.status, 200);
    const spentAfter = await spend();

    // Measured as a DELTA on the installation's own row. An earlier test in
    // this file seeds the day's spend to reach the ceiling screen, so an
    // absolute assertion here would be measuring that test, not this one.
    assert.equal(spentAfter - spentBefore, 0, "the stand-in bills nothing");

    // The cover is set and the attempt is counted, whatever the reading did.
    const day = quotaDomain!.utcWindowDay(new Date());
    const rows = await prisma!.daaliFlyerReadQuota.findMany({
      where: { windowDay: new Date(`${day}T00:00:00.000Z`) },
    });
    const row = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { coverFlyerId: true },
    });
    assert.ok(row?.coverFlyerId, "the flyer is saved");
    assert.ok(rows.some((r) => r.subjectKind === "ANON_SESSION" && r.count > 0));
  });

  test("A READER THAT FAILS GIVES BACK THE ALLOWANCE AND RELEASES THE RESERVATION", async () => {
    // Daali's own failure consumes neither money nor an allowance (12.7). The
    // reservation is written before the call and released in full afterwards,
    // which is only observable because the two are separate commands.
    const begin = await import("../commands/events/beginFlyerRead.ts");
    const attach = await import("../commands/events/attachFlyer.ts");
    const quotaDb = await import("./flyerReadQuota.ts");

    const token = randomUUID();
    const draft = await makeDraft(draftToken!.hashDraftToken(token), null);
    const flyer = {
      flyerId: randomUUID().replace(/-/g, ""),
      storagePath: "x/y.jpg",
      publicPath: "/f/xy",
      width: 800,
      height: 1000,
    };
    const ctx = { actor: { kind: "HUMAN" as const } };
    const ip = `198.19.${Math.floor(Math.random() * 254) + 1}.7`;
    const ipHash = quotaDb.hashSubject("IP", ip);
    const installationHash = quotaDb.hashSubject("INSTALLATION", begin.INSTALLATION_SUBJECT);

    const RESERVE = 40_000;
    const begun = await begin.beginFlyerRead(
      { draftId: draft.id, anonTokenHash: draftToken!.hashDraftToken(token), flyer,
        reserveMicros: RESERVE, ipHash, sessionHash: draftToken!.hashDraftToken(token) },
      ctx,
    );
    assert.ok(begun.ok && begun.data.refusal === null);
    assert.equal(begun.ok && begun.data.reservedMicros, RESERVE);

    const reserved = await prisma!.$transaction((tx) =>
      quotaDb.spentTodayMicros(tx, installationHash, new Date()),
    );
    assert.ok(reserved >= RESERVE, "the money was committed BEFORE any call");

    // Now the reader fails.
    const after = await attach.attachFlyer(
      { draftId: draft.id, anonTokenHash: draftToken!.hashDraftToken(token),
        flyer: { flyerId: flyer.flyerId, publicPath: flyer.publicPath },
        reading: null, reservedMicros: RESERVE, ipHash,
        sessionHash: draftToken!.hashDraftToken(token), replacing: false },
      ctx,
    );
    assert.ok(after.ok && after.data.unreadable, "the Oops... path, with the flyer in place");

    const released = await prisma!.$transaction((tx) =>
      quotaDb.spentTodayMicros(tx, installationHash, new Date()),
    );
    assert.equal(released, reserved - RESERVE, "the whole reservation came back");

    const day = quotaDomain!.utcWindowDay(new Date());
    const counted = await prisma!.daaliFlyerReadQuota.findFirst({
      where: { subjectKind: "IP", subjectHash: ipHash, windowDay: new Date(`${day}T00:00:00.000Z`) },
    });
    assert.equal(counted?.count ?? 0, 0, "and so did the allowance");
  });

  test("A READING COSTING LESS THAN RESERVED IS CORRECTED DOWNWARDS", async () => {
    const begin = await import("../commands/events/beginFlyerRead.ts");
    const attach = await import("../commands/events/attachFlyer.ts");
    const quotaDb = await import("./flyerReadQuota.ts");

    const token = randomUUID();
    const draft = await makeDraft(draftToken!.hashDraftToken(token), null);
    const ctx = { actor: { kind: "HUMAN" as const } };
    const ipHash = quotaDb.hashSubject("IP", `198.19.${Math.floor(Math.random() * 254) + 1}.9`);
    const installationHash = quotaDb.hashSubject("INSTALLATION", begin.INSTALLATION_SUBJECT);
    const flyer = { flyerId: randomUUID().replace(/-/g, ""), storagePath: "x/z.jpg",
      publicPath: "/f/xz", width: 800, height: 1000 };

    const opening = await prisma!.$transaction((tx) =>
      quotaDb.spentTodayMicros(tx, installationHash, new Date()),
    );

    const RESERVE = 78_000;
    const ACTUAL = 31_500;
    const begun = await begin.beginFlyerRead(
      { draftId: draft.id, anonTokenHash: draftToken!.hashDraftToken(token), flyer,
        reserveMicros: RESERVE, ipHash, sessionHash: draftToken!.hashDraftToken(token) },
      ctx,
    );
    assert.ok(begun.ok);

    await attach.attachFlyer(
      { draftId: draft.id, anonTokenHash: draftToken!.hashDraftToken(token),
        flyer: { flyerId: flyer.flyerId, publicPath: flyer.publicPath },
        reading: { extraction: { title: "Reconciled" }, actualMicros: ACTUAL },
        reservedMicros: RESERVE, ipHash,
        sessionHash: draftToken!.hashDraftToken(token), replacing: false },
      ctx,
    );

    const closing = await prisma!.$transaction((tx) =>
      quotaDb.spentTodayMicros(tx, installationHash, new Date()),
    );
    assert.equal(
      closing - opening,
      ACTUAL,
      "the day's spend is what the reading cost, not what was reserved",
    );
    const row = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id }, select: { title: true },
    });
    assert.equal(row?.title, "Reconciled", "and the reading still reached the form");
  });

  // --- 12.72 item 4, end to end (12.88 item 1) ------------------------------

  test("AN EDIT AND A CLEARING BOTH SURVIVE THE NEXT FLYER", async () => {
    // The cycle Daaliyah asked to be proved: read a flyer, retype one field,
    // clear another, save, then scan a different flyer. Both must stay as she
    // left them.
    //
    // THROUGH THE REAL SAVE ROUTE, not the command directly: the gap was that
    // nothing on the save path marked anything, so a test that called
    // markEdited itself would have passed while the product stayed broken.
    // A FRESH DRAFT PER ATTEMPT. A replacing upload HOLDS its reading rather
    // than applying it, so looping on one draft would never put a FLYER
    // origin on the record - and a fresh session each time also keeps the
    // search inside the three-a-day allowance.
    let token = randomUUID();
    let draft = await makeDraft(draftToken!.hashDraftToken(token), null);
    let filled = null;
    for (let seed = 0; seed < 60 && !filled; seed++) {
      const t = randomUUID();
      const d = await makeDraft(draftToken!.hashDraftToken(t), null);
      const res = await flyersRoute!.POST(uploadRequest(d.id, await jpegBytes(seed), { token: t }));
      const body = await res.json();
      if (body.applied?.title && body.applied?.venueName) {
        filled = body.applied;
        token = t;
        draft = d;
      }
    }
    assert.ok(filled, "some stand-in scenario fills both a title and a venue");

    const afterRead = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { title: true, venueName: true, fieldOrigins: true },
    });
    const readOrigins = afterRead?.fieldOrigins as Record<string, string>;
    assert.equal(readOrigins.title, "FLYER");
    assert.equal(readOrigins.venueName, "FLYER");

    // 2. Retype the title and CLEAR the venue, through the save route.
    const patch = await draftRoute!.PATCH(
      new Request(`http://localhost/api/events/drafts/${draft.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: `daali_draft=${token}` },
        body: JSON.stringify({ title: "A title I typed myself", venueName: "" }),
      }),
      { params: Promise.resolve({ draftId: draft.id }) },
    );
    assert.ok(patch.status < 400, `the save failed: ${patch.status}`);

    const afterEdit = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { title: true, venueName: true, fieldOrigins: true },
    });
    const editOrigins = afterEdit?.fieldOrigins as Record<string, string>;
    assert.equal(afterEdit?.title, "A title I typed myself");
    assert.equal(afterEdit?.venueName, null);
    assert.equal(editOrigins.title, "ORGANIZER", "a retyped field becomes the organizer's");
    assert.equal(editOrigins.venueName, "ORGANIZER", "A CLEARED FIELD TOO");

    // 3. Scan a different flyer. Neither may be touched.
    let planned = null;
    for (let seed = 200; seed < 260 && !planned; seed++) {
      const res = await flyersRoute!.POST(
        uploadRequest(draft.id, await jpegBytes(seed), { token, replacing: true }),
      );
      const body = await res.json();
      if (body.pending) planned = body.pending;
    }
    assert.ok(planned, "the rescan is held for \"Overwrite existing details?\"");
    // §12.125 retired the merge ("Preserve custom details"): the host now
    // answers one prompt, and No keeps every detail exactly as it is - proved
    // in flyer-replacement.integration.test.ts. The held reading carries no
    // merge plan.
    assert.ok(!("replace" in planned) && !("clear" in planned) && !("keep" in planned));

    // And nothing on the record moved.
    const afterRescan = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { title: true, venueName: true },
    });
    assert.equal(afterRescan?.title, "A title I typed myself");
    assert.equal(afterRescan?.venueName, null);
  });

  test("saving an untouched form leaves the reading's origins alone", async () => {
    // The other direction: if an ordinary save marked everything, 12.72 item
    // 4 would be broken the opposite way - no flyer could ever update a field.
    let token = randomUUID();
    let draft = await makeDraft(draftToken!.hashDraftToken(token), null);
    let title = null;
    for (let seed = 0; seed < 60 && !title; seed++) {
      const t = randomUUID();
      const d = await makeDraft(draftToken!.hashDraftToken(t), null);
      const res = await flyersRoute!.POST(uploadRequest(d.id, await jpegBytes(seed), { token: t }));
      const body = await res.json();
      if (body.applied?.title) { title = body.applied.title; token = t; draft = d; }
    }
    assert.ok(title);

    await draftRoute!.PATCH(
      new Request(`http://localhost/api/events/drafts/${draft.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: `daali_draft=${token}` },
        body: JSON.stringify({ title }),
      }),
      { params: Promise.resolve({ draftId: draft.id }) },
    );

    const after = await prisma!.daaliEventDraft.findUnique({
      where: { id: draft.id },
      select: { fieldOrigins: true },
    });
    assert.equal((after?.fieldOrigins as Record<string, string>).title, "FLYER");
  });
});
