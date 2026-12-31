# Pending: the R2 series-page migration (rehearsed; NOT applied anywhere but the disposable test database)

Written for Daaliyah, Dec 31, 2026, under §12.252. This is the record of writing and rehearsing the forward migration that `SCHEDULING-R2-SCOPE.md` §6.2 describes, corrected by `SCHEDULING-R2-SCOPE-appendix-12.252.md`. The appendix changes no part of the migration.

## Where the files are, and why there

Folder: `prisma/pending/20261231000000_daali_r2_series_page/`.

| File | What it is | SHA256 |
|---|---|---|
| `migration.sql.pending` | the forward migration, exactly as rehearsed | `2cb485d7eb46490343a1e31d7d17d21685b45fb8d9a9a80491722560f3a40e73` |
| `schema.prisma.pending` | today's `schema.prisma` plus only the matching additions. The rehearsal's drift check compares the migrated database with it | `7441edcdd754d94d3a53045a13ffd50bcf821b2868b85c02f0facb6b12a90fe9` |
| `rehearsal-seed.sql.pending` | the rehearsal's test data (made-up ids) | `5f54ce16ec73ee260c00b771c195955bcd152a78e307625c4d62509524ad5c17` |
| `rehearse.sh.pending` | the rehearsal script. It refuses any database not on port 55432 | `b8a11db97b2fa9a0522ea377781a0f0874537077c3d9dcf6c9575379a5ae64c9` |

**Why the files can't run by accident:** this follows the G4 arrangement (`scheduling-migration-rehearsal-G4.md`). Prisma reads only `prisma/migrations`, so nothing here is applied by:
- `migrate deploy`;
- CI's test-database replay;
- the coverage check;
- anyone's dev server.

**What was not touched:**
- `prisma/migrations` (still 44);
- `prisma/schema.prisma`;
- the generated client;
- `runCommand`;
- `publishEvent`;
- the architecture guard;
- `ci-db-exclusions.txt` (still empty).

## What the migration does

It runs as one transaction under Prisma. Nothing is dropped except the exactly-one-target CHECK, which is re-created over both columns in the same transaction. No row is deleted.

0. **Lock.** It locks the four tables the data steps read, in SHARE ROW EXCLUSIVE mode, so nothing arrives mid-migration. Reads continue.
1. **Addresses can belong to a series.**
   - drops `daali_vanity_paths_one_target`;
   - adds `"daaliEventSeriesId"`, with a foreign key to `daali_event_series` (ON DELETE RESTRICT) and an index;
   - runs **data step A**;
   - re-creates `daali_vanity_paths_one_target` as `num_nonnulls("daaliEventId", "daaliEventSeriesId") = 1`;
   - adds the partial unique index `daali_vanity_paths_active_series`, one ACTIVE address per series.
2. **Three page colours** on `daali_events` and `daali_event_drafts`: `pageBackgroundColor`, `pageBoxColor` and `pageTextColor`.
   - The CHECKs `…_page_own_colors` require each one to be empty or `#rrggbb`, and set only with "Choose your own".
   - On drafts, a NULL page theme cannot slip through the CHECK: the theme must be set before any of the three colours can be.
3. **Data step B.**

**Data step A, in detail:**
- **What it moves:** every address row (ACTIVE or RETIRED) whose event is a date of a series is moved to that series.
- **When it refuses:** if any such row points at a date that is not its series' first date (earliest slot day, then slot start time), it raises and the whole migration rolls back.

**Data step B, in detail:**
- **What it records:** "Dark" for each draft that has no look choice and whose shown flyer is dark.
- **Which flyer counts:** the event's flyer for a published draft (as the public page reads it), the draft's own for an unpublished one (as the editor's preview reads it).

## How it was rehearsed (Dec 31, 2026)

Everything ran on the disposable test container only (`daali-test-db`, localhost:55432). Evidence: `C:\Users\dtate\daali-backups\m1a-r2-migration-252-2026-12-31\`.

1. **`npm run test:db:up`:** a fresh container, all 44 migrations replayed, and the drift check against today's `schema.prisma` passed.
2. **The guard, then T1–T7, on that database:**
   - guard: OK, 307 files;
   - T1–T7: 7 of 7 pass.
3. **Two databases copied from it,** `r2_main` and `r2_fail`, each seeded with:
   - an R1-shaped series: weekly, three published dates, an ACTIVE and a RETIRED address on its first date;
   - a single published event with its own address and a dark flyer on the event;
   - unpublished drafts: dark flyer, light flyer, no flyer, and dark flyer with the host's own "Light" choice.

   `r2_fail` also gets an address on the series' second date.
4. **The real path,** `prisma migrate deploy`, from a throwaway folder holding the 44 migrations plus this file as `migration.sql` (byte-identical) and `schema.prisma.pending` as `schema.prisma`.

**Two earlier attempts stopped at the seed** because the test data did not meet existing CHECKs:
- flyer ids must be 32 hex characters;
- a draft with an owner needs `claimedAt`, and a converted draft needs `convertedAt`.

The seed was corrected and the script now stops on any seed failure. The migration was not changed between runs. Both stopped outputs are kept in the evidence folder.

## Results (final run)

| What she asked to see | Result |
|---|---|
| **Data step A row count** | **2** moved: the series' ACTIVE and RETIRED addresses now point at the series and no event. The single event's address is untouched |
| **Data step B row count** | **2** recorded "Dark": the unpublished dark-flyer draft, and the published single event's draft (dark flyer on the event, none on the draft). Light-flyer and no-flyer drafts got nothing. The host's own "Light" stayed "Light" |
| **Exactly-one-target CHECK** | Refused: both targets; no target. Also refused by the foreign key: a series that does not exist |
| **One ACTIVE address per series** | A second ACTIVE address for the series was refused (`daali_vanity_paths_active_series`). A second RETIRED one was accepted, as for events. A single event still allows one ACTIVE address only |
| **Series with an address** | Deleting it was refused by the new foreign key. Control: the same series without an address deletes |
| **Colour CHECKs** | Accepted: four own colours with "Choose your own" (event and draft); "Choose your own" with the three new colours empty (today's rows). Refused: a Background without "Choose your own"; a value that is not `#rrggbb`; a draft Box colour with no page theme |
| **Each check was rolled back** | `r2_main` fingerprint identical before and after the checks |
| **Drift** | `prisma migrate diff` from `r2_main` to `schema.prisma.pending`: "No difference detected." |
| **Catalog-only containment** | `verify-containment.mts --catalog-only` on `r2_main`: **DATABASE CONTAINMENT: PASS**, exit 0, 63 tables |
| **Running it twice** | A second `migrate deploy`: "No pending migrations to apply", fingerprint identical. Both data steps' statements run again by hand: "0 address row(s) moved", "0 look choice(s) recorded", fingerprint identical |
| **Data step A refusing** | On `r2_fail`: "R2 data step A: 1 address row(s) point at a date that is not its series' first date. Nothing was changed." `migrate deploy` exit 1. Schema dump and every touched table's rows are **identical before and after**; the new column does not exist; the CHECK is still the one-column form |

**Fingerprints** are an md5 of `pg_dump -s` (with the per-run `\restrict` lines excluded) and, for each of seven tables, its row count with an md5 of its rows.

On `r2_main`, `daali_events` and `daali_event_drafts` get new row md5s after the migration with the same row counts. That is because each row's text now includes the three new, empty columns. The series, rules and flyer-palette tables are identical.

## Operational notes, for her information

- **A refusal leaves a record.** As at G4, Prisma records a refused migration as started and not finished in `_prisma_migrations` (`r2_fail` shows `finished=false`). On a real database the next `migrate deploy` would be blocked until `prisma migrate resolve --rolled-back 20261231000000_daali_r2_series_page`, a write to migration history that needs her approval. The preflight runs first so this is the second line of defence, not the first.
- **The live app and the new columns.** Applied on its own, the migration adds only empty columns and an extra address target. With 0 series on her development database, no address moves, so localhost:3010 keeps working on today's code. The one visible difference is that three drafts gain a recorded "Dark". They already show Dark today, so nothing looks different.
- **Prisma reads the columns before the code uses them.** The generated client keeps today's shape until `schema.prisma.pending` becomes `schema.prisma` and `prisma generate` runs with the R2 code. That step is not authorized yet.

## Preflight on her development database (read only, counts only, Dec 31, 2026, 14:16 UTC)

Evidence file `20-devdb-preflight.txt`. It ran in a read-only transaction (`transaction_read_only = on`) and ended with ROLLBACK. No rows, names or ids were printed.

| Count | Value |
|---|---|
| Migrations applied | 44 (latest `20261219000000_daali_scheduling_rules`); R2 migration: not applied |
| Series / series dates | 0 / 0 |
| Address rows | 1 (ACTIVE), with exactly one target |
| **Data step A would move** | **0** |
| **Data step A would refuse** | **0** |
| Events by page theme | Daali blue 1 |
| Drafts by page theme | Daali blue 1, none set 7. "Choose your own": 0, so the colour CHECKs hold for every row |
| Drafts | 8 (1 published) |
| Look choices recorded today | 0 |
| **Data step B would record "Dark"** | **3**: her published event's draft and 2 unpublished drafts |
| Drafts that stay Light | 5 |
