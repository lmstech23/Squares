import { test, describe, after, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";

// T1 (§12.155, §12.158, §12.159, §12.165), end to end through the real routes,
// on the DISPOSABLE test database only. Acceptance tests B to E.
//
// NO EMAIL LEAVES THE MACHINE: the provider is replaced by a recorder that
// keeps each message in memory (and can be told to fail), so every email's
// words and links are checked here. No provider key is set or read. Sign-in
// is a stand-in. No paid call.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//     node --experimental-strip-types --experimental-test-module-mocks \
//       --import ./scripts/test-alias-only.mjs --test src/db/t1-email-cancel.integration.test.ts
//   npm run test:db:down

const url = process.env.TEST_DATABASE_URL;
const prisma = url ? new PrismaClient({ datasources: { db: { url } } }) : null;
if (url) {
  process.env.ACCESS_TOKEN_SECRET ??= "t1-access-" + "0".repeat(32);
  process.env.APP_URL ??= "http://localhost:3010";
  delete process.env.RESEND_API_KEY;
}

type Sent = { to: string; subject: string; text: string; html: string; idempotencyKey: string };
const outbox: Sent[] = [];
let failNext = 0;

let currentUser: { id: string; email?: string } | null = null;
if (url) {
  mock.module("@/lib/supabase/server", {
    namedExports: {
      createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: currentUser }, error: null }) },
      }),
    },
  });
  mock.module("@/notifications/providers", {
    namedExports: {
      emailProvider: () => ({
        name: "recorder",
        async send(email: Sent) {
          if (failNext > 0) {
            failNext--;
            return { ok: false, error: "provider 503 (test)" };
          }
          outbox.push(email);
          return { ok: true, providerMessageId: `rec-${outbox.length}` };
        },
      }),
    },
  });
}

const draftRoute = url ? await import("../app/api/events/drafts/[draftId]/route.ts") : null;
const publishRoute = url ? await import("../app/api/events/[id]/publish/route.ts") : null;
const eventRoute = url ? await import("../app/api/events/[id]/route.ts") : null;
const cancelEventRoute = url ? await import("../app/api/events/[id]/cancel/route.ts") : null;
const closeEventRoute = url ? await import("../app/api/events/[id]/close/route.ts") : null;
const rsvpRoute = url ? await import("../app/api/events/[id]/registrations/route.ts") : null;
const changeRoute = url ? await import("../app/api/rsvp/[token]/route.ts") : null;
const cancelRoute = url ? await import("../app/api/rsvp/[token]/cancel/route.ts") : null;
const removeRoute = url ? await import("../app/api/registrations/[id]/cancel/route.ts") : null;
const calendarRoute = url ? await import("../app/e/[slug]/calendar.ics/route.ts") : null;
const editorFields = url ? await import("../lib/events/editorFields.ts") : null;
const publicEvent = url ? await import("../lib/events/publicEvent.ts") : null;
const queue = url ? await import("../notifications/deliver.ts") : null;

const drafts: string[] = [];
const events: string[] = [];

const json = (body: unknown, headers: Record<string, string> = {}) => ({
  method: "POST",
  headers: { "content-type": "application/json", "Idempotency-Key": randomUUID(), ...headers },
  body: JSON.stringify(body),
});
const call = async (res: Response) => ({ status: res.status, body: await res.json().catch(() => null) });
const addr = () => "TOne" + randomUUID().replace(/-/g, "").slice(0, 10);

async function publishedEvent(over: Record<string, unknown> = {}) {
  const host = randomUUID();
  currentUser = { id: host };
  const d = await prisma!.daaliEventDraft.create({ data: { source: "FLYER", ownerUserId: host, claimedAt: new Date() }, select: { id: true } });
  drafts.push(d.id);
  const day = new Date(Date.now() + 9 * 86_400_000).toISOString().slice(0, 10);
  const fields = {
    ...editorFields!.EMPTY_FIELDS,
    title: "Ugly Sweater Party", date: day, start: "19:00", end: "23:00", timezone: "America/New_York",
    venueName: "The Loft at Castleberry Hill", venueAddress: "310 Peters St SW, Atlanta, GA",
    ticketsOn: true, ticketsFree: true, capacity: "20",
    ...over,
  };
  const saved = await call(await draftRoute!.PATCH(
    new Request(`http://localhost/api/events/drafts/${d.id}`, { ...json(editorFields!.draftPatchBody(fields as never)), method: "PATCH" }),
    { params: Promise.resolve({ draftId: d.id }) },
  ));
  assert.ok(saved.status < 400, JSON.stringify(saved.body));
  const eventId = (await prisma!.daaliEventDraft.findUniqueOrThrow({ where: { id: d.id } })).eventId!;
  events.push(eventId);
  const pub = await call(await publishRoute!.POST(new Request(`http://localhost/api/events/${eventId}/publish`, json({ displayPath: addr() })), { params: Promise.resolve({ id: eventId }) }));
  assert.equal(pub.status, 200, JSON.stringify(pub.body));
  const slug = (await prisma!.daaliEvent.findUniqueOrThrow({ where: { id: eventId } })).slug!;
  return { host, draftId: d.id, eventId, slug };
}

async function rsvp(eventId: string, name: string, partySize = 1) {
  const r = await call(await rsvpRoute!.POST(new Request(`http://localhost/api/events/${eventId}/registrations`, json({ name, email: `${name.toLowerCase().replace(/\s+/g, ".")}-${randomUUID().slice(0, 6)}@example.com`, partySize })), { params: Promise.resolve({ id: eventId }) }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return { registrationId: r.body.registrationId as string, token: (r.body.manageUrl as string).split("/rsvp/")[1] };
}
const change = async (token: string, partySize: number) =>
  call(await changeRoute!.POST(new Request(`http://localhost/api/rsvp/${token}`, json({ partySize })), { params: Promise.resolve({ token }) }));
const guestCancel = async (token: string) =>
  call(await cancelRoute!.POST(new Request(`http://localhost/api/rsvp/${token}/cancel`, json({})), { params: Promise.resolve({ token }) }));
async function asHost<T>(host: string, f: () => Promise<T>): Promise<T> {
  currentUser = { id: host };
  try { return await f(); } finally { currentUser = null; }
}
const remove = (host: string, registrationId: string) =>
  asHost(host, async () => call(await removeRoute!.POST(new Request(`http://localhost/api/registrations/${registrationId}/cancel`, json({})), { params: Promise.resolve({ id: registrationId }) })));
const patchEvent = (host: string, eventId: string, body: Record<string, unknown>) =>
  asHost(host, async () => call(await eventRoute!.PATCH(new Request(`http://localhost/api/events/${eventId}`, { ...json(body), method: "PATCH" }), { params: Promise.resolve({ id: eventId }) })));
const cancelEvent = (host: string, eventId: string) =>
  asHost(host, async () => call(await cancelEventRoute!.POST(new Request(`http://localhost/api/events/${eventId}/cancel`, json({})), { params: Promise.resolve({ id: eventId }) })));
const closeEvent = (host: string, eventId: string) =>
  asHost(host, async () => call(await closeEventRoute!.POST(new Request(`http://localhost/api/events/${eventId}/close`, json({})), { params: Promise.resolve({ id: eventId }) })));

const deliveriesFor = (eventId: string) =>
  prisma!.daaliNotificationDelivery.findMany({ where: { registration: { eventId } }, orderBy: { createdAt: "asc" } });
const typesOf = async (eventId: string) => (await deliveriesFor(eventId)).map((d) => `${d.notificationType}:${d.status}`);
const mailTo = (fragment: string) => outbox.filter((m) => m.to.includes(fragment));

describe("T1: queued transactional email, CANCELLED, and the guest switch", { skip: url ? false : "TEST_DATABASE_URL not set" }, () => {
  /** Drain until nothing is due - other test files leave queued rows behind. */
  async function emptyQueue() {
    for (let i = 0; i < 50; i++) {
      const r = await queue!.drainNotifications({ batch: 50, rounds: 20 })
      if (r.sent + r.skipped + r.failed + r.retrying === 0) return
    }
  }
  beforeEach(async () => {
    // Each test starts with an empty outbox and nothing due in the queue (the
    // drain is global, and earlier test files leave RSVPs queued).
    failNext = 0;
    await emptyQueue();
    outbox.length = 0;
  });
  after(async () => {
    if (events.length) {
      await prisma!.daaliVanityPath.deleteMany({ where: { daaliEventId: { in: events } } });
      await prisma!.daaliEvent.deleteMany({ where: { id: { in: events } } });
    }
    if (drafts.length) await prisma!.daaliEventDraft.deleteMany({ where: { id: { in: drafts } } });
    await prisma?.$disconnect();
  });

  // ---------------------------------------------------------------- B: queue
  test("B1/B2: the RSVP commits with its email QUEUED; the request does not send it; the drain does", async () => {
    const { eventId } = await publishedEvent();
    await rsvp(eventId, "Jordan Williams", 2);
    assert.deepEqual(await typesOf(eventId), ["RSVP_CONFIRMED:pending"], "queued, not sent by the request");
    assert.equal(outbox.length, 0);
    const r = await queue!.drainNotifications();
    assert.equal(r.sent, 1);
    assert.deepEqual(await typesOf(eventId), ["RSVP_CONFIRMED:sent"]);
    const m = mailTo("jordan.williams")[0];
    assert.equal(m.subject, "You're on the list for Ugly Sweater Party");
    assert.ok(m.text.includes("See you there, Jordan.") && m.text.includes("RSVP × 2 · Free"));
    assert.ok(m.html.includes("Change or cancel RSVP"), "switch on by default");
    assert.ok(m.html.includes("Get directions"), "the event has an address");
    assert.ok(!/getting this email/i.test(m.html));
  });

  test("B3: two drains at once send each email exactly once (lease)", async () => {
    const { eventId } = await publishedEvent();
    for (let i = 0; i < 6; i++) await rsvp(eventId, `Guest ${i}`);
    const [a, b] = await Promise.all([queue!.drainNotifications({ batch: 2 }), queue!.drainNotifications({ batch: 2 })]);
    assert.equal(a.sent + b.sent, 6);
    assert.equal(outbox.length, 6);
    assert.equal(new Set(outbox.map((m) => m.idempotencyKey)).size, 6, "no duplicate");
    const ds = await deliveriesFor(eventId);
    assert.ok(ds.every((d) => d.status === "sent" && d.attempts === 1 && d.leaseToken === null && d.leaseExpiresAt === null));
  });

  test("B3: a delivery leased by another worker is not touched", async () => {
    const { eventId } = await publishedEvent();
    await rsvp(eventId, "Leased Guest");
    const [d] = await deliveriesFor(eventId);
    await prisma!.$executeRaw`UPDATE daali_notification_deliveries SET "leaseToken" = 'other-worker', "leaseExpiresAt" = now() + interval '1 minute' WHERE id = ${d.id}`;
    await queue!.deliverNotification(d.id);
    await queue!.drainNotifications();
    const after1 = await prisma!.daaliNotificationDelivery.findUniqueOrThrow({ where: { id: d.id } });
    assert.equal(after1.status, "pending");
    assert.equal(after1.leaseToken, "other-worker");
    assert.equal(outbox.length, 0);
    // Once that lease expires, the row can be claimed again.
    // The database's own clock, not this machine's: the queue compares with now() there.
    await prisma!.$executeRaw`UPDATE daali_notification_deliveries SET "leaseExpiresAt" = now() - interval '1 minute' WHERE id = ${d.id}`;
    await queue!.drainNotifications();
    assert.equal((await prisma!.daaliNotificationDelivery.findUniqueOrThrow({ where: { id: d.id } })).status, "sent");
  });

  test("B4/B5: a failed send never undoes the RSVP; it waits and retries with the same key; the host can resend; it fails for good after 5 attempts", async () => {
    const { eventId } = await publishedEvent();
    const { registrationId } = await rsvp(eventId, "Retry Guest");
    failNext = 1;
    assert.equal((await queue!.drainNotifications()).retrying, 1);
    let d = (await deliveriesFor(eventId))[0];
    assert.equal(d.status, "pending");
    assert.equal(d.attempts, 1);
    assert.equal(d.lastError, "provider 503 (test)");
    // Compared with the DATABASE's own time (§12.181): the queue sets
    // "availableAt" from the database clock, so the test must measure the wait
    // on the same clock. Comparing with this computer's clock failed whenever
    // the two drifted apart (Docker's was 40 seconds behind).
    const [{ dbNow }] = await prisma!.$queryRaw<{ dbNow: Date }[]>`SELECT now() AS "dbNow"`;
    assert.ok(d.availableAt.getTime() > dbNow.getTime() + 30_000, "waits before the retry");
    assert.equal((await prisma!.daaliRegistration.findUniqueOrThrow({ where: { id: registrationId } })).status, "CONFIRMED");
    assert.equal((await queue!.drainNotifications()).sent, 0, "not due yet");
    // The host's Resend makes it due now.
    await queue!.requeueForResend(d.id);
    await queue!.deliverNotification(d.id);
    d = (await deliveriesFor(eventId))[0];
    assert.equal(d.status, "sent");
    assert.equal(d.attempts, 2);
    assert.equal(d.lastError, null);
    assert.equal(new Set(outbox.map((m) => m.idempotencyKey)).size, 1);

    const two = await publishedEvent();
    await rsvp(two.eventId, "Never Guest");
    failNext = 99;
    for (let i = 0; i < queue!.MAX_ATTEMPTS; i++) {
      await prisma!.$executeRaw`UPDATE daali_notification_deliveries SET "availableAt" = now() - interval '1 minute' WHERE "registrationId" IN (SELECT id FROM daali_registrations WHERE "eventId" = ${two.eventId})`;
      await queue!.drainNotifications();
    }
    const gaveUp = (await deliveriesFor(two.eventId))[0];
    assert.equal(gaveUp.status, "failed");
    assert.equal(gaveUp.attempts, queue!.MAX_ATTEMPTS);
    failNext = 0;
  });

  test("B6: a confirmation for an RSVP cancelled before it went out is SKIPPED, not failed; the cancellation is sent", async () => {
    const { eventId } = await publishedEvent();
    const { token } = await rsvp(eventId, "Quick Change");
    assert.equal((await guestCancel(token)).status, 200);
    await queue!.drainNotifications();
    assert.deepEqual(await typesOf(eventId), ["RSVP_CONFIRMED:skipped", "RSVP_CANCELLED:sent"]);
    const ds = await deliveriesFor(eventId);
    assert.equal(ds[0].lastError, "Registration is no longer confirmed.");
    assert.equal(outbox[0].subject, "Your RSVP for Ugly Sweater Party is cancelled");
  });

  // ---------------------------------------------------------------- C: emails
  test("C2: a guest's change sends the update email with the new and previous count", async () => {
    const { eventId } = await publishedEvent();
    const { token } = await rsvp(eventId, "Jordan Changer", 2);
    await queue!.drainNotifications();
    outbox.length = 0;
    assert.equal((await change(token, 3)).status, 200);
    await queue!.drainNotifications();
    assert.equal(outbox.length, 1);
    assert.equal(outbox[0].subject, "Your RSVP for Ugly Sweater Party is updated");
    assert.ok(outbox[0].text.includes("You're now down for 3, Jordan.") && outbox[0].text.includes("was × 2"));
    // A second change is its own email.
    assert.equal((await change(token, 1)).status, 200);
    await queue!.drainNotifications();
    assert.equal(outbox.length, 2);
  });

  test("C4/E9: the host removes a guest - the removal email; never a change link", async () => {
    const { host, eventId } = await publishedEvent();
    const { registrationId } = await rsvp(eventId, "Removed Guest");
    await queue!.drainNotifications();
    outbox.length = 0;
    const r = await remove(host, registrationId);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    await queue!.drainNotifications();
    assert.equal(outbox.length, 1);
    assert.equal(outbox[0].subject, "Your RSVP for Ugly Sweater Party was removed");
    assert.ok(!outbox[0].html.includes("Change or cancel RSVP"));
    assert.ok(!outbox[0].html.includes("Get directions"));
    const log = await prisma!.daaliRegistrationLog.findFirstOrThrow({ where: { registrationId, action: "ORGANIZER_REMOVED" } });
    assert.ok(log);
  });

  test("C6/C7/C10: a material change emails each CONFIRMED guest once per save, saying what changed; a non-material edit emails nobody", async (t) => {
    const { host, eventId } = await publishedEvent();
    await rsvp(eventId, "Alpha Guest");
    await rsvp(eventId, "Beta Guest");
    const gone = await rsvp(eventId, "Gone Guest");
    await guestCancel(gone.token);
    await queue!.drainNotifications();
    outbox.length = 0;

    assert.equal((await patchEvent(host, eventId, { description: "Bring a sweater." })).status, 200);
    await queue!.drainNotifications();
    assert.equal(outbox.length, 0, "description is not material");

    const e = await prisma!.daaliEvent.findUniqueOrThrow({ where: { id: eventId } });
    const later = new Date(e.startsAt.getTime() + 3_600_000);
    const res = await patchEvent(host, eventId, { startsAt: later.toISOString(), venueName: "Monday Night Garage", venueAddress: "933 Lee St SW, Atlanta, GA" });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    await queue!.drainNotifications();
    // DIAGNOSTIC ONLY (§12.239): when the count is wrong, say what happened to
    // each email before the assertion below fails. It changes nothing and
    // asserts nothing; the root cause of the one earlier failure stays
    // UNCONFIRMED.
    const sentNow: number = outbox.length;
    if (sentNow !== 2) {
      const [{ dbNow }] = await prisma!.$queryRaw<{ dbNow: Date }[]>`SELECT now() AS "dbNow"`;
      t.diagnostic(`C6/C7/C10 diagnostic: ${sentNow} sent; database now ${dbNow.toISOString()}; process now ${new Date().toISOString()}`);
      for (const d of await deliveriesFor(eventId)) {
        t.diagnostic(`  ${d.notificationType} status=${d.status} attempts=${d.attempts} created=${d.createdAt.toISOString()} available=${d.availableAt.toISOString()} updated=${d.updatedAt.toISOString()} sent=${d.sentAt?.toISOString() ?? "-"} leaseExpires=${d.leaseExpiresAt?.toISOString() ?? "-"} lastError=${d.lastError ?? "-"}`);
      }
    }
    assert.equal(outbox.length, 2, "the two confirmed guests, once each; not the cancelled one");
    assert.ok(mailTo("gone.guest").length === 0);
    const m = mailTo("alpha.guest")[0];
    assert.equal(m.subject, "Ugly Sweater Party: the details changed");
    assert.ok(m.text.includes("What changed:"));
    assert.ok(m.text.includes("Place: Monday Night Garage, 933 Lee St SW, Atlanta, GA (was The Loft at Castleberry Hill, 310 Peters St SW, Atlanta, GA)"));
    assert.ok(m.text.includes("Date and time: "));
    assert.ok(m.html.includes("WHAT CHANGED"));
  });

  test("C11/D9: closing RSVPs sends nothing and stays distinct from cancelling", async () => {
    const { host, eventId, slug } = await publishedEvent();
    await rsvp(eventId, "Closed Guest");
    await queue!.drainNotifications();
    outbox.length = 0;
    assert.equal((await closeEvent(host, eventId)).status, 200);
    await queue!.drainNotifications();
    assert.equal(outbox.length, 0, "closing emails nobody");
    const ev = await publicEvent!.loadPublicEvent(eventId);
    assert.equal(ev!.status, "CLOSED");
    assert.equal(ev!.rsvp, "CLOSED");
    const ics = await (await calendarRoute!.GET(new Request(`http://localhost/e/${slug}/calendar.ics`), { params: Promise.resolve({ slug }) })).text();
    assert.ok(!ics.includes("STATUS:CANCELLED"));
  });

  // ---------------------------------------------------------------- D: cancelled
  test("D1-D7: cancelling - status and time together, one email per confirmed guest, then nothing changes and nothing more is sent", async () => {
    const { host, eventId, slug } = await publishedEvent();
    const a = await rsvp(eventId, "Anna Cancel");
    await rsvp(eventId, "Ben Cancel");
    const c = await rsvp(eventId, "Cara Cancel");
    await guestCancel(c.token);
    await queue!.drainNotifications();
    outbox.length = 0;

    // A change email still waiting when the event is cancelled is skipped (B6).
    const e0 = await prisma!.daaliEvent.findUniqueOrThrow({ where: { id: eventId } });
    await patchEvent(host, eventId, { startsAt: new Date(e0.startsAt.getTime() + 1_800_000).toISOString() });

    const r = await cancelEvent(host, eventId);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.guestsNotified, 2);
    const e = await prisma!.daaliEvent.findUniqueOrThrow({ where: { id: eventId } });
    assert.equal(e.status, "CANCELLED");
    assert.ok(e.cancelledAt, "the timestamp with the status");

    await queue!.drainNotifications();
    const types = await typesOf(eventId);
    assert.equal(types.filter((t) => t === "EVENT_CHANGED:skipped").length, 2, "superseded change emails skipped");
    assert.equal(types.filter((t) => t === "EVENT_CANCELLED:sent").length, 2);
    assert.equal(outbox.length, 2);
    assert.ok(outbox.every((m) => m.subject === "Ugly Sweater Party is cancelled"));
    assert.ok(mailTo("cara.cancel").length === 0, "a guest who had cancelled is not told again");
    assert.ok(outbox.every((m) => !m.html.includes("Get directions") && !m.html.includes("Add to calendar") && !m.html.includes("Change or cancel RSVP")));
    // RSVPs are kept as they were.
    assert.equal((await prisma!.daaliRegistration.findUniqueOrThrow({ where: { id: a.registrationId } })).status, "CONFIRMED");

    // D2: final. Cancelling again sends nothing; closing is refused.
    assert.equal((await cancelEvent(host, eventId)).body.guestsNotified, 0);
    assert.equal((await closeEvent(host, eventId)).status, 409);
    // D5: no RSVP, no guest change, no host edit.
    const late = await call(await rsvpRoute!.POST(new Request(`http://localhost/api/events/${eventId}/registrations`, json({ name: "Late", email: `late-${randomUUID().slice(0, 6)}@example.com`, partySize: 1 })), { params: Promise.resolve({ id: eventId }) }));
    assert.equal(late.status, 409);
    assert.equal((await change(a.token, 2)).body.error, "EVENT_CANCELLED");
    assert.equal((await guestCancel(a.token)).body.error, "EVENT_CANCELLED");
    const edit = await patchEvent(host, eventId, { title: "Renamed" });
    assert.equal(edit.status, 409);
    assert.equal(edit.body.error, "EVENT_CANCELLED");
    await queue!.drainNotifications();
    assert.equal(outbox.length, 2, "nothing more was sent");

    // D3/D7: the page and the calendar file say cancelled.
    const ev = await publicEvent!.loadPublicEvent(eventId);
    assert.equal(ev!.rsvp, "CANCELLED");
    const ics = await (await calendarRoute!.GET(new Request(`http://localhost/e/${slug}/calendar.ics`), { params: Promise.resolve({ slug }) })).text();
    assert.ok(ics.includes("STATUS:CANCELLED"));
  });

  test("D1: a never-published event cannot be cancelled (it is deleted instead)", async () => {
    const host = randomUUID();
    currentUser = { id: host };
    const d = await prisma!.daaliEventDraft.create({ data: { source: "FLYER", ownerUserId: host, claimedAt: new Date() }, select: { id: true } });
    drafts.push(d.id);
    const day = new Date(Date.now() + 9 * 86_400_000).toISOString().slice(0, 10);
    const fields = { ...editorFields!.EMPTY_FIELDS, title: "Never Published", date: day, start: "19:00", timezone: "America/New_York", ticketsOn: true, ticketsFree: true };
    await draftRoute!.PATCH(new Request(`http://localhost/api/events/drafts/${d.id}`, { ...json(editorFields!.draftPatchBody(fields as never)), method: "PATCH" }), { params: Promise.resolve({ draftId: d.id }) });
    const eventId = (await prisma!.daaliEventDraft.findUniqueOrThrow({ where: { id: d.id } })).eventId!;
    events.push(eventId);
    const r = await cancelEvent(host, eventId);
    assert.equal(r.status, 409);
    assert.equal(r.body.error, "ILLEGAL_TRANSITION");
    assert.equal((await prisma!.daaliEvent.findUniqueOrThrow({ where: { id: eventId } })).status, "DRAFT");
  });

  test("D: someone else cannot cancel the host's event", async () => {
    const { eventId } = await publishedEvent();
    const r = await cancelEvent(randomUUID(), eventId);
    assert.equal(r.status, 403);
    assert.equal((await prisma!.daaliEvent.findUniqueOrThrow({ where: { id: eventId } })).status, "PUBLISHED");
  });

  // ---------------------------------------------------------------- E: the switch
  test("E: 'Guests can change or cancel their RSVP' switched off - read-only for guests, refused on the server, no change link anywhere; the host can still remove", async () => {
    const { host, draftId, eventId } = await publishedEvent();
    const r = await patchEvent(host, eventId, { guestChangesAllowed: false });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal((await prisma!.daaliTicketSetting.findUniqueOrThrow({ where: { draftId } })).guestChangesAllowed, false, "the typed column");
    assert.equal((await publicEvent!.loadPublicEvent(eventId))!.guestChangesAllowed, false);

    const g = await rsvp(eventId, "Locked Guest", 2);
    await queue!.drainNotifications();
    const confirmation = mailTo("locked.guest")[0];
    assert.ok(!confirmation.html.includes("Change or cancel RSVP") && !confirmation.html.includes("You can change or cancel until"), "E4");

    const ch = await change(g.token, 3);
    assert.equal(ch.status, 409);
    assert.equal(ch.body.error, "CHANGES_NOT_ALLOWED");
    const cn = await guestCancel(g.token);
    assert.equal(cn.body.error, "CHANGES_NOT_ALLOWED");
    const reg = await prisma!.daaliRegistration.findUniqueOrThrow({ where: { id: g.registrationId } });
    assert.deepEqual([reg.status, reg.partySize], ["CONFIRMED", 2], "E7: nothing changed");
    assert.deepEqual(await typesOf(eventId), ["RSVP_CONFIRMED:sent"], "E8: no update or cancellation email queued");

    outbox.length = 0;
    assert.equal((await remove(host, g.registrationId)).status, 200, "E9: the host can still remove");
    await queue!.drainNotifications();
    assert.equal(outbox[0].subject, "Your RSVP for Ugly Sweater Party was removed");

    // E10: back on.
    await patchEvent(host, eventId, { guestChangesAllowed: true });
    const h = await rsvp(eventId, "Unlocked Guest");
    assert.equal((await change(h.token, 2)).status, 200);
  });

  test("E1/E2: the switch is saved by the draft save too, and an event saved before T1 reads as on", async () => {
    const { draftId, eventId } = await publishedEvent({ guestChangesAllowed: false });
    assert.equal((await prisma!.daaliTicketSetting.findUniqueOrThrow({ where: { draftId } })).guestChangesAllowed, false);
    assert.equal((await prisma!.daaliEventDraft.findUniqueOrThrow({ where: { id: draftId } })).details && true, true);
    // No setting row and no flag in the document: on (today's behaviour).
    await prisma!.daaliTicketSetting.delete({ where: { draftId } });
    const doc = (await prisma!.daaliEventDraft.findUniqueOrThrow({ where: { id: draftId } })).details as Record<string, unknown>;
    delete doc.guestChangesOff;
    await prisma!.daaliEventDraft.update({ where: { id: draftId }, data: { details: doc as never } });
    assert.equal((await publicEvent!.loadPublicEvent(eventId))!.guestChangesAllowed, true);
  });

  test("the event route refuses a switch value that is not true or false", async () => {
    const { host, eventId } = await publishedEvent();
    const r = await patchEvent(host, eventId, { guestChangesAllowed: "no" });
    assert.equal(r.status, 422);
  });
});
