import { test, describe, after, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";

// THE DEFECT OF 2026-12-10: "Save and continue" on Tickets did nothing.
//
// The draft: read from a flyer, steps Verify Details / Tickets / Publish,
// Tickets on, not free, ONE ticket type with NO NAME, price 10, 50 tickets.
// Saved through the real route with the body the editor sends, on the
// DISPOSABLE test database only. Sign-in is a stand-in; no request leaves the
// machine; no paid call.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/db/tickets-save-defect.integration.test.ts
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
const editorFields = url ? await import("../lib/events/editorFields.ts") : null;
const editorSteps = url ? await import("../lib/events/editorSteps.ts") : null;
const savePlan = url ? await import("../lib/events/savePlan.ts") : null;
const saveOutcome = url ? await import("../lib/events/saveOutcome.ts") : null;
const saveErrors = url ? await import("../lib/events/saveErrors.ts") : null;
const ticketTypesDb = url ? await import("./ticketTypes.ts") : null;

const drafts: string[] = [];
const events: string[] = [];

/** Her draft as the editor held it when she pressed "Save and continue" on Tickets. */
function barFest(over: Record<string, unknown> = {}) {
  return {
    ...editorFields!.EMPTY_FIELDS,
    title: "WEST VILLAGE Winter Bar Fest",
    date: "2026-12-12",
    start: "12:00",
    end: "20:00",
    timezone: "America/New_York",
    venueName: "West Village",
    pageLook: "DARK",
    ticketsOn: true,
    ticketsFree: false,
    ticketTypes: [{ ...editorFields!.NEW_TICKET_ROW, name: "", price: "10", quantity: "50" }],
    ...over,
  } as never;
}

/** "Save and continue" from Tickets: the PATCH, and where the editor goes next. */
async function saveFromTickets(fields: never) {
  const d = await prisma!.daaliEventDraft.create({
    data: { source: "FLYER", ownerUserId: currentUser!.id, claimedAt: new Date() },
    select: { id: true },
  });
  drafts.push(d.id);
  const res = await draftRoute!.PATCH(
    new Request(`http://localhost/api/events/drafts/${d.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(editorFields!.draftPatchBody(fields)),
    }),
    { params: Promise.resolve({ draftId: d.id }) },
  );
  const body = await res.json().catch(() => null);
  const out = saveOutcome!.classifySave(res.status, body);

  const rail = [
    ...editorSteps!.editorSteps(fields, { hasCover: true, additionalOn: false }).map((s) => s.id),
    "publish" as const,
  ];
  let step: (typeof rail)[number] = "tickets";
  if (out.kind === "SAVED") {
    if (savePlan!.saveFeedback("saved", "saved").advance) step = rail[rail.indexOf(step) + 1];
  } else if (out.kind === "FIELD_ERRORS") {
    step = saveErrors!.errorDestination(out.errors, rail, step);
  }
  const row = await prisma!.daaliEventDraft.findUniqueOrThrow({ where: { id: d.id } });
  if (row.eventId) events.push(row.eventId);
  return { status: res.status, out, rail, step, row };
}

describe("the defect of 2026-12-10: Save and continue on Tickets", { skip: url ? false : "TEST_DATABASE_URL not set" }, () => {
  after(async () => {
    if (events.length) await prisma!.daaliEvent.deleteMany({ where: { id: { in: events } } });
    if (drafts.length) await prisma!.daaliEventDraft.deleteMany({ where: { id: { in: drafts } } });
    await prisma?.$disconnect();
  });

  test("one priced ticket type with no name saves from Tickets and lands on Publish", async () => {
    currentUser = { id: randomUUID() };
    const r = await saveFromTickets(barFest());
    assert.equal(r.status, 200, JSON.stringify(r.out));
    assert.deepEqual(r.rail, ["details", "tickets", "publish"]);
    assert.equal(r.step, "publish");
    // A signed-in, complete save becomes its event, which holds the ticket types.
    assert.ok(r.row.eventId, "the complete draft converted");
    const types = await ticketTypesDb!.readEventTicketTypes(r.row.eventId!, r.row.details, prisma!);
    assert.equal(types.length, 1);
    assert.deepEqual(
      { name: types[0].name, priceCents: types[0].priceCents, quantity: types[0].quantity },
      { name: null, priceCents: 1000, quantity: 50 },
    );
  });

  test("her draft as it was: the flyer's 362-character venue is refused, and the press goes to Venue name with the reason", async () => {
    currentUser = { id: randomUUID() };
    const list = Array.from({ length: 24 }, (_, i) => `PARTICIPATING VENUE ${i + 1}`).join(" • ").padEnd(400, "X").slice(0, 362);
    assert.equal(list.length, 362);
    const r = await saveFromTickets(barFest({ venueName: list }));
    assert.equal(r.status, 422);
    assert.equal(r.out.kind, "FIELD_ERRORS");
    const errors = r.out.kind === "FIELD_ERRORS" ? r.out.errors : [];
    assert.deepEqual(errors, [{ field: "venueName", message: "This field is too long (at most 200 characters)." }]);
    // Not silent: Verify Details, where the message is under Venue name, and
    // nothing left over for the note above the bottom bar.
    assert.equal(r.step, "details");
    assert.deepEqual(saveErrors!.unplacedErrors(errors, r.step), []);
    // And nothing was written: the refusal leaves no trace.
    assert.equal(r.row.lastSavedAt, null);
  });
});
