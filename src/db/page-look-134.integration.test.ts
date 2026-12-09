import { test, describe, after, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";

// §12.133 and §12.134 - the flyer's own colours and the host's Light / Dark
// choice, end to end through the real upload, replacement and page-look routes.
//
// A SAVED AI RESPONSE, NO PAID CALL, as in flyer-time-pipeline: the stand-in
// reader's module returns a fixed extraction. The flyers are generated here -
// no flyer of Daaliyah's is used.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:<password>@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test \
//       src/db/page-look-134.integration.test.ts
//   npm run test:db:down

const url = process.env.TEST_DATABASE_URL;
const prisma = url ? new PrismaClient({ datasources: { db: { url } } }) : null;

if (url && !process.env.ANON_DRAFT_IP_HASH_SECRET) process.env.ANON_DRAFT_IP_HASH_SECRET = "pl-ip-secret-" + "0".repeat(32);
if (url && !process.env.ANON_DRAFT_TOKEN_SECRET) process.env.ANON_DRAFT_TOKEN_SECRET = "pl-token-secret-" + "0".repeat(32);
if (url) {
  process.env.DAALI_FLYER_STORE = "local";
  process.env.DAALI_FLYER_LOCAL_DIR = process.env.DAALI_FLYER_LOCAL_DIR ?? ".local-flyers-test";
}

if (url) {
  mock.module("@/lib/supabase/server", {
    namedExports: {
      createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null }, error: null }) } }),
    },
  });
  mock.module("@/lib/flyer/fixtureReader", {
    namedExports: {
      FixtureFlyerReader: class {
        readonly name = "stand-in";
        async read() {
          const raw = { title: "GLOW TEST", dates: [{ month: 6, day: 12, year: 2027 }], times: [{ text: "7 PM", label: null }], city: "Atlanta" };
          const { parseExtraction } = await import("@/domain/flyer/extraction");
          return { extraction: parseExtraction(raw), raw };
        }
      },
    },
  });
}

const flyersRoute = url ? await import("../app/api/events/flyers/route.ts") : null;
const replaceRoute = url ? await import("../app/api/events/drafts/[draftId]/flyer-replacement/route.ts") : null;
const lookRoute = url ? await import("../app/api/events/drafts/[draftId]/page-look/route.ts") : null;
const draftToken = url ? await import("../domain/draftToken.ts") : null;
const pageLooks = url ? await import("./pageLooks.ts") : null;

/** A flyer: `bg` everywhere, a `band` across the middle third. */
async function flyer(bg: { r: number; g: number; b: number }, band: { r: number; g: number; b: number }) {
  const w = 600, h = 800;
  const stripe = await sharp({ create: { width: w, height: Math.round(h / 3), channels: 3, background: band } }).png().toBuffer();
  return new Uint8Array(
    await sharp({ create: { width: w, height: h, channels: 3, background: bg } })
      .composite([{ input: stripe, top: Math.round(h / 3), left: 0 }])
      .jpeg()
      .toBuffer(),
  );
}

const created: string[] = [];
async function newDraft() {
  const token = randomUUID();
  const d = await prisma!.daaliEventDraft.create({
    data: { source: "FLYER", anonTokenHash: draftToken!.hashDraftToken(token), expiresAt: new Date(Date.now() + 7 * 864e5) },
    select: { id: true },
  });
  created.push(d.id);
  return { id: d.id, token };
}

async function upload(d: { id: string; token: string }, bytes: Uint8Array, replacing = false) {
  const form = new FormData();
  form.set("draftId", d.id);
  form.set("file", new Blob([bytes as unknown as BlobPart]), "flyer.jpg");
  form.set("deviceZone", "America/New_York");
  if (replacing) form.set("replacing", "true");
  const res = await flyersRoute!.POST(
    new Request("http://localhost/api/events/flyers", {
      method: "POST",
      body: form,
      headers: { cookie: `daali_draft=${d.token}`, "x-forwarded-for": `198.18.${Math.floor(Math.random() * 254) + 1}.${Math.floor(Math.random() * 254) + 1}` },
    }),
  );
  assert.equal(res.status, 200, `upload: ${res.status}`);
  return res.json();
}

async function putLook(d: { id: string; token: string }, look: unknown) {
  return lookRoute!.PUT(
    new Request(`http://localhost/api/events/drafts/${d.id}/page-look`, {
      method: "PUT",
      headers: { "content-type": "application/json", cookie: `daali_draft=${d.token}` },
      body: JSON.stringify({ look }),
    }),
    { params: Promise.resolve({ draftId: d.id }) },
  );
}

const DARK_ORANGE = { bg: { r: 14, g: 10, b: 20 }, band: { r: 232, g: 120, b: 40 } };
const LIGHT_BLUE = { bg: { r: 248, g: 247, b: 244 }, band: { r: 30, g: 80, b: 220 } };

describe("§12.133 / §12.134 - flyer colours and Light / Dark", { skip: url ? false : "TEST_DATABASE_URL not set" }, () => {
  after(async () => {
    await prisma!.daaliEventDraft.deleteMany({ where: { id: { in: created } } });
    await prisma!.$disconnect();
  });

  test("the colours are worked out from the flyer at upload; a dark flyer starts dark", async () => {
    const d = await newDraft();
    await upload(d, await flyer(DARK_ORANGE.bg, DARK_ORANGE.band));
    const row = await prisma!.daaliEventDraft.findUniqueOrThrow({ where: { id: d.id } });
    const p = await pageLooks!.readFlyerPalette(row.coverFlyerId);
    assert.ok(p, "a palette was kept for the flyer");
    assert.equal(p!.dark, true);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(p!.colors[0].slice(i, i + 2), 16));
    assert.ok(r > 190 && g > 80 && g < 160 && b < 80, `the flyer's orange leads: ${p!.colors[0]}`);
    assert.equal(await pageLooks!.readPageLookChoice(d.id), null, "Daali writes no choice of its own");
  });

  test("the host's choice is kept, and a new flyer brings new colours without changing it", async () => {
    const d = await newDraft();
    await upload(d, await flyer(DARK_ORANGE.bg, DARK_ORANGE.band));

    const res = await putLook(d, "LIGHT");
    assert.equal(res.status, 200);
    assert.equal(await pageLooks!.readPageLookChoice(d.id), "LIGHT");

    // "Upload new flyer": a light flyer with blue.
    const held = await upload(d, await flyer(LIGHT_BLUE.bg, LIGHT_BLUE.band), true);
    const flyerId = held.pending?.flyerId ?? held.flyerId;
    assert.ok(flyerId, "the replacement is held for the answer");
    const confirm = await replaceRoute!.POST(
      new Request(`http://localhost/api/events/drafts/${d.id}/flyer-replacement`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: `daali_draft=${d.token}` },
        body: JSON.stringify({ flyerId, choice: "KEEP", values: {}, zone: null, detected: null, admission: null }),
      }),
      { params: Promise.resolve({ draftId: d.id }) },
    );
    const body = await confirm.json();
    assert.equal(confirm.status, 200, JSON.stringify(body));
    assert.equal(body.coverPalette.dark, false, "the new flyer's own colours come back with it");
    const [r, , b] = [1, 3, 5].map((i) => parseInt(body.coverPalette.colors[0].slice(i, i + 2), 16));
    assert.ok(b > 180 && r < 80, `blue now: ${body.coverPalette.colors[0]}`);
    assert.equal(await pageLooks!.readPageLookChoice(d.id), "LIGHT", "the host's choice is unchanged");

    assert.equal((await putLook(d, "DARK")).status, 200);
    assert.equal(await pageLooks!.readPageLookChoice(d.id), "DARK", "and the host can switch at any time");
  });

  test("only Light or Dark, and only by whoever may edit the draft", async () => {
    const d = await newDraft();
    assert.equal((await putLook(d, "SEPIA")).status, 422);
    const stranger = { id: d.id, token: randomUUID() };
    assert.equal((await putLook(stranger, "DARK")).status, 404);
    assert.equal(await pageLooks!.readPageLookChoice(d.id), null);
  });

  test("BEFORE THE MIGRATION: uploads still work; the choice is refused, not faked", async () => {
    await prisma!.$executeRawUnsafe('ALTER TABLE "daali_page_looks" RENAME TO "daali_page_looks_hidden"');
    pageLooks!.resetPageLookReadiness();
    try {
      const d = await newDraft();
      await upload(d, await flyer(DARK_ORANGE.bg, DARK_ORANGE.band));
      assert.equal(await pageLooks!.pageLookTablesReady(), false);
      assert.equal((await putLook(d, "DARK")).status, 503);
      assert.equal(await pageLooks!.readPageLookChoice(d.id), null);
    } finally {
      await prisma!.$executeRawUnsafe('ALTER TABLE "daali_page_looks_hidden" RENAME TO "daali_page_looks"');
      pageLooks!.resetPageLookReadiness();
    }
  });

  test("the choice goes with its draft", async () => {
    const d = await newDraft();
    await putLook(d, "DARK");
    await prisma!.daaliEventDraft.delete({ where: { id: d.id } });
    assert.equal(await prisma!.daaliPageLookChoice.count({ where: { draftId: d.id } }), 0);
  });
});
