-- Daali M1a: a proper, typed home for the Tickets on/off setting (§12.129;
-- her instruction of Dec 10: "including a proper column for the Tickets on/off
-- setting").
--
-- Until now the setting lived inside the draft's `details` JSON document
-- (`ticketsOn`, `ticketsFree`), and a converted event read it from its draft
-- row, because no column existed (§12.124 T2).
--
-- ONE NEW TABLE, ONE ROW PER DRAFT (a converted event keeps its draft row):
--
--   daali_ticket_settings ("draftId", "ticketsOn", "ticketsFree", "updatedAt")
--
-- A TABLE OF ITS OWN, NOT TWO COLUMNS ON THE EXISTING TABLES: Prisma reads
-- every column of a table on an ordinary query, so new columns on
-- daali_event_drafts or daali_events would break every draft and event read
-- in a running app until this migration is applied. A new table is read only
-- once it exists - the page-look pattern (20261210000000).
--
-- NO BACKFILL, NO EXISTING ROW CHANGED. No row means "not stored here yet":
-- the code reads the details document exactly as it does today. The first
-- save after this migration writes the row.
--
-- "ticketsFree" is true only together with "ticketsOn" (the free-event RSVP is
-- a Tickets configuration, §3.2).

CREATE TABLE "daali_ticket_settings" (
    "draftId" TEXT NOT NULL,
    "ticketsOn" BOOLEAN NOT NULL,
    "ticketsFree" BOOLEAN NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daali_ticket_settings_pkey" PRIMARY KEY ("draftId")
);

ALTER TABLE "daali_ticket_settings" ADD CONSTRAINT "daali_ticket_settings_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "daali_event_drafts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "daali_ticket_settings"
    ADD CONSTRAINT "daali_ticket_settings_free_needs_on"
    CHECK ("ticketsFree" = false OR "ticketsOn" = true);

-- ---------------------------------------------------------------------------
-- Containment. LAST, and in this same transaction, table-scoped, as in slice A.
-- There is no ON ALL TABLES statement; no legacy table or grant is touched.
-- ---------------------------------------------------------------------------

ALTER TABLE public."daali_ticket_settings" ENABLE ROW LEVEL SECURITY;

-- Zero client policies, deliberately. Every read is server-side through Prisma.
REVOKE ALL ON TABLE public."daali_ticket_settings" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public."daali_ticket_settings" TO service_role;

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
    RAISE EXCEPTION 'daali M1a tickets setting containment aborted: RLS disabled on %', unprotected;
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
    RAISE EXCEPTION 'daali M1a tickets setting containment aborted: client privileges on %', exposed;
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
    RAISE EXCEPTION 'daali M1a tickets setting containment aborted: PUBLIC grant on %', to_public;
  END IF;
END $$;
