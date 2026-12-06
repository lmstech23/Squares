-- Undo for 20261205120000_daali_m1a_slice_d1_flyers.
--
-- NOT RUN BY PRISMA. It is here so the forward migration's blast radius is
-- written down, and so a dev project can be put back by hand.
--
-- DROPPING fieldOrigins LOSES PROVENANCE IRRECOVERABLY. Every field reverts to
-- having no recorded origin, so the next "Scan different flyer" would treat an
-- organizer's own typing as replaceable. On dev that is a nuisance; it is
-- recorded here because it would not be obvious from the DDL.

ALTER TABLE "daali_events"       DROP CONSTRAINT IF EXISTS "daali_events_coverFlyer_pair_chk";
ALTER TABLE "daali_events"       DROP CONSTRAINT IF EXISTS "daali_events_fieldOrigins_object_chk";
ALTER TABLE "daali_event_drafts" DROP CONSTRAINT IF EXISTS "daali_event_drafts_coverFlyer_pair_chk";
ALTER TABLE "daali_event_drafts" DROP CONSTRAINT IF EXISTS "daali_event_drafts_fieldOrigins_object_chk";

DROP INDEX IF EXISTS "daali_events_coverFlyerId_key";
DROP INDEX IF EXISTS "daali_event_drafts_coverFlyerId_key";

ALTER TABLE "daali_events"       DROP COLUMN IF EXISTS "coverFlyerId";
ALTER TABLE "daali_events"       DROP COLUMN IF EXISTS "coverStoragePath";
ALTER TABLE "daali_events"       DROP COLUMN IF EXISTS "fieldOrigins";
ALTER TABLE "daali_event_drafts" DROP COLUMN IF EXISTS "coverFlyerId";
ALTER TABLE "daali_event_drafts" DROP COLUMN IF EXISTS "coverStoragePath";
ALTER TABLE "daali_event_drafts" DROP COLUMN IF EXISTS "fieldOrigins";

DROP TABLE IF EXISTS "daali_flyer_read_quota";
DROP TYPE  IF EXISTS "daali_flyer_quota_subject";
