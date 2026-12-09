-- Daali M1a: ticket types (addendum 3.2; approved design TicketDesign.png;
-- §12.127 item 1).
--
-- CONFIGURED AND SHOWN, NEVER SOLD. There is deliberately no reservation,
-- order, hold or payment table, and no Stripe column: payments and paid
-- reservations are not authorized (§12.127, "What still cannot be skipped").
--
-- Every value may be blank (§12.116 ruling 7): an organizer may save an
-- incomplete ticket type, and a value nobody gave - "How many tickets?" above
-- all - is left blank, never invented (§12.120, §12.124, §12.127 detail 1).
--
-- A NEW TABLE ONLY. No existing table, column, row or grant is changed.

CREATE TABLE "daali_event_ticket_types" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT,
    "priceCents" INTEGER,
    "earlyBird" BOOLEAN NOT NULL DEFAULT false,
    "earlyBirdPriceCents" INTEGER,
    "earlyBirdEndsOn" DATE,
    "quantity" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daali_event_ticket_types_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "daali_event_ticket_types_eventId_sortOrder_idx" ON "daali_event_ticket_types"("eventId", "sortOrder");

-- AddForeignKey
ALTER TABLE "daali_event_ticket_types" ADD CONSTRAINT "daali_event_ticket_types_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "daali_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Bounds hold whenever a value is present (a CHECK passes on NULL). Prices
-- share a section's limits; the quantity shares the RSVP capacity's.
ALTER TABLE "daali_event_ticket_types"
    ADD CONSTRAINT "daali_event_ticket_types_priceCents_range"
    CHECK ("priceCents" IS NULL OR ("priceCents" >= 0 AND "priceCents" <= 100000000));
ALTER TABLE "daali_event_ticket_types"
    ADD CONSTRAINT "daali_event_ticket_types_earlyBirdPriceCents_range"
    CHECK ("earlyBirdPriceCents" IS NULL OR ("earlyBirdPriceCents" >= 0 AND "earlyBirdPriceCents" <= 100000000));
ALTER TABLE "daali_event_ticket_types"
    ADD CONSTRAINT "daali_event_ticket_types_quantity_range"
    CHECK ("quantity" IS NULL OR ("quantity" >= 1 AND "quantity" <= 1000000));
ALTER TABLE "daali_event_ticket_types"
    ADD CONSTRAINT "daali_event_ticket_types_name_length"
    CHECK ("name" IS NULL OR char_length("name") <= 80);
-- The early price and its date exist only while "Early bird pricing" is on.
ALTER TABLE "daali_event_ticket_types"
    ADD CONSTRAINT "daali_event_ticket_types_early_bird_off"
    CHECK ("earlyBird" OR ("earlyBirdPriceCents" IS NULL AND "earlyBirdEndsOn" IS NULL));

-- ---------------------------------------------------------------------------
-- Containment. LAST, and in this same transaction, table-scoped, as in slice A.
-- There is no ON ALL TABLES statement; no legacy table or grant is touched.
-- ---------------------------------------------------------------------------

ALTER TABLE public."daali_event_ticket_types" ENABLE ROW LEVEL SECURITY;

-- Zero client policies, deliberately. Every read is server-side through Prisma.
REVOKE ALL ON TABLE public."daali_event_ticket_types" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public."daali_event_ticket_types" TO service_role;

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
    RAISE EXCEPTION 'daali M1a ticket types containment aborted: RLS disabled on %', unprotected;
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
    RAISE EXCEPTION 'daali M1a ticket types containment aborted: client privileges on %', exposed;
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
    RAISE EXCEPTION 'daali M1a ticket types containment aborted: PUBLIC grant on %', to_public;
  END IF;
END $$;
