# Pending: the scheduling forward migration (G4, rehearsed; NOT applied anywhere but the disposable test database)

**What this folder is.** The forward migration `SCHEDULING-SCOPE.md` §1.3 lists (49 items; A4 withdrawn), written and rehearsed at G4.

**Why it's here and not in `prisma/migrations`:**
- Prisma reads only `prisma/migrations`, so nothing in this folder is ever applied by `migrate deploy`, CI's test-database replay or anyone's dev server.
- `.sql.pending` follows the repo's convention for SQL kept for reference and not runnable.
- The tests are named `.pending`, which keeps them out of the unit run, CI's database job and the coverage check.

| File | What it is |
|---|---|
| `migration.sql.pending` | the forward migration, exactly as rehearsed |
| `schema.prisma.pending` | the full `schema.prisma` that matches it. The rehearsal's replay asserts the migrated database equals this file |
| `scheduling-g4.integration.test.ts.pending` | the G4 database tests: D1–D9, X1–X4, X6, X7 and X9 (database parts), X13 |

**Not touched:**
- the applied migration `20261215000000_daali_r1_event_series`;
- migration history;
- `prisma/schema.prisma`;
- the generated client;
- `runCommand`.

## Why the migration cannot go to the dev database on its own

The migration renames `occurrenceDate` to `slotDate` and drops six series columns. Today's generated Prisma client still has `occurrenceDate`. Any event query that does not name its columns reads or returns the whole row, `occurrenceDate` included. R1's `publishSeries` writes the dropped series columns.

**Applied alone, to a database the running app uses, parts of localhost:3010 would fail** with "column does not exist". Read from the code on Dec 19, these whole-row queries are in:
- `cancelEvent`;
- `closeEvent`;
- flyer attach and replacement (`eventFlyerWrite`, `confirmFlyerReplacement`);
- `publishSeries`.

Pages whose queries name their columns would keep working.

So the dev-database step must apply, together and in one step:
- this migration;
- `schema.prisma.pending` as `prisma/schema.prisma`;
- a regenerated client;
- the code that matches them (R1's series code moved to rules, slots and exceptions; G5 engine and G6 commands).

That is the order the scope's gates already have (G4a yes, then G5, G6). Her yes at G4a is asked on that basis.

## How it was rehearsed (G4, Dec 19, 2026)

Everything ran on the disposable test container only. Evidence: `daali-backups\m1a-scheduling-g4-213-2026-12-19\`.

1. **Full replay of all 44 migrations, with the drift check:** `scripts/test-db.mjs up` from a throwaway worktree, with this migration placed in `prisma/migrations` and the pending schema as `schema.prisma`. The migrated database matches the pending schema.
2. **Catalog read:** `pg_constraint`, `pg_index`, `pg_trigger`, `pg_policies`, columns, enums, table and function privileges. Every item of scope §1.3 is present, gone or changed as listed.
3. **The G4 database tests: 21 of 21 pass.**
4. **Deliberate breaks:** each of the three triggers was switched off in turn, and the tests that rest on it failed:
   - slot guard: 4 tests;
   - rule guard: 2 tests;
   - exception guard: 5 tests.

   Each trigger was switched back on afterwards.
5. **M1–M4 (scope §1.4, check 2), through the real path, `prisma migrate deploy`, on copies of a database at R1's 43 migrations:**
   - **one series row:** refused;
   - **one series date:** refused. Its series row must exist too, because of R1's foreign key, so both counts show;
   - **one draft holding a repeat:** refused.

   Each refusal names the three counts. The schema (`pg_dump`, with the per-run `\restrict` token excluded) and the rows are identical before and after.

   **A fault injected midway** (after the series, rules and events changes) leaves the schema and rows identical, so Prisma applies the file as one transaction; the enum value added at the top is rolled back too. A clean copy migrates.
6. **Operational note:**
   - **What a refusal leaves behind:** Prisma records the migration as started and not finished in `_prisma_migrations`, as for any failed migration.
   - **What that means on a real database:** the next `migrate deploy` is then blocked until `prisma migrate resolve --rolled-back 20261219000000_daali_scheduling_rules` is run, which is a write to migration history.
   - **Approval:** that resolve step would need her approval like any history change.
   - **How the preflight avoids it:** it runs first, so the in-migration check is the second line of defence, not the first.

**One defect found and fixed during the rehearsal.** The first draft of the relaxed `daali_event_series_ending_valid` let a row with no ending but a count through: a CHECK passes on NULL, and `NULL = 'AFTER_COUNT'` is NULL. Test D1 caught it. Each branch now tests `"ending" IS NOT NULL` first, and the fresh replay and all 21 tests pass. The first-run outputs are kept in the evidence folder.

**Small points of method, for her information:**
- **Enum comparisons:** Postgres cannot use an enum value inside the transaction that adds it, so the CHECKs and triggers compare the rule kind as text (`"kind"::text = 'ONE_DATE'`). The enum still gains `ONE_DATE` exactly as §1.3 S1 says.
- **Function privileges:** the four new functions are not executable by PUBLIC, anon or authenticated (verify-containment check 5). The CHECK helper is executable by `service_role`.
- **Where the database tests ran:** the command-level halves of D6/D7 (through `updateEvent` and `cancelEvent`) run at G6, once the client knows the new columns. At G4 the same changes were made in SQL.
