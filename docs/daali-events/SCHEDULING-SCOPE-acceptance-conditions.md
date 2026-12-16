# Appendix to SCHEDULING-SCOPE.md: implementation acceptance conditions AC1 to AC5

**What this file is.** An appendix to the approved scheduling scope, `SCHEDULING-SCOPE.md` (SHA256 `a19aaf66f23f98e1fe7c57c4766a7410dcc48b64503f0b81c17260d9d6cdf6a9`, approved in §12.206). The scope itself is not edited.

It maps each of the five acceptance conditions recorded in §12.206 to the scope's existing tests.
- **Where a condition is not yet fully covered,** it names the missing coverage and lists the test that will be added at its build gate. It designs nothing further.
- **What the conditions are:** binding on the build, but not authorization to begin implementation. Her words in §12.206 govern; they are repeated here only for reference.

**Kept in the evidence folder, not in the repo:**
- The scope mentions two files "beside" it: the previous version and `CHANGES.md`. Both stay in `C:\Users\dtate\daali-backups\m1a-scheduling-scope-204-2026-12-16\`.
- `CHANGES.md` SHA256 is `5a342421ee3e35b40c539a68402278f6ccde9eba444f3bdb86e811a23829e71d`.

Test ids (N, D, X, M) and build gates (G4 to G8, R4) are the scope's own, in sections 5.4 and 9. New ids continue its numbering.

---

## AC1. Historical exception records are distinguishable from currently effective ones; withdrawn ones don't wrongly block later valid operations

**Mechanism in the scope (2.7.2):**
- A row is **effective** ("live") while `withdrawnAt` is empty, and **historical** once `withdrawnAt`, `withdrawnByKind` and `withdrawnByUserId` are set.
- The partial unique A21 applies to live rows only.
- The planner and the triggers act on live rows only.

| Part | Existing tests | Covered? |
|---|---|---|
| Withdrawn rows are kept and marked, never erased | X5 (Restore keeps the old row with "withdrawn by and at" set); X7 (DELETE refused; second withdrawal refused) | yes |
| At most one effective skip and one effective answer per slot | X7 (A21 refuses two live skips for one slot) | yes |
| A withdrawn **skip** doesn't block the date being created | X5 (Restore withdraws, then creates the date in the same transaction) | yes |
| A withdrawn **clock-change answer** doesn't block a replacement answer, and the date is then created at the replacement's time, not the old one | none | **no** |
| The planner reads effective exceptions only (pure code) | none | **no** |

**Tests to add:**
- **X9**, at **G4** (database part) and with **R4** (command part): "withdrawn exceptions never block a valid operation". It covers:
  - replacing a clock-change answer (withdraw, then insert) succeeds, despite A21;
  - the date is created at the new answer's time;
  - a slot whose skip was withdrawn accepts its date;
  - a list of the slot's history returns both rows, with only the live one effective.
- **N13**, at **G5**: "the planner ignores withdrawn exceptions". A withdrawn skip doesn't hide a slot, and a withdrawn answer doesn't resolve a flag.

## AC2. "Restore this date" passes every check "Add more dates" passes

The checks named: authorization, upcoming-occurrence limit, booking horizon, overlap, duplicate, clock-change and series eligibility.

**Mechanism in the scope (2.7.3 guarantee 5, 2.7.5):**
- Restore is an R4 command. It takes the series-row lock first, as "Add more dates" does.
- It creates the date "under the usual checks: limits, overlap, horizon, all or nothing".

| Check | Existing tests | Covered for Restore? |
|---|---|---|
| Upcoming limit | X5 (over capacity refused, nothing written) | yes |
| Authorization (owner only; AI, stranger and signed-out refused) | the R1 AUTHORIZATION tests cover `publishSeries` and `setRepeat` only | **no** |
| Booking horizon | D15 covers publishing only | **no** |
| Overlap and one-a-day | N5–N8, D18 cover planning and "Add more dates" | **no** |
| Duplicate (slot already taken) | D3, D4, X4 at database level | **no**, at command level |
| Clock-change (an unanswered clock-change night refused) | the R1 daylight-saving test covers publishing | **no** |
| Series eligibility (the rule has ended by `endsBefore`; the date is past; the slot isn't one the rule makes) | none | **no** |

**Test to add, with R4:** **X10**, "Restore passes every 'Add more dates' check". It has one case per row above:
- each case runs the same request through "Add more dates" and through Restore;
- each asserts the same refusal;
- each asserts that the AI, stranger and signed-out refusals write nothing.

It is an R4 test because the command is R4's.

## AC3. If restoration fails, the skip remains effective and no date is created

| Part | Existing tests | Covered? |
|---|---|---|
| Refused over capacity: nothing written | X5 | yes |
| Every other refusal leaves the skip live and creates no date | none | **no** (X10 above will assert this in each case) |
| A failure **during** the write (after the skip is withdrawn, while the date is inserted) rolls back completely: skip still live, no date, no child rows | none | **no** |

**Test to add, with R4:** **X11**, "a failed Restore leaves the skip in force". It uses the same fault-trigger method as D12. A fault is injected on the event insert, and then on the last child-row insert. After each, the test asserts:
- the skip is live, with its withdrawn columns empty;
- no event exists for the slot;
- no child rows exist;
- no command execution record exists.

Without the fault, the same Restore succeeds.

## AC4. Restoring a skipped unpublished date is not reopening a cancelled published date

**Mechanism in the scope:**
- A skipped slot has a `SKIP` exception and no event.
- A cancelled date is an event with its status and its slot.
- Restore only withdraws a live `SKIP`.
- A cancelled slot has no `SKIP`, because A22 refuses a skip for a slot that has an event. So Restore has nothing to act on there.

| Part | Existing tests | Covered? |
|---|---|---|
| Skip and cancel are different records | X3 | yes |
| A cancelled date is never regenerated | X4, D7 | yes |
| **Restore pointed at a cancelled date** is refused, and the cancelled event's status, registrations and slot are unchanged | none | **no** |

**Test to add, with R4:** **X12**, "Restore never reopens a cancelled date". It sends Restore for a cancelled date's slot. The test asserts:
- it is refused;
- the event is still cancelled and byte-identical;
- no exception or event is written.

## AC5. Triggers are narrowly defined; their allowed operations, refused operations and concurrency behaviour are tested

**The three triggers and their scope:** section 2.7.4 states exactly what each allows and refuses.
- **The slot guard** acts only on the four slot fields, and on inserting or first setting a slot.
- **The rule guard** acts only on rule rows.
- **The exception guard** acts only on exception rows.

**Allowed and refused operations:**

| Trigger | Allowed operations | Refused operations | Concurrency |
|---|---|---|---|
| **Slot guard** (A13, widened by A23) | D5 (setting all four once); D6 (rescheduling); D7 (cancelling); D8 (rule replacement); X5 (creating a restored date) | D5 (changing or clearing any slot field); X1 (creating a skipped slot) | X6 (exclusion and add at once, in both orders, and with a command's series lock removed) |
| **Rule guard** (A14) | D8 (setting `endsBefore`, moving it earlier) | D8 (any other change; clearing or moving `endsBefore` later) | **none** |
| **Exception guard** (A22) | X8 (inserting at publish); X5 (withdrawing once) | X7 (delete, other updates, second withdrawal, wrong day); X3 (skip on a created date); X2 (withdrawing an answer once its date exists) | X6 (the skip side) |

**Narrowness for everything that isn't a series:** single events and drafts never reach the slot guard's checks, because their slot fields stay empty. The existing Events integration set, run unchanged at every gate, shows that single events behave exactly as before. That includes `publishEvent`, the editor parity tests and the midnight and time zone tests.

**Missing:**
- no test that an ordinary edit to a series date (title, capacity, status) takes **no** rule-row lock, so it isn't held up by a concurrent "Add more dates" or Restore;
- no concurrency test for the rule guard;
- no concurrency test for two simultaneous withdrawals of the same exception, or two simultaneous skips of the same slot.

**Test to add, at G4:** **X13**, "trigger concurrency and narrowness". Each case runs on separate connections, released together:
- **(a)** two withdrawals of one exception: exactly one succeeds;
- **(b)** two live skips of one slot: exactly one succeeds, A21;
- **(c)** two concurrent `endsBefore` updates, one moving earlier and one later: the later one is refused whatever the order;
- **(d)** while one transaction holds a rule-row lock, an ordinary edit to a date of that rule completes without waiting. That proves the slot guard locks only when a slot is being set.

---

## Summary

| Condition | Already covered by | Added | Gate |
|---|---|---|---|
| AC1 | X5, X7 | X9, N13 | X9 at G4 and R4; N13 at G5 |
| AC2 | X5 (limit only) | X10 | R4 |
| AC3 | X5 (one refusal) | X11 (and every X10 case) | R4 |
| AC4 | X3, X4, D7 | X12 | R4 |
| AC5 | D5–D8, X1–X3, X5–X8 | X13 | G4 |

**Every condition is partly covered by tests the scope already lists, and none is fully covered.** The five tests to add (X9–X13), plus N13, close the gaps at the gates named.

**CI:** CI minimums rise to include them; none is skipped or excluded.

**Nothing else is designed here.** Nothing is built until her G2 mockup and the later gates.
