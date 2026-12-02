import { test, describe, after, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";

// M1a slice B - the editor's engine half, against a real replayed database.
//
// WHY A DATABASE TEST. The guarantees this slice adds are not branches in
// application code:
//
//   - whether a presentation field can be written at all is a mutability
//     contract plus a Prisma update, and the `pageCustomColor` pairing rule is
//     a CHECK in the migration. "Validated before the write" can only be shown
//     by watching a refusal happen with the row unchanged.
//   - the draft-to-event handoff is a transaction: a complete save converts,
//     and every later save has to land on the event. A mock would assert that
//     the code calls Prisma, which is not the property that matters.
//   - a whole-list section replace is a delete plus an insert, and two of them
//     running at once can interleave under READ COMMITTED. Only a real
//     database shows whether the lock prevents it.
//
// IT EXERCISES THE COMMANDS AND THE ROUTE HANDLERS, as A2's suite does. Only
// Supabase auth is faked, because createClient() calls next/headers cookies(),
// which throws outside a request scope.
//
//   npm run test:db:up
//   DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//   DIRECT_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//   TEST_DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test \
//       src/commands/events/editor-parity.integration.test.ts

const url = process.env.TEST_DATABASE_URL;

function withConnectionLimit(u: string, limit: number): string {
  const parsed = new URL(u);
  parsed.searchParams.set("connection_limit", String(limit));
  return parsed.toString();
}

const prisma = url
  ? new PrismaClient({ datasources: { db: { url: withConnectionLimit(url, 30) } } })
  : null;

// The draft routes fail closed without these, by design (12.44, ruling 5).
if (url && !process.env.ANON_DRAFT_IP_HASH_SECRET) {
  process.env.ANON_DRAFT_IP_HASH_SECRET = "b-ip-secret-" + "0".repeat(32);
}
if (url && !process.env.ANON_DRAFT_TOKEN_SECRET) {
  process.env.ANON_DRAFT_TOKEN_SECRET = "b-token-secret-" + "0".repeat(32);
}

/** The session the handlers see. Mutable, so a test can sign in and out. */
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

const draftsRoute = url ? await import("../../app/api/events/drafts/route.ts") : null;
const draftRoute = url ? await import("../../app/api/events/drafts/[draftId]/route.ts") : null;
const eventRoute = url ? await import("../../app/api/events/[id]/route.ts") : null;
const sectionsRoute = url ? await import("../../app/api/events/[id]/sections/route.ts") : null;
const commands = url ? await import("./index.ts") : null;
const editorDb = url ? await import("../../db/eventEditor.ts") : null;
const unfinished = url ? await import("../../lib/events/unfinishedWork.ts") : null;
// The 12.53 corrections are tested through the editor's OWN payload
// construction, not through hand-written bodies - that is the point of them.
const editorFields = url ? await import("../../lib/events/editorFields.ts") : null;
const savePlan = url ? await import("../../lib/events/savePlan.ts") : null;

describe("M1a slice B editor (integration)", { skip: !url && "TEST_DATABASE_URL not set" }, () => {
  const db = prisma!;
  const DRAFT_COOKIE = "daali_draft";
  const uid = () => "b" + Math.random().toString(36).slice(2, 12);

  const draftIds: string[] = [];
  const eventIds: string[] = [];
  const personIds: string[] = [];
  const ipHashes: string[] = [];

  after(async () => {
    if (!url) return;
    // Order matters. Drafts first: a converted one points at an event. Then
    // vanity paths, which A1 protects with RESTRICT. Getting this wrong is how
    // a cleanup hook fails with 23503 while every test passes - the defect
    // scripts/ci-suite.sh exists to catch.
    if (draftIds.length) {
      await db.$executeRawUnsafe(
        `DELETE FROM daali_event_drafts WHERE "id" = ANY($1::text[])`, draftIds,
      );
    }
    if (eventIds.length) {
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

  function request(
    path: string,
    init: { method?: string; body?: unknown; token?: string | null; ip?: string; idempotencyKey?: string } = {},
  ): Request {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (init.token) headers.cookie = `${DRAFT_COOKIE}=${init.token}`;
    if (init.idempotencyKey) headers["Idempotency-Key"] = init.idempotencyKey;
    headers["x-forwarded-for"] = init.ip ?? "203.0.113." + Math.floor(Math.random() * 250 + 1);
    return new Request("https://daali.app" + path, {
      method: init.method ?? "GET",
      headers,
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    });
  }

  /** An event straight into the database, for the parity cases. */
  async function makeEvent(owner: string, over: Record<string, unknown> = {}) {
    const row = await db.daaliEvent.create({
      data: {
        organizerUserId: owner,
        title: "Skyline All-White Day Party",
        startsAt: new Date("2026-12-12T19:00:00.000Z"),
        timezone: "America/New_York",
        ...over,
      },
      select: { id: true },
    });
    eventIds.push(row.id);
    return row.id;
  }

  async function patchEvent(eventId: string, body: Record<string, unknown>, user: string | null) {
    currentUser = user ? { id: user } : null;
    const res = await eventRoute!.PATCH(
      request(`/api/events/${eventId}`, { method: "PATCH", body }),
      { params: Promise.resolve({ id: eventId }) },
    );
    return { status: res.status, json: (await res.clone().json()) as Record<string, unknown> };
  }

  async function putSections(eventId: string, sections: unknown, user: string | null) {
    currentUser = user ? { id: user } : null;
    const res = await sectionsRoute!.PUT(
      request(`/api/events/${eventId}/sections`, { method: "PUT", body: { sections } }),
      { params: Promise.resolve({ id: eventId }) },
    );
    return { status: res.status, json: (await res.clone().json()) as Record<string, unknown> };
  }

  async function sectionRows(eventId: string) {
    return db.daaliEventSection.findMany({
      where: { eventId },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { name: true, guestCount: true, priceCents: true, quantity: true, sortOrder: true },
    });
  }

  function cookieFrom(res: Response): string | undefined {
    return (res as unknown as { cookies: { get: (n: string) => { value: string } | undefined } })
      .cookies.get(DRAFT_COOKIE)?.value;
  }

  // -------------------------------------------------------------------------
  // 1. EVENT-SIDE FIELD PARITY (12.52, ruling 3)
  // -------------------------------------------------------------------------

  describe("event-side field parity", () => {
    test("all five presentation fields round-trip through the event route", async () => {
      const owner = uid();
      const id = await makeEvent(owner);

      const r = await patchEvent(id, {
        additionalInfo: "All-white attire.",
        titleFont: "SERIF",
        pageTheme: "CUSTOM",
        pageCustomColor: "#1D4ED8",
        timezoneSource: "MANUAL",
      }, owner);
      assert.equal(r.status, 200, JSON.stringify(r.json));

      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id },
        select: {
          additionalInfo: true, titleFont: true, pageTheme: true,
          pageCustomColor: true, timezoneSource: true,
        },
      });
      assert.deepEqual(row, {
        additionalInfo: "All-white attire.",
        titleFont: "SERIF",
        pageTheme: "CUSTOM",
        pageCustomColor: "#1D4ED8",
        timezoneSource: "MANUAL",
      });
    });

    test("they can be cleared again, and whitespace clears rather than stores", async () => {
      const owner = uid();
      const id = await makeEvent(owner, { additionalInfo: "Something" });

      assert.equal((await patchEvent(id, { additionalInfo: "   " }, owner)).status, 200);
      let row = await db.daaliEvent.findUniqueOrThrow({ where: { id }, select: { additionalInfo: true } });
      assert.equal(row.additionalInfo, null);

      assert.equal((await patchEvent(id, { additionalInfo: "Back" }, owner)).status, 200);
      assert.equal((await patchEvent(id, { additionalInfo: null }, owner)).status, 200);
      row = await db.daaliEvent.findUniqueOrThrow({ where: { id }, select: { additionalInfo: true } });
      assert.equal(row.additionalInfo, null);
    });

    test("a custom colour without the custom theme is refused BEFORE the write, with a field error", async () => {
      const owner = uid();
      const id = await makeEvent(owner);

      const r = await patchEvent(id, { pageCustomColor: "#1D4ED8" }, owner);
      assert.equal(r.status, 422, "the CHECK must never be what answers");
      assert.equal(r.json.error, "VALIDATION_FAILED");
      const details = r.json.details as { field: string }[];
      assert.ok(details.some((d) => d.field === "pageCustomColor"));

      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id }, select: { pageTheme: true, pageCustomColor: true },
      });
      assert.deepEqual(row, { pageTheme: "DAALI_BLUE", pageCustomColor: null }, "unchanged");
    });

    test("the custom theme with no colour is refused the same way", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      const r = await patchEvent(id, { pageTheme: "CUSTOM" }, owner);
      assert.equal(r.status, 422);
      const row = await db.daaliEvent.findUniqueOrThrow({ where: { id }, select: { pageTheme: true } });
      assert.equal(row.pageTheme, "DAALI_BLUE");
    });

    test("switching away from CUSTOM and clearing the colour together is accepted", async () => {
      const owner = uid();
      const id = await makeEvent(owner, { pageTheme: "CUSTOM", pageCustomColor: "#AABBCC" });
      const r = await patchEvent(id, { pageTheme: "DAALI_BLUE", pageCustomColor: null }, owner);
      assert.equal(r.status, 200, JSON.stringify(r.json));
      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id }, select: { pageTheme: true, pageCustomColor: true },
      });
      assert.deepEqual(row, { pageTheme: "DAALI_BLUE", pageCustomColor: null });
    });

    test("an unknown enum value is a field error, not a raw database error", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      for (const body of [{ titleFont: "COMIC" }, { pageTheme: "NEON" }, { timezoneSource: "GUESSED" }]) {
        const r = await patchEvent(id, body, owner);
        assert.equal(r.status, 422, JSON.stringify(body));
        assert.equal(r.json.error, "VALIDATION_FAILED");
      }
    });

    test("the existing scalars still save, unchanged by this slice", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      const r = await patchEvent(id, {
        title: "Renamed party",
        venueName: "The Rooftop",
        venueAddress: "Atlanta, GA",
        capacity: 120,
      }, owner);
      assert.equal(r.status, 200);
      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id }, select: { title: true, venueName: true, capacity: true },
      });
      assert.deepEqual(row, { title: "Renamed party", venueName: "The Rooftop", capacity: 120 });
    });

    test("timezoneSource follows timezone: both frozen once someone has RSVPed", async () => {
      const owner = uid();
      const id = await makeEvent(owner);

      const person = await db.daaliEventPerson.create({
        data: { eventId: id, identityKey: `guest-${id}`, name: "Guest", email: `g-${id}@example.com` },
        select: { id: true },
      });
      personIds.push(person.id);
      await db.daaliRegistration.create({
        data: {
          eventId: id, eventPersonId: person.id, partySize: 2, status: "CONFIRMED", actorKind: "HUMAN",
        },
      });

      for (const body of [{ timezone: "America/Chicago" }, { timezoneSource: "MANUAL" }]) {
        const r = await patchEvent(id, body, owner);
        assert.equal(r.status, 409, JSON.stringify(body));
        assert.equal(r.json.error, "FIELD_IMMUTABLE");
      }

      // Presentation is still editable: a live page's parking note is the
      // ordinary case, and it moves nobody's commitment.
      assert.equal((await patchEvent(id, { additionalInfo: "Parking on 3rd." }, owner)).status, 200);
      assert.equal((await patchEvent(id, { titleFont: "CONDENSED" }, owner)).status, 200);
    });

    test("a published event keeps its presentation editable", async () => {
      const owner = uid();
      const id = await makeEvent(owner, {
        status: "PUBLISHED", publishedAt: new Date(), slug: `b-${Math.random().toString(36).slice(2, 10)}`,
      });
      const r = await patchEvent(id, { additionalInfo: "Doors at 2.", pageTheme: "BLACK_WHITE" }, owner);
      assert.equal(r.status, 200, JSON.stringify(r.json));
    });

    test("a body that is not valid JSON changes nothing and answers 400", async () => {
      const owner = uid();
      const id = await makeEvent(owner, { additionalInfo: "Before" });
      currentUser = { id: owner };
      const res = await eventRoute!.PATCH(
        new Request(`https://daali.app/api/events/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: "{not json",
        }),
        { params: Promise.resolve({ id }) },
      );
      assert.equal(res.status, 400);
      const row = await db.daaliEvent.findUniqueOrThrow({ where: { id }, select: { additionalInfo: true } });
      assert.equal(row.additionalInfo, "Before");
    });
  });

  // -------------------------------------------------------------------------
  // 2. SECTIONS (12.52, ruling 3)
  // -------------------------------------------------------------------------

  describe("sections on a converted event", () => {
    test("creates the list, in the order given", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      const r = await putSections(id, [
        { name: "Cabana", guestCount: 8, priceCents: 30000, quantity: 2 },
        { name: null, guestCount: 4, priceCents: 15000, quantity: 1 },
      ], owner);
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.equal(r.json.sections, 2);

      assert.deepEqual(await sectionRows(id), [
        { name: "Cabana", guestCount: 8, priceCents: 30000, quantity: 2, sortOrder: 0 },
        { name: null, guestCount: 4, priceCents: 15000, quantity: 1, sortOrder: 1 },
      ]);
    });

    test("replaces the whole list rather than merging into it", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      await putSections(id, [{ name: "Old", guestCount: 8, priceCents: 30000, quantity: 1 }], owner);
      await putSections(id, [{ name: "New", guestCount: 6, priceCents: 20000, quantity: 3 }], owner);

      const rows = await sectionRows(id);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].name, "New");
    });

    test("an empty list removes every section - removing the step is a real edit", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      await putSections(id, [{ name: "A", guestCount: 8, priceCents: 30000, quantity: 1 }], owner);
      const r = await putSections(id, [], owner);
      assert.equal(r.status, 200);
      assert.deepEqual(await sectionRows(id), []);
    });

    test("a missing sections key is an empty list, not 'leave them alone'", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      await putSections(id, [{ name: "A", guestCount: 8, priceCents: 30000, quantity: 1 }], owner);

      currentUser = { id: owner };
      const res = await sectionsRoute!.PUT(
        request(`/api/events/${id}/sections`, { method: "PUT", body: {} }),
        { params: Promise.resolve({ id }) },
      );
      assert.equal(res.status, 200);
      assert.deepEqual(await sectionRows(id), []);
    });

    test("the draft's own bounds apply, with the editor's field paths", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      const bad: [unknown, string][] = [
        [[{ guestCount: 0, priceCents: 100, quantity: 1 }], "guestCount"],
        [[{ guestCount: 8, priceCents: -1, quantity: 1 }], "priceCents"],
        [[{ guestCount: 8, priceCents: 100, quantity: 0 }], "quantity"],
        [[{ guestCount: 8, priceCents: 100, quantity: 1, surprise: true }], "surprise"],
        [[{ guestCount: 8, priceCents: 100, quantity: 1, name: "x".repeat(400) }], "name"],
      ];
      for (const [sections, field] of bad) {
        const r = await putSections(id, sections, owner);
        assert.equal(r.status, 422, JSON.stringify(sections));
        const details = r.json.details as { field: string }[];
        assert.ok(
          details.some((d) => d.field.includes(field)),
          `${field} not reported: ${JSON.stringify(details)}`,
        );
      }
      assert.deepEqual(await sectionRows(id), [], "nothing was written by any refusal");
    });

    test("more than fifty sections is refused", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      const many = Array.from({ length: 51 }, (_, i) => ({
        name: `S${i}`, guestCount: 2, priceCents: 1000, quantity: 1,
      }));
      const r = await putSections(id, many, owner);
      assert.equal(r.status, 422);
      assert.deepEqual(await sectionRows(id), []);
    });

    test("ROLLBACK: a refused replace leaves the previous rows exactly as they were", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      await putSections(id, [
        { name: "Keep me", guestCount: 8, priceCents: 30000, quantity: 2 },
      ], owner);
      const before = await sectionRows(id);

      // A list whose first row is fine and whose second is not: the refusal has
      // to happen before the delete, or the good rows are gone.
      const r = await putSections(id, [
        { name: "Replacement", guestCount: 6, priceCents: 20000, quantity: 1 },
        { name: "Broken", guestCount: 0, priceCents: 20000, quantity: 1 },
      ], owner);
      assert.equal(r.status, 422);
      assert.deepEqual(await sectionRows(id), before, "the organizer's sections survived the refusal");
    });

    test("CONCURRENCY: two replaces at once leave one whole list, never a mix", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      const listA = [
        { name: "A1", guestCount: 2, priceCents: 1000, quantity: 1 },
        { name: "A2", guestCount: 2, priceCents: 1000, quantity: 1 },
        { name: "A3", guestCount: 2, priceCents: 1000, quantity: 1 },
      ];
      const listB = [
        { name: "B1", guestCount: 4, priceCents: 2000, quantity: 1 },
        { name: "B2", guestCount: 4, priceCents: 2000, quantity: 1 },
      ];

      currentUser = { id: owner };
      await Promise.all([
        commands!.replaceEventSections({ eventId: id, sections: listA }, { actor: { kind: "HUMAN", userId: owner } }),
        commands!.replaceEventSections({ eventId: id, sections: listB }, { actor: { kind: "HUMAN", userId: owner } }),
      ]);

      const rows = await sectionRows(id);
      const names = rows.map((r) => r.name);
      const isA = names.length === 3 && names.every((n) => n!.startsWith("A"));
      const isB = names.length === 2 && names.every((n) => n!.startsWith("B"));
      assert.ok(isA || isB, `interleaved: ${JSON.stringify(names)}`);
    });
  });

  // -------------------------------------------------------------------------
  // 3. OWNERSHIP AND AUTHORIZATION
  // -------------------------------------------------------------------------

  describe("ownership and authorization", () => {
    test("another organizer cannot patch the event or replace its sections", async () => {
      const owner = uid();
      const stranger = uid();
      const id = await makeEvent(owner, { additionalInfo: "Owner's words" });
      await putSections(id, [{ name: "Owner's section", guestCount: 8, priceCents: 30000, quantity: 1 }], owner);

      const patched = await patchEvent(id, { additionalInfo: "Mine now" }, stranger);
      assert.equal(patched.status, 403);
      const sections = await putSections(id, [], stranger);
      assert.equal(sections.status, 403);

      const row = await db.daaliEvent.findUniqueOrThrow({ where: { id }, select: { additionalInfo: true } });
      assert.equal(row.additionalInfo, "Owner's words");
      assert.equal((await sectionRows(id)).length, 1);
    });

    test("signed out is 401 on both, and writes nothing", async () => {
      const owner = uid();
      const id = await makeEvent(owner, { additionalInfo: "Untouched" });
      assert.equal((await patchEvent(id, { additionalInfo: "x" }, null)).status, 401);
      assert.equal((await putSections(id, [], null)).status, 401);
      const row = await db.daaliEvent.findUniqueOrThrow({ where: { id }, select: { additionalInfo: true } });
      assert.equal(row.additionalInfo, "Untouched");
    });

    test("an event that does not exist is NOT_FOUND, for owner and stranger alike", async () => {
      const someone = uid();
      const missing = "c" + "0".repeat(24);
      assert.equal((await patchEvent(missing, { additionalInfo: "x" }, someone)).status, 404);
      assert.equal((await putSections(missing, [], someone)).status, 404);
    });

    test("the editor's event read is scoped to the owner: a stranger sees nothing at all", async () => {
      const owner = uid();
      const stranger = uid();
      const id = await makeEvent(owner);
      await putSections(id, [{ name: "Private", guestCount: 8, priceCents: 30000, quantity: 1 }], owner);

      assert.ok(await editorDb!.findEditableEventForOwner(id, owner));
      assert.equal(
        await editorDb!.findEditableEventForOwner(id, stranger),
        null,
        "not forbidden - not found, so nothing is disclosed",
      );
      assert.equal(await editorDb!.findEditableEventForOwner(id, null), null);
    });
  });

  // -------------------------------------------------------------------------
  // 4. THE HANDOFF: anonymous draft -> signed in -> converted -> still editing
  // -------------------------------------------------------------------------

  describe("anonymous to signed-in, and editing after conversion", () => {
    test("a complete save converts, and the editor then saves to the event", async () => {
      const ip = "198.51.100." + Math.floor(Math.random() * 250 + 1);
      const owner = uid();

      // Anonymous: start a draft and save a little.
      currentUser = null;
      const created = await draftsRoute!.POST(
        request("/api/events/drafts", { method: "POST", body: {}, ip, idempotencyKey: randomUUID() }),
      );
      const createdJson = (await created.clone().json()) as { draftId: string };
      draftIds.push(createdJson.draftId);
      const token = cookieFrom(created)!;
      assert.ok(token, "an anonymous create issues a cookie");

      const partial = await draftRoute!.PATCH(
        request(`/api/events/drafts/${createdJson.draftId}`, {
          method: "PATCH", token, body: { title: "Skyline All-White Day Party" },
        }),
        { params: Promise.resolve({ draftId: createdJson.draftId }) },
      );
      assert.equal(partial.status, 200);

      // Sign in and save the three required fields: this claims AND converts.
      currentUser = { id: owner };
      const complete = await draftRoute!.PATCH(
        request(`/api/events/drafts/${createdJson.draftId}`, {
          method: "PATCH", token,
          body: {
            title: "Skyline All-White Day Party",
            startsAt: "2026-12-12T19:00:00.000Z",
            timezone: "America/New_York",
            timezoneSource: "MANUAL",
            details: { sections: [{ name: "Cabana", guestCount: 8, priceCents: 30000, quantity: 2 }] },
            detailsVersion: 1,
          },
        }),
        { params: Promise.resolve({ draftId: createdJson.draftId }) },
      );
      const completeJson = (await complete.clone().json()) as { converted: boolean; eventId: string };
      assert.equal(complete.status, 200, JSON.stringify(completeJson));
      assert.equal(completeJson.converted, true);
      assert.ok(completeJson.eventId);
      eventIds.push(completeJson.eventId);

      // The sections came across as rows.
      assert.deepEqual(await sectionRows(completeJson.eventId), [
        { name: "Cabana", guestCount: 8, priceCents: 30000, quantity: 2, sortOrder: 0 },
      ]);

      // And the editor keeps editing - on the EVENT now.
      assert.equal(
        (await patchEvent(completeJson.eventId, {
          additionalInfo: "All-white attire.", pageTheme: "CUSTOM", pageCustomColor: "#101010",
        }, owner)).status,
        200,
      );
      assert.equal(
        (await putSections(completeJson.eventId, [
          { name: "Cabana", guestCount: 8, priceCents: 30000, quantity: 2 },
          { name: "Booth", guestCount: 4, priceCents: 15000, quantity: 1 },
        ], owner)).status,
        200,
      );

      const event = await db.daaliEvent.findUniqueOrThrow({
        where: { id: completeJson.eventId },
        select: { additionalInfo: true, pageTheme: true, pageCustomColor: true, timezoneSource: true },
      });
      assert.deepEqual(event, {
        additionalInfo: "All-white attire.",
        pageTheme: "CUSTOM",
        pageCustomColor: "#101010",
        timezoneSource: "MANUAL",
      });
      assert.equal((await sectionRows(completeJson.eventId)).length, 2);
    });

    test("RELOAD reads the event, not the frozen draft snapshot", async () => {
      const owner = uid();
      currentUser = { id: owner };

      const created = await draftsRoute!.POST(
        request("/api/events/drafts", { method: "POST", body: {}, idempotencyKey: randomUUID() }),
      );
      const { draftId } = (await created.clone().json()) as { draftId: string };
      draftIds.push(draftId);

      const complete = await draftRoute!.PATCH(
        request(`/api/events/drafts/${draftId}`, {
          method: "PATCH",
          body: { title: "Before", startsAt: "2026-12-12T19:00:00.000Z", timezone: "America/New_York" },
        }),
        { params: Promise.resolve({ draftId }) },
      );
      const { eventId } = (await complete.clone().json()) as { eventId: string };
      eventIds.push(eventId);

      await patchEvent(eventId, { title: "After, on the event" }, owner);

      // The draft row still says "Before" - it is provenance now.
      const draftRow = await db.daaliEventDraft.findUniqueOrThrow({
        where: { id: draftId }, select: { title: true, eventId: true },
      });
      assert.equal(draftRow.title, "Before");
      assert.equal(draftRow.eventId, eventId);

      // What the editor loads is the event.
      const loaded = await editorDb!.findEditableEventForOwner(eventId, owner);
      assert.equal(loaded?.event.title, "After, on the event");
    });

    test("a save against a converted draft answers DRAFT_CONVERTED, and the replay lands", async () => {
      const owner = uid();
      currentUser = { id: owner };

      const created = await draftsRoute!.POST(
        request("/api/events/drafts", { method: "POST", body: {}, idempotencyKey: randomUUID() }),
      );
      const { draftId } = (await created.clone().json()) as { draftId: string };
      draftIds.push(draftId);

      const complete = await draftRoute!.PATCH(
        request(`/api/events/drafts/${draftId}`, {
          method: "PATCH",
          body: { title: "Converted", startsAt: "2026-12-12T19:00:00.000Z", timezone: "America/New_York" },
        }),
        { params: Promise.resolve({ draftId }) },
      );
      const { eventId } = (await complete.clone().json()) as { eventId: string };
      eventIds.push(eventId);

      // The second save still addresses the draft - the state the editor is in
      // when another tab converted it.
      const stale = await draftRoute!.PATCH(
        request(`/api/events/drafts/${draftId}`, {
          method: "PATCH", body: { title: "Typed after conversion" },
        }),
        { params: Promise.resolve({ draftId }) },
      );
      const staleJson = (await stale.clone().json()) as { error: string; details: { eventId: string } };
      assert.equal(stale.status, 409);
      assert.equal(staleJson.error, "DRAFT_CONVERTED");
      assert.equal(staleJson.details.eventId, eventId, "the id the editor retargets to");

      // The draft is untouched by the refusal.
      const draftRow = await db.daaliEventDraft.findUniqueOrThrow({
        where: { id: draftId }, select: { title: true },
      });
      assert.equal(draftRow.title, "Converted");

      // The replay - the same payload, against the event.
      assert.equal((await patchEvent(eventId, { title: "Typed after conversion" }, owner)).status, 200);
      const event = await db.daaliEvent.findUniqueOrThrow({ where: { id: eventId }, select: { title: true } });
      assert.equal(event.title, "Typed after conversion", "nothing the organizer typed was lost");
    });
  });

  // -------------------------------------------------------------------------
  // 5. LANDING-PAGE RECOVERY (12.52, ruling 2)
  // -------------------------------------------------------------------------

  describe("Continue your draft", () => {
    test("offers an unconverted draft and a converted-but-unpublished event, never a published one", async () => {
      const owner = uid();
      currentUser = { id: owner };
      const now = new Date();

      // One draft left unconverted.
      const a = await draftsRoute!.POST(
        request("/api/events/drafts", { method: "POST", body: {}, idempotencyKey: randomUUID() }),
      );
      const { draftId: unconverted } = (await a.clone().json()) as { draftId: string };
      draftIds.push(unconverted);

      // One converted and left unpublished.
      const b = await draftsRoute!.POST(
        request("/api/events/drafts", { method: "POST", body: {}, idempotencyKey: randomUUID() }),
      );
      const { draftId: convertedDraft } = (await b.clone().json()) as { draftId: string };
      draftIds.push(convertedDraft);
      const bDone = await draftRoute!.PATCH(
        request(`/api/events/drafts/${convertedDraft}`, {
          method: "PATCH",
          body: { title: "Unpublished", startsAt: "2026-12-12T19:00:00.000Z", timezone: "America/New_York" },
        }),
        { params: Promise.resolve({ draftId: convertedDraft }) },
      );
      const { eventId: unpublished } = (await bDone.clone().json()) as { eventId: string };
      eventIds.push(unpublished);

      // One converted and published.
      const c = await draftsRoute!.POST(
        request("/api/events/drafts", { method: "POST", body: {}, idempotencyKey: randomUUID() }),
      );
      const { draftId: publishedDraft } = (await c.clone().json()) as { draftId: string };
      draftIds.push(publishedDraft);
      const cDone = await draftRoute!.PATCH(
        request(`/api/events/drafts/${publishedDraft}`, {
          method: "PATCH",
          body: { title: "Published", startsAt: "2026-12-12T19:00:00.000Z", timezone: "America/New_York" },
        }),
        { params: Promise.resolve({ draftId: publishedDraft }) },
      );
      const { eventId: published } = (await cDone.clone().json()) as { eventId: string };
      eventIds.push(published);
      await db.daaliEvent.update({
        where: { id: published },
        data: { status: "PUBLISHED", publishedAt: new Date(), slug: `b-${Math.random().toString(36).slice(2, 10)}` },
      });

      const work = await editorDb!.findUnfinishedForOwner(owner, now);
      const draftIdsFound = work.map((w) => w.draftId).sort();
      assert.deepEqual(draftIdsFound, [unconverted, convertedDraft].sort());
      assert.ok(!draftIdsFound.includes(publishedDraft), "a published event is finished work");

      // And the one offered is deterministic.
      const chosen = unfinished!.chooseUnfinished(work);
      assert.ok(chosen);
      assert.equal(unfinished!.chooseUnfinished([...work].reverse())?.draftId, chosen!.draftId);
    });

    test("never another organizer's work", async () => {
      const owner = uid();
      const stranger = uid();
      currentUser = { id: owner };
      const res = await draftsRoute!.POST(
        request("/api/events/drafts", { method: "POST", body: {}, idempotencyKey: randomUUID() }),
      );
      const { draftId } = (await res.clone().json()) as { draftId: string };
      draftIds.push(draftId);

      assert.equal((await editorDb!.findUnfinishedForOwner(stranger, new Date())).length, 0);
      assert.equal((await editorDb!.findUnfinishedForOwner(null, new Date())).length, 0);
    });
  });

  // -------------------------------------------------------------------------
  // 8. THE 12.53 CORRECTIONS, against the editor's own payload construction.
  //
  // These do not hand the route a hand-written body. They build form state with
  // `fieldsFrom`, edit a field, and send whatever `eventPatchBody` produces -
  // because the defect ruling 1 corrects lived in the payload, not in the
  // engine, and a test that writes its own body cannot see it.
  // -------------------------------------------------------------------------

  describe("the editor's payload against an event with RSVPs (12.53, ruling 1)", () => {
    /** The event as the editor would have loaded it. */
    async function loadFields(eventId: string) {
      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id: eventId },
        select: {
          title: true, startsAt: true, endsAt: true, timezone: true, timezoneSource: true,
          venueName: true, venueAddress: true, description: true, additionalInfo: true,
          capacity: true, titleFont: true, pageTheme: true, pageCustomColor: true,
        },
      });
      return editorFields!.fieldsFrom({
        ...row,
        startsAt: row.startsAt ? row.startsAt.toISOString() : null,
        endsAt: row.endsAt ? row.endsAt.toISOString() : null,
        sections: null,
      });
    }

    /** One confirmed RSVP - which is what freezes the time zone. */
    async function rsvp(eventId: string) {
      const person = await db.daaliEventPerson.create({
        data: {
          eventId, identityKey: `guest-${eventId}`, name: "Guest",
          email: `g-${eventId}@example.com`,
        },
        select: { id: true },
      });
      personIds.push(person.id);
      await db.daaliRegistration.create({
        data: {
          eventId, eventPersonId: person.id, partySize: 2, status: "CONFIRMED", actorKind: "HUMAN",
        },
      });
    }

    test("a styling change SUCCEEDS while the time zone is locked", async () => {
      const owner = uid();
      const id = await makeEvent(owner, { endsAt: new Date("2026-12-13T01:00:00.000Z") });
      await rsvp(id);

      const saved = await loadFields(id);
      const edited = { ...saved, pageTheme: "NAVY_GOLD" as const };
      const body = editorFields!.eventPatchBody(edited, saved);

      assert.deepEqual(Object.keys(body), ["pageTheme"], "the body carries the edit and nothing else");
      const r = await patchEvent(id, body, owner);
      assert.equal(r.status, 200, JSON.stringify(r.json));

      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id }, select: { pageTheme: true, timezone: true, timezoneSource: true },
      });
      assert.equal(row.pageTheme, "NAVY_GOLD");
      assert.equal(row.timezone, "America/New_York", "and the locked field was never touched");
    });

    test("a content change succeeds the same way", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      await rsvp(id);

      const saved = await loadFields(id);
      const body = editorFields!.eventPatchBody({ ...saved, additionalInfo: "Parking on 3rd." }, saved);
      assert.equal((await patchEvent(id, body, owner)).status, 200, JSON.stringify(body));

      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id }, select: { additionalInfo: true },
      });
      assert.equal(row.additionalInfo, "Parking on 3rd.");
    });

    test("THE DEFECT: the whole form is still refused, which is what this corrects", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      await rsvp(id);

      const saved = await loadFields(id);
      // No baseline: every field, exactly as the first implementation sent it.
      const whole = editorFields!.eventPatchBody({ ...saved, pageTheme: "NAVY_GOLD" as const });
      const r = await patchEvent(id, whole, owner);

      assert.equal(r.status, 409, "restating the unchanged time zone is refused by key");
      assert.equal(r.json.error, "FIELD_IMMUTABLE");
      const row = await db.daaliEvent.findUniqueOrThrow({ where: { id }, select: { pageTheme: true } });
      assert.equal(row.pageTheme, "DAALI_BLUE", "so the styling change was lost");
    });

    test("AND an actual time zone change is still refused - the rule is not weakened", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      await rsvp(id);

      const saved = await loadFields(id);
      const body = editorFields!.eventPatchBody({ ...saved, timezone: "America/Chicago" }, saved);
      assert.ok("timezone" in body, "a real change is in the body");

      const r = await patchEvent(id, body, owner);
      assert.equal(r.status, 409);
      assert.equal(r.json.error, "FIELD_IMMUTABLE");

      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id }, select: { timezone: true, startsAt: true },
      });
      assert.equal(row.timezone, "America/New_York", "unchanged");
      assert.equal(row.startsAt.toISOString(), "2026-12-12T19:00:00.000Z", "and so is the instant");
    });

    test("nothing edited sends no body at all, so there is nothing to refuse", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      await rsvp(id);

      const saved = await loadFields(id);
      const body = editorFields!.eventPatchBody(saved, saved);
      assert.deepEqual(body, {});
      assert.deepEqual(
        savePlan!.plannedRequests({ patch: body, sectionsOwed: false }), [],
        "and the editor makes no request",
      );
    });
  });

  describe("overnight events through the engine (12.53, ruling 3)", () => {
    test("10 PM to 2 AM is stored as the next calendar day", async () => {
      const owner = uid();
      const id = await makeEvent(owner);

      const f = {
        ...editorFields!.EMPTY_FIELDS,
        title: "Skyline All-White Day Party",
        date: "2026-12-12", start: "22:00", end: "02:00",
        timezone: "America/New_York", timezoneSource: "MANUAL" as const,
      };
      const r = await patchEvent(id, editorFields!.eventPatchBody(f), owner);
      assert.equal(r.status, 200, JSON.stringify(r.json));

      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id }, select: { startsAt: true, endsAt: true },
      });
      assert.equal(row.startsAt.toISOString(), "2026-12-13T03:00:00.000Z");
      assert.equal(row.endsAt?.toISOString(), "2026-12-13T07:00:00.000Z", "2 AM on the 13th");
      assert.ok(row.endsAt! > row.startsAt, "the end instant follows the start");
    });

    test("a same-day event is unaffected", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      const f = {
        ...editorFields!.EMPTY_FIELDS,
        title: "Skyline", date: "2026-12-12", start: "14:00", end: "20:00",
        timezone: "America/New_York",
      };
      assert.equal((await patchEvent(id, editorFields!.eventPatchBody(f), owner)).status, 200);
      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id }, select: { startsAt: true, endsAt: true },
      });
      assert.equal(row.startsAt.toISOString(), "2026-12-12T19:00:00.000Z");
      assert.equal(row.endsAt?.toISOString(), "2026-12-13T01:00:00.000Z");
    });

    test("EQUAL start and end is refused, not stored as a 24-hour event", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      const f = {
        ...editorFields!.EMPTY_FIELDS,
        title: "Skyline", date: "2026-12-12", start: "22:00", end: "22:00",
        timezone: "America/New_York",
      };
      const r = await patchEvent(id, editorFields!.eventPatchBody(f), owner);
      assert.equal(r.status, 422, JSON.stringify(r.json));
      const details = r.json.details as { field: string }[];
      assert.ok(details.some((d) => d.field === "endsAt"), JSON.stringify(details));

      const row = await db.daaliEvent.findUniqueOrThrow({ where: { id }, select: { endsAt: true } });
      assert.equal(row.endsAt, null, "nothing was written");
    });

    test("an overnight event reloads and saves again without drifting", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      const f = {
        ...editorFields!.EMPTY_FIELDS,
        title: "Skyline", date: "2026-12-12", start: "22:00", end: "02:00",
        timezone: "America/New_York",
      };
      await patchEvent(id, editorFields!.eventPatchBody(f), owner);

      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id },
        select: {
          title: true, startsAt: true, endsAt: true, timezone: true, timezoneSource: true,
          venueName: true, venueAddress: true, description: true, additionalInfo: true,
          capacity: true, titleFont: true, pageTheme: true, pageCustomColor: true,
        },
      });
      const reloaded = editorFields!.fieldsFrom({
        ...row,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt!.toISOString(),
        sections: null,
      });
      assert.equal(reloaded.date, "2026-12-12", "the Date field shows the start date");
      assert.equal(reloaded.end, "02:00");
      assert.deepEqual(
        editorFields!.eventPatchBody(reloaded, reloaded), {},
        "a reload with no edits has nothing to save - no drift",
      );
    });
  });

  describe("partial save and recovery (12.53, ruling 4)", () => {
    test("details land, sections are refused, and the details STAY saved", async () => {
      const owner = uid();
      const id = await makeEvent(owner);
      await putSections(id, [{ name: "Front", guestCount: 8, priceCents: 30000, quantity: 2, sortOrder: 0 }], owner);

      const saved = await (async () => {
        const row = await db.daaliEvent.findUniqueOrThrow({
          where: { id },
          select: {
            title: true, startsAt: true, endsAt: true, timezone: true, timezoneSource: true,
            venueName: true, venueAddress: true, description: true, additionalInfo: true,
            capacity: true, titleFont: true, pageTheme: true, pageCustomColor: true,
          },
        });
        return editorFields!.fieldsFrom({
          ...row,
          startsAt: row.startsAt.toISOString(),
          endsAt: null,
          sections: null,
        });
      })();

      // Half one: a real edit to the details.
      const body = editorFields!.eventPatchBody({ ...saved, additionalInfo: "Doors at 2." }, saved);
      assert.equal((await patchEvent(id, body, owner)).status, 200);

      // Half two: a section row that cannot be saved.
      const bad = await putSections(id, [{ name: "VIP", guestCount: 0, priceCents: 1000, quantity: 1, sortOrder: 0 }], owner);
      assert.equal(bad.status, 422, JSON.stringify(bad.json));

      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id }, select: { additionalInfo: true },
      });
      assert.equal(row.additionalInfo, "Doors at 2.", "the details really were saved");
      assert.deepEqual(
        (await sectionRows(id)).map((s) => s.name), ["Front"],
        "and the previous rows are untouched - the refused replace rolled back",
      );

      // Which is exactly the state the approved wording describes.
      const feedback = savePlan!.saveFeedback("saved", "failed");
      assert.equal(feedback.kind, "PARTIAL");
      assert.equal(
        feedback.message,
        "Your event details were saved, but your sections weren't. Please try again.",
      );
      assert.equal(feedback.showSaved, false);
    });

    test("the retry sends ONLY the sections, and then everything is saved", async () => {
      const owner = uid();
      const id = await makeEvent(owner);

      const row = await db.daaliEvent.findUniqueOrThrow({
        where: { id },
        select: {
          title: true, startsAt: true, endsAt: true, timezone: true, timezoneSource: true,
          venueName: true, venueAddress: true, description: true, additionalInfo: true,
          capacity: true, titleFont: true, pageTheme: true, pageCustomColor: true,
        },
      });
      const after = editorFields!.fieldsFrom({
        ...row, startsAt: row.startsAt.toISOString(), endsAt: null, sections: null,
      });

      // The details already match the event, so the retry's patch is empty and
      // the successful operation is not repeated.
      const patch = editorFields!.eventPatchBody(after, after);
      assert.deepEqual(patch, {});
      assert.deepEqual(
        savePlan!.plannedRequests({ patch, sectionsOwed: true }), ["sections"],
        "one request, not two",
      );

      const good = await putSections(
        id, [{ name: "VIP", guestCount: 6, priceCents: 50000, quantity: 1, sortOrder: 0 }], owner,
      );
      assert.equal(good.status, 200, JSON.stringify(good.json));
      assert.deepEqual((await sectionRows(id)).map((s) => s.name), ["VIP"]);

      const feedback = savePlan!.saveFeedback("skipped", "saved");
      assert.equal(feedback.kind, "ALL_SAVED");
      assert.equal(feedback.showSaved, true, '"Saved." only once everything pending is saved');
    });
  });
});
