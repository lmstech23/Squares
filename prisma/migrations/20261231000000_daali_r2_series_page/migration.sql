-- Daali R2: the series page's address, the host's four page colours, and
-- today's flyer-made look recorded.
-- SCHEDULING-R2-SCOPE.md (approved, §12.252; SHA256 bc0537ea...1034) §6.2,
-- with SCHEDULING-R2-SCOPE-appendix-12.252.md.
--
-- PENDING. This file sits outside prisma/migrations, so Prisma never reads it,
-- and it is not runnable here (.sql.pending). It was rehearsed on the
-- disposable test database only (docs/daali-events/
-- series-page-migration-rehearsal-R2.md). It moves into prisma/migrations,
-- with the schema.prisma beside it and the R2 code that matches it, only when
-- she approves that step.
--
-- FORWARD ONLY. Prisma runs this file as one transaction. Nothing is dropped
-- except one CHECK, which is re-created over both target columns in the same
-- transaction. No row is deleted. The two data steps only fill an empty target
-- column and add missing look rows.

-- ===========================================================================
-- 0. Hold the rows the data steps read, so nothing arrives between the check
--    and the changes. Reads continue.
-- ===========================================================================
LOCK TABLE "daali_vanity_paths", "daali_events", "daali_event_drafts", "daali_page_looks"
  IN SHARE ROW EXCLUSIVE MODE;

-- ===========================================================================
-- 1. An address may belong to a series (scope 2.2, 6.2 item 1).
-- ===========================================================================

-- The exactly-one-target CHECK was written for this (slice A1: "the
-- Fundraiser target is a later ARGUMENT to the same function"). It is dropped
-- here and re-created over both columns in step 1c, after the data move.
ALTER TABLE "daali_vanity_paths" DROP CONSTRAINT "daali_vanity_paths_one_target";

ALTER TABLE "daali_vanity_paths" ADD COLUMN "daaliEventSeriesId" TEXT;

-- A series that holds an address cannot be deleted, as for an event.
ALTER TABLE "daali_vanity_paths"
  ADD CONSTRAINT "daali_vanity_paths_daaliEventSeriesId_fkey"
  FOREIGN KEY ("daaliEventSeriesId") REFERENCES "daali_event_series"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "daali_vanity_paths_daaliEventSeriesId_idx"
  ON "daali_vanity_paths"("daaliEventSeriesId");

-- ---------------------------------------------------------------------------
-- 1b. DATA STEP A: R1 addresses move to their series (scope 2.3).
--
-- R1's publishSeries claimed the address for the series' FIRST date only: the
-- date with the earliest slot (slot day, then slot start time). Any address on
-- a date that is not its series' first date is outside what R1 could write,
-- so the migration stops there with nothing changed (Prisma rolls back the
-- whole transaction, the DROP above included).
-- ACTIVE and RETIRED rows both move, so a retired spelling still redirects.
-- Nothing else on the row changes.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  stray BIGINT;
  moved BIGINT;
BEGIN
  WITH first_dates AS (
    SELECT DISTINCT ON (e."seriesId") e."seriesId", e."id"
    FROM "daali_events" e
    WHERE e."seriesId" IS NOT NULL
    ORDER BY e."seriesId", e."slotDate", e."slotStartTime", e."id"
  )
  SELECT count(*) INTO stray
  FROM "daali_vanity_paths" v
  JOIN "daali_events" e ON e."id" = v."daaliEventId"
  WHERE e."seriesId" IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM first_dates f WHERE f."id" = e."id");

  IF stray > 0 THEN
    RAISE EXCEPTION 'R2 data step A: % address row(s) point at a date that is not its series'' first date. Nothing was changed.', stray;
  END IF;

  UPDATE "daali_vanity_paths" v
  SET "daaliEventSeriesId" = e."seriesId",
      "daaliEventId"       = NULL
  FROM "daali_events" e
  WHERE e."id" = v."daaliEventId"
    AND e."seriesId" IS NOT NULL;
  GET DIAGNOSTICS moved = ROW_COUNT;
  RAISE NOTICE 'R2 data step A: % address row(s) moved to their series', moved;
END $$;

-- ---------------------------------------------------------------------------
-- 1c. Exactly one target, over both columns (num_nonnulls is never NULL, so
--     the CHECK is total). One ACTIVE address per series, the same shape as
--     daali_vanity_paths_active_event.
-- ---------------------------------------------------------------------------
ALTER TABLE "daali_vanity_paths"
  ADD CONSTRAINT "daali_vanity_paths_one_target"
  CHECK (num_nonnulls("daaliEventId", "daaliEventSeriesId") = 1);

CREATE UNIQUE INDEX "daali_vanity_paths_active_series"
  ON "daali_vanity_paths" ("daaliEventSeriesId")
  WHERE "status" = 'ACTIVE' AND "daaliEventSeriesId" IS NOT NULL;

-- ===========================================================================
-- 2. Three more page colours, on events and drafts (scope 4.1, 6.2 item 2).
--    pageCustomColor is kept, unrenamed, and is the Button colour. Each new
--    colour is empty or "#rrggbb", and set only with "Choose your own". An
--    empty colour renders as today's value, so existing CUSTOM rows look the
--    same. pageTheme may be NULL on a draft: "IS NOT NULL AND" keeps the CHECK
--    from passing on NULL.
-- ===========================================================================
ALTER TABLE "daali_events"
  ADD COLUMN "pageBackgroundColor" TEXT,
  ADD COLUMN "pageBoxColor"        TEXT,
  ADD COLUMN "pageTextColor"       TEXT;

ALTER TABLE "daali_events"
  ADD CONSTRAINT "daali_events_page_own_colors" CHECK (
    ("pageBackgroundColor" IS NULL AND "pageBoxColor" IS NULL AND "pageTextColor" IS NULL)
    OR (
      "pageTheme" = 'CUSTOM'
      AND ("pageBackgroundColor" IS NULL OR "pageBackgroundColor" ~ '^#[0-9A-Fa-f]{6}$')
      AND ("pageBoxColor"        IS NULL OR "pageBoxColor"        ~ '^#[0-9A-Fa-f]{6}$')
      AND ("pageTextColor"       IS NULL OR "pageTextColor"       ~ '^#[0-9A-Fa-f]{6}$')
    )
  );

ALTER TABLE "daali_event_drafts"
  ADD COLUMN "pageBackgroundColor" TEXT,
  ADD COLUMN "pageBoxColor"        TEXT,
  ADD COLUMN "pageTextColor"       TEXT;

ALTER TABLE "daali_event_drafts"
  ADD CONSTRAINT "daali_event_drafts_page_own_colors" CHECK (
    ("pageBackgroundColor" IS NULL AND "pageBoxColor" IS NULL AND "pageTextColor" IS NULL)
    OR (
      "pageTheme" IS NOT NULL AND "pageTheme" = 'CUSTOM'
      AND ("pageBackgroundColor" IS NULL OR "pageBackgroundColor" ~ '^#[0-9A-Fa-f]{6}$')
      AND ("pageBoxColor"        IS NULL OR "pageBoxColor"        ~ '^#[0-9A-Fa-f]{6}$')
      AND ("pageTextColor"       IS NULL OR "pageTextColor"       ~ '^#[0-9A-Fa-f]{6}$')
    )
  );

-- ===========================================================================
-- 3. DATA STEP B: today's flyer-made look is recorded (scope 5.4).
--
-- Today a page with no recorded choice follows its flyer: Dark when the flyer
-- shown is dark (src/lib/events/guestPage.ts effectiveLook). Once the flyer no
-- longer sets the look, those pages would turn Light. This records "Dark" for
-- exactly the drafts that show dark today only because of their flyer, so no
-- page changes look. The flyer that counts is the one the page shows:
--   - a published event's draft: the EVENT's flyer, with a cover shown
--     (src/lib/events/publicEvent.ts);
--   - an unpublished draft: the draft's own flyer, with a cover shown (the
--     editor's preview).
-- A draft that already has a choice keeps it. Light-flyer and no-flyer drafts
-- get nothing: they are Light today and stay Light.
-- ===========================================================================
DO $$
DECLARE
  recorded BIGINT;
BEGIN
  INSERT INTO "daali_page_looks" ("draftId", "look", "updatedAt")
  SELECT d."id", 'DARK'::"DaaliPageLook", now()
  FROM "daali_event_drafts" d
  LEFT JOIN "daali_events" e ON e."id" = d."eventId"
  JOIN "daali_flyer_palettes" p
    ON p."flyerId" = CASE WHEN d."eventId" IS NOT NULL THEN e."coverFlyerId" ELSE d."coverFlyerId" END
  WHERE p."dark"
    AND (CASE WHEN d."eventId" IS NOT NULL THEN e."coverImageUrl" ELSE d."coverImageUrl" END) IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM "daali_page_looks" l WHERE l."draftId" = d."id");
  GET DIAGNOSTICS recorded = ROW_COUNT;
  RAISE NOTICE 'R2 data step B: % look choice(s) recorded as Dark', recorded;
END $$;

-- No new table, function or grant: row-level security coverage is unchanged.
-- The containment check still runs after this migration (catalog-only on a
-- local database).
