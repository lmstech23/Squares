-- UNDO for 20261129000000_daali_m1a_slice_a.
--
-- NOT RUN BY PRISMA. Prisma reads only migration.sql in this directory; this
-- file sits beside it for an operator to apply by hand, deliberately.
--
-- ===========================================================================
-- DATA LOSS. Read this before running it.
-- ===========================================================================
--
-- This script is DESTRUCTIVE and FORWARD-ONLY in the sense that nothing it
-- removes can be recovered from the database afterwards. Specifically:
--
--   1. EVERY SECTION IS DELETED. `DROP TABLE daali_event_sections` destroys
--      every section every host has configured - the name, the guest count,
--      the price and the quantity. There is no archive table and no soft
--      delete. If any host has configured sections, back the table up first:
--
--        \copy (SELECT * FROM daali_event_sections) TO 'sections.csv' CSV HEADER
--
--   2. EVERY COVER REFERENCE IS DELETED. Dropping coverImageUrl,
--      coverImageWidth, coverImageHeight and coverSource discards the link to
--      each uploaded flyer or photo and its intrinsic size. THE IMAGE FILES
--      THEMSELVES ARE NOT TOUCHED - they live outside the database - but
--      after this runs nothing records which event an image belonged to, so
--      they are orphaned and the association cannot be rebuilt.
--
--   3. EVERY "ADDITIONAL INFO" BLOCK IS DELETED. additionalInfo is free text
--      a host typed. It exists nowhere else.
--
--   4. EVERY PAGE STYLE CHOICE IS DELETED. titleFont, pageTheme and
--      pageCustomColor go with the columns. A host who picked "Choose your
--      own" loses that colour; re-running the forward migration restores the
--      DEFAULTS (CLEAN, DAALI_BLUE - addendum 12.18), not their choice. Every
--      restyled page silently reverts to the Daali look.
--
--   5. EVERY TIME ZONE PROVENANCE FLAG IS DELETED. `timezone` itself SURVIVES
--      - it is an older column and is not touched. What is lost is
--      timezoneSource, so a zone a host set BY HAND becomes
--      indistinguishable from one Daali derived. After re-running the forward
--      migration every row reads AUTO, and the next city change would
--      silently overwrite a manual choice. This is the subtlest loss here and
--      the one most likely to be missed.
--
-- NOT LOST: daali_events rows themselves, and every other table. This script
-- drops columns and one table; it deletes no event, person or registration.
--
-- If this has already been applied to a database that Prisma tracks, also
-- remove its bookkeeping row so the chain can be replayed:
--
--   DELETE FROM _prisma_migrations WHERE migration_name = '20261129000000_daali_m1a_slice_a';
--
-- ===========================================================================

BEGIN;

-- Drop in the reverse order of creation.

-- 1. The sections table. CASCADE is NOT used: if something later references
--    this table, this should fail loudly rather than widen the blast radius.
DROP TABLE IF EXISTS "daali_event_sections";

-- 2. CHECKs on daali_events, before the columns they guard.
ALTER TABLE "daali_events" DROP CONSTRAINT IF EXISTS "daali_events_cover_complete";
ALTER TABLE "daali_events" DROP CONSTRAINT IF EXISTS "daali_events_page_custom_color";

-- 3. The columns this migration added to daali_events.
ALTER TABLE "daali_events"
    DROP COLUMN IF EXISTS "coverImageUrl",
    DROP COLUMN IF EXISTS "coverImageWidth",
    DROP COLUMN IF EXISTS "coverImageHeight",
    DROP COLUMN IF EXISTS "coverSource",
    DROP COLUMN IF EXISTS "additionalInfo",
    DROP COLUMN IF EXISTS "titleFont",
    DROP COLUMN IF EXISTS "pageTheme",
    DROP COLUMN IF EXISTS "pageCustomColor",
    DROP COLUMN IF EXISTS "timezoneSource";

-- 4. The enum types, last: a type cannot be dropped while a column uses it.
DROP TYPE IF EXISTS "daali_event_cover_source";
DROP TYPE IF EXISTS "daali_event_page_theme";
DROP TYPE IF EXISTS "daali_event_title_font";
DROP TYPE IF EXISTS "daali_timezone_source";

-- The containment this migration asserted is not "undone": RLS and the grants
-- on every OTHER daali_* table are 0A-0D's and stay exactly as they were.
-- Only daali_event_sections carried this migration's own grants, and it is
-- gone with the table.

COMMIT;
