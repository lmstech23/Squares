-- Daali R1, repeating events (§12.153-§12.155, §12.160, §12.183, §12.187,
-- §12.189, §12.192): the series record, and on each event which series and
-- which date it is. PROPOSED - rehearsed on the disposable test database
-- only; NOT applied to the development database. Applying it needs her yes.
--
-- ADDITIVE ONLY. One table and three enum types are created; two nullable
-- columns, one check, one unique index and one foreign key are added to
-- daali_events. No table is dropped, no existing column is changed, no row is
-- rewritten, no legacy table is touched. Every existing event gets both new
-- columns empty, which is exactly "not a date of a series".
--
-- SAFE FOR A RUNNING APP IN ONE ORDER ONLY: apply this, THEN regenerate the
-- Prisma client. A client built before this migration names the columns it
-- knows and ignores the new ones, so today's app keeps working against the
-- migrated database. A client built after it, against an UNMIGRATED database,
-- would fail every event read - so the new client is never generated against
-- the development database before this is applied there.
--
-- 1. daali_event_series - the RULE of a repeating event. Each date is its own
--    ordinary daali_events row (§12.153: one series containing individual
--    occurrences, each with its own RSVPs, capacity, guest list and
--    check-in). Written once, by events.publishSeries, which is NEVER for AI.
--    The CHECKs below hold the rulings the database can hold:
--      - 12 dates at most, counting the original (§12.155, §12.187 answer 3);
--      - an end date not before the first date (§12.153 item 2);
--      - the week of the month exactly for "monthly by weekday";
--      - local clock times as "HH:MM", and a start and end that are not equal
--        (§12.53 ruling 3: equal is refused, not stored as 24 hours);
--      - the original date is never among the unticked dates (R1-SCOPE 2.1);
--      - the actor stamp (§12.188 3.5, approved §12.189): who published it.
--    What it cannot hold - the dates themselves, daylight saving, overlap -
--    is computed and checked by the command, on the server, at publish.
--
-- 2. daali_events."seriesId" and "occurrenceDate" - both set (a date of a
--    series) or both empty (every other event). "occurrenceDate" is the day
--    the date STARTS, in the event's own time zone (§12.154 5: an event past
--    midnight belongs to the day it starts). UNIQUE together, so a series can
--    never hold the same date twice, however often publish is retried.
--    ON DELETE RESTRICT: a series that has dates cannot be deleted, so a
--    published date's link never loses its series (§12.153 item 4).
--
-- NOT HERE (later phases, each with its own migration and her yes): a page
-- address that points at a series (R2), a "stopped" state (R4), which fields
-- a date keeps as its own (R5).
--
-- CANNOT BE UNDONE BY EDITING: enum types created here cannot have values
-- removed later. Everything else could be dropped by a later migration.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

CREATE TYPE "daali_series_frequency" AS ENUM ('DAILY', 'WEEKLY', 'EVERY_TWO_WEEKS', 'MONTHLY_BY_WEEKDAY', 'MONTHLY_BY_DATE');

CREATE TYPE "daali_series_month_week" AS ENUM ('FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'LAST');

CREATE TYPE "daali_series_ending" AS ENUM ('AFTER_COUNT', 'ON_DATE');

-- ---------------------------------------------------------------------------
-- 1. The series
-- ---------------------------------------------------------------------------

CREATE TABLE "daali_event_series" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "frequency" "daali_series_frequency" NOT NULL,
    "monthWeek" "daali_series_month_week",
    "firstDate" DATE NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT,
    "timezone" TEXT NOT NULL,
    "ending" "daali_series_ending" NOT NULL,
    "endingCount" INTEGER,
    "endingDate" DATE,
    "skippedDates" DATE[],
    "timeChoices" JSONB,
    "actorKind" "daali_actor_kind" NOT NULL,
    "actorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daali_event_series_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "daali_event_series_ownerUserId_idx" ON "daali_event_series"("ownerUserId");

-- The week of the month exactly when the series is "monthly by weekday".
ALTER TABLE "daali_event_series"
    ADD CONSTRAINT "daali_event_series_month_week_matches"
    CHECK (("frequency" = 'MONTHLY_BY_WEEKDAY') = ("monthWeek" IS NOT NULL));

-- Ending after 2 to 12 dates (the original counts), or on a day not before
-- the first date - one or the other, never both. The IS NOT NULL tests are
-- not redundant: a CHECK passes when it evaluates to NULL, and
-- `NULL BETWEEN 2 AND 12` is NULL, so without them an AFTER_COUNT series with
-- no count would be accepted (caught by the rehearsal's rule checks).
ALTER TABLE "daali_event_series"
    ADD CONSTRAINT "daali_event_series_ending_valid"
    CHECK (
      ("ending" = 'AFTER_COUNT' AND "endingCount" IS NOT NULL AND "endingCount" BETWEEN 2 AND 12 AND "endingDate" IS NULL)
      OR
      ("ending" = 'ON_DATE' AND "endingDate" IS NOT NULL AND "endingDate" >= "firstDate" AND "endingCount" IS NULL)
    );

-- Local wall-clock times, "HH:MM", 24-hour.
ALTER TABLE "daali_event_series"
    ADD CONSTRAINT "daali_event_series_start_time_format"
    CHECK ("startTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

ALTER TABLE "daali_event_series"
    ADD CONSTRAINT "daali_event_series_end_time_format"
    CHECK ("endTime" IS NULL OR "endTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

-- §12.53 ruling 3: equal start and end is refused, never a 24-hour event. An
-- earlier end time is valid and means the next day.
ALTER TABLE "daali_event_series"
    ADD CONSTRAINT "daali_event_series_end_not_start"
    CHECK ("endTime" IS NULL OR "endTime" <> "startTime");

ALTER TABLE "daali_event_series"
    ADD CONSTRAINT "daali_event_series_timezone_present"
    CHECK (length("timezone") BETWEEN 1 AND 64);

-- The unticked dates: always written (an empty list when none), bounded, no
-- empty entries, and never the original date, which cannot be unticked. The
-- no-NULL-element test is what makes the last one hold: with a NULL in the
-- list, `firstDate = ANY (...)` is NULL rather than false, and a CHECK that
-- evaluates to NULL passes.
ALTER TABLE "daali_event_series"
    ADD CONSTRAINT "daali_event_series_skipped_dates_valid"
    CHECK (
      "skippedDates" IS NOT NULL
      AND cardinality("skippedDates") <= 200
      AND array_position("skippedDates", NULL) IS NULL
      AND NOT ("firstDate" = ANY ("skippedDates"))
    );

-- The host's clock-change answers: an object, and small.
ALTER TABLE "daali_event_series"
    ADD CONSTRAINT "daali_event_series_time_choices_object"
    CHECK ("timeChoices" IS NULL OR (jsonb_typeof("timeChoices") = 'object' AND pg_column_size("timeChoices") <= 16384));

-- The actor stamp. Publishing needs a signed-in organizer, so the acting user
-- is always known.
ALTER TABLE "daali_event_series"
    ADD CONSTRAINT "daali_event_series_actor_user_present"
    CHECK ("actorUserId" IS NOT NULL);

-- ---------------------------------------------------------------------------
-- 2. Each date's series and date, on daali_events
-- ---------------------------------------------------------------------------

ALTER TABLE "daali_events" ADD COLUMN     "occurrenceDate" DATE,
ADD COLUMN     "seriesId" TEXT;

ALTER TABLE "daali_events"
    ADD CONSTRAINT "daali_events_series_pair"
    CHECK (("seriesId" IS NULL) = ("occurrenceDate" IS NULL));

CREATE UNIQUE INDEX "daali_events_seriesId_occurrenceDate_key" ON "daali_events"("seriesId", "occurrenceDate");

ALTER TABLE "daali_events" ADD CONSTRAINT "daali_events_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "daali_event_series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Containment. LAST, and in this same transaction, table-scoped, as every
-- Daali table since slice A. No ON ALL TABLES statement; no legacy table or
-- grant is touched.
-- ---------------------------------------------------------------------------

ALTER TABLE public."daali_event_series" ENABLE ROW LEVEL SECURITY;

-- Zero client policies, deliberately. Every read is server-side through Prisma.
REVOKE ALL ON TABLE public."daali_event_series" FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public."daali_event_series" TO service_role;

-- FAIL CLOSED. Identical in form to every Daali migration since 0C, covering
-- every daali_* table that exists when this runs, so this migration re-proves
-- the earlier phases as well as its own table. Any finding rolls the whole
-- migration back:
--   1. RLS off;
--   2. anon or authenticated holds any table privilege, by any route
--      (direct grant, PUBLIC, or role membership) - has_table_privilege;
--   3. any ACL entry granted to PUBLIC (grantee 0) - aclexplode(relacl).
DO $$
DECLARE
  unprotected TEXT;
  exposed     TEXT;
  to_public   TEXT;
BEGIN
  SELECT string_agg(c.relname, ', ' ORDER BY c.relname) INTO unprotected
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND c.relkind = 'r'
     AND c.relname LIKE 'daali\_%'
     AND c.relrowsecurity IS NOT TRUE;
  IF unprotected IS NOT NULL THEN
    RAISE EXCEPTION 'daali R1 containment aborted: RLS disabled on %', unprotected;
  END IF;

  SELECT string_agg(format('%s/%s/%s', c.relname, r.role, p.priv), ', '
                    ORDER BY c.relname, r.role, p.priv) INTO exposed
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   CROSS JOIN (VALUES ('anon'), ('authenticated')) AS r(role)
   CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
                      ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) AS p(priv)
   WHERE n.nspname = 'public'
     AND c.relkind = 'r'
     AND c.relname LIKE 'daali\_%'
     AND has_table_privilege(r.role, c.oid, p.priv);
  IF exposed IS NOT NULL THEN
    RAISE EXCEPTION 'daali R1 containment aborted: client privileges on %', exposed;
  END IF;

  SELECT string_agg(DISTINCT c.relname, ', ') INTO to_public
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   CROSS JOIN LATERAL aclexplode(c.relacl) AS a
   WHERE n.nspname = 'public'
     AND c.relkind = 'r'
     AND c.relname LIKE 'daali\_%'
     AND a.grantee = 0;
  IF to_public IS NOT NULL THEN
    RAISE EXCEPTION 'daali R1 containment aborted: PUBLIC grant on %', to_public;
  END IF;
END $$;
