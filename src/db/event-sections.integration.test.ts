import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

// M1a slice A - daali_event_sections and the daali_events columns that came
// with it (migration 20261129000000_daali_m1a_slice_a).
//
// WHY THIS FILE EXISTS. The event-database CI job asserts that twelve NAMED
// Event tables are present. daali_event_sections is not in that list, so the
// job would stay green whether or not this migration applied at all. Addendum
// 12.17 asked for explicit verification rather than reliance on that count.
//
// What it proves, against a real replayed database:
//   1. the table exists with the shape the design calls for;
//   2. the CHECKs REJECT - which `db push` would not have created, and which
//      a NULL-valued CHECK expression would silently accept;
//   3. the cover constraint is airtight across ALL SIXTEEN null/not-null
//      combinations, including one dimension without the other, which is the
//      defect review caught in the first draft (12.17);
//   4. a section dies with its event.
//
// Guarded on TEST_DATABASE_URL, like the other integration suites here.
// DELIBERATELY NO SKIP MARKER - confirm-square.integration.test.ts already
// carries the one that signals real-database coverage did not run.
//
//   npm run test:db:up
//   TEST_DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test \
//     node --experimental-strip-types --test src/db/event-sections.integration.test.ts

const url = process.env.TEST_DATABASE_URL;
const prisma = url ? new PrismaClient({ datasources: { db: { url } } }) : null;

/** The Postgres SQLSTATE behind a failed statement, whichever client raised it. */
function pgCode(e: unknown): string | undefined {
  const err = e as { meta?: { code?: unknown }; code?: unknown };
  if (typeof err.meta?.code === "string") return err.meta.code;
  return typeof err.code === "string" ? err.code : undefined;
}

/** The constraint named in a failed statement, when Postgres named one. */
function constraintOf(e: unknown): string {
  const m = String((e as { message?: unknown }).message ?? "").match(
    /violates check constraint "([^"]+)"/
  );
  return m ? m[1] : "";
}

describe("M1a slice A event sections (integration)", { skip: !url && "TEST_DATABASE_URL not set" }, () => {
  const db = prisma!;
  const eventIds: string[] = [];
  const uid = () => "m1a" + Math.random().toString(36).slice(2, 12);

  async function newEvent(): Promise<string> {
    const id = uid();
    await db.$executeRawUnsafe(
      `INSERT INTO daali_events ("id","organizerUserId","title","startsAt","timezone","updatedAt")
       VALUES ($1,$2,$3,$4,$5, now())`,
      id, uid(), "Slice A fixture", new Date("2026-12-12T19:00:00Z"), "America/New_York"
    );
    eventIds.push(id);
    return id;
  }

  /** Runs a statement and returns the constraint it violated, or "" if it succeeded. */
  async function rejectedBy(sql: string, ...args: unknown[]): Promise<string> {
    try {
      await db.$executeRawUnsafe(sql, ...args);
      return "";
    } catch (e) {
      const code = pgCode(e);
      assert.ok(
        code === "23514" || code === "23503",
        `expected a check (23514) or foreign key (23503) violation, got ${code}`
      );
      return constraintOf(e) || `fk:${code}`;
    }
  }

  test("the table exists with the designed shape", async () => {
    const cols = await db.$queryRawUnsafe<{ column_name: string; is_nullable: string }[]>(
      `SELECT column_name, is_nullable FROM information_schema.columns
        WHERE table_schema='public' AND table_name='daali_event_sections'
        ORDER BY column_name`
    );
    const byName = Object.fromEntries(cols.map((c) => [c.column_name, c.is_nullable]));
    // 3.3: the name is OPTIONAL and is not shown to guests; the guest row reads
    // "Reserve N-person section" and the price, with the quantity buttons
    // drawn only (§12.127; "Online reservations unavailable." is retired).
    assert.equal(byName["name"], "YES", "section name must be optional");
    // 3.3: "Number of guests" and "Price" are required TO PUBLISH, and "How
    // many?" is optional (§12.120). A section may be SAVED incomplete and a
    // missing value is never invented (§12.116 rulings 7 and 9), so the
    // columns are blank-able - migration 20261208000100 (approved §12.120).
    assert.equal(byName["guestCount"], "YES");
    assert.equal(byName["priceCents"], "YES");
    assert.equal(byName["quantity"], "YES");
    assert.equal(byName["eventId"], "NO");
    const [{ def }] = await db.$queryRawUnsafe<{ def: string | null }[]>(
      `SELECT column_default AS def FROM information_schema.columns
        WHERE table_schema='public' AND table_name='daali_event_sections' AND column_name='quantity'`
    );
    assert.equal(def, null, '"How many?" no longer defaults to 1');
  });

  test("VIP packages: the table exists with the approved shape (§12.120)", async () => {
    const cols = await db.$queryRawUnsafe<{ column_name: string; is_nullable: string }[]>(
      `SELECT column_name, is_nullable FROM information_schema.columns
        WHERE table_schema='public' AND table_name='daali_event_vip_packages'
        ORDER BY column_name`
    );
    const byName = Object.fromEntries(cols.map((c) => [c.column_name, c.is_nullable]));
    assert.deepEqual(Object.keys(byName).sort(), [
      "createdAt", "description", "eventId", "id", "name", "priceCents", "quantity", "sortOrder", "updatedAt",
    ]);
    for (const c of ["name", "description", "priceCents", "quantity"]) assert.equal(byName[c], "YES", c);
    assert.equal(byName["eventId"], "NO");
  });

  test("VIP packages: RLS on, no client privilege", async () => {
    const [{ rls }] = await db.$queryRawUnsafe<{ rls: boolean }[]>(
      `SELECT c.relrowsecurity AS rls FROM pg_class c
         JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='public' AND c.relname='daali_event_vip_packages'`
    );
    assert.equal(rls, true);
    const exposed = await db.$queryRawUnsafe<{ role: string; priv: string }[]>(
      `SELECT r.role, p.priv
         FROM (VALUES ('anon'),('authenticated')) r(role)
        CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) p(priv)
        WHERE has_table_privilege(r.role,'public.daali_event_vip_packages',p.priv)`
    );
    assert.deepEqual(exposed, []);
  });

  test("RLS is on and no client role can reach it", async () => {
    const [{ rls }] = await db.$queryRawUnsafe<{ rls: boolean }[]>(
      `SELECT c.relrowsecurity AS rls FROM pg_class c
         JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='public' AND c.relname='daali_event_sections'`
    );
    assert.equal(rls, true, "daali_event_sections must have RLS enabled");

    const exposed = await db.$queryRawUnsafe<{ role: string; priv: string }[]>(
      `SELECT r.role, p.priv
         FROM (VALUES ('anon'),('authenticated')) r(role)
        CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE')) p(priv)
        WHERE has_table_privilege(r.role,'public.daali_event_sections',p.priv)`
    );
    assert.deepEqual(exposed, [], "anon and authenticated must hold no privilege");
  });

  test("the section CHECKs reject, and the designed rows are accepted", async () => {
    const eventId = await newEvent();
    const ins = (cols: string, vals: string) =>
      `INSERT INTO daali_event_sections ("id","eventId",${cols},"updatedAt") VALUES ($1,$2,${vals}, now())`;

    assert.equal(
      await rejectedBy(ins(`"guestCount","priceCents"`, `0,30000`), uid(), eventId),
      "daali_event_sections_guestCount_positive"
    );
    assert.equal(
      await rejectedBy(ins(`"guestCount","priceCents","quantity"`, `8,30000,0`), uid(), eventId),
      "daali_event_sections_quantity_positive"
    );
    assert.equal(
      await rejectedBy(ins(`"guestCount","priceCents"`, `8,-1`), uid(), eventId),
      "daali_event_sections_priceCents_nonnegative"
    );
    // A section must belong to a real event.
    assert.equal(
      await rejectedBy(ins(`"guestCount","priceCents"`, `8,30000`), uid(), "no_such_event"),
      "fk:23503"
    );

    // The mockup's row: an 8-person section at $300, four of them, no name.
    assert.equal(
      await rejectedBy(ins(`"guestCount","priceCents","quantity"`, `8,30000,4`), uid(), eventId),
      ""
    );
    // Price is required but may be zero.
    assert.equal(await rejectedBy(ins(`"guestCount","priceCents"`, `2,0`), uid(), eventId), "");

    const rows = await db.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM daali_event_sections WHERE "eventId"=$1`, eventId
    );
    assert.equal(Number(rows[0].n), 2);
  });

  test("VIP packages: the CHECKs reject, blanks are accepted, and they die with their event", async () => {
    const eventId = await newEvent();
    const ins = (cols: string, vals: string) =>
      `INSERT INTO daali_event_vip_packages ("id","eventId",${cols},"updatedAt") VALUES ($1,$2,${vals}, now())`;
    assert.equal(await rejectedBy(ins(`"priceCents"`, `-1`), uid(), eventId), "daali_event_vip_packages_priceCents_range");
    assert.equal(await rejectedBy(ins(`"quantity"`, `0`), uid(), eventId), "daali_event_vip_packages_quantity_range");
    assert.equal(await rejectedBy(ins(`"name"`, `repeat('x', 81)`), uid(), eventId), "daali_event_vip_packages_name_length");
    assert.equal(
      await rejectedBy(ins(`"description"`, `repeat('x', 1001)`), uid(), eventId),
      "daali_event_vip_packages_description_length"
    );
    // Blank is allowed: an entry saved before it is complete (§12.116 r7).
    assert.equal(await rejectedBy(ins(`"name"`, `NULL`), uid(), eventId), "");
    assert.equal(
      await rejectedBy(ins(`"name","description","priceCents","quantity"`, `'Gold','1 premium bottle',40000,2`), uid(), eventId),
      ""
    );
    await db.$executeRawUnsafe(`DELETE FROM daali_events WHERE "id" = $1`, eventId);
    const [{ n }] = await db.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM daali_event_vip_packages WHERE "eventId" = $1`, eventId
    );
    assert.equal(Number(n), 0);
  });

  test("sections die with their event", async () => {
    const eventId = await newEvent();
    await db.$executeRawUnsafe(
      `INSERT INTO daali_event_sections ("id","eventId","guestCount","priceCents","updatedAt")
       VALUES ($1,$2,8,30000, now())`, uid(), eventId
    );
    await db.$executeRawUnsafe(`DELETE FROM daali_events WHERE id=$1`, eventId);
    const left = await db.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM daali_event_sections WHERE "eventId"=$1`, eventId
    );
    assert.equal(Number(left[0].n), 0);
  });

  // ── the cover constraint, exhaustively ────────────────────────────────
  // Sixteen combinations of present/absent across url, width, height and
  // source. Only two shapes may be accepted: nothing set, or everything set.
  // The fourteen partial shapes must all be rejected - and a CHECK that
  // compares an unguarded NULL would accept several of them, which is exactly
  // what review caught.
  test("every cover field combination behaves", async () => {
    const eventId = await newEvent();
    const URL_ = "https://example.invalid/flyer.jpg";

    for (let mask = 0; mask < 16; mask++) {
      const hasUrl = !!(mask & 1), hasW = !!(mask & 2), hasH = !!(mask & 4), hasSrc = !!(mask & 8);
      const complete = hasUrl && hasW && hasH && hasSrc;
      const empty = !hasUrl && !hasW && !hasH && !hasSrc;

      const violated = await rejectedBy(
        `UPDATE daali_events SET "coverImageUrl"=$2, "coverImageWidth"=$3,
           "coverImageHeight"=$4, "coverSource"=$5::daali_event_cover_source WHERE id=$1`,
        eventId,
        hasUrl ? URL_ : null,
        hasW ? 1080 : null,
        hasH ? 1350 : null,
        hasSrc ? "FLYER" : null
      );

      const shape = `url=${hasUrl} w=${hasW} h=${hasH} src=${hasSrc}`;
      if (complete || empty) {
        assert.equal(violated, "", `${shape} should be accepted`);
      } else {
        assert.equal(violated, "daali_events_cover_complete", `${shape} must be rejected`);
      }
    }

    // A dimension that is present must also be positive.
    for (const [w, h] of [[0, 1350], [1080, 0], [-1, 1350], [1080, -1]] as const) {
      assert.equal(
        await rejectedBy(
          `UPDATE daali_events SET "coverImageUrl"=$2, "coverImageWidth"=$3,
             "coverImageHeight"=$4, "coverSource"='FLYER' WHERE id=$1`,
          eventId, URL_, w, h
        ),
        "daali_events_cover_complete",
        `width=${w} height=${h} must be rejected`
      );
    }
  });

  test("page style persists, and a custom colour only with CUSTOM", async () => {
    const eventId = await newEvent();

    // Defaults, for an event nobody styled. Addendum 12.18: CLEAN and
    // DAALI_BLUE for EVERY event, with or without a flyer. Nothing is derived
    // from an uploaded flyer in M1a, so this fixture - which has no cover -
    // and a flyer event must start identically.
    const [before] = await db.$queryRawUnsafe<
      { titleFont: string; pageTheme: string; pageCustomColor: string | null; timezoneSource: string }[]
    >(`SELECT "titleFont","pageTheme","pageCustomColor","timezoneSource" FROM daali_events WHERE id=$1`, eventId);
    assert.equal(before.titleFont, "CLEAN");
    assert.equal(before.pageTheme, "DAALI_BLUE");
    assert.equal(before.pageCustomColor, null);
    assert.equal(before.timezoneSource, "AUTO");

    // An event created WITH a flyer cover starts identically - no font or
    // colour is derived from it (12.18).
    const flyerId = uid();
    await db.$executeRawUnsafe(
      `INSERT INTO daali_events ("id","organizerUserId","title","startsAt","timezone",
         "coverImageUrl","coverImageWidth","coverImageHeight","coverSource","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,1080,1350,'FLYER', now())`,
      flyerId, uid(), "With a flyer", new Date("2026-12-12T19:00:00Z"),
      "America/New_York", "https://example.invalid/flyer.jpg"
    );
    eventIds.push(flyerId);
    const [withFlyer] = await db.$queryRawUnsafe<{ titleFont: string; pageTheme: string }[]>(
      `SELECT "titleFont","pageTheme" FROM daali_events WHERE id=$1`, flyerId
    );
    assert.equal(withFlyer.titleFont, "CLEAN", "a flyer must not change the default font");
    assert.equal(withFlyer.pageTheme, "DAALI_BLUE", "a flyer must not change the default colours");

    // A preset must not carry a colour of its own.
    assert.equal(
      await rejectedBy(
        `UPDATE daali_events SET "pageTheme"='DAALI_BLUE', "pageCustomColor"='#B4233C' WHERE id=$1`, eventId
      ),
      "daali_events_page_custom_color"
    );
    // CUSTOM without a colour is incomplete.
    assert.equal(
      await rejectedBy(`UPDATE daali_events SET "pageTheme"='CUSTOM', "pageCustomColor"=NULL WHERE id=$1`, eventId),
      "daali_events_page_custom_color"
    );
    // A colour that is not a hex triple is not a colour.
    assert.equal(
      await rejectedBy(`UPDATE daali_events SET "pageTheme"='CUSTOM', "pageCustomColor"='red' WHERE id=$1`, eventId),
      "daali_events_page_custom_color"
    );
    // "Choose your own", as the editor sends it.
    assert.equal(
      await rejectedBy(`UPDATE daali_events SET "pageTheme"='CUSTOM', "pageCustomColor"='#B4233C' WHERE id=$1`, eventId),
      ""
    );
    // Every font the editor offers, and no other.
    for (const f of ["SERIF", "CLEAN", "CONDENSED"]) {
      assert.equal(await rejectedBy(`UPDATE daali_events SET "titleFont"=$2::daali_event_title_font WHERE id=$1`, eventId, f), "");
    }

    // A manual zone is distinguishable from a derived one (12.5 C-2).
    await db.$executeRawUnsafe(
      `UPDATE daali_events SET "timezone"='America/Chicago', "timezoneSource"='MANUAL' WHERE id=$1`, eventId
    );
    const [after_] = await db.$queryRawUnsafe<{ timezoneSource: string }[]>(
      `SELECT "timezoneSource" FROM daali_events WHERE id=$1`, eventId
    );
    assert.equal(after_.timezoneSource, "MANUAL");
  });

  after(async () => {
    if (eventIds.length) {
      await db.$executeRawUnsafe(
        `DELETE FROM daali_events WHERE id IN (${eventIds.map((_, i) => `$${i + 1}`).join(",")})`,
        ...eventIds
      );
    }
    await db.$disconnect();
  });
});
