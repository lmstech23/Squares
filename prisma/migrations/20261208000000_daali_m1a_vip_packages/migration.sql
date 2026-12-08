-- Daali M1a: informational VIP packages (addendum 3.3, 4; §12.116 ruling 5;
-- §12.117; approved §12.120).
--
-- INFORMATION ONLY: displayed, never sold. There is deliberately no
-- reservation, order, hold or payment table, and no Stripe column.
--
-- Name and price are REQUIRED TO PUBLISH (3.3, required-or-removed), not NOT
-- NULL: an organizer may save an incomplete entry (§12.116 ruling 7), and a
-- value a flyer did not give is left blank, never invented (ruling 9;
-- §12.118, §12.119). "How many?" is optional to publish (§12.120).

CREATE TABLE "daali_event_vip_packages" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT,
    "description" TEXT,
    "priceCents" INTEGER,
    "quantity" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daali_event_vip_packages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "daali_event_vip_packages_eventId_sortOrder_idx" ON "daali_event_vip_packages"("eventId", "sortOrder");

-- AddForeignKey
ALTER TABLE "daali_event_vip_packages" ADD CONSTRAINT "daali_event_vip_packages_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "daali_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Bounds hold whenever a value is present (a CHECK passes on NULL). The same
-- limits as a section; the description limit is §12.120's 1,000 characters.
ALTER TABLE "daali_event_vip_packages"
    ADD CONSTRAINT "daali_event_vip_packages_priceCents_range"
    CHECK ("priceCents" IS NULL OR ("priceCents" >= 0 AND "priceCents" <= 100000000));
ALTER TABLE "daali_event_vip_packages"
    ADD CONSTRAINT "daali_event_vip_packages_quantity_range"
    CHECK ("quantity" IS NULL OR ("quantity" >= 1 AND "quantity" <= 10000));
ALTER TABLE "daali_event_vip_packages"
    ADD CONSTRAINT "daali_event_vip_packages_name_length"
    CHECK ("name" IS NULL OR char_length("name") <= 80);
ALTER TABLE "daali_event_vip_packages"
    ADD CONSTRAINT "daali_event_vip_packages_description_length"
    CHECK ("description" IS NULL OR char_length("description") <= 1000);

-- ---------------------------------------------------------------------------
-- Containment. LAST, and in this same transaction, table-scoped, as in slice A.
-- There is no ON ALL TABLES statement; no legacy table or grant is touched.
-- ---------------------------------------------------------------------------

ALTER TABLE public."daali_event_vip_packages" ENABLE ROW LEVEL SECURITY;

-- Zero client policies, deliberately. Every read is server-side through Prisma.
REVOKE ALL ON TABLE public."daali_event_vip_packages" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public."daali_event_vip_packages" TO service_role;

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
    RAISE EXCEPTION 'daali M1a VIP packages containment aborted: RLS disabled on %', unprotected;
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
    RAISE EXCEPTION 'daali M1a VIP packages containment aborted: client privileges on %', exposed;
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
    RAISE EXCEPTION 'daali M1a VIP packages containment aborted: PUBLIC grant on %', to_public;
  END IF;
END $$;
