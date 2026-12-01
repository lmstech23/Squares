-- UNDO for 20261130220000_daali_m1a_slice_a2_drafts.
--
-- NOT RUN BY PRISMA. Prisma reads only migration.sql in this directory; this
-- file sits beside it for an operator to apply by hand, deliberately.
--
-- ===========================================================================
-- DATA LOSS. Read this before running it.
-- ===========================================================================
--
-- EVERY UNFINISHED EVENT IS DESTROYED, and most of them cannot be reported to
-- anyone, because the people who own them have not signed in.
--
--   1. EVERY DRAFT IS DELETED. DROP TABLE daali_event_drafts removes every
--      event an organizer has started and not yet converted: the title, the
--      date, the venue, the sections, the page style, Additional Info and the
--      reference to any uploaded flyer. Back the table up first if any draft
--      exists:
--
--        \copy (SELECT * FROM daali_event_drafts) TO 'event-drafts.csv' CSV HEADER
--
--   2. ANONYMOUS WORK IS UNRECOVERABLE AND UNANNOUNCEABLE. An anonymous draft
--      is reachable only by a token held in one browser. There is no email
--      address, no account and no way to tell that organizer their work is
--      gone - they will simply find an empty editor. This is the real cost of
--      this script, and it is outside the database.
--
--   3. SIGNED-IN DRAFTS GO TOO. They never expire by design (12.5 C-7), so the
--      oldest rows here may be months of unfinished work belonging to known
--      organizers. Those people CAN be told, from the backup above.
--
--   4. PROVENANCE IS LOST FOR CONVERTED DRAFTS. A converted draft is the record
--      of which draft produced which event, and the duplicate-prevention row
--      that stops a second event being created from the same draft. Dropping
--      the table discards it. Re-running the forward migration brings back an
--      EMPTY table, so a replayed conversion could create a second event for an
--      event that already exists.
--
--   5. THE PER-IP CREATION LIMIT RESETS. Dropping daali_anon_draft_quota clears
--      today's counts, so every network starts again from zero. Harmless on its
--      own; worth knowing if this is run to recover from abuse.
--
-- NOT LOST: daali_events and every other table. Events that were already
-- converted keep every detail - the event, not the draft, is authoritative
-- after conversion (12.41 ruling 3) - so no published page, no RSVP and no
-- claimed address is affected. That is the one mitigation here, and it is why
-- conversion copies the fields rather than reading through to this table.
--
-- UPLOADED IMAGES ARE NOT TOUCHED by this script, and neither are they deleted
-- by A2 cleanup. Image deletion belongs to the upload slice (12.42 ruling 7).
--
-- MIGRATION HISTORY IS NOT EDITED (12.43, ruling 5).
--
-- This script is for a DISPOSABLE database - the local or CI container, which
-- is rebuilt by replaying the whole chain (`npm run test:db:down && up`). There,
-- nothing needs undoing: the next replay starts from nothing.
--
-- On a database Prisma tracks, migrations in this repository are FORWARD ONLY
-- and rows in `_prisma_migrations` are never edited or deleted by hand
-- (`daali-merchandise-migration-impact.md`). Running this script there would
-- leave the history saying a migration is applied whose objects are gone, and
-- the way back is a NEW, separately approved forward migration - not a history
-- edit, not `prisma migrate resolve`, and not a reconciliation nobody
-- authorized. The earlier draft of this file told an operator to delete the
-- bookkeeping row, which is exactly the instruction that rule exists to
-- prevent.
--
-- ===========================================================================

BEGIN;

-- The indexes, the CHECKs and the foreign key go with the tables; naming them
-- separately would only create a way for this script to half-succeed.
DROP TABLE IF EXISTS "daali_event_drafts";
DROP TABLE IF EXISTS "daali_anon_draft_quota";

-- Last: a type cannot be dropped while a column uses it.
DROP TYPE IF EXISTS "daali_event_draft_source";

-- Containment on every OTHER daali_* table is 0A-0D, slice A and slice A1,
-- and is unchanged by this script. Only the two tables above carried this
-- migration's own grants, and they are gone with the tables.

COMMIT;
