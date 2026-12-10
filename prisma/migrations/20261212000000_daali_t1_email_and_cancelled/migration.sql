-- Daali T1 (§12.155, §12.158, §12.159): transactional email, the CANCELLED
-- lifecycle state, and the host's "Guests can change or cancel their RSVP"
-- switch. PROPOSED - rehearsed on the disposable test database only; NOT
-- applied to the development database. Applying it needs her approval.
--
-- ADDITIVE ONLY. No table is created or dropped, no row is rewritten, no
-- legacy table is touched. Every new column is nullable or has a default, so
-- a running app built before this migration keeps working against it (Prisma
-- only reads the columns its client knows), and the new enum values are not
-- written by anything until the T1 code ships.
--
-- 1. THE CANCELLED LIFECYCLE STATE (plan [R1], docs/phase0/README-0A.md).
--    CANCELLED was left out of the 0A enum on purpose: every read of the
--    status is an exhaustive switch, so adding it breaks the build at each
--    place that must decide what a cancelled event means. "Closed" keeps its
--    meaning - registration is over; "Cancelled" means the event will not
--    happen. The timestamp is required exactly when the status is CANCELLED,
--    and only a published event can be cancelled.
--
-- 2. FIVE NEW EMAIL TYPES on the existing Phase 0D delivery table, and a
--    `skipped` delivery status for a message that no longer applies (for
--    example a change email for an event that was then cancelled) - so a
--    superseded message is not shown to the host as a failure.
--
-- 3. THE QUEUE (the 0D.1 columns README-0D promised: "nullable and
--    additive"): when a delivery may next be tried, and the lease a worker
--    holds while sending it. `payload` carries what the email must say that
--    the current rows no longer hold - the previous party size, or what an
--    event change replaced.
--
-- 4. THE HOST'S SWITCH, on the existing typed Tickets setting row
--    (daali_ticket_settings, §12.129). On by default - today's behaviour.
--
-- ALTER TYPE ... ADD VALUE runs inside the migration's transaction (PostgreSQL
-- 12+). A value added in a transaction cannot be USED in that transaction, so
-- the CHECK below compares the status as text rather than as the new label.

-- ---------------------------------------------------------------------------
-- 1. CANCELLED
-- ---------------------------------------------------------------------------

ALTER TYPE "daali_event_status" ADD VALUE IF NOT EXISTS 'CANCELLED';

ALTER TABLE "daali_events" ADD COLUMN "cancelledAt" TIMESTAMP(3);

ALTER TABLE "daali_events"
    ADD CONSTRAINT "daali_events_cancelled_at_matches_status"
    CHECK (("status"::text = 'CANCELLED') = ("cancelledAt" IS NOT NULL));

ALTER TABLE "daali_events"
    ADD CONSTRAINT "daali_events_cancelled_after_publish"
    CHECK ("cancelledAt" IS NULL OR "publishedAt" IS NOT NULL);

-- ---------------------------------------------------------------------------
-- 2. EMAIL TYPES AND THE SKIPPED STATUS
-- ---------------------------------------------------------------------------

ALTER TYPE "daali_notification_type" ADD VALUE IF NOT EXISTS 'RSVP_UPDATED';
ALTER TYPE "daali_notification_type" ADD VALUE IF NOT EXISTS 'RSVP_CANCELLED';
ALTER TYPE "daali_notification_type" ADD VALUE IF NOT EXISTS 'RSVP_REMOVED';
ALTER TYPE "daali_notification_type" ADD VALUE IF NOT EXISTS 'EVENT_CANCELLED';
ALTER TYPE "daali_notification_type" ADD VALUE IF NOT EXISTS 'EVENT_CHANGED';

ALTER TYPE "daali_notification_status" ADD VALUE IF NOT EXISTS 'skipped';

-- ---------------------------------------------------------------------------
-- 3. THE QUEUE
-- ---------------------------------------------------------------------------

ALTER TABLE "daali_notification_deliveries"
    ADD COLUMN "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN "leaseToken" TEXT,
    ADD COLUMN "leaseExpiresAt" TIMESTAMP(3),
    ADD COLUMN "payload" JSONB;

-- A lease is a token and an expiry together, or neither.
ALTER TABLE "daali_notification_deliveries"
    ADD CONSTRAINT "daali_notification_deliveries_lease_pair"
    CHECK (("leaseToken" IS NULL) = ("leaseExpiresAt" IS NULL));

-- What an email must say, as an object, and small.
ALTER TABLE "daali_notification_deliveries"
    ADD CONSTRAINT "daali_notification_deliveries_payload_object"
    CHECK ("payload" IS NULL OR (jsonb_typeof("payload") = 'object' AND pg_column_size("payload") <= 16384));

-- The worker's question: what is due now?
CREATE INDEX "daali_notification_deliveries_status_availableAt_idx"
    ON "daali_notification_deliveries"("status", "availableAt");

-- ---------------------------------------------------------------------------
-- 4. "GUESTS CAN CHANGE OR CANCEL THEIR RSVP"
-- ---------------------------------------------------------------------------

ALTER TABLE "daali_ticket_settings"
    ADD COLUMN "guestChangesAllowed" BOOLEAN NOT NULL DEFAULT true;

-- ---------------------------------------------------------------------------
-- Containment. LAST, and in this same transaction. No table is created, so
-- no grant changes; the fail-closed check re-proves every daali_* table, as
-- every Daali migration since 0C does. Any finding rolls the whole migration
-- back:
--   1. RLS off;
--   2. anon or authenticated holds any table privilege, by any route
--      (direct grant, PUBLIC, or role membership) - has_table_privilege;
--   3. any ACL entry granted to PUBLIC (grantee 0) - aclexplode(relacl).
-- ---------------------------------------------------------------------------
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
    RAISE EXCEPTION 'daali T1 containment aborted: RLS disabled on %', unprotected;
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
    RAISE EXCEPTION 'daali T1 containment aborted: client privileges on %', exposed;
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
    RAISE EXCEPTION 'daali T1 containment aborted: PUBLIC grant on %', to_public;
  END IF;
END $$;
