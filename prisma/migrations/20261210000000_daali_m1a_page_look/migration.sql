-- Daali M1a: the guest page's Light / Dark look and the flyer's own colours
-- (§12.133, §12.134).
--
-- TWO NEW TABLES ONLY. No existing table, column, row or grant is changed, so
-- every existing read keeps working before and after this runs.
--
--   daali_page_looks      the host's own choice of look, one row per draft
--                         (a converted event keeps its draft row). NO ROW
--                         MEANS AUTOMATIC: the look follows the flyer (a dark
--                         flyer starts dark, a light one light, none light).
--                         A row is written only when the host chooses, and
--                         nothing in Daali writes one on its own, so a choice
--                         is never changed automatically (§12.134 item 3).
--   daali_flyer_palettes  a flyer's dominant colours and whether it is dark,
--                         worked out from the image when it is uploaded. Keyed
--                         by the flyer, so replacing the flyer brings its own
--                         colours with it.

CREATE TYPE "DaaliPageLook" AS ENUM ('LIGHT', 'DARK');

CREATE TABLE "daali_page_looks" (
    "draftId" TEXT NOT NULL,
    "look" "DaaliPageLook" NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daali_page_looks_pkey" PRIMARY KEY ("draftId")
);

ALTER TABLE "daali_page_looks" ADD CONSTRAINT "daali_page_looks_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "daali_event_drafts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "daali_flyer_palettes" (
    "flyerId" TEXT NOT NULL,
    "colors" TEXT[],
    "dark" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daali_flyer_palettes_pkey" PRIMARY KEY ("flyerId")
);

-- The flyer id is the stored object's name (32 hex); the colours are one to
-- four "#rrggbb" values, most dominant first.
ALTER TABLE "daali_flyer_palettes"
    ADD CONSTRAINT "daali_flyer_palettes_flyerId_format"
    CHECK ("flyerId" ~ '^[a-f0-9]{32}$');
ALTER TABLE "daali_flyer_palettes"
    ADD CONSTRAINT "daali_flyer_palettes_colors_format"
    CHECK (cardinality("colors") BETWEEN 1 AND 4
       AND array_to_string("colors", ',') ~ '^#[0-9a-f]{6}(,#[0-9a-f]{6}){0,3}$');

-- ---------------------------------------------------------------------------
-- Containment. LAST, and in this same transaction, table-scoped, as in slice A.
-- There is no ON ALL TABLES statement; no legacy table or grant is touched.
-- ---------------------------------------------------------------------------

ALTER TABLE public."daali_page_looks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."daali_flyer_palettes" ENABLE ROW LEVEL SECURITY;

-- Zero client policies, deliberately. Every read is server-side through Prisma.
REVOKE ALL ON TABLE public."daali_page_looks" FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public."daali_flyer_palettes" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public."daali_page_looks" TO service_role;
GRANT ALL ON TABLE public."daali_flyer_palettes" TO service_role;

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
    RAISE EXCEPTION 'daali M1a page look containment aborted: RLS disabled on %', unprotected;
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
    RAISE EXCEPTION 'daali M1a page look containment aborted: client privileges on %', exposed;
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
    RAISE EXCEPTION 'daali M1a page look containment aborted: PUBLIC grant on %', to_public;
  END IF;
END $$;
