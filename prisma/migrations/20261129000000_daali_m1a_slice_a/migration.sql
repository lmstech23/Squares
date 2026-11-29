-- Daali M1a, slice A - the schema M1a displays.
--
-- Authorized by Daaliyah on Nov 29, 2026 (design addendum 12.11), revised the
-- same day after review (12.17) and again for the page style defaults (12.18).
-- SLICE A ONLY. Additive: it creates daali_* objects and adds columns to
-- daali_events, and touches no legacy table.
--
-- What this is for, and the ruling behind each piece:
--   * timezoneSource        12.5 C-2. The host's manual choice is preserved;
--                           an AUTO zone is re-derived when the city changes.
--   * cover columns         2.1 (a cover is optional) and M3/F7 (never
--                           cropped: every box is sized from the upload's
--                           intrinsic width and height).
--   * coverSource           3.1 and 12.17, for "View original flyer" and
--                           "Scan different flyer". COVER KIND ONLY - 3.1
--                           removed the "From your flyer" tags, and per-field
--                           provenance is not stored.
--   * additionalInfo        D-8 and 3.4. Additional Info is the ONLY "Add to
--                           your page" block in M1a.
--   * page style            12.17 and 12.18. "Title font" and "Page colors"
--                           as the editor offers them: three fonts, three
--                           preset colour sets, and "Choose your own", which
--                           contributes exactly one colour. EVERY event
--                           defaults to CLEAN and DAALI_BLUE, with or
--                           without a flyer; M1a derives neither from an
--                           uploaded flyer. Nothing else is customizable.
--   * daali_event_sections  3.3. Information only in M1a (D-1, 12.5): the
--                           guest row reads the size, the price, and "Online
--                           reservations unavailable.". There is deliberately
--                           no reservation, hold, order or payment table, and
--                           no VIP package table (12.4).
--
-- The DDL below is `prisma migrate diff` output against a database replayed
-- from the full migration chain, unedited. The CHECKs and the containment
-- block after it are hand-written, as in 0C.
--
-- Undo: prisma/migrations/20261129000000_daali_m1a_slice_a/undo.sql, which is
-- NOT run by Prisma and documents the data it destroys.

-- CreateEnum
CREATE TYPE "daali_timezone_source" AS ENUM ('AUTO', 'MANUAL');

-- CreateEnum
CREATE TYPE "daali_event_cover_source" AS ENUM ('FLYER', 'PHOTO');

-- CreateEnum
CREATE TYPE "daali_event_title_font" AS ENUM ('SERIF', 'CLEAN', 'CONDENSED');

-- CreateEnum
CREATE TYPE "daali_event_page_theme" AS ENUM ('NAVY_GOLD', 'DAALI_BLUE', 'BLACK_WHITE', 'CUSTOM');

-- AlterTable
ALTER TABLE "daali_events" ADD COLUMN     "additionalInfo" TEXT,
ADD COLUMN     "coverImageHeight" INTEGER,
ADD COLUMN     "coverImageUrl" TEXT,
ADD COLUMN     "coverImageWidth" INTEGER,
ADD COLUMN     "coverSource" "daali_event_cover_source",
ADD COLUMN     "pageCustomColor" TEXT,
ADD COLUMN     "pageTheme" "daali_event_page_theme" NOT NULL DEFAULT 'DAALI_BLUE',
ADD COLUMN     "timezoneSource" "daali_timezone_source" NOT NULL DEFAULT 'AUTO',
ADD COLUMN     "titleFont" "daali_event_title_font" NOT NULL DEFAULT 'CLEAN';

-- CreateTable
CREATE TABLE "daali_event_sections" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT,
    "guestCount" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daali_event_sections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "daali_event_sections_eventId_sortOrder_idx" ON "daali_event_sections"("eventId", "sortOrder");

-- AddForeignKey
ALTER TABLE "daali_event_sections" ADD CONSTRAINT "daali_event_sections_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "daali_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Hand-written. Prisma cannot express CHECKs, and these are the invariants the
-- approved design depends on.
--
-- NULL SEMANTICS, DELIBERATELY EXPLICIT. A CHECK rejects a row only when its
-- expression is FALSE; an expression that evaluates to NULL passes. So every
-- comparison below is guarded by an IS NOT NULL test on the same column.
-- Without that guard, `"coverImageHeight" > 0` on a NULL height yields NULL,
-- the whole conjunction yields NULL, and a half-described cover is ACCEPTED.
-- That is not hypothetical: it was the defect in the first draft of this
-- migration, found in review on 2026-11-29 (addendum 12.17).
-- ---------------------------------------------------------------------------

-- F7/M3: a cover is never cropped, so every box is sized from the upload's
-- INTRINSIC size. A cover therefore always carries its url, BOTH dimensions
-- and its kind, or it does not exist at all. All sixteen null/not-null
-- combinations are tested. Existing rows have no cover and pass.
ALTER TABLE "daali_events"
    ADD CONSTRAINT "daali_events_cover_complete" CHECK (
        ("coverImageUrl"    IS NULL
         AND "coverImageWidth"  IS NULL
         AND "coverImageHeight" IS NULL
         AND "coverSource"      IS NULL)
        OR
        ("coverImageUrl"    IS NOT NULL
         AND "coverImageWidth"  IS NOT NULL AND "coverImageWidth"  > 0
         AND "coverImageHeight" IS NOT NULL AND "coverImageHeight" > 0
         AND "coverSource"      IS NOT NULL)
    );

-- Page style (12.17). "Choose your own" contributes exactly one colour, and
-- only when that option is selected. `pageTheme` is NOT NULL, so neither arm
-- can evaluate to NULL; `pageCustomColor` is guarded explicitly on both sides.
ALTER TABLE "daali_events"
    ADD CONSTRAINT "daali_events_page_custom_color" CHECK (
        ("pageTheme" = 'CUSTOM'
         AND "pageCustomColor" IS NOT NULL
         AND "pageCustomColor" ~ '^#[0-9A-Fa-f]{6}$')
        OR
        ("pageTheme" <> 'CUSTOM' AND "pageCustomColor" IS NULL)
    );

-- Addendum 3.3: "Number of guests" is required and a section seats at least
-- one person. A guest reserves the size as a whole. The column is NOT NULL,
-- so this cannot evaluate to NULL.
ALTER TABLE "daali_event_sections"
    ADD CONSTRAINT "daali_event_sections_guestCount_positive" CHECK ("guestCount" >= 1);

-- Addendum 3.3: "How many?" is a count of sections of this size. NOT NULL.
ALTER TABLE "daali_event_sections"
    ADD CONSTRAINT "daali_event_sections_quantity_positive" CHECK ("quantity" >= 1);

-- Price is required (3.3) and displayed, never charged in M1a. Zero is a
-- price; negative is not. NOT NULL.
ALTER TABLE "daali_event_sections"
    ADD CONSTRAINT "daali_event_sections_priceCents_nonnegative" CHECK ("priceCents" >= 0);

-- ---------------------------------------------------------------------------
-- Containment. LAST, and in this same transaction (Port Plan R1).
--
-- TABLE-SCOPED, NOT SCHEMA-WIDE. The statements below name the one daali_*
-- table this migration creates. There is no ON ALL TABLES / ON ALL SEQUENCES
-- statement, so this migration touches no legacy table, including its grants.
-- daali_events already carries RLS and its grants from 0A; adding columns does
-- not change either, and the self-check below re-proves it.
-- ---------------------------------------------------------------------------

ALTER TABLE public."daali_event_sections" ENABLE ROW LEVEL SECURITY;

-- Zero client policies, deliberately. Nothing authenticates as anon or
-- authenticated against this table; every read is server-side through Prisma.
REVOKE ALL ON TABLE public."daali_event_sections" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public."daali_event_sections" TO service_role;

-- FAIL CLOSED. Identical in form to 0C's check, covering every daali_* table
-- that exists when this runs, so this migration re-proves the earlier phases
-- as well as its own table. Any finding rolls the whole migration back:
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
    RAISE EXCEPTION 'daali M1a slice A containment aborted: RLS disabled on %', unprotected;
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
    RAISE EXCEPTION 'daali M1a slice A containment aborted: client privileges on %', exposed;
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
    RAISE EXCEPTION 'daali M1a slice A containment aborted: PUBLIC grant on %', to_public;
  END IF;
END $$;
