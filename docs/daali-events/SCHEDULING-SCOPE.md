# Scheduling: final scope and decision table (DOCUMENT ONLY, for approval)

Written for Daaliyah, Dec 16, 2026, under §12.202. **Revised under §12.204** to close the two gaps of §12.203 and record her "Add more dates" ruling. The previous version (SHA256 `03c23fc4…40c6dd`) is kept beside this file as `SCHEDULING-SCOPE-previous-03c23fc4.md`, and `CHANGES.md` lists exactly what changed.

**This document replaces `R1-SCOPE.md`.** The version it replaces is `daali-backups\m1a-ci-coverage-187-2026-12-14\R1-SCOPE.md` (SHA256 `8913a077…fe3195`). That document stays where it is as the record of what R1 was built to.

**Sources:**
- her rulings in §12.202 (the "Proposed ruling" column, all 26 decisions, plus items A, B and C);
- her rulings in §12.204 (migration safeguards; "Add more dates" all or nothing), and the schedule-exceptions evaluation she asked for there;
- `ASSESSMENT.md` (`daali-backups\m1a-assess-200-2026-12-16\`, SHA256 `937d1ca6…34cb`);
- R1 as built at `085a8e1`, and its applied migration `20261215000000_daali_r1_event_series`.

Where this document differs from `ASSESSMENT.md`, §12.202 governs, and the difference is named where it occurs.

**What is not authorized:**
- No code, migration file, SQL, database change, Docker change or R2 work was done for this document.
- Nothing in it is built until she approves it.
- The scheduling interface (section 8) stays open until she supplies the approved mockup.

**Recorded, as she directed:**
- **Local database result.** The local database suite result on `085a8e1` stands at 820 of 821 until a successful run is demonstrated.
- **GitHub CI.** GitHub CI on `085a8e105c4f3b76b2308a76d12b1650dd198641` remains subject to her verification.
- **Docker.**
  - Docker Desktop is not restarted.
  - The local clock and container restart behaviour stay as documented in §12.183.
  - **A correction to my §12.200 reply:** I said the container's restart setting would bring the dev database back after a Docker Desktop restart. §12.181 and §12.182 show that it did not, and the restart did not fix the clock. The design session was right.

---

## One-page summary

**The model, in one line:**
- each date is an ordinary event, whose id, link and registrations never change;
- each date was made for one **slot** (rule, day, local start time), which never changes;
- **when it actually happens** (`startsAt`, `endsAt`) is separate, and the organizer may change it.

**Rules as rows.**
- One new table, `daali_event_series_rules`, with one start time per row.
- The rule leaves the series row. The series keeps the owner, the time zone, the overall ending and the actor stamp.
- **The rule row holds only the recurrence rule.** Unticked dates and clock-change answers are no longer on it (revised under §12.204, section 2.7).
- A forward migration on 0 rows removes, relaxes, re-creates and adds named items of the applied R1 migration. All 49 items (22 series, 4 events, 23 new) are listed in section 1.3; nothing there is hidden in "and so on".

**Schedule exceptions (new, §12.204, section 2.7).**
- Every unticked date and every clock-change answer, whether given before or after publishing, is one row in a new table, `daali_event_series_slot_exceptions`, keyed to its slot (rule, day), with who acted and when.
- The rows are never edited or deleted. A restored date or a changed answer is recorded by withdrawing the old row, which keeps the history.
- A slot can't be both skipped and created. The commands check under the series lock, and two database triggers refuse it even if a command is wrong.
- I compared this with lists on the rule row that may only grow, and with marking skipped slots as event rows. I recommend the table (2.7.1).

**Migration safeguards (new, §12.204, section 1.4).**
- "Unexpected" means any series row, any series date or any draft holding a repeat choice.
- A read-only preflight runs immediately before her migration approval is asked, and the migration itself refuses to run, before changing anything, if any of the three exists.
- If any are found, everything stops and a preservation strategy is put to her. Nothing is deleted, reset or changed.
- **Her dev database right now (read only, Dec 16, 23:25 UTC): 0 series rows, 0 series dates, 0 drafts holding a repeat.**
- Until that migration, she should not publish a repeating event on localhost:3010 unless she means to. One would make the migration stop for her decision.

**Duplicates and overlaps.** These are two separate protections.
- **The database refuses the same slot twice, across all rules of a series.** It does this through uniqueness on (series, slot day, slot start time). The slot's start time is copied from its rule when the date is created and is held to it by the database.
- **Overlaps that are not exact duplicates** are refused by the planner and the commands, using actual times. A command checks them while it holds the series row (section 2).
- **A trigger guards the four slot fields only:** series, rule, slot day and slot start time. Rescheduling, cancelling and replacing a rule touch none of them; one test covers each.
- **Rule rows are never edited, except to end them at a date**, and a second trigger enforces that. A rule row that dates refer to cannot be deleted.

**Bulk publishing.**
- `publishSeries` creates every date in a fixed number of statements, whatever the number of dates. `runCommand` is unchanged.
- The existing assertions stay untouched.
- A new failure-injection test breaks creation at three points and proves complete rollback each time.
- Links, configurations, ownership, idempotency and authorization are preserved, each by a named mechanism and test (section 3).

**Limits.** These are initial settings, passed in and never read from billing.
- There is no lifetime limit.
- A series may have at most 60 upcoming dates, in publishing and in "Add more dates", counted under one lock on the series row, with a concurrency test.
- Dates are bookable at most 12 months ahead.
- The per-publish limit is set by measurement, and is a production-readiness item until it has been validated under production-like conditions.
- **The database backstop is 400 for "after N dates"** (section 4.4).

**Two corrections to `ASSESSMENT.md`, from rulings 5 and 21:**
- The slot now also stores its start time, so each date has a third unchanging slot field (ruling 5).
- `src/db/eventSeries.ts` is **not** byte-identical. Refusing an invalid repeat at publish (ruling 21) changes its 3-line switch, so that a draft holding any `repeat` goes to `publishSeries`, which refuses it with a message. The publish route itself is unchanged.

**R6, "this and following".**
- The mechanism is shared with R5 and is small.
- R6 as a whole is **not reduced**. Registrations, overridden dates, cancelled dates and guest emails each need a ruling first. Section 6 gives a size and nine open questions.

**"Add more dates" (ruled, §12.204).** All or nothing. A request for more dates than the room left is refused, with the number that can still be added shown, and the organizer can revise the selection. Nothing is ever partly created (section 4.2).

**Still open:** the scheduling interface (section 8, waiting for her mockup), R6's questions (section 6) and section 10.

---

## The 26 decisions as ruled (§12.202), with what this scope does for each

| # | Decision | Ruled (§12.202) | Where in this scope |
|---|---|---|---|
| 1 | One engine | Accept: R1 is it | 1, 9 |
| 2 | Rule shape | Accept: rows, now, one start time per row | 1 |
| 3 | Several weekdays | Accept: first release | 1.1 (`weekdays`) |
| 4 | Times by weekday | Accept: several rule rows | 1.1 |
| 5 | Two sessions on one day | Accept, adding: the slot stores its local start time, unchanging, so the database refuses the same session created by two rules. The first release's commands still refuse two sessions on one day | 2.1, 2.2 |
| 6 | Hand-picked dates | Accept: "one date" rows. The ending may be empty for a hand-picked-only schedule, stated as a relaxation | 1.1, 1.3 (R-items) |
| 7 | Every two weeks, after N | Accept: keep | 1.1 |
| 8 | No end | Accept: later | not built |
| 9 | Limits | Accept as initial settings passed in, never from billing. Per-publish limit by measurement, validated before launch. Upcoming limit enforced in publishing and "Add more dates", concurrently, under one series lock. Backstop defined before migration approval | 4 |
| 10 | Automatic generation | Accept: later, no system actor | 2.6 |
| 11 | Dates created on page view | Accept: no | 2.6 |
| 12 | Placement | Accept as direction. Never a mandatory step for one-time events. Screens open until her mockup | 8 |
| 13 | Date preview and time zone | Accept, subject to the mockup | 8 |
| 14 | Entitlements | Accept: later, request boundary only | 4.1 |
| 15 | Flyer reading a schedule | Accept: later, never through a NEVER command | not built |
| 16 | Line endings | Done, `085a8e1`. Her CI check pending. Local 820/821 until a successful run is shown | the recorded lines above |
| 17 | Rename `occurrenceDate` to `slotDate` | Accept | 1.3 |
| 18 | Slot trigger | Accept, slot fields only. No interference with rescheduling, cancellation or rule replacement, with a test each | 2.3 |
| 19 | Rules never edited in place | Accept, clarified: a rule may be ended at a date and nothing else on it changes. A referenced rule row cannot be deleted | 2.4, 2.5 |
| 20 | R1's flat `repeat` shape stays valid | Accept | 5.3 (N11, N12), 9 |
| 21 | Invalid `repeat` refused at publish | Accept | 3.4, 5.3 (D11) |
| 22 | Bulk inserts | Accept, without modifying `runCommand`. Assertions untouched. A failure-injection rollback test. Links, configuration, ownership, idempotency and authorization preserved | 3 |
| 23 | Same start refused; overlap refusal tested | Accept, across rules as well as within one | 2.2, 5.3 |
| 24 | Moving a date checked against neighbours | Accept: in R5. Moving keeps the id, link and registrations | 2.2, 2.3 |
| 25 | Upcoming count excludes cancelled and ended | Accept | 4.2 |
| 26 | Docker clock | Do not restart; keep documented | the recorded lines above, 7 |
| A | Email queue ordering under backward clock steps | A production-readiness item, report only | 7.1 |
| B | R6 reassessed with registrations, overrides and cancellation | | 6 |
| C | Scheduling interface open until her mockup | | 8 |
| §12.204-1 | Schedule exceptions | To be evaluated, not approved: a separate table in place of relaxing rule immutability, with six guarantees | 2.7 (evaluation and recommendation) |
| §12.204-2 | Migration safeguards | Ruled: a read-only preflight before her approval **and** a database check in the migration. If records are found, stop and present a preservation strategy; nothing deleted, reset or changed | 1.4, 9 |
| §12.204-3 | "Add more dates" | Ruled: all or nothing; over capacity refused, the room left shown, selection revisable; no partial creation | 4.2 |

---

## 1. Rules as rows

### 1.1 The rules table: `daali_event_series_rules`

One row per rule, with one start time per row. Rows are created only when a series is published (or by R4's "Add more dates"). A draft's choice stays in its details document until publish, as in R1, so **every rule row belongs to a published series.**

| Column | Type | Meaning |
|---|---|---|
| `id` | text, primary key | |
| `seriesId` | text, FK to `daali_event_series`, ON DELETE RESTRICT | which schedule |
| `kind` | enum `daali_series_frequency`, gaining `ONE_DATE` | every day, weekly, every two weeks, monthly by weekday, monthly by date, one date (hand-picked) |
| `weekdays` | `smallint[]`, may be null | weekly and every-two-weeks rules only: the days (0 = Sunday … 6 = Saturday) |
| `monthWeek` | enum `daali_series_month_week`, may be null | monthly by weekday only, as in R1 |
| `anchorDate` | date | the rule's first day. For "one date", the date itself. For every two weeks, it fixes which weeks |
| `startTime`, `endTime` | text `HH:MM`; `endTime` may be null | one session's local times, as in R1 |
| `endsBefore` | date, may be null | **the only column that may ever change.** The rule makes no slot on or after this day (section 2.4) |
| `sortOrder` | int | display order |
| `createdAt` | timestamp | |

**Why one start time per row:**
- Each rule makes at most one session a day.
- So a rule and a day name exactly one slot. That is the key every date (U1) and every schedule exception (2.7) is filed under.
- Times by weekday, same-day sessions and mixed patterns are each just more rows.

**The rule row holds only the recurrence rule (revised under §12.204).** R1's unticked dates and clock-change answers are not on it. Every one of them, given before or after publishing, is a row in the schedule exceptions table, keyed to its slot (section 2.7).

### 1.2 What leaves the series row, and what stays

| Series column | Becomes |
|---|---|
| `frequency`, `monthWeek`, `startTime`, `endTime` | **leave**, re-created on the rule row |
| `skippedDates`, `timeChoices` | **leave**, re-created as one row per slot in the schedule exceptions table (2.7) |
| `id`, `ownerUserId`, `timezone`, `actorKind`, `actorUserId`, `createdAt` | stay unchanged |
| `firstDate` | stays: the schedule's earliest slot day across all rules, used by the ending check |
| `ending`, `endingCount`, `endingDate` | stay, applying to the whole series. `ending` becomes nullable (hand-picked-only schedules, ruling 6) |

### 1.3 Every item of the applied R1 migration, and what a forward migration does to it

The applied migration is **not edited.** Everything below is a **new forward migration**, written only after this scope and her mockup are approved, and applied only with her separate yes.

The migration runs on 0 rows. Read only on Dec 16 at 23:25 UTC, her dev database had 0 series rows, 0 series dates and 0 drafts holding a repeat. **It refuses to run, before changing anything, if any of the three exists** (A24, section 1.4).

Kinds:
- **REMOVAL**: a guarantee the database gives today and will no longer give.
- **RELAXATION**: a guarantee kept, but weaker.
- **RE-CREATION**: dropped here and created again, equivalently or more strictly, on the rule row or the exceptions table.
- **ADDITION**: new.
- **KEEP**: unchanged.

**Series table, R1 items:**

| # | Applied R1 item | Action | Kind |
|---|---|---|---|
| S1 | enum `daali_series_frequency` (5 values) | kept and used by the rule's `kind`. Gains `ONE_DATE`, which **cannot be undone** | ADDITION (irreversible) |
| S2 | enum `daali_series_month_week` | used by the rule's `monthWeek` | KEEP |
| S3 | enum `daali_series_ending` | kept on the series | KEEP |
| S4 | column `frequency` (NOT NULL) | dropped from series; rule's `kind` | RE-CREATION |
| S5 | column `monthWeek` | dropped; on rule | RE-CREATION |
| S6 | column `startTime` (NOT NULL) | dropped; on rule | RE-CREATION |
| S7 | column `endTime` | dropped; on rule | RE-CREATION |
| S8 | column `skippedDates` | dropped. Each unticked date becomes one `SKIP` row in the exceptions table (A15), keyed to its slot. *Revised: was "on rule"* | RE-CREATION |
| S9 | column `timeChoices` | dropped. Each clock-change answer becomes one `CLOCK_CHOICE` row in the exceptions table (A15), keyed to its slot. *Revised: was "on rule"* | RE-CREATION |
| S10 | columns `id`, `ownerUserId`, `firstDate`, `timezone`, `endingCount`, `endingDate`, `actorKind`, `actorUserId`, `createdAt`, primary key | unchanged | KEEP |
| S11 | column `ending` NOT NULL | NOT NULL dropped: empty means "hand-picked dates only". The database cannot see the rules from the series row, so **"empty only when every rule is a one-date rule" is held by the command, with a test**, not by the database | **RELAXATION** |
| S12 | CHECK `daali_event_series_ending_valid`: "after N" is 2 to 12 | becomes: "after N" is **2 to 400** (section 4.4); "on a date" unchanged; or no ending at all | **RELAXATION** (upper bound from 12 to the backstop, and empty allowed) |
| S13 | CHECK `…_month_week_matches` | dropped; on rule, with `ONE_DATE` and weekdays rules added | RE-CREATION |
| S14 | CHECK `…_start_time_format` | dropped; on rule | RE-CREATION |
| S15 | CHECK `…_end_time_format` | dropped; on rule | RE-CREATION |
| S16 | CHECK `…_end_not_start` | dropped; on rule | RE-CREATION |
| S17 | CHECK `…_skipped_dates_valid`: at most 200, no nulls, **and the first date never skipped** | *Revised.* It has three parts:<br>• **No nulls:** `slotDate` is NOT NULL on an exception row (A15).<br>• **The first date never skipped:** the series' first date always has an event once published, and the exception guard refuses a `SKIP` for any slot that has an event (A22). So the database holds this again for published series, which the previous version had to give up. Before publishing, the draft validator holds it, as today (R1's tests "the original date cannot be unticked" and "refused: the original date unticked", unchanged).<br>• **At most 200:** dropped. There is no list to bound. Skips can only be recorded by commands, for slots inside the 12-month horizon, and a rule makes at most 366 slots a year. | RE-CREATION **with one REMOVAL** (the 200 bound) |
| S18 | CHECK `…_time_choices_object` (object, at most 16 KB) | dropped. A clock-change answer becomes typed columns with their own CHECKs (A17), so no JSON shape or size bound is needed. *Revised: was "on rule, per rule"* | RE-CREATION (stricter) |
| S19 | CHECK `…_timezone_present` | unchanged | KEEP |
| S20 | CHECK `…_actor_user_present` | unchanged | KEEP |
| S21 | index `daali_event_series_ownerUserId_idx` | unchanged | KEEP |
| S22 | RLS on, REVOKE from PUBLIC/anon/authenticated, GRANT to service_role, containment block | unchanged on series. **The same set is added for the rules table,** and the new migration ends with its own containment block covering it | KEEP + ADDITION |

**Events table, R1 items:**

| # | Applied R1 item | Action | Kind |
|---|---|---|---|
| E1 | column `occurrenceDate` | **renamed `slotDate`** (ruling 17) | RENAME |
| E2 | column `seriesId`, FK to series ON DELETE RESTRICT | unchanged | KEEP |
| E3 | CHECK `daali_events_series_pair`: series and date both set or both empty | dropped; re-created over **all four slot fields**: `seriesId`, `seriesRuleId`, `slotDate`, `slotStartTime` all set or all empty | RE-CREATION (wider) |
| E4 | unique `(seriesId, occurrenceDate)`: one date per series per day | dropped. **The database no longer refuses two dates on one day of a series.** It is replaced by U1 and U2 below. "One session a day" stays in the first release, held by the commands (ruling 5) | **REMOVAL** |

**New items:**

| # | New item | Kind |
|---|---|---|
| A1 | table `daali_event_series_rules` (1.1), with its own RLS, revoke, grant and containment | ADDITION |
| A2 | rules: CHECK `kind` and its fields agree. Weekly and every-two-weeks rules have 1 to 7 distinct weekdays in 0–6, and every other kind has none. `monthWeek` is present only for monthly by weekday. *Revised: the part about a one-date rule's skipped dates moved to A22* | ADDITION |
| A3 | rules: `startTime`/`endTime` format, and end not equal to start (re-created S14–S16) | RE-CREATION |
| A4 | ~~rules: `skippedDates` and `timeChoices` with their bounds~~ **Withdrawn in this revision.** The rule row has no list columns; replaced by A15–A23 | — (not built; not counted) |
| A5 | rules: CHECK `endsBefore` is null or later than `anchorDate` | ADDITION |
| A6 | rules: unique `(id, seriesId, startTime)`, the target of A9 | ADDITION |
| A7 | events: column `seriesRuleId` | ADDITION |
| A8 | events: column `slotStartTime` (text `HH:MM`) (ruling 5) | ADDITION |
| A9 | events: composite FK `(seriesRuleId, seriesId, slotStartTime)` → rules `(id, seriesId, startTime)`, ON DELETE RESTRICT. One reference proves three things: **the date's rule belongs to its series; its slot start time is its rule's start time; and a rule that dates refer to can't be deleted** | ADDITION |
| A10 | events: unique **U1** `(seriesRuleId, slotDate)`: one slot per rule per day; the key "Add more dates" and a future generator skip on | ADDITION |
| A11 | events: unique **U2** `(seriesId, slotDate, slotStartTime)`: **the same session can't exist twice in a series, whichever rules made it** | ADDITION |
| A12 | events: index `(seriesId, startsAt)`: lists sorted by when dates really happen | ADDITION |
| A13 | events: trigger **slot guard** (section 2.3) | ADDITION |
| A14 | rules: trigger **rule guard** (section 2.4) | ADDITION |
| A15 | table `daali_event_series_slot_exceptions` (2.7.2), with its own RLS, revoke, grant and containment | ADDITION |
| A16 | enums `daali_series_exception_kind` (`SKIP`, `CLOCK_CHOICE`) and `daali_series_clock_pick` (`EARLIER`, `LATER`). Enum values can't be removed later | ADDITION (irreversible) |
| A17 | exceptions: CHECK kind and fields agree. A `SKIP` has no choice columns. A `CLOCK_CHOICE` answers the start, the end or both; each side is a time **or** a pick, never both; times are `HH:MM` (re-creates S18, typed) | RE-CREATION (stricter) |
| A18 | exceptions: CHECK `actorUserId` present (as S20). The three withdrawn columns are all set or all empty, and `withdrawnAt` is not before `createdAt` | ADDITION |
| A19 | rules: unique `(id, seriesId)`, the target of A20 | ADDITION |
| A20 | exceptions: composite FK `(seriesRuleId, seriesId)` → rules `(id, seriesId)` ON DELETE RESTRICT; `seriesId` FK → series ON DELETE RESTRICT. An exception's rule belongs to its series, and a rule or series with exceptions can't be deleted | ADDITION |
| A21 | exceptions: partial unique `(seriesRuleId, slotDate, kind) WHERE withdrawnAt IS NULL`: **at most one live skip and one live clock-change answer per slot** | ADDITION |
| A22 | exceptions: trigger **exception guard** (2.7.4). Rows are never deleted; the only update is withdrawing, once. A `SKIP` is refused for a slot that has an event. Withdrawing a `CLOCK_CHOICE` is refused once its slot has an event. An exception is refused before its rule's `anchorDate`, and on any other day for a one-date rule. It takes the rule-row lock first | ADDITION |
| A23 | events: the slot guard (A13) **widened**: it also runs on INSERT and when the slot is first set, refusing a slot that has a live `SKIP`, after taking the same rule-row lock | ADDITION (widens A13) |
| A24 | migration: the **safeguard check** (1.4). It locks the series, events and drafts tables, refuses to continue if any series row, series date or draft holding a repeat exists, and only then changes anything | ADDITION |

**Rehearsal before her yes:**
- The migration is rehearsed on the test database.
- A catalog read (`pg_constraint`, `pg_index`, `pg_trigger`, `pg_policies`) shows every item above is present, gone or changed as listed.
- One test per CHECK, unique, FK and trigger shows the bad row refused (section 5.3).
- Only then is her separate yes asked for the dev database, with the usual safeguards: backup with checksum, containment before and after, and her records fingerprinted.

### 1.4 Migration safeguards (new, ruled in §12.204)

**"Unexpected" means any of these three.** The migration expects none of them.

| # | Record | Counted as |
|---|---|---|
| U-a | **series rows** | every row of `daali_event_series` |
| U-b | **series dates** | every row of `daali_events` with `seriesId` or `occurrenceDate` set |
| U-c | **drafts holding a repeat choice** | every row of `daali_event_drafts` whose `details` has a `repeat` key, valid or not |

Drafts holding a repeat would not break the migration technically, because R1's flat shape stays valid (ruling 20). They are still "unexpected" by her definition. Finding one means someone used R1's repeat question, and she decides what happens to it.

**Her dev database, read only, now** (`dev-db-readonly-counts.txt`, one READ ONLY transaction, Dec 16 23:25:20 UTC by the database clock):

| U-a series rows | U-b series dates | U-c drafts holding a repeat |
|---|---|---|
| **0** | **0** | **0** |

**Check 1: the read-only preflight, immediately before her migration approval is asked.**
- The same three counts, in one READ ONLY transaction, on the database the migration is about to run on.
- Run as the last step before the approval request, and its output and checksum are put in that round's evidence.
- **Any count above 0: stop.** Her approval is not asked. A preservation strategy is put to her instead (below).

**Check 2: the database-level check inside the migration (A24).**
- It runs before any other statement.
- The migration takes `SHARE ROW EXCLUSIVE` locks on `daali_event_series`, `daali_events` and `daali_event_drafts`. That stops new rows arriving between the check and the changes, while reads continue.
- It then counts U-a, U-b and U-c, and if any is above 0, it raises an exception that names the three counts. That ends the migration with nothing changed.
- **It must run in the same transaction as every change after it.**
  - The rehearsal confirms this on the test database. A fault is forced after the check and partway through the changes, and the catalog and the rows must be exactly as before.
  - If the migration tool does not already run the file as one transaction, the file wraps itself explicitly.
- **Rehearsal tests:** one for each of U-a, U-b and U-c (insert one, run the migration, it refuses, and nothing has changed); and one with all three at 0, where it proceeds.

**If anything is found: stop and present a preservation strategy, with no deletion, reset or change.** What would be put to her, for her choice, and only then written:
- **The exact records:** each found row, by id, with its event title, owner, status, dates and registrations count, taken read only.
- **Option P1, keep and convert:**
  - a data-preserving migration builds each existing series' rule row from its R1 columns;
  - it turns its `skippedDates` and `timeChoices` into exception rows, recorded as `AT_PUBLISH` with the series' own actor stamp and creation time, because that's when they were chosen;
  - it fills each date's `seriesRuleId`, `slotDate` and `slotStartTime` from the series;
  - event ids, links, registrations and drafts are unchanged;
  - it is rehearsed on a copy of exactly those records first, with a before and after fingerprint.
- **Option P2, keep as is and wait:** the migration is not applied until she decides what those events should be.
- **Drafts holding a repeat (U-c):**
  - they are left exactly as they are, since the flat shape stays valid;
  - they are listed so she knows they will publish as a series after the change.
- **Never offered:** deleting, cancelling, resetting or editing any found record as a side effect of the migration.

**Meanwhile.** R1's "Does this event repeat?" is live on localhost:3010. Publishing a repeating event there before the migration would create a U-a and U-b record, and the migration would stop for her decision. Nothing would be lost. **If she doesn't intend that, she shouldn't publish a repeating event on localhost until the migration has been applied.** Test runs use only the disposable test database and never leave records in hers.

---

## 2. Occurrence identity, duplicates, overlaps and immutable rules

### 2.1 The three layers

| | What it is | Columns | May it change? |
|---|---|---|---|
| **Identity** | the date itself: its id, public link, guests, RSVPs, emails | `daali_events.id`, `slug`, registrations' `eventId` | **never** |
| **Slot** | what it was made for: series, rule, day, local start time | `seriesId`, `seriesRuleId`, `slotDate`, `slotStartTime` | **never**; guarded by the database (2.3) |
| **When** | actual start and end | `startsAt`, `endsAt` | yes, by the organizer (today's `updateEvent`; checked against neighbours in R5) |

### 2.2 Duplicates and overlaps: two protections

**Exact duplicates, across rules: the database refuses them.**
- **The example from §12.202:** "every Tuesday at 6 PM" and a hand-picked "Tue Jan 6 at 6 PM" would both make the slot (series, Jan 6, 18:00). U2 refuses the second, whichever command or bug tries to insert it.
- **Two different rules with the same weekday and time** collide on U2 in the same way.
- **The slot start time can't drift from its rule.** It is copied from its rule's `startTime`, and the composite FK A9 makes any other value impossible.
- **A cancelled date keeps its slot,** so U1 and U2 refuse to recreate it.
- **A moved date also keeps its slot,** so U1 and U2 refuse to recreate it beside itself.

**Overlaps and same-day sessions: the planner and the commands refuse them, using actual times.** A uniqueness rule can't express "these two time ranges overlap", so this is not a database guarantee. The definition:
- Two sessions overlap if each starts before the other ends.
- A session with no end time occupies its start instant.
- **Two sessions with the same start instant always overlap, with or without end times.** R1's check misses this case today: it compares an end with the next start, so two equal starts with no end pass.
- Cancelled dates are ignored.
- **First-release rule (ruling 5):** no two non-cancelled dates of a series start on the same local day, in the series' time zone.

**Where the check runs, and what it holds while it runs:**

| Where | What it checks | What it holds |
|---|---|---|
| Planner, pure code (editor preview, and again on the server) | all planned dates of all rules against each other | nothing: no database |
| `publishSeries` (first release) | the recomputed plan, inside the transaction | No series exists yet, so nothing else can add dates to it. Two publishes of the same draft are already made into one by the address claim and the first date's state (R1's "duplicates" test, unchanged). U1 and U2 hold the exact-duplicate guarantee underneath |
| R4 "Add more dates" | new dates against each other, **and against the actual times of every non-cancelled existing date**, so a moved date is respected | `SELECT … FOR UPDATE` on the series row, **taken first**, before any date is read, and held until commit |
| R5 moving one date (ruling 24) | the new times against every other non-cancelled date | the same series-row lock. `updateEvent` stays byte-identical until R5, so R5 needs its own approved change. **Until then, nothing checks a moved date** (a gap recorded in `ASSESSMENT.md` §2, unchanged) |

**Every writer that adds or moves dates of a series takes the series row first.** So they queue behind each other, and the lock order (series, then events) can't deadlock.

**What the actual-time check catches that slot uniqueness can't.** In R5 or R6, suppose a 6 PM rule is ended and replaced by a 7 PM rule, and an old date has already been moved to 7 PM. A new 7 PM date on that day has a different slot (18:00 vs 19:00), so U2 lets it through. The actual-time check refuses it.

### 2.3 The slot guard trigger (A13)

**What it guards: exactly four columns on `daali_events`:** `seriesId`, `seriesRuleId`, `slotDate`, `slotStartTime`. Nothing else.

**The rule, `BEFORE UPDATE` on `daali_events`:**
- If all four were empty, the update may set all four together, once. This is how `publishSeries` turns the host's own draft event into the first date. Setting some but not all is already refused by the pair CHECK E3.
- If they were set, each must stay exactly as it was (`IS NOT DISTINCT FROM`). Otherwise the update is refused with "a date's slot never changes".
- It compares values, not which columns the statement names. So an update that rewrites the same values passes.

**Widened under §12.204 (A23), on INSERT, and on the one UPDATE that first sets the slot:**
- It first takes the lock on the slot's rule row (`SELECT … FOR UPDATE`; reading under lock changes nothing on the row, so the rule guard isn't involved).
- It then refuses the row if a **live `SKIP`** exists for (`seriesRuleId`, `slotDate`): "this date was skipped by the organizer".
- Updates that don't set the slot (rescheduling, cancelling, every other edit) never reach this check and take no rule lock.

**What it does not interfere with:**

| Legitimate action | What it changes | Guard's effect | Test |
|---|---|---|---|
| **Rescheduling** one date (`updateEvent`, today and in R5) | `startsAt`, `endsAt` (and any other field the organizer may edit) | none: no slot field changes | **D6**: move a date that has a confirmed RSVP to another day and time. It succeeds, and the event id, link, registration and slot are unchanged |
| **Cancellation** (`cancelEvent`) | `status` and its cancellation fields | none | **D7**: cancel a date; it succeeds and the slot is unchanged. Inserting the same slot again is refused (U1, U2), so a cancelled date is never recreated |
| **Rule replacement** (R5 "all upcoming", R6) | the old rule's `endsBefore` set; a new rule row inserted; new dates inserted with new slots | none: existing dates' slots are not touched, and new dates are inserts | **D8**: end a rule at a date and add a new rule. Both succeed and every existing date is unchanged |

The negative tests are in D5: changing any one of the four fields is refused, clearing them is refused, and setting all four from empty once is allowed.

**Deletes.**
- The guard does not cover deleting a date.
- No command deletes a published event: `deleteDraft` refuses anything not a draft, published or with dependents (`deleteDraft.ts:99`).
- Cancelling is how a date goes away.

### 2.4 Immutable rules, and how a rule is ended (ruling 19)

**The rule guard (A14), `BEFORE UPDATE` on `daali_event_series_rules`:**
- **Every column except `endsBefore` must stay exactly as it was.** Otherwise the update is refused.
- **`endsBefore` may only be set from empty to a date, or moved earlier.** It may never be cleared or moved later. So ending a rule can't later be undone into slots that were promised not to exist. Re-extending a schedule is done by adding a new rule.
- A5 keeps `endsBefore` after `anchorDate`.

**Ending a rule at a date.** It is one update of one column, `endsBefore = D`. From then on, the planner, "Add more dates" and any future generator make no slot for that rule on or after D. The rule row, its existing dates and their slots are otherwise untouched.

**What happens to the rule's existing dates on or after D is not decided by the database.** It is the R5/R6 command's job, and an open question (section 6). The database only guarantees:
- that nothing it holds is silently rewritten;
- that a replacement rule can't recreate an existing slot.

**Rule replacement** is: end the old rule at D, insert a new rule from D, and plan its dates through the same path as "Add more dates", under the series lock.

### 2.5 Deleting rule rows

- **A rule row that any date refers to can't be deleted:** the composite FK A9 is ON DELETE RESTRICT. Test D9.
- **A series can't be deleted while it has dates or rules.** The existing FK E2 is RESTRICT, and the new rules→series FK is RESTRICT.
- **A rule row or series with schedule exceptions can't be deleted** either (A20, RESTRICT), and exception rows themselves are never deleted (A22).
- **No command deletes rule rows.**

### 2.6 Automatic generation (deferred, ruling 10)

**Reserved now:**
- the slot fields;
- U1 and U2;
- the slot guard;
- `endsBefore`;
- the schedule exceptions table (2.7).

**Deferred:**
- A future job would walk each live rule, skip every slot that exists (U1) or has a live `SKIP` (2.7), take the series lock and respect the limits. It is the same path as "Add more dates".
- It can't create a date on a clock-change night unless a live `CLOCK_CHOICE` answers that slot. Otherwise the date waits for the organizer, as at publish.
- No public page view writes anything (ruling 11).
- No system actor is added now.

### 2.7 Schedule exceptions: skipped dates and clock-change answers (new, §12.204)

**The gap (§12.203, gap 1).** The previous version froze each rule's unticked dates and clock-change answers on the rule row at publish. "Add more dates" will later offer new dates to tick or untick, and may reach clock-change nights beyond the first dates. The scope didn't say where those later decisions go. Unrecorded, a declined date could be offered or created again.

#### 2.7.1 The options, compared

| | (a) Lists on the rule row that may only grow | (b) **One exceptions table for every decision, keyed to the slot** | (c) Exceptions table for decisions after publishing only | (d) Skipped slots as event rows with a "skipped" status |
|---|---|---|---|---|
| Published rule unchanged | **No.** The rule guard must allow two columns to grow, which reopens what ruling 19 closed ("nothing else on it changes") | Yes. The rule row holds only the recurrence rule | Yes | Yes |
| One place for each kind of fact | Yes | **Yes** | **No.** A skip lives on the rule row or in the table, depending on when it was made: the design session's caution in §12.204 | Yes |
| Who acted and when, per decision | No. A list entry has no actor or time | **Yes**, on every row | After publishing only | Partly: events have no actor stamp (R1-SCOPE 3.5) |
| Restoring a skipped date, with a record | Impossible: the list can only grow. It would need a second "restored" list | **Yes.** The skip is withdrawn, and the row keeps who and when | Mixed by place | Status change on an event row |
| Changing a clock-change answer before its date exists | Impossible without editing the list | Yes: withdraw the old row, add the new one; both kept | Mixed | n/a |
| Database refuses "skipped and created" | Needs a trigger reading arrays | Needs triggers across two tables (A22, A23) | Same, in two places | **Yes, by U1 alone**: one row per slot |
| Effect on existing code | Small | One new table, invisible to every existing reader | One new table, plus lists on rules | **Large.** Every page, list, count, My Events, guest route and email reading `daali_events` would see rows that aren't events, and the shared status enum would gain an irreversible value |

**Challenging the separate table against the existing schema.** Its real costs:
- one more table, with RLS, grants and containment;
- three more triggers' worth of logic;
- and the fact that the database can't refuse "skipped and created" with a single unique index, because the facts are in two tables. It takes two triggers, each holding the rule-row lock (A22, A23).

Option (d) is the only one where one unique index does that. But it pays for it by putting non-events into the events table, and every existing reader would have to be checked, with Game Day-style "untouched" proof on each. That is too much for this one guarantee.

Option (a) is the cheapest to build, but it breaks ruling 19, has no actor or time per decision, and can't express a restore.

The table is also consistent with how the schema already records decisions: registrations, the RSVP log and the sign-up log are rows with `actorKind`/`actorUserId`, never lists.

**Recommendation: (b).** One exceptions table holds every skipped slot and every clock-change answer, before or after publishing, keyed to its slot. The rule row holds only the recurrence rule.

**On the two-places caution:** yes, everything lives in one place.
- Before publishing, the choices live in the **draft's** details document, as in R1 (the flat shape stays valid, ruling 20). That is the organizer's working copy, not the published schedule.
- At publish, `publishSeries` turns each of them into an exception row in the same transaction. From then on there is exactly one place.

#### 2.7.2 Table `daali_event_series_slot_exceptions`: columns and keys

| Column | Type | Meaning |
|---|---|---|
| `id` | text, primary key | |
| `seriesId` | text, FK to series, RESTRICT | |
| `seriesRuleId` | text; with `seriesId`, FK to rules `(id, seriesId)`, RESTRICT (A20) | the slot's rule |
| `slotDate` | date, NOT NULL | the slot's day. With the rule, that names exactly one slot, because a rule has one start time |
| `kind` | enum `SKIP` / `CLOCK_CHOICE` (A16) | |
| `startTime`, `startPick` | text `HH:MM` / enum `EARLIER`·`LATER`, both may be null | clock-change answer for the start: a time that exists that night, **or** which of the two instants (A17) |
| `endTime`, `endPick` | the same, for the end | |
| `origin` | text, CHECK `AT_PUBLISH` or `AFTER_PUBLISH` | copied from the draft at publish, or decided later. Text, not an enum, so no irreversible type is added |
| `actorKind`, `actorUserId` | the existing `daali_actor_kind`; text NOT NULL (A18) | **who acted** |
| `createdAt` | timestamp, database default | **when** |
| `withdrawnAt`, `withdrawnByKind`, `withdrawnByUserId` | all null, or all set together (A18) | **who withdrew it and when**: a restored skip, or a replaced clock-change answer |

**Keys:**
- the primary key;
- the two FKs (A20);
- **A21**, a partial unique `(seriesRuleId, slotDate, kind) WHERE withdrawnAt IS NULL`: at most one live skip and one live answer per slot;
- an index `(seriesId, slotDate)` for the planner's read.

**Who acted, exactly:**
- **After publishing:** the human the command resolved and checked: the owner, since every scheduling command is owner-only and NEVER for AI. The time is the database's, inside the command's transaction.
- **At publish:** the publishing human and the publish time. The moment the organizer first unticked the date in the draft was not recorded by R1, and isn't now: draft saves record no actor (R1-SCOPE 3.5). The row records who made it part of the published schedule, and when.

#### 2.7.3 The six guarantees, how each holds, and its test

| # | Guarantee | How it holds | Test |
|---|---|---|---|
| 1 | **A skipped date isn't silently offered or generated again** | The planner excludes every slot with a live `SKIP`. "Add more dates" lists it as "Skipped", never ticked and never counted as new. A request naming it is refused whole. The database refuses creating it (A23) | **X1** "a skipped slot is never offered, planned or created again": skip Jan 20 → the next "Add more dates" plan omits it and shows it as skipped; a request naming it is refused with nothing written; a direct insert of that slot is refused by the database |
| 2 | **Clock-change answers stay with the correct slot** | Keyed (rule, day). A rule has one start time, so the key names one slot. A moved date keeps its slot (2.3), so its answer doesn't follow the new day. Once the date exists, its answer can't be withdrawn (A22), and its actual time embodies it | **X2** "a clock-change answer stays with its slot": answer the Mar 14 slot of rule A → the date is created at the answered time; moving that date to Mar 21 leaves the answer on (A, Mar 14); rule B's Mar 14 slot is still flagged unanswered; withdrawing A's answer is refused |
| 3 | **Skipping an unpublished date is distinct from cancelling a published one** | A skip is an exception row with no event and no guests. A cancellation is the existing `cancelEvent`: the event keeps its slot, its status becomes cancelled and its guests are told. A `SKIP` for a slot that has an event is refused (A22), so a published date can only be cancelled. Cancelling writes no exception | **X3** "skip and cancel are different things": skipping a not-yet-created slot writes one exception and no event; skipping a created date is refused with "cancel this date instead"; cancelling a created date writes no exception and keeps its slot |
| 4 | **Cancelled dates aren't automatically regenerated** | A cancelled date keeps its slot. U1/U2 refuse a second date there, and the planner treats any existing slot, whatever its status, as taken | **X4** "a cancelled date is never regenerated": cancel the Jan 13 date → "Add more dates" doesn't plan it; a direct insert of that slot is refused (extends D7) |
| 5 | **Restoring a skipped date needs an explicit organizer action** | Only one command can withdraw a `SKIP`: "Restore this date" (R4). It records who and when, keeps the old row, and in the same transaction creates the date under the usual checks: limits, overlap, horizon, all or nothing. No other command, and no generator, withdraws a skip | **X5** "only Restore brings back a skipped date": "Add more dates" and a generator pass leave it skipped; Restore withdraws the skip (row kept, withdrawn by and at set) and creates the date; the same Restore over capacity is refused with nothing written |
| 6 | **Concurrent "Add more dates" requests can't create a date another request has just excluded** | Every command that records a skip or creates dates locks the series row first and re-reads live skips and existing slots under the lock. A request whose dates no longer match is refused whole ("the dates changed since you looked") and shown the current list. Underneath, A22 and A23 both take the rule-row lock, so even a command missing its series lock can't leave a slot both skipped and created | **X6** "an exclusion and an add at the same time": two requests on separate connections, released together. A skips Jan 20 while B adds a set that includes Jan 20. In both orders, never both: B refused when A wins; A's skip refused ("already created; cancel instead") when B wins. Repeated with B's series lock removed (deliberate break): the database still refuses |

**Restore is a product choice for her** (section 10). If she doesn't want it in the first release, skips are permanent. Guarantee 5 then holds trivially, and X5 tests that nothing withdraws a skip.

#### 2.7.4 What the three triggers allow and refuse

| Trigger | Allows | Refuses |
|---|---|---|
| **Rule guard** (A14), on rules | setting `endsBefore` from empty, or moving it earlier. Row locks (`FOR UPDATE`) taken by A22/A23, which change nothing | any other change to a rule row, including anything about skips or answers. Rules hold none, so exceptions never need the rule row changed |
| **Slot guard** (A13, widened by A23), on events | setting all four slot fields once, from empty; INSERT of a slot with no live `SKIP`; every update that doesn't touch the slot (rescheduling, cancelling, edits) | changing or clearing a slot; creating a slot that has a live `SKIP` |
| **Exception guard** (A22), on exceptions | INSERT for a slot with no event (taking the rule-row lock first); withdrawing once, from empty, setting all three withdrawn columns | any DELETE; any other UPDATE; a second withdrawal; any new exception for a slot that has an event; withdrawing a `CLOCK_CHOICE` once its slot has an event; an exception dated before its rule's `anchorDate`, on or after its `endsBefore`, or on any other day for a one-date rule |

**Order inside a command, so the triggers agree:** exception rows are inserted **before** the events they describe. So a clock-change answer exists when its date is created, and a skip is in place before any date could take its slot. At publish the order is: series, rules, exceptions, events, then each event's rows.

#### 2.7.5 Locks, per command, in order

**One order everywhere: series row, then rule rows (taken by the triggers), then event and exception rows.** No path takes a rule row and then the series row, so there is no deadlock cycle.

| Command | Locks, in order |
|---|---|
| `publishSeries` | none on the series: it is new and invisible to others until commit. Duplicate publishes are serialized by the address claim, as today. The triggers lock the new rule rows, uncontended |
| R4 "Add more dates" (including dates unticked in its list, recorded as skips) | series row `FOR UPDATE`; then reads rules, live exceptions, existing slots and actual times; then the triggers' rule-row locks as rows are inserted |
| R4 "Restore this date" | series row; then the rule row (trigger) while the skip is withdrawn and the date created |
| Answering or changing a clock-change answer for a date not yet created | series row; then the rule row (trigger) |
| `cancelEvent` (unchanged) | none new. A skip can't be recorded for that slot whatever the timing, because the event exists |
| R5 moving a date | series row (2.2) |

---

## 3. Bulk publishing (ruling 22)

### 3.1 What changes, and what doesn't

**Today:** each further date costs 8 sequential database calls (`publishSeries.ts:325-396`):
- find a free slug;
- create the event;
- create its sections, VIP packages and ticket types;
- create its draft copy, ticket setting and page look.

**After:**
- **Ids are assigned before inserting.** Each event and draft-copy id is generated in the command, so child rows can name their parent without reading anything back.
- **Slugs: one read for all candidates** (`slug IN (…)`). Any taken ones are replaced and checked again, up to R1's 8 attempts, exactly as `freeSlug` does one at a time today.
- **Then one multi-row insert each**, in this order:
  1. events;
  2. sections;
  3. VIP packages;
  4. ticket types;
  5. draft copies;
  6. ticket settings;
  7. page looks.

  That is a fixed number of statements, about 9 to 10, whatever the number of dates.
- **Unchanged:**
  - everything before the transaction: every check `publishEvent` makes, the plan recomputed on the server, and the "rule must describe this event" check;
  - the address claim, the first-date update and the series row;
  - the catch blocks after the transaction.
- **New:** the rule rows are created after the series row, as one insert. Then the draft's unticked dates and clock-change answers are created as exception rows, as one insert, **before** the events (2.7.4). That adds two statements, still fixed whatever the number of dates.
- **`runCommand.ts`, `publishEvent.ts`, `updateEvent.ts`, `setRepeat.ts` and `authorize.ts` stay byte-identical.** Hashes are recorded before and after.

**Not changed:**
- **No `skipDuplicates`.** A conflict on any insert must throw and roll everything back, never silently drop a date.
- **The slug race is unchanged.** Another event can take a slug between the read and the insert, as with today's `freeSlug`. That aborts the transaction, so nothing is written and the host retries. This is the existing open engineering item 2 ("the slug retry loop cannot retry"): the outcome is a clean rollback, never a partial publish.

### 3.2 Failure-injection test (new, required): D12

R1's "ALL OR NOTHING" test already injects a fault with a test-only database trigger on the test database. D12 does the same at three points of the bulk path:
- **(a)** on the k-th row of the multi-row events insert, so some event rows have been written inside the statement;
- **(b)** during the ticket-types insert, after every event, section and VIP row exists;
- **(c)** on the last insert (page looks), after everything else.

**After each fault, the test asserts that none of these exist:**
- no series row;
- no rule rows;
- no schedule exception rows;
- no new event, draft copy, section, VIP package, ticket type, ticket setting or page look;
- no address claimed;
- no command execution record.

It also asserts that the host's event is still an unpublished draft, with its own rows byte-identical to a snapshot taken before.

**Then** the fault trigger is removed, and the same request publishes in full. That proves nothing left behind blocks a retry.

A deliberate-break check, run once and recorded, shows D12 failing when the fault is made to fire after commit.

### 3.3 Each guarantee, and how it is preserved

| Guarantee | Mechanism after the change | Shown by |
|---|---|---|
| **Each date's own link** | one slug per date; the slug's unique index unchanged; the read-then-insert check as today | "each date's own link" (R1, assertions untouched); D13 |
| **Ticket and section configuration per date** | every date gets its **own** section, VIP and ticket-type rows, with its own ids and its own `eventId`, copied from the first date as today (early bird off, §2.4); its own draft copy, ticket setting and page look | "further dates carry what Copy a past event carries" (R1, untouched); "capacity is per date" (untouched); **D13**: changing date 2's ticket type leaves date 3's unchanged |
| **Ownership** | every row takes `ownerUserId` from the same checked event owner as today; the series keeps its actor stamp | "weekly series of 6… the series is stamped" (R1, shape only); D13 asserts the owner on every event and draft copy |
| **Idempotency** | unchanged, three ways: an already-published first date answers again with the same series; the address claim turns a double click into one publish; U1/U2 refuse a slot twice (replacing R1's one-per-day unique); with a key, `runCommand` records the execution | "duplicates…" and "IDEMPOTENT AND ATTRIBUTED" (R1, assertions untouched) |
| **Authorization** | unchanged: AI refused as the first statement (NEVER), owner only, every check before the transaction opens | the two R1 AUTHORIZATION tests, untouched; their "nothing written" snapshot gains the rules table, which strengthens them |
| **All or nothing** | one transaction, as today; any throw rolls back | "ALL OR NOTHING" (R1, shape only), and D12 |
| **Round trips flat** | fixed statement count | **D14**: the number of statements a publish issues is counted (Prisma query events) and is the same for 2, 12 and 60 dates |

### 3.4 Invalid `repeat` refused at publish (ruling 21)

**Today:** if a draft's details document fails validation, `repeatFrom` returns null. `eventRepeats` then says "doesn't repeat", and the route publishes a single event.

**After:**
- `eventRepeats` (`src/db/eventSeries.ts`) answers "repeats" whenever the raw document holds a `repeat` key, valid or not.
- `publishSeries` then refuses with "The repeat choice can't be read. Choose it again on Verify Details." Nothing is written.
- The publish route and `publishEvent` stay unchanged.
- Test D11.

---

## 4. Scheduling limits (ruling 9)

### 4.1 Settings, never billing

- **Where they live:** one Events scheduling settings module holds the initial values. The planner takes them as a parameter. `publishSeries` and R4's commands pass them in.
- **No billing link:** no scheduling file imports billing, subscription or entitlement code. A static test (N9) asserts it, beside the architecture guard.
- **Entitlements, if they come later (ruling 14):** checked at the request boundary, before a command.

| Setting | Initial value | Enforced in |
|---|---|---|
| Lifetime dates per series | **none** | — |
| Upcoming dates per series | **60** | `publishSeries`; R4 "Add more dates" |
| Booking horizon | **12 months** from today | planner ("Dates stop at …" note) |
| Dates per publish or add | **set by measurement** (4.3) | `publishSeries`; R4 "Add more dates" |
| Minimum dates in a new series | 2 (as R1) | planner, command, database |

### 4.2 The upcoming limit, including "Add more dates" under concurrency

**Counted as:** dates of the series that are not cancelled, and whose end is still in the future (or whose start is, if they have no end time). That covers ruling 25. "Now" is read once per command and used for both the count and the horizon.

**In `publishSeries`:** the series is new, so the count is the number of dates being created.

**In R4 "Add more dates":**
1. Lock the series row (`SELECT … FOR UPDATE`) before reading anything else.
2. Count the upcoming dates.
3. Re-read the rules, live exceptions and existing slots. Check that every date the organizer ticked is still offerable: not skipped, not already existing, inside the horizon, and answered if it falls on a clock-change night (2.7.3, guarantee 6).
4. Check overlaps and the one-a-day rule against existing actual times (2.2).
5. Check that count + new ≤ 60, and new ≤ the per-publish value.
6. Insert the dates unticked in this request as `SKIP` rows and any new clock-change answers, then the dates themselves, using the bulk path of section 3.
7. Commit, which releases the lock.

**All or nothing (ruled, §12.204).** If any check in steps 3 to 5 fails, **nothing is written**: no date, no skip, no answer.
- **Over capacity:** the request is refused with the number that can still be added. For example: "You can add 3 more dates. You picked 5. Untick 2 and try again." The organizer's selection is returned unchanged, so they can revise it and send it again.
- **Dates changed since the list was shown** (step 3): refused with the current list.
- **Never** are some dates created and others not.

A second request waits at step 1 and counts after the first has committed. So two requests can't each see 55 and both add 5.

**Concurrency test, D17, written with R4:**
- **Setup:** a series with 55 upcoming dates. Two "Add more dates" requests for 5 each run on separate connections, released together by a barrier.
- **Expected:** exactly one succeeds. The other is refused whole with the room left (0), and none of its dates or skips are written. The series ends with exactly 60 upcoming dates.
- **Also:** one request for 3 with room for 2 is refused whole, stating "2", and the same request revised to 2 succeeds.
- **Variants:**
  - a cancelled date and an ended date aren't counted, so a series showing 60 rows with one cancelled can add 1;
  - an add and a cancel at the same time stay consistent.
- **Deliberate-break check:** run once with the lock removed; the test must fail (65 dates), then the lock is restored.

*The open question in the previous version (refuse or add as many as fit) is answered by her §12.204 ruling: refuse, show the room left, allow revision.*

### 4.3 The per-publish limit: how it's measured, and where it's recorded

**Measured at build gate G6, after the bulk path exists:**
- On the approved test database, with the realistic event from `ASSESSMENT.md` §3: 4 paid ticket types, 4 sections, 3 VIP packages, long texts, cover and page look.
- At 12, 30, 60 dates and the proposed value.
- 7 runs after a warm-up, recording the median and the worst run.
- With the statement count per publish recorded (D14).
- Then estimated at 1, 3, 5, 10 and 20 ms database round trips: time ≈ measured + statements × round trip.
- **The value chosen is one whose worst estimate at a conservative assumed production round trip stays under 2.5 s** (half of the 5-second transaction limit, which stays unchanged in `runCommand`).

**Validated under production-like conditions before launch.** That needs a database at production-like distance, which needs hosted-database access that is not authorized. So it is **production-readiness item P2** (section 7).

**Recorded:**
- in this scope;
- in the addendum's production readiness list (design session);
- at the document gate, as a proposed new numbered entry in `docs/daali-events/release-readiness.md`. That file is not edited now.

**Until R4's "Add more dates" exists, the per-publish value is also the most dates a host can have** (§12.201 point 6).

### 4.4 The database technical backstop, defined

- **What:** CHECK `daali_event_series_ending_valid` holds "after N dates" to **2 ≤ N ≤ 400**.
- **Purpose:** to stop a bug, a hand-written insert or a future generator from storing an absurd count that later code would walk or try to fill. It is **not a product limit**, and nothing in the product is ever meant to reach it. The real limits are the settings in 4.1, each with a test.
- **Why 400:** it sits above the largest count a 12-month horizon can produce in the first release. One session a day gives at most 366 dates in a year, so no legitimate setting reaches it.
  - If the horizon is ever lengthened, or same-day sessions are allowed in commands, the backstop must be reviewed in that change's migration.
- **What it can't do:** the database can't count rows with a CHECK. So upcoming, per-publish and "at least 2 dates for a hand-picked-only schedule" stay command guarantees with tests.
- **Other bounds:**
  - in the draft, before publishing, R1's validator bounds are kept: 200 unticked dates and 60 clock-change answers;
  - once published, skips and answers are exception rows (2.7). At most one is live per slot and kind (A21), and commands record them only for slots inside the horizon. *Revised: the previous version kept 200 and 16 KB on the rule row (A4, now withdrawn).*
- **A quiet stop becomes a stated one:** the planner's 800-candidate scan limit (`SCAN_LIMIT`) must report when it's reached instead of stopping quietly (N10).

---

## 5. Test ledger

**R1's 78 scheduling tests at `085a8e1`:** 56 unchanged, 13 input or fixture shape only, 9 behaviour. Every name below is the test's own name.

### 5.1 Unchanged: 56

The test body is byte-identical before and after.

**`src/domain/seriesDates.test.ts` (28):**
1. every week, 6 dates including the original
2. every day
3. every two weeks
4. monthly on the second Friday
5. monthly by date on the 31st skips months without one, never moves it, and says so
6. a series spanning two years names the year of each skipped month
7. monthly by date on the 30th skips February
8. a 5th weekday offers "last" and "fifth" (§12.154 c); other dates offer their own week only
9. the fifth Friday skips months without one; the last Friday never skips
10. the options are worded from the date (R1-SCOPE 2.1)
11. "after N dates": 12 is accepted and makes 12 dates
12. "ends on a date" within 12: every date to that day, no note
13. "ends on a date" before the first date is refused; so is a date giving only one
14. no ending chosen yet: nothing is created and the host is asked
15. "after 6 dates" with Dec 25 unticked: 6 are still created, the next is marked as added for it
16. "ends on a date", not capped: unticking makes one fewer, adds nothing
17. the original date cannot be unticked
18. 11 PM stays 11 PM local across the change, with PST then PDT
19. a start that does not exist that night is flagged and left unset, not moved
20. the host's valid time resolves it; a time inside the gap does not
21. a start that happens twice is flagged; the host picks which
22. an END time on the clock-change night is flagged as the end
23. wallClock reports the three cases
24. 11 PM to 6 AM ends the next day and belongs to the day it starts
25. equal start and end is refused, never stored as 24 hours (§12.53 ruling 3)
26. every day, 8 PM to 7 PM the next day, does not overlap
27. a row reads like a date card in her picture
28. the Publish step summary

**`src/domain/draftDetails-repeat.test.ts` (23):**

The 5 cases of "validates exactly as before", one per input:
1. `null`
2. `{"sections":[]}`
3. a Booth section with `sectionsOn`
4. tickets on, free, directions off, guest changes off
5. `startDate` and `startTime`

The rest:

6. an unknown key is still refused
7. a complete choice is kept, sorted and normalised
8. a choice with no ending yet is kept (no ending is pre-selected)

9–21. The 13 "refused:" cases:
- 1 date
- "after" with no number
- a count with "on a date"
- "on a date" with no date
- a week of the month on a weekly repeat
- monthly by weekday with no week
- an unknown frequency
- the original date unticked
- a date unticked twice
- a bad start time
- an unknown field
- a clock-change answer with both a time and a pick
- a clock-change answer that is not a date

22. withRepeat sets and removes the choice and keeps every other key exactly
23. ruleFromRepeat gives planSeries the event's time zone

**`src/lib/events/repeatState.test.ts` (1):**
1. a monthly-by-weekday choice follows the date to its own week

**`src/db/series-r1.integration.test.ts` (4):**
1. further dates carry what "Copy a past event" carries, and nothing that belongs to a date
2. capacity is per date: filling one date leaves the next open, and an RSVP lands only on its own date
3. IDEMPOTENT AND ATTRIBUTED: the same repeat twice leaves one identical state; a keyed publish leaves an execution record that holds no actor; the series row holds the actor
4. "Does not repeat": clearing the choice removes it and the event publishes as a single event

### 5.2 Input or fixture shape only: 13 (every assertion kept)

| Test | What changes in its input, and why |
|---|---|
| integration: publishing a weekly series of 6: one series, 6 published dates, … the series is stamped | reads `frequency` from the rule row's `kind`; `occurrenceDate` → `slotDate` (rulings 2, 17) |
| integration: ALL OR NOTHING: a failure on the 4th date leaves no series, … | the column name in its fault trigger. Its "nothing left" check also covers rule rows, an addition (rulings 17, 2) |
| integration: duplicates: the same request again, a later request, and two at once all leave ONE series; the database refuses a date twice | its direct insert supplies a rule and a slot start time, and is now refused by U1/U2 instead of the one-per-day unique (rulings 5, 17) |
| integration: daylight saving: an unanswered clock-change date is refused at publish … | the answer read from its `CLOCK_CHOICE` exception row (ruling 2; *revised: was "from the rule row"*) |
| integration: unticked dates: N counts the dates actually created; … remembered | "remembered" read from its `SKIP` exception row (ruling 2; *revised: was "from the rule row"*) |
| integration: each date's own link: /e/<slug> finds that date; … | rename `occurrenceDate` → `slotDate` (ruling 17) |
| integration: THE PUBLISH ROUTE: a single event goes to publishEvent exactly as before (no series); a repeating one goes to publishSeries | rename (ruling 17) |
| integration: AUTHORIZATION, events.publishSeries: … nothing written; the owner succeeds | its "nothing written" snapshot gains the rules table, which strengthens it (ruling 2) |
| integration: AUTHORIZATION, events.setRepeat: … refused once published | same snapshot addition (ruling 2) |
| repeatState: nothing is saved while there is no date or start time | input gains a rule (ruling 2) |
| repeatState: round trip from what is stored | input gains a rule (ruling 2) |
| repeatState: the original date cannot be unticked; another toggles | input gains a rule (ruling 2) |
| repeatState: a clock-change answer is recorded and cleared | input gains a rule (ruling 2) |

### 5.3 Behaviour: 9, each tied to its decision

| Test | What it asserts today | What it will assert | Decision |
|---|---|---|---|
| seriesDates: "after N dates": 13 is refused, and so is 1 | 13 and 1 refused | 1 still refused; the upper refusal moves to the settings (61 upcoming refused, or the per-publish value + 1) | 9 |
| seriesDates: "ends on a date": a far end date stops at 12 and says so | stops at 12, with the note | stops at the upcoming limit or the 12-month horizon, whichever comes first, with the note naming which | 9 |
| seriesDates: "ends on a date", capped at 12: an unticked date lets the next one in, marked | at the 12 cap | the same behaviour at the new cap | 9 |
| draftDetails: refused: 13 dates | 13 refused by the validator | the validator's upper bound becomes the backstop (401 refused); the product limit moves to the command | 9 |
| repeatState: an unfinished ending is not saved, … the preview still shows the error | the "2 to 12" message | the new limit's message | 9 |
| repeatState: "Does not repeat" is the default and saves as nothing | the drop-down default | Scheduling off by default, saving nothing. **The exact form waits for her mockup** | 12 |
| repeatState: the first date and times come from the event's own fields | the rule takes them from the fields | the schedule supplies the event's first date and times. **The exact form waits for her mockup** | 12 |
| integration: THE 12-DATE LIMIT, "after N dates": 12 publishes 12; 13 is refused by the command, and by the database itself | the command refuses 13; the database refuses 13 | the command refuses above the setting; **the database refuses 401** (4.4) | 9 |
| integration: THE 12-DATE LIMIT, "ends on a date": a far end date publishes exactly 12, … | exactly 12 | exactly the setting's value | 9 |

### 5.4 New tests this scope requires

**Engine (no database):**

| # | Test |
|---|---|
| N1 | several weekdays: weekly and every-two-weeks rules on Tue and Thu give the exact list |
| N2 | times by weekday: two rules (Tue 6 PM, Sat 10 AM) merge in start order |
| N3 | hand-picked dates: one-date rules alone, and mixed with a repeating rule |
| N4 | a hand-picked-only schedule with no ending is accepted; no ending with any repeating rule is refused |
| N5 | two sessions on one local day from two rules are refused (first release) |
| N6 | the same start from two different rules is refused (the §12.202 example: weekly Tue 6 PM and one date Tue Jan 6 6 PM) |
| N7 | two equal starts with no end time are refused (R1's gap) |
| N8 | an overlap across rules is refused (Tue 11 PM–6 AM and a one-date Wed 5 AM) |
| N9 | limits are parameters: different values passed give different caps; no scheduling file imports billing (static) |
| N10 | the horizon note "Dates stop at …"; the 800-candidate scan limit is reported, not silent |
| N11 | R1's flat `repeat` reads as one rule and plans exactly what `planSeries(rule)` plans today (ruling 20) |
| N12 | the draft validator accepts the new shape and still accepts and writes the flat shape (ruling 20) |

**Database (approved test database):**

| # | Test |
|---|---|
| D1 | every new or re-created CHECK refuses its bad row, one test each (A2, A3, A5, A17, A18, E3, S12); "after N" of 400 accepted, 401 refused |
| D2 | composite FK A9: a rule from another series refused; a slot start time not equal to the rule's start refused |
| D3 | U2: the same (series, day, start time) from a second rule refused |
| D4 | U1: the same (rule, day) twice refused |
| D5 | slot guard: changing `seriesId`, `seriesRuleId`, `slotDate` or `slotStartTime` refused, each on its own; clearing them refused; setting all four from empty once allowed |
| D6 | **rescheduling**: `updateEvent` moves a date with a confirmed RSVP to another day and time and succeeds; id, slug, registration and slot unchanged |
| D7 | **cancellation**: `cancelEvent` succeeds; slot unchanged; inserting the same slot again refused |
| D8 | **rule replacement**: ending a rule (`endsBefore`) and inserting a new rule succeed; existing dates unchanged. Any other change to a rule row refused; clearing `endsBefore` or moving it later refused |
| D9 | deleting a rule row that dates refer to refused; deleting a series with rules or dates refused |
| D10 | a draft holding R1's flat `repeat` publishes as a series (ruling 20) |
| D11 | a draft holding an invalid `repeat` is refused at publish, nothing written (ruling 21) |
| D12 | failure injection at three points, complete rollback, then a clean retry (3.2) |
| D13 | per-date links, configuration and ownership after a bulk publish (3.3) |
| D14 | statement count the same for 2, 12 and 60 dates (3.3) |
| D15 | limits at the chosen values: the upcoming limit publishes, one more refused; the horizon cuts dates off |
| D16 | (with R4) the upcoming count excludes cancelled and ended dates (ruling 25) |
| D17 | (with R4) two concurrent "Add more dates" requests never exceed 60 (4.2) |
| D18 | (with R4) "Add more dates" respects a moved date's actual time and doesn't recreate its slot |
| D20 | (with R4) "Add more dates" over capacity is refused whole, states the room left, writes nothing (no date, skip or answer); the revised selection succeeds (§12.204) |

**Schedule exceptions (new under §12.204, section 2.7):**

| # | Test |
|---|---|
| X1 | a skipped slot is never offered, planned or created again (guarantee 1). The database part runs at G4; the "Add more dates" part with R4 |
| X2 | a clock-change answer stays with its slot (guarantee 2) |
| X3 | skip and cancel are different things (guarantee 3) |
| X4 | a cancelled date is never regenerated (guarantee 4) |
| X5 | only Restore brings back a skipped date, or, if she doesn't want Restore, nothing withdraws a skip (guarantee 5; with R4) |
| X6 | an exclusion and an add at the same time never leave a slot both skipped and created, in both orders, and with a command's series lock removed (guarantee 6; the database part at G4, the commands with R4) |
| X7 | exception guard: DELETE refused; any update other than one withdrawal refused; a second withdrawal refused; an exception before the anchor, after `endsBefore`, or on another day of a one-date rule refused; A21 refuses two live skips for one slot |
| X8 | publishing a draft with unticked dates and clock-change answers creates one exception row each, `AT_PUBLISH`, with the publishing owner and the publish time, inserted before the events |

**Migration safeguards (new under §12.204, section 1.4), at G4 rehearsal:**

| # | Test |
|---|---|
| M1 | one series row present → the migration refuses, naming the counts; catalog and rows unchanged |
| M2 | one series date present → the same |
| M3 | one draft holding a repeat present → the same |
| M4 | all three at 0 → it proceeds; and a fault forced after the check, partway through the changes, leaves catalog and rows exactly as before (one transaction) |
| D19 | (with R5) moving a date onto an overlap is refused, and the moved date keeps its id, link and registrations (ruling 24) |
| B1 | realistic benchmark at the chosen per-publish size (4.3), recorded as evidence, not a pass/fail test |

**CI:**
- the new tests join the existing named suites;
- `ci.yml` minimum counts only rise; R1's suite minimum of 15 rises with D1–D15;
- the exclusions file stays empty.

### 5.5 How I will prove no assertion was weakened

1. **Assertion ledger.** A script lists, per test name, every `assert` call before (at `085a8e1`) and after, normalized only for whitespace. It enforces three rules:
   - the 56 unchanged tests must be byte-identical in their bodies;
   - the 13 shape-only tests must keep every assertion, with only the listed renames and input changes, and never have fewer;
   - the 9 behaviour tests are shown before and after beside their decision.

   The ledger and its output go in the evidence folder with checksums. Any difference not in the list stops the build.
2. **CI minimums never go down**, and no test is skipped or excluded.
3. **Deliberate-break checks, each run once and recorded:**
   - break the clock-change flag;
   - break the rollback (D12);
   - remove the overlap check (N6–N8);
   - remove the series lock (D17);
   - disable the slot guard (D5).

   Each time, the matching tests must fail; then the code is restored and they pass.
4. **Byte-identical files are shown by hash before and after:** `runCommand.ts`, `publishEvent.ts`, `updateEvent.ts`, `setRepeat.ts`, `authorize.ts`, the publish and repeat routes, and the applied R1 migration.

---

## 6. R6, "this and following": reassessed, not reduced

**The mechanism is small and shared.** R5's "all upcoming" and R6 both work the same way:
- end the old rule at D (one column);
- add a new rule from D;
- plan its dates through the "Add more dates" path under the series lock.

That part is about 300 to 500 lines including tests, mostly reused.

**But R6 is mostly not the mechanism.** What to do with the dates the old rule already made on or after D needs a ruling on each of these:

1. **Dates with registrations.** Retime them, keeping their id, link and RSVPs and sending each guest a change email? Leave them as they are? Or cancel them (cancellation emails, RSVPs lost)? And what if the new rule's capacity is below a date's confirmed guests?
2. **Dates without registrations.** Retime them, keeping their links, or cancel them and create new ones? Retiming keeps links that may already be shared.
3. **Individually edited dates (R5 "this date" overrides).** R6 can't tell an override from a copied value unless R5 records which fields a date keeps as its own. That record doesn't exist yet. **R6 depends on R5 defining it.**
4. **Cancelled dates after D.** They stay cancelled. Should the new rule skip those days, for example by recording a `SKIP` exception for each on the new rule (2.7)? Otherwise a new time on a cancelled day would bring back a date the host cancelled. (U2 only stops it when the time is the same.)
5. **Dates the host moved.** Is D a slot day or an actual day? A date whose slot is before D but which was moved to after D, or the reverse, needs a stated rule.
6. **Overlaps with dates kept from the old rule.** These are refused by the actual-time check (2.2). The host needs to be told which.
7. **Guest emails.** One change email per guest per changed date could be many emails to one guest. Should they be combined? That depends on real email delivery, a production-readiness item.
8. **The series ending.** Does "after N dates" count across both rules? How does an "on a date" ending carry over to the new rule?
9. **Concurrency.** The same series lock as "Add more dates", with a test like D17.

**Size.** With the questions answered, about 1,200 to 2,000 lines including tests and screens. That is **medium to large**, and the §12.154 rating of "large" should stand until the questions are ruled. The mechanism alone would justify "small", but the mechanism isn't the work.

---

## 7. Production readiness (report only, no implementation)

### 7.1 P1: email queue ordering under backward clock adjustments (a separate item, ruling A)

**What was seen locally.** The queue's timing is stamped by the database clock (`CURRENT_TIMESTAMP` at enqueue). Docker's VM clock stepped back 8.4 seconds between a confirmation and a cancellation queued milliseconds apart. The confirmation was left stamped "in the future", so it wasn't sent on that pass, and the cancellation was ordered before it. That is the T1 B6 failure.

**Why it matters beyond this computer.** Production clocks rarely step. Virtual-machine migration, a resynchronisation or a leap-second adjustment can still do it. Ordering and "is it due yet" shouldn't depend on time never going backwards.

**Options for later (not chosen, not built):**
- order by a database sequence instead of a timestamp;
- treat a message as due within a small tolerance;
- a health check that alerts on a clock step.

**A related item, recommended in §12.181:** keep the queue on the database clock, and alert when the database and application clocks differ by more than a few seconds.

### 7.2 P2: the per-publish limit validated under production-like conditions

- Measured on the test database at G6 (4.3).
- To be confirmed before launch against a database at production-like distance.
- The value stays a setting.

### 7.3 Items already on the list

As last recorded in the addendum (§12.167 and §12.175, at line 7798). I haven't re-verified each one's status for this document.

**From the addendum:**
- flyer handoff rule 9 actor attribution (listed as an open violation);
- flyer upload idempotency;
- automatic email queue processing;
- the section and VIP quantity buttons that do nothing until payments exist;
- legal review of guest-facing wording;
- real delivery of cancellation and change notices;
- the architecture guard passing unweakened.

**From `release-readiness.md`:**
- `next build` doesn't complete without third-party keys;
- 39 pre-existing lint problems;
- the migration-history incident.

**From `open-engineering-items.md`:**
- `runCommand` commits a command that returns a failure (item 1);
- the slug retry loop can't retry (item 2).

**Scheduling-specific items to add at the document gate:**
- **The 5-second transaction limit** in `runCommand` (Prisma's default) is the real ceiling on any one write. It is not changed, but it is recorded.
- **R1's temporary address arrangement:** the first date holds the address and the other dates have only their `/e/` link. R2 must resolve it (§12.187).
- **Change-email volume** when R5/R6 retime many dates.

---

## 8. Scheduling interface: OPEN

Nothing about placement or screens is final until she supplies the approved mockup. What stands until then, from the rulings only:
- **Ruling 12 (direction):** an optional Scheduling capability, never a mandatory step for one-time events.
- **Ruling 13:** the date preview and time zone are kept, subject to the mockup.
- **Two behaviour tests** (5.3, decision 12) get their final form from the mockup.
- **The one-time-event comparison:** the editor and the guest page for a single event, compared before and after with build ids normalised as CLAUDE.md describes. It is the proof that a one-time event is unaffected, and it is run at G7.

Neither I nor the design session has the approved scheduling mockup. Nothing in this section is reconstructed.

---

## 9. Build order and gates

| Step | What | Gate |
|---|---|---|
| G0 | Her rulings on the 26 decisions and A–C | **done** (§12.202) |
| G1 | This scope | **her approval** |
| G2 | She supplies the approved mockup; section 8 written from it | her approval |
| G3 | Documents: the addendum entry, the proposed `release-readiness.md` entries (P1, P2, the scheduling items), and the R4/R5 notes this scope relies on | her approval |
| G4 | Migration written and rehearsed on the test database. Catalog read of every item in 1.3; D1–D9, X1–X4, X6 and X7 (database parts) and M1–M4 pass; deliberate breaks recorded | — |
| G4a | **Preflight (1.4, check 1):** read only, immediately before her approval is asked, on the database to be migrated. Counts U-a, U-b and U-c, with output and checksum in evidence. **Any count above 0: stop.** A preservation strategy is put to her instead, and nothing is changed | **her separate yes** before the dev database (backup, containment, fingerprint), only if all three are 0. The migration then checks again itself (A24, check 2) |
| G5 | Engine (pure code): N1–N12; the assertion ledger shows 56/13/9 | checkpoint |
| G6 | `publishSeries` bulk path, ruling 21, D10–D15, X8, the B1 benchmark | **the numbers, and her per-publish value** |
| G7 | Screens from the approved mockup; the one-time-event comparison | checkpoint |
| G8 | Full CI and evidence; **GitHub CI verified by her** | her approval |
| then | R2 (its own approval). R4 with D16–D18, D20, X5 and the command parts of X1 and X6. R5 with D19 and its override record. R6 after the section 6 questions are ruled | each its own approval |

**Every round, as standing:**
- the guard and T1–T7;
- one heavy command at a time;
- the test database only;
- stop the test containers afterwards;
- evidence in one folder with checksums;
- plain `git push`.

**Before G4, from the recorded lines:**
- the local database result on `085a8e1` stays 820/821 until a successful run is shown;
- GitHub CI on `085a8e1` is hers to verify.

---

## 10. Open questions for her (none blocks approving this scope)

1. ~~"Add more dates" beyond the room left~~ **Ruled in §12.204**: refuse whole, show the room left, allow revision (4.2).
2. **The storage model for schedule exceptions** (2.7.1): I recommend option (b), one exceptions table for every skip and clock-change answer, keyed to the slot. Per §12.204 it is not approved until she says so.
3. **Restore a skipped date** (2.7.3, guarantee 5): offer "Restore this date" in R4 (recommended; it withdraws the skip with a record and creates the date, all or nothing), or make skips permanent in the first release?
4. **R6's nine questions** (section 6). They are needed before R6 is sized finally, not before G1–G8.
5. **The mockup** (section 8), needed for G2. Whether unticking in "Add more dates" and Restore appear, and how, is part of it.

**No technical blocker was found.**
