-- Daali M1a, slice A2 - drafts before sign-in.
--
-- Design addendum 12.2 (E-1) as refined by 12.42 ruling 2, plus 12.4, 12.5
-- (C-7), 12.6, 12.11, 12.41 and 12.42. SLICE A2 ONLY. Additive: it creates
-- daali_* objects and touches no legacy table, no Board, no Host and no Game
-- Day object.
--
-- WHAT THIS IS FOR
--   An organizer uploads a flyer and starts building their event. They have
--   not signed in, and they are not asked to: sign-in is required only to
--   publish (3.8, 12.11). daali_events cannot hold that work - it requires a
--   title, a start and a time zone, and organizerUserId is a Supabase user id
--   with no null (rule E1) - so this table holds it until there is an
--   authenticated owner to record. No placeholder organizer is ever invented.
--
-- DECISIONS THIS DDL ENCODES, and where each comes from:
--   * EXACTLY ONE WAY IN, not at least one: num_nonnulls("ownerUserId",
--     "anonTokenHash") = 1 (12.41 finding 2, 12.42 ruling 5). Claiming retires
--     the token hash in the same statement that assigns the owner, so a stale
--     cookie has nothing left to match;
--   * ANONYMOUS MEANS AN EXPIRY, CLAIMED MEANS NONE:
--     ("anonTokenHash" IS NULL) = ("expiresAt" IS NULL) (12.4, 12.42 ruling 1).
--     Signed-in drafts never expire automatically, and the database says so
--     rather than the application remembering to;
--   * AN UNOWNED DRAFT CAN NEVER CARRY AN EVENT: "ownerUserId" IS NOT NULL OR
--     "eventId" IS NULL. That is "never create placeholder or fabricated
--     organizer identities" (12.42 ruling 2) written as a constraint;
--   * ON DELETE CASCADE, NOT RESTRICT. The host area trash can must be able to
--     delete an eligible draft event, and this row goes with it instead of
--     becoming an orphan (12.41 ruling 3). Published events and claimed
--     addresses keep A1 RESTRICT on daali_vanity_paths, untouched;
--   * the unique "eventId" is the BACKSTOP for one-event-per-draft, not the
--     mechanism: a unique column cannot stop two concurrent attempts from
--     inserting two DIFFERENT events (12.41 ruling 2). The mechanism is a row
--     lock taken on this row before either of them looks;
--   * MIRRORED COLUMNS. Exactly the daali_events columns M1a writes, so
--     conversion is a copy and one validator covers both. The two CHECKs slice
--     A put on daali_events are mirrored here STATEMENT FOR STATEMENT, so a
--     draft cannot hold a cover or a custom colour that the event would reject
--     at conversion. A2 accepts no cover from a browser at all (12.43, ruling
--     1): the columns are here for the approved upload slice, which will own
--     the trusted ingestion path;
--   * "details" IS SECTIONS ONLY in M1a, validated against "detailsVersion" on
--     every save (12.41 ruling 6). Nothing speculative is stored in it.
--
-- NO SOFT DELETE. An unconverted draft is hard-deleted by its owner (12.5 C-7:
-- those drafts stay until the host deletes them), and a converted draft is
-- removed only with its event, by the cascade above. A deletedAt column would
-- need a second reaper, and 12.42 ruling 7 scopes A2 cleanup to expired
-- anonymous rows only.
--
-- daali_anon_draft_quota is the per-IP anonymous creation limit (12.42 ruling
-- 5): 30 per IP per UTC day by default, configurable. It is SEPARATE from the
-- flyer scan limits in 12.7, which belong to the flyer slice and are not here.
-- No raw address is stored - "ipHash" is an HMAC under
-- ANON_DRAFT_IP_HASH_SECRET, and a missing secret fails the request rather
-- than disabling the limit.
--
-- COLUMN NAMING. camelCase, quoted, no @map - the convention every daali_*
-- table uses (12.28 safeguard 1).
--
-- The DDL below is `prisma migrate diff` output against a database replayed
-- from the full migration chain, unedited. The CHECKs and the containment
-- block after it are hand-written, as in 0C, slice A and slice A1.
--
-- Undo: undo.sql in this directory. It is NOT run by Prisma and documents the
-- data it destroys.

-- CreateEnum
CREATE TYPE "daali_event_draft_source" AS ENUM ('FLYER', 'DESCRIBED', 'MANUAL');

-- CreateTable
CREATE TABLE "daali_event_drafts" (
    "id" TEXT NOT NULL,
    "source" "daali_event_draft_source" NOT NULL,
    "ownerUserId" TEXT,
    "anonTokenHash" TEXT,
    "claimedAt" TIMESTAMP(3),
    "eventId" TEXT,
    "convertedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "lastSavedAt" TIMESTAMP(3),
    "title" TEXT,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "timezone" TEXT,
    "timezoneSource" "daali_timezone_source",
    "venueName" TEXT,
    "venueAddress" TEXT,
    "description" TEXT,
    "capacity" INTEGER,
    "additionalInfo" TEXT,
    "coverImageUrl" TEXT,
    "coverImageWidth" INTEGER,
    "coverImageHeight" INTEGER,
    "coverSource" "daali_event_cover_source",
    "titleFont" "daali_event_title_font",
    "pageTheme" "daali_event_page_theme",
    "pageCustomColor" TEXT,
    "details" JSONB,
    "detailsVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daali_event_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daali_anon_draft_quota" (
    "ipHash" TEXT NOT NULL,
    "windowDay" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daali_anon_draft_quota_pkey" PRIMARY KEY ("ipHash","windowDay")
);

-- CreateIndex
CREATE UNIQUE INDEX "daali_event_drafts_anonTokenHash_key" ON "daali_event_drafts"("anonTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "daali_event_drafts_eventId_key" ON "daali_event_drafts"("eventId");

-- CreateIndex
CREATE INDEX "daali_event_drafts_ownerUserId_updatedAt_idx" ON "daali_event_drafts"("ownerUserId", "updatedAt");

-- CreateIndex
CREATE INDEX "daali_event_drafts_expiresAt_idx" ON "daali_event_drafts"("expiresAt");

-- CreateIndex
CREATE INDEX "daali_anon_draft_quota_windowDay_idx" ON "daali_anon_draft_quota"("windowDay");

-- AddForeignKey
ALTER TABLE "daali_event_drafts" ADD CONSTRAINT "daali_event_drafts_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "daali_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Hand-written. Prisma expresses no CHECK, and these carry the rules this
-- slice depends on.
--
-- NULL SEMANTICS, EXPLICIT AS IN SLICE A AND A1. A CHECK rejects a row only
-- when its expression is FALSE; NULL passes. num_nonnulls returns an integer
-- and can never be NULL, and every comparison below is written so a NULL
-- column cannot make the expression NULL: IS NULL yields true or false, never
-- NULL.
-- ---------------------------------------------------------------------------

-- EXACTLY ONE OWNERSHIP MECHANISM (12.42, ruling 5). Not "at least one": a row
-- carrying both an owner and a live token hash would leave a claimed draft
-- reachable by whoever still held the old cookie.
ALTER TABLE "daali_event_drafts"
    ADD CONSTRAINT "daali_event_drafts_one_owner"
    CHECK (num_nonnulls("ownerUserId", "anonTokenHash") = 1);

-- A CLAIM IS NEVER HALF-RECORDED.
ALTER TABLE "daali_event_drafts"
    ADD CONSTRAINT "daali_event_drafts_claim_complete"
    CHECK (("claimedAt" IS NULL) = ("ownerUserId" IS NULL));

-- ANONYMOUS MEANS AN EXPIRY; CLAIMED MEANS NONE (12.4, 12.42 ruling 1).
ALTER TABLE "daali_event_drafts"
    ADD CONSTRAINT "daali_event_drafts_expiry_matches_owner"
    CHECK (("anonTokenHash" IS NULL) = ("expiresAt" IS NULL));

-- CONVERSION IS NEVER HALF-RECORDED.
ALTER TABLE "daali_event_drafts"
    ADD CONSTRAINT "daali_event_drafts_conversion_complete"
    CHECK (("eventId" IS NULL) = ("convertedAt" IS NULL));

-- NO EVENT WITHOUT AN AUTHENTICATED OWNER (12.42, ruling 2). An anonymous
-- draft may hold every detail; it cannot have produced an event.
ALTER TABLE "daali_event_drafts"
    ADD CONSTRAINT "daali_event_drafts_event_needs_owner"
    CHECK ("ownerUserId" IS NOT NULL OR "eventId" IS NULL);

-- MIRRORS slice A daali_events_cover_complete, STATEMENT FOR STATEMENT
-- (12.43, ruling 1). The first version of this CHECK only paired the two
-- dimensions, which was LOOSER than the event's: a draft could hold a cover
-- address with no dimensions and no source, pass every save, and then fail at
-- conversion with a raw database error on every later save. The draft must
-- refuse exactly what the event refuses, and for the same reason - a cover is
-- all four columns together or none of them, and a zero dimension is not a
-- dimension.
ALTER TABLE "daali_event_drafts"
    ADD CONSTRAINT "daali_event_drafts_cover_complete" CHECK (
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

-- MIRRORS slice A daali_events_page_custom_color: one colour, and only when
-- the theme is CUSTOM (addendum 12.17).
ALTER TABLE "daali_event_drafts"
    ADD CONSTRAINT "daali_event_drafts_page_custom_color"
    CHECK (
      ("pageCustomColor" IS NULL AND ("pageTheme" IS NULL OR "pageTheme" <> 'CUSTOM'))
      OR ("pageCustomColor" IS NOT NULL AND "pageTheme" = 'CUSTOM')
    );

-- A VERSION THE CODE CAN RECOGNISE. The document itself is validated in
-- src/domain/draftDetails.ts; this refuses only a nonsense version number.
ALTER TABLE "daali_event_drafts"
    ADD CONSTRAINT "daali_event_drafts_details_version_positive"
    CHECK ("detailsVersion" >= 1);

-- The quota counter is a count.
ALTER TABLE "daali_anon_draft_quota"
    ADD CONSTRAINT "daali_anon_draft_quota_count_nonnegative"
    CHECK ("count" >= 0);

-- ---------------------------------------------------------------------------
-- Containment. LAST, and in this same transaction (Port Plan R1).
--
-- TABLE-SCOPED, NOT SCHEMA-WIDE. The statements below name the two daali_*
-- tables this migration creates. There is no ON ALL TABLES / ON ALL SEQUENCES
-- statement, so this migration touches no legacy table, including its grants.
-- ---------------------------------------------------------------------------

ALTER TABLE public."daali_event_drafts"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."daali_anon_draft_quota" ENABLE ROW LEVEL SECURITY;

-- Zero client policies, deliberately. A draft is read and written server-side
-- through the command layer; nothing authenticates as anon or authenticated
-- against either table. An anonymous ORGANIZER is not a database role - they
-- are an unauthenticated browser holding a draft token, and the server is what
-- checks it.
REVOKE ALL ON TABLE public."daali_event_drafts"     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public."daali_anon_draft_quota" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public."daali_event_drafts"     TO service_role;
GRANT ALL ON TABLE public."daali_anon_draft_quota" TO service_role;

-- FAIL CLOSED. Identical in form to 0C, slice A and slice A1, covering every
-- daali_* table that exists when this runs, so this migration re-proves the
-- earlier phases as well as its own two tables. Any finding rolls the whole
-- migration back:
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
    RAISE EXCEPTION 'daali M1a slice A2 containment aborted: RLS disabled on %', unprotected;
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
    RAISE EXCEPTION 'daali M1a slice A2 containment aborted: client privileges on %', exposed;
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
    RAISE EXCEPTION 'daali M1a slice A2 containment aborted: PUBLIC grant on %', to_public;
  END IF;
END $$;
