-- Daali M1a: a section may be saved incomplete (§12.116 ruling 7) and a missing
-- value is never invented (ruling 9; §12.118, §12.119 detection; approved
-- §12.120). Until now a blank price or guest count could not be saved at all,
-- and a blank "How many?" was stored as 1.
--
-- Completeness stays enforced at PUBLISHING (3.3 required-or-removed; C-5).
-- The existing CHECKs ("guestCount" >= 1, "quantity" >= 1, "priceCents" >= 0)
-- still hold for every value present: a CHECK passes on NULL.
--
-- No row is changed: existing rows keep their values.

ALTER TABLE "daali_event_sections" ALTER COLUMN "guestCount" DROP NOT NULL;
ALTER TABLE "daali_event_sections" ALTER COLUMN "priceCents" DROP NOT NULL;
ALTER TABLE "daali_event_sections" ALTER COLUMN "quantity" DROP NOT NULL;
ALTER TABLE "daali_event_sections" ALTER COLUMN "quantity" DROP DEFAULT;
