-- Daali Events M1a slice D1 - flyer upload and reading.
--
-- AUTHORIZED BY addendum 12.80 and 12.81: six nullable columns, one enum and
-- one quota table, ON THE DEV PROJECT ONLY. Nothing here touches an existing
-- column, and nothing here is speculative.
--
-- WHAT THIS ADDS
--
--   daali_events / daali_event_drafts, three nullable columns each, mirrored
--   as A2 established so conversion stays a copy:
--     coverFlyerId      the id in the one permanent address /f/<flyerId>
--     coverStoragePath  where the bytes are. Never sent to a browser
--     fieldOrigins      per field, FLYER or ORGANIZER (12.72, 12.81)
--
--   daali_flyer_read_quota, with daali_flyer_quota_subject: the reading
--   allowances of 12.7 (3 a day not signed in, 20 an organizer, 30 a network)
--   and the installation's daily spending ceiling, in ONE ledger. Four kinds
--   of subject, one atomic insert-or-increment.
--
-- WHY fieldOrigins IS ITS OWN COLUMN and not a key inside `details`: 12.41
-- ruling 6 made `details` carry sections only and reject unknown keys. Putting
-- provenance there would mean widening that validator - weakening a guard that
-- was added deliberately - to save one column.
--
-- NO RAW IDENTIFIER IS STORED in the quota table. "subjectHash" is an HMAC
-- under ANON_DRAFT_IP_HASH_SECRET, for every subject kind including ORGANIZER.
-- A missing secret fails the request rather than disabling a limit.
--
-- COLUMN NAMING. camelCase, quoted, no @map - the convention every daali_*
-- table uses (12.28 safeguard 1).
--
-- The DDL below is `prisma migrate diff` output against a database replayed
-- from the full migration chain, unedited. The CHECKs and the containment
-- block after it are hand-written, as in 0C and slices A, A1 and A2.
--
-- Undo: undo.sql in this directory. It is NOT run by Prisma.

-- CreateEnum
CREATE TYPE "daali_flyer_quota_subject" AS ENUM ('ANON_SESSION', 'ORGANIZER', 'IP', 'INSTALLATION');

-- AlterTable
ALTER TABLE "daali_event_drafts" ADD COLUMN     "coverFlyerId" TEXT,
ADD COLUMN     "coverStoragePath" TEXT,
ADD COLUMN     "fieldOrigins" JSONB;

-- AlterTable
ALTER TABLE "daali_events" ADD COLUMN     "coverFlyerId" TEXT,
ADD COLUMN     "coverStoragePath" TEXT,
ADD COLUMN     "fieldOrigins" JSONB;

-- CreateTable
CREATE TABLE "daali_flyer_read_quota" (
    "subjectKind" "daali_flyer_quota_subject" NOT NULL,
    "subjectHash" TEXT NOT NULL,
    "windowDay" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "spentMicros" BIGINT NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daali_flyer_read_quota_pkey" PRIMARY KEY ("subjectKind","subjectHash","windowDay")
);

-- CreateIndex
CREATE INDEX "daali_flyer_read_quota_windowDay_idx" ON "daali_flyer_read_quota"("windowDay");

-- CreateIndex
CREATE UNIQUE INDEX "daali_event_drafts_coverFlyerId_key" ON "daali_event_drafts"("coverFlyerId");

-- CreateIndex
CREATE UNIQUE INDEX "daali_events_coverFlyerId_key" ON "daali_events"("coverFlyerId");

-- ---------------------------------------------------------------------------
-- CHECK constraints. Hand-written: `migrate diff` does not emit these, and
-- they are the guarantees the columns exist for.
-- ---------------------------------------------------------------------------

-- A flyer address and its storage path are both set or both null. One without
-- the other is an address that answers nothing, or bytes nothing can reach.
ALTER TABLE "daali_events"
  ADD CONSTRAINT "daali_events_coverFlyer_pair_chk"
  CHECK (("coverFlyerId" IS NULL) = ("coverStoragePath" IS NULL));

ALTER TABLE "daali_event_drafts"
  ADD CONSTRAINT "daali_event_drafts_coverFlyer_pair_chk"
  CHECK (("coverFlyerId" IS NULL) = ("coverStoragePath" IS NULL));

-- fieldOrigins is a JSON OBJECT or null - never an array, a string or a
-- number. Every reader of this column treats it as a map; the database should
-- not be the place where that assumption first fails.
ALTER TABLE "daali_events"
  ADD CONSTRAINT "daali_events_fieldOrigins_object_chk"
  CHECK ("fieldOrigins" IS NULL OR jsonb_typeof("fieldOrigins") = 'object');

ALTER TABLE "daali_event_drafts"
  ADD CONSTRAINT "daali_event_drafts_fieldOrigins_object_chk"
  CHECK ("fieldOrigins" IS NULL OR jsonb_typeof("fieldOrigins") = 'object');

-- Counts and spend never go negative. A rollback bug that decremented past
-- zero would hand out an unlimited allowance, which is the one failure this
-- table must not have.
ALTER TABLE "daali_flyer_read_quota"
  ADD CONSTRAINT "daali_flyer_read_quota_count_nonneg_chk"
  CHECK ("count" >= 0);

ALTER TABLE "daali_flyer_read_quota"
  ADD CONSTRAINT "daali_flyer_read_quota_spend_nonneg_chk"
  CHECK ("spentMicros" >= 0);

-- Only INSTALLATION spends. If any other subject kind ever carries a spend,
-- the ceiling is being counted somewhere it is not read, and the ceiling is
-- the control that bounds real money.
ALTER TABLE "daali_flyer_read_quota"
  ADD CONSTRAINT "daali_flyer_read_quota_spend_installation_only_chk"
  CHECK ("subjectKind" = 'INSTALLATION' OR "spentMicros" = 0);

-- ---------------------------------------------------------------------------
-- CONTAINMENT. RLS on, zero client privileges, service_role only.
-- ---------------------------------------------------------------------------

ALTER TABLE public."daali_flyer_read_quota" ENABLE ROW LEVEL SECURITY;

-- Zero client policies, deliberately. The ledger is read and written
-- server-side; nothing authenticates as anon or authenticated to touch it, so
-- a policy would describe access that should not exist.

REVOKE ALL ON TABLE public."daali_flyer_read_quota" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public."daali_flyer_read_quota" TO service_role;

-- FAIL CLOSED. Identical in form to 0C and slices A, A1 and A2, covering every
-- daali_* table that exists when this runs, so this migration re-proves the
-- earlier phases as well as its own table. Any finding rolls the whole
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
    RAISE EXCEPTION 'daali M1a slice D1 containment aborted: RLS disabled on %', unprotected;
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
    RAISE EXCEPTION 'daali M1a slice D1 containment aborted: client privileges on %', exposed;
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
    RAISE EXCEPTION 'daali M1a slice D1 containment aborted: PUBLIC grant on %', to_public;
  END IF;
END $$;
