-- Daali M1a, slice A1 - organizer-chosen public page addresses.
--
-- Vanity path addendum Revision 4, with the rulings in design addendum 12.11
-- and 12.28. SLICE A1 ONLY. Additive: it creates daali_* objects and touches
-- no legacy table, no Board, no Host and no Game Day object.
--
-- WHAT THIS IS FOR
--   An organizer prints `daali.app/HUHomecomingTailgate` on a flyer. That
--   address has to be short, readable, and keep working after the paper exists.
--
-- DECISIONS THIS DDL ENCODES, and where each comes from:
--   * its own table, not a column on daali_events (V2), so one table serves
--     Events now and standalone Fundraisers later without either root model
--     changing;
--   * the target is daali_events, never the legacy `events` (V8). Legacy
--     Boards are out of scope entirely (V10);
--   * `pathKey` is UNIQUE ACROSS BOTH STATUSES, which is how "a path that has
--     resolved publicly never goes to anyone else" (V6) becomes a database
--     guarantee rather than a convention;
--   * `displayPath` keeps the organizer's casing (V5); `pathKey` carries the
--     case-insensitive, hyphen-blind matching (V4);
--   * `ownerUserId` is a Supabase user id and NOT a Host foreign key - rule E1,
--     the same reason daali_events.organizerUserId is one;
--   * ON DELETE RESTRICT: events are closed, not deleted. A delete attempt
--     fails loudly rather than orphaning an address somebody printed.
--
-- COLUMN NAMING. camelCase, quoted, no @map - the convention every daali_*
-- table already uses (daali_events."organizerUserId",
-- daali_signup_slots."sortOrder"). Rev 4's draft used snake_case with @map;
-- 12.28 safeguard 1 settles it the other way, for consistency with the tables
-- this one sits beside.
--
-- NOT IN M1a, and so not here: `changeVanityPath` (deferred), which is the only
-- thing that would ever write `retiredAt` or produce a RETIRED row; and
-- `releaseVanityPath` (deferred, and REQUIRED BEFORE PUBLIC LAUNCH - 12.28
-- C-1). `firstResolvedAt` is written by slice E on first public resolution.
--
-- The DDL below is `prisma migrate diff` output against a database replayed
-- from the full migration chain, unedited. The CHECK, the partial unique index
-- and the containment block after it are hand-written, as in 0C and slice A.
--
-- Undo: undo.sql in this directory. It is NOT run by Prisma and documents the
-- data it destroys.

-- CreateEnum
CREATE TYPE "daali_vanity_path_status" AS ENUM ('ACTIVE', 'RETIRED');

-- CreateTable
CREATE TABLE "daali_vanity_paths" (
    "id" TEXT NOT NULL,
    "pathKey" TEXT NOT NULL,
    "displayPath" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "daaliEventId" TEXT,
    "status" "daali_vanity_path_status" NOT NULL DEFAULT 'ACTIVE',
    "firstResolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retiredAt" TIMESTAMP(3),

    CONSTRAINT "daali_vanity_paths_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "daali_vanity_paths_pathKey_key" ON "daali_vanity_paths"("pathKey");

-- CreateIndex
CREATE INDEX "daali_vanity_paths_daaliEventId_idx" ON "daali_vanity_paths"("daaliEventId");

-- AddForeignKey
ALTER TABLE "daali_vanity_paths" ADD CONSTRAINT "daali_vanity_paths_daaliEventId_fkey" FOREIGN KEY ("daaliEventId") REFERENCES "daali_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Hand-written. Prisma expresses neither a CHECK nor a PARTIAL unique index,
-- and both carry rules this feature depends on.
--
-- NULL SEMANTICS, EXPLICIT AS IN SLICE A. A CHECK rejects a row only when its
-- expression is FALSE; NULL passes. `num_nonnulls` returns an integer and can
-- never be NULL, so the target CHECK is total by construction rather than by
-- luck.
-- ---------------------------------------------------------------------------

-- EXACTLY ONE TARGET. Written with num_nonnulls so the Fundraiser target (V11)
-- is a later ARGUMENT to the same function rather than a rewritten expression:
--   num_nonnulls("daaliEventId", "daaliFundraiserId") = 1
ALTER TABLE "daali_vanity_paths"
    ADD CONSTRAINT "daali_vanity_paths_one_target"
    CHECK (num_nonnulls("daaliEventId") = 1);

-- ONE ACTIVE ADDRESS PER EVENT (V12). RETIRED rows are unlimited, which is how
-- an event can accumulate old addresses that still forward once the deferred
-- change command exists.
CREATE UNIQUE INDEX "daali_vanity_paths_active_event"
    ON "daali_vanity_paths" ("daaliEventId")
    WHERE "status" = 'ACTIVE' AND "daaliEventId" IS NOT NULL;

-- NOTE ON pathKey. Its uniqueness is the plain UNIQUE index Prisma generated
-- above, deliberately NOT partial: it spans ACTIVE and RETIRED together, so a
-- path that has ever been public can never be handed to anyone else (V6). A
-- partial index here would quietly free every retired address.

-- ---------------------------------------------------------------------------
-- Containment. LAST, and in this same transaction (Port Plan R1).
--
-- TABLE-SCOPED, NOT SCHEMA-WIDE. The statements below name the one daali_*
-- table this migration creates. There is no ON ALL TABLES / ON ALL SEQUENCES
-- statement, so this migration touches no legacy table, including its grants.
-- ---------------------------------------------------------------------------

ALTER TABLE public."daali_vanity_paths" ENABLE ROW LEVEL SECURITY;

-- Zero client policies, deliberately. A vanity path is resolved server-side;
-- nothing authenticates as anon or authenticated against this table.
REVOKE ALL ON TABLE public."daali_vanity_paths" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public."daali_vanity_paths" TO service_role;

-- FAIL CLOSED. Identical in form to 0C and to slice A, covering every daali_*
-- table that exists when this runs, so this migration re-proves the earlier
-- phases as well as its own table. Any finding rolls the whole migration back:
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
    RAISE EXCEPTION 'daali M1a slice A1 containment aborted: RLS disabled on %', unprotected;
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
    RAISE EXCEPTION 'daali M1a slice A1 containment aborted: client privileges on %', exposed;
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
    RAISE EXCEPTION 'daali M1a slice A1 containment aborted: PUBLIC grant on %', to_public;
  END IF;
END $$;
