-- UNDO for 20261129120000_daali_m1a_slice_a1_vanity_paths.
--
-- NOT RUN BY PRISMA. Prisma reads only migration.sql in this directory; this
-- file sits beside it for an operator to apply by hand, deliberately.
--
-- ===========================================================================
-- DATA LOSS. Read this before running it.
-- ===========================================================================
--
-- EVERY PUBLIC ADDRESS IS DESTROYED, and this loss is worse than it looks.
--
--   1. EVERY CLAIMED ADDRESS IS DELETED. `DROP TABLE daali_vanity_paths`
--      removes every `daali.app/<address>` an organizer has claimed, along
--      with the casing they typed and which event each belonged to. Back the
--      table up first if any address has ever been claimed:
--
--        \copy (SELECT * FROM daali_vanity_paths) TO 'vanity-paths.csv' CSV HEADER
--
--   2. EVERY PRINTED FLYER BREAKS. This is the real cost, and it is OUTSIDE
--      the database. An address on a flyer, a group text or a QR code stops
--      resolving the moment this runs. Re-running the forward migration brings
--      back an EMPTY table, not the addresses - so the same flyers stay broken
--      until every organizer re-claims, and anything they re-claim is a new row
--      with a new id.
--
--   3. V6 IS BROKEN FOR THE WINDOW. `pathKey` is unique across ACTIVE and
--      RETIRED precisely so a path that was ever public can never reach a
--      stranger. Dropping the table discards that record. Between this script
--      and the re-claim, an address somebody printed is free for anyone else to
--      take, and the database can no longer tell that it was ever used.
--
--   4. `firstResolvedAt` IS LOST. Once slice E records it, it is the evidence
--      that an address was ever served publicly. Nothing reconstructs it.
--
-- NOT LOST: daali_events and every other table. Published events keep their
-- generated slug, which this feature never replaced (V3), so `/e/<slug>` keeps
-- working and no event becomes unreachable. That is the one mitigation here,
-- and it is why the slug was preserved rather than repurposed.
--
-- If this has already been applied to a database that Prisma tracks, also
-- remove its bookkeeping row so the chain can be replayed:
--
--   DELETE FROM _prisma_migrations WHERE migration_name = '20261129120000_daali_m1a_slice_a1_vanity_paths';
--
-- ===========================================================================

BEGIN;

-- The indexes and the CHECK go with the table; naming them separately would
-- only create a way for this script to half-succeed.
DROP TABLE IF EXISTS "daali_vanity_paths";

-- Last: a type cannot be dropped while a column uses it.
DROP TYPE IF EXISTS "daali_vanity_path_status";

-- Containment on every OTHER daali_* table is 0A-0D's and slice A's, and is
-- unchanged by this script. Only daali_vanity_paths carried this migration's
-- own grants, and it is gone with the table.

COMMIT;
