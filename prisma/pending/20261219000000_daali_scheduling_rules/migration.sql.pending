-- Daali scheduling: rules as rows, the unchanging slot, schedule exceptions.
-- SCHEDULING-SCOPE.md (approved, §12.206; SHA256 a19aaf66...f6a9) §1.3, §1.4, §2.
-- Item numbers in the comments (S1-S22, E1-E4, A1-A24) are the scope's.
--
-- PENDING. This file sits outside prisma/migrations, so Prisma never reads it,
-- and it is not runnable here (.sql.pending). It was rehearsed on the
-- disposable test database at G4. It moves into prisma/migrations, beside the
-- schema.prisma and code that match it, only when she approves that step
-- (G4a; see README.md in this folder).
--
-- The applied R1 migration (20261215000000_daali_r1_event_series) is not
-- edited. Everything below is a forward change on 0 rows.

-- ===========================================================================
-- A24. The safeguard check (scope §1.4, check 2). First, before any change.
-- SHARE ROW EXCLUSIVE stops new rows arriving between the count and the
-- changes, while reads continue. Any unexpected record ends the migration
-- here with nothing changed.
-- ===========================================================================
LOCK TABLE "daali_event_series", "daali_events", "daali_event_drafts" IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
  series_rows   BIGINT;
  series_dates  BIGINT;
  repeat_drafts BIGINT;
BEGIN
  SELECT count(*) INTO series_rows  FROM "daali_event_series";
  SELECT count(*) INTO series_dates FROM "daali_events" WHERE "seriesId" IS NOT NULL OR "occurrenceDate" IS NOT NULL;
  SELECT count(*) INTO repeat_drafts FROM "daali_event_drafts" WHERE "details" IS NOT NULL AND jsonb_typeof("details") = 'object' AND "details" ? 'repeat';
  IF series_rows > 0 OR series_dates > 0 OR repeat_drafts > 0 THEN
    RAISE EXCEPTION 'daali scheduling migration refused: unexpected existing records (series rows %, series dates %, drafts holding a repeat %). Nothing was changed. A preservation strategy needs her approval first (SCHEDULING-SCOPE.md 1.4).',
      series_rows, series_dates, repeat_drafts;
  END IF;
END $$;

-- ===========================================================================
-- S1. The frequency enum gains ONE_DATE (irreversible once committed).
-- A value added in a transaction cannot be USED until it commits, so every
-- CHECK and trigger below compares the kind as text ("kind"::text).
-- ===========================================================================
ALTER TYPE "daali_series_frequency" ADD VALUE 'ONE_DATE';

-- ===========================================================================
-- Series table. S4-S9 leave it (re-created on the rule row and the exceptions
-- table); their CHECKs S13-S18 go with them. S11, S12 relax the ending.
-- ===========================================================================
ALTER TABLE "daali_event_series" DROP CONSTRAINT "daali_event_series_month_week_matches";   -- S13
ALTER TABLE "daali_event_series" DROP CONSTRAINT "daali_event_series_start_time_format";    -- S14
ALTER TABLE "daali_event_series" DROP CONSTRAINT "daali_event_series_end_time_format";      -- S15
ALTER TABLE "daali_event_series" DROP CONSTRAINT "daali_event_series_end_not_start";        -- S16
ALTER TABLE "daali_event_series" DROP CONSTRAINT "daali_event_series_skipped_dates_valid";  -- S17
ALTER TABLE "daali_event_series" DROP CONSTRAINT "daali_event_series_time_choices_object";  -- S18
ALTER TABLE "daali_event_series" DROP CONSTRAINT "daali_event_series_ending_valid";         -- S12 (re-created below)

ALTER TABLE "daali_event_series"
  DROP COLUMN "frequency",      -- S4
  DROP COLUMN "monthWeek",      -- S5
  DROP COLUMN "startTime",      -- S6
  DROP COLUMN "endTime",        -- S7
  DROP COLUMN "skippedDates",   -- S8
  DROP COLUMN "timeChoices";    -- S9

-- S11. RELAXATION: an empty ending means "hand-picked dates only". The
-- database cannot see the rules from here; "empty only when every rule is a
-- one-date rule" is held by the command, with a test.
ALTER TABLE "daali_event_series" ALTER COLUMN "ending" DROP NOT NULL;

-- S12. RELAXATION: "after N" from 2..12 to 2..400 (the technical backstop,
-- scope §4.4: above the 366 dates one session a day gives in a 12-month
-- horizon); "on a date" unchanged; or no ending at all.
-- Each branch tests "ending" IS NOT NULL first: a CHECK passes when its
-- expression is NULL, and NULL = 'AFTER_COUNT' is NULL, so without it a row
-- with no ending but a count would pass (found by the G4 rehearsal, D1).
ALTER TABLE "daali_event_series"
  ADD CONSTRAINT "daali_event_series_ending_valid"
  CHECK (
    ("ending" IS NULL AND "endingCount" IS NULL AND "endingDate" IS NULL)
    OR
    ("ending" IS NOT NULL AND "ending" = 'AFTER_COUNT' AND "endingCount" IS NOT NULL AND "endingCount" BETWEEN 2 AND 400 AND "endingDate" IS NULL)
    OR
    ("ending" IS NOT NULL AND "ending" = 'ON_DATE' AND "endingDate" IS NOT NULL AND "endingDate" >= "firstDate" AND "endingCount" IS NULL)
  );

-- S2, S3, S10, S19-S21 and the series' own RLS, grants and containment (S22)
-- are kept unchanged.

-- ===========================================================================
-- A1. The rules table: one row per rule, one start time per row. Holds only
-- the recurrence rule (no skipped dates, no clock-change answers: A4 is
-- withdrawn; those live in the exceptions table, A15).
-- ===========================================================================
CREATE OR REPLACE FUNCTION "daali_smallint_array_distinct"(arr SMALLINT[])
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT cardinality(arr) = (SELECT count(DISTINCT x) FROM unnest(arr) AS x)
$$;

CREATE TABLE "daali_event_series_rules" (
    "id"         TEXT NOT NULL,
    "seriesId"   TEXT NOT NULL,
    "kind"       "daali_series_frequency" NOT NULL,
    "weekdays"   SMALLINT[],
    "monthWeek"  "daali_series_month_week",
    "anchorDate" DATE NOT NULL,
    "startTime"  TEXT NOT NULL,
    "endTime"    TEXT,
    "endsBefore" DATE,
    "sortOrder"  INTEGER NOT NULL DEFAULT 0,
    "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "daali_event_series_rules_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "daali_event_series_rules_seriesId_idx" ON "daali_event_series_rules"("seriesId");
ALTER TABLE "daali_event_series_rules"
  ADD CONSTRAINT "daali_event_series_rules_seriesId_fkey"
  FOREIGN KEY ("seriesId") REFERENCES "daali_event_series"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- A2. ADDITION: kind and its fields agree. Re-creates S13 (month week only
-- for monthly by weekday) and adds weekdays and the one-date kind.
ALTER TABLE "daali_event_series_rules"
  ADD CONSTRAINT "daali_event_series_rules_kind_fields"
  CHECK (
    (("kind"::text IN ('WEEKLY', 'EVERY_TWO_WEEKS')) = ("weekdays" IS NOT NULL))
    AND ("weekdays" IS NULL OR (
          cardinality("weekdays") BETWEEN 1 AND 7
          AND array_position("weekdays", NULL) IS NULL
          AND 0 <= ALL ("weekdays") AND 6 >= ALL ("weekdays")
          AND "daali_smallint_array_distinct"("weekdays")))
    AND (("kind"::text = 'MONTHLY_BY_WEEKDAY') = ("monthWeek" IS NOT NULL))
  );

-- A3. RE-CREATION of S14-S16 on the rule row.
ALTER TABLE "daali_event_series_rules"
  ADD CONSTRAINT "daali_event_series_rules_start_time_format"
  CHECK ("startTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
ALTER TABLE "daali_event_series_rules"
  ADD CONSTRAINT "daali_event_series_rules_end_time_format"
  CHECK ("endTime" IS NULL OR "endTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
ALTER TABLE "daali_event_series_rules"
  ADD CONSTRAINT "daali_event_series_rules_end_not_start"
  CHECK ("endTime" IS NULL OR "endTime" <> "startTime");

-- A5. ADDITION: a rule ends after its first day.
ALTER TABLE "daali_event_series_rules"
  ADD CONSTRAINT "daali_event_series_rules_ends_after_anchor"
  CHECK ("endsBefore" IS NULL OR "endsBefore" > "anchorDate");

-- A6, A19. ADDITION: the targets of the composite foreign keys A9 and A20.
CREATE UNIQUE INDEX "daali_event_series_rules_id_seriesId_startTime_key"
  ON "daali_event_series_rules"("id", "seriesId", "startTime");
CREATE UNIQUE INDEX "daali_event_series_rules_id_seriesId_key"
  ON "daali_event_series_rules"("id", "seriesId");

-- ===========================================================================
-- Events table. E1 rename; E4 removal; E3 widened; A7-A12 additions.
-- ===========================================================================
-- E4. REMOVAL: the database no longer refuses two dates on one day of a
-- series. Replaced by U1 and U2 below; "one session a day" stays in the first
-- release, held by the commands (ruling 5).
DROP INDEX "daali_events_seriesId_occurrenceDate_key";

-- E3. dropped here, re-created wider below.
ALTER TABLE "daali_events" DROP CONSTRAINT "daali_events_series_pair";

-- E1. RENAME (ruling 17), while empty.
ALTER TABLE "daali_events" RENAME COLUMN "occurrenceDate" TO "slotDate";

-- A7, A8. ADDITION.
ALTER TABLE "daali_events"
  ADD COLUMN "seriesRuleId"  TEXT,
  ADD COLUMN "slotStartTime" TEXT;

-- E3. RE-CREATION (wider): all four slot fields set, or all four empty.
ALTER TABLE "daali_events"
  ADD CONSTRAINT "daali_events_series_pair"
  CHECK (
    ("seriesId" IS NULL AND "seriesRuleId" IS NULL AND "slotDate" IS NULL AND "slotStartTime" IS NULL)
    OR
    ("seriesId" IS NOT NULL AND "seriesRuleId" IS NOT NULL AND "slotDate" IS NOT NULL AND "slotStartTime" IS NOT NULL)
  );

-- A9. ADDITION: one reference proves three things: the date's rule belongs to
-- its series; its slot start time is its rule's start time; a rule that dates
-- refer to cannot be deleted.
ALTER TABLE "daali_events"
  ADD CONSTRAINT "daali_events_series_rule_slot_fkey"
  FOREIGN KEY ("seriesRuleId", "seriesId", "slotStartTime")
  REFERENCES "daali_event_series_rules"("id", "seriesId", "startTime")
  ON DELETE RESTRICT ON UPDATE RESTRICT;

-- A10. ADDITION, U1: one slot per rule per day (the key "Add more dates" and a
-- future generator skip on).
CREATE UNIQUE INDEX "daali_events_seriesRuleId_slotDate_key"
  ON "daali_events"("seriesRuleId", "slotDate");

-- A11. ADDITION, U2: the same session cannot exist twice in a series,
-- whichever rules made it.
CREATE UNIQUE INDEX "daali_events_seriesId_slotDate_slotStartTime_key"
  ON "daali_events"("seriesId", "slotDate", "slotStartTime");

-- A12. ADDITION: lists sorted by when dates really happen.
CREATE INDEX "daali_events_seriesId_startsAt_idx" ON "daali_events"("seriesId", "startsAt");

-- E2 (seriesId and its foreign key to the series) is kept unchanged.

-- ===========================================================================
-- A15-A21. The schedule exceptions table (scope §2.7, approved §12.206).
-- Every skipped slot and every clock-change answer, before or after
-- publishing, keyed to its slot (rule, day). Never edited except to withdraw,
-- once; never deleted.
-- ===========================================================================
-- A16. ADDITION (enum values cannot be removed later).
CREATE TYPE "daali_series_exception_kind" AS ENUM ('SKIP', 'CLOCK_CHOICE');
CREATE TYPE "daali_series_clock_pick" AS ENUM ('EARLIER', 'LATER');

-- A15. ADDITION.
CREATE TABLE "daali_event_series_slot_exceptions" (
    "id"                TEXT NOT NULL,
    "seriesId"          TEXT NOT NULL,
    "seriesRuleId"      TEXT NOT NULL,
    "slotDate"          DATE NOT NULL,
    "kind"              "daali_series_exception_kind" NOT NULL,
    "startTime"         TEXT,
    "startPick"         "daali_series_clock_pick",
    "endTime"           TEXT,
    "endPick"           "daali_series_clock_pick",
    "origin"            TEXT NOT NULL,
    "actorKind"         "daali_actor_kind" NOT NULL,
    "actorUserId"       TEXT,
    "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawnAt"       TIMESTAMP(3),
    "withdrawnByKind"   "daali_actor_kind",
    "withdrawnByUserId" TEXT,
    CONSTRAINT "daali_event_series_slot_exceptions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "daali_event_series_slot_exceptions_seriesId_slotDate_idx"
  ON "daali_event_series_slot_exceptions"("seriesId", "slotDate");

-- A17. RE-CREATION of S18, typed and stricter; plus origin.
ALTER TABLE "daali_event_series_slot_exceptions"
  ADD CONSTRAINT "daali_event_series_slot_exceptions_kind_fields"
  CHECK (
    ("kind" = 'SKIP' AND "startTime" IS NULL AND "startPick" IS NULL AND "endTime" IS NULL AND "endPick" IS NULL)
    OR
    ("kind" = 'CLOCK_CHOICE'
      AND ("startTime" IS NOT NULL OR "startPick" IS NOT NULL OR "endTime" IS NOT NULL OR "endPick" IS NOT NULL)
      AND NOT ("startTime" IS NOT NULL AND "startPick" IS NOT NULL)
      AND NOT ("endTime" IS NOT NULL AND "endPick" IS NOT NULL))
  );
ALTER TABLE "daali_event_series_slot_exceptions"
  ADD CONSTRAINT "daali_event_series_slot_exceptions_time_format"
  CHECK (("startTime" IS NULL OR "startTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
     AND ("endTime" IS NULL OR "endTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'));
ALTER TABLE "daali_event_series_slot_exceptions"
  ADD CONSTRAINT "daali_event_series_slot_exceptions_origin_valid"
  CHECK ("origin" IN ('AT_PUBLISH', 'AFTER_PUBLISH'));

-- A18. ADDITION: who acted is present (as S20); the three withdrawn columns
-- are all set or all empty; a withdrawal is not before the row.
ALTER TABLE "daali_event_series_slot_exceptions"
  ADD CONSTRAINT "daali_event_series_slot_exceptions_actor_present"
  CHECK ("actorUserId" IS NOT NULL);
ALTER TABLE "daali_event_series_slot_exceptions"
  ADD CONSTRAINT "daali_event_series_slot_exceptions_withdrawn_together"
  CHECK (("withdrawnAt" IS NULL) = ("withdrawnByKind" IS NULL)
     AND ("withdrawnAt" IS NULL) = ("withdrawnByUserId" IS NULL)
     AND ("withdrawnAt" IS NULL OR "withdrawnAt" >= "createdAt"));

-- A20. ADDITION: an exception's rule belongs to its series; a rule or series
-- with exceptions cannot be deleted.
ALTER TABLE "daali_event_series_slot_exceptions"
  ADD CONSTRAINT "daali_event_series_slot_exceptions_seriesId_fkey"
  FOREIGN KEY ("seriesId") REFERENCES "daali_event_series"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "daali_event_series_slot_exceptions"
  ADD CONSTRAINT "daali_event_series_slot_exceptions_rule_fkey"
  FOREIGN KEY ("seriesRuleId", "seriesId") REFERENCES "daali_event_series_rules"("id", "seriesId")
  ON DELETE RESTRICT ON UPDATE RESTRICT;

-- A21. ADDITION: at most one live skip and one live clock-change answer per
-- slot. Withdrawn rows are history and do not count (AC1).
CREATE UNIQUE INDEX "daali_event_series_slot_exceptions_live_key"
  ON "daali_event_series_slot_exceptions"("seriesRuleId", "slotDate", "kind")
  WHERE "withdrawnAt" IS NULL;

-- ===========================================================================
-- A13 + A23. The slot guard, on daali_events (scope §2.3, widened §2.7.4).
-- Guards exactly four columns: seriesId, seriesRuleId, slotDate, slotStartTime.
-- Compares values, not which columns a statement names. Updates that do not
-- set a slot (rescheduling, cancelling, every other edit) take no rule lock.
-- ===========================================================================
CREATE OR REPLACE FUNCTION "daali_events_slot_guard"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD."seriesId" IS NOT NULL OR OLD."seriesRuleId" IS NOT NULL OR OLD."slotDate" IS NOT NULL OR OLD."slotStartTime" IS NOT NULL THEN
      IF NEW."seriesId" IS DISTINCT FROM OLD."seriesId"
         OR NEW."seriesRuleId" IS DISTINCT FROM OLD."seriesRuleId"
         OR NEW."slotDate" IS DISTINCT FROM OLD."slotDate"
         OR NEW."slotStartTime" IS DISTINCT FROM OLD."slotStartTime" THEN
        RAISE EXCEPTION 'daali_events_slot_guard: a date''s slot never changes (series, rule, slot day, slot start time)'
          USING ERRCODE = 'check_violation';
      END IF;
      RETURN NEW;
    END IF;
  END IF;
  -- INSERT, or the one UPDATE that first sets the slot.
  IF NEW."seriesRuleId" IS NULL THEN
    RETURN NEW;
  END IF;
  PERFORM 1 FROM "daali_event_series_rules" WHERE "id" = NEW."seriesRuleId" FOR UPDATE;
  IF EXISTS (SELECT 1 FROM "daali_event_series_slot_exceptions"
              WHERE "seriesRuleId" = NEW."seriesRuleId" AND "slotDate" = NEW."slotDate"
                AND "kind" = 'SKIP' AND "withdrawnAt" IS NULL) THEN
    RAISE EXCEPTION 'daali_events_slot_guard: this date was skipped by the organizer'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER "daali_events_slot_guard"
  BEFORE INSERT OR UPDATE ON "daali_events"
  FOR EACH ROW EXECUTE FUNCTION "daali_events_slot_guard"();

-- ===========================================================================
-- A14. The rule guard, on daali_event_series_rules (scope §2.4). Every column
-- except endsBefore stays as it was; endsBefore may only be set from empty
-- or moved earlier, never cleared or moved later.
-- ===========================================================================
CREATE OR REPLACE FUNCTION "daali_event_series_rules_guard"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."id" IS DISTINCT FROM OLD."id"
     OR NEW."seriesId" IS DISTINCT FROM OLD."seriesId"
     OR NEW."kind" IS DISTINCT FROM OLD."kind"
     OR NEW."weekdays" IS DISTINCT FROM OLD."weekdays"
     OR NEW."monthWeek" IS DISTINCT FROM OLD."monthWeek"
     OR NEW."anchorDate" IS DISTINCT FROM OLD."anchorDate"
     OR NEW."startTime" IS DISTINCT FROM OLD."startTime"
     OR NEW."endTime" IS DISTINCT FROM OLD."endTime"
     OR NEW."sortOrder" IS DISTINCT FROM OLD."sortOrder"
     OR NEW."createdAt" IS DISTINCT FROM OLD."createdAt" THEN
    RAISE EXCEPTION 'daali_event_series_rules_guard: a published rule is never edited; it may only be ended at a date'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD."endsBefore" IS NOT NULL AND (NEW."endsBefore" IS NULL OR NEW."endsBefore" > OLD."endsBefore") THEN
    RAISE EXCEPTION 'daali_event_series_rules_guard: a rule''s end may only be set or moved earlier, never cleared or moved later'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER "daali_event_series_rules_guard"
  BEFORE UPDATE ON "daali_event_series_rules"
  FOR EACH ROW EXECUTE FUNCTION "daali_event_series_rules_guard"();

-- ===========================================================================
-- A22. The exception guard, on daali_event_series_slot_exceptions
-- (scope §2.7.4). Never deleted; the only update is one withdrawal; no new
-- exception for a slot that has a date; no withdrawing a clock-change answer
-- once its date exists; the rule-row lock first.
-- ===========================================================================
CREATE OR REPLACE FUNCTION "daali_event_series_slot_exceptions_guard"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  r "daali_event_series_rules"%ROWTYPE;
  slot_has_date BOOLEAN;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'daali_event_series_slot_exceptions_guard: schedule exceptions are never deleted; withdraw instead'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO r FROM "daali_event_series_rules"
   WHERE "id" = (CASE WHEN TG_OP = 'UPDATE' THEN OLD."seriesRuleId" ELSE NEW."seriesRuleId" END)
   FOR UPDATE;

  SELECT EXISTS (SELECT 1 FROM "daali_events"
                  WHERE "seriesRuleId" = NEW."seriesRuleId" AND "slotDate" = NEW."slotDate")
    INTO slot_has_date;

  IF TG_OP = 'INSERT' THEN
    IF NEW."withdrawnAt" IS NOT NULL THEN
      RAISE EXCEPTION 'daali_event_series_slot_exceptions_guard: a new exception is live; withdrawal is a later update'
        USING ERRCODE = 'check_violation';
    END IF;
    IF slot_has_date THEN
      RAISE EXCEPTION 'daali_event_series_slot_exceptions_guard: this date already exists; cancel it instead'
        USING ERRCODE = 'check_violation';
    END IF;
    IF r."id" IS NOT NULL THEN
      IF NEW."slotDate" < r."anchorDate" THEN
        RAISE EXCEPTION 'daali_event_series_slot_exceptions_guard: the date is before the rule''s first day'
          USING ERRCODE = 'check_violation';
      END IF;
      IF r."endsBefore" IS NOT NULL AND NEW."slotDate" >= r."endsBefore" THEN
        RAISE EXCEPTION 'daali_event_series_slot_exceptions_guard: the rule has ended before this date'
          USING ERRCODE = 'check_violation';
      END IF;
      IF r."kind"::text = 'ONE_DATE' AND NEW."slotDate" <> r."anchorDate" THEN
        RAISE EXCEPTION 'daali_event_series_slot_exceptions_guard: a one-date rule has only its own day'
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE: the only change allowed is one withdrawal.
  IF OLD."withdrawnAt" IS NOT NULL THEN
    RAISE EXCEPTION 'daali_event_series_slot_exceptions_guard: this exception was already withdrawn'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."withdrawnAt" IS NULL
     OR NEW."id" IS DISTINCT FROM OLD."id"
     OR NEW."seriesId" IS DISTINCT FROM OLD."seriesId"
     OR NEW."seriesRuleId" IS DISTINCT FROM OLD."seriesRuleId"
     OR NEW."slotDate" IS DISTINCT FROM OLD."slotDate"
     OR NEW."kind" IS DISTINCT FROM OLD."kind"
     OR NEW."startTime" IS DISTINCT FROM OLD."startTime"
     OR NEW."startPick" IS DISTINCT FROM OLD."startPick"
     OR NEW."endTime" IS DISTINCT FROM OLD."endTime"
     OR NEW."endPick" IS DISTINCT FROM OLD."endPick"
     OR NEW."origin" IS DISTINCT FROM OLD."origin"
     OR NEW."actorKind" IS DISTINCT FROM OLD."actorKind"
     OR NEW."actorUserId" IS DISTINCT FROM OLD."actorUserId"
     OR NEW."createdAt" IS DISTINCT FROM OLD."createdAt" THEN
    RAISE EXCEPTION 'daali_event_series_slot_exceptions_guard: the only change to an exception is withdrawing it, once'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD."kind" = 'CLOCK_CHOICE' AND slot_has_date THEN
    RAISE EXCEPTION 'daali_event_series_slot_exceptions_guard: this date exists at the answered time; its answer is kept'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER "daali_event_series_slot_exceptions_guard"
  BEFORE INSERT OR UPDATE OR DELETE ON "daali_event_series_slot_exceptions"
  FOR EACH ROW EXECUTE FUNCTION "daali_event_series_slot_exceptions_guard"();

-- ===========================================================================
-- Containment (S22 for the two new tables), as every Daali table.
-- ===========================================================================
ALTER TABLE public."daali_event_series_rules" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."daali_event_series_rules" FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public."daali_event_series_rules" TO service_role;

ALTER TABLE public."daali_event_series_slot_exceptions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."daali_event_series_slot_exceptions" FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public."daali_event_series_slot_exceptions" TO service_role;

-- The four new functions are not callable by clients (verify-containment
-- check 5), as for public.hook_before_user_created.
REVOKE EXECUTE ON FUNCTION public."daali_smallint_array_distinct"(SMALLINT[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public."daali_smallint_array_distinct"(SMALLINT[]) TO service_role;
REVOKE EXECUTE ON FUNCTION public."daali_events_slot_guard"() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public."daali_event_series_rules_guard"() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public."daali_event_series_slot_exceptions_guard"() FROM PUBLIC, anon, authenticated;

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
    RAISE EXCEPTION 'daali scheduling containment aborted: RLS disabled on %', unprotected;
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
    RAISE EXCEPTION 'daali scheduling containment aborted: client privileges on %', exposed;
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
    RAISE EXCEPTION 'daali scheduling containment aborted: PUBLIC grant on %', to_public;
  END IF;
END $$;
