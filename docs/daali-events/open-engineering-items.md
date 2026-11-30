# Open engineering items

Recorded under addendum §12.29, §12.31 and §12.35. **Neither item was changed by M1a Slice A1**, and
neither may be changed without its own approval: both live in code every command
shares, so a fix is a behaviour change for commands nobody is reviewing today.

This file exists because both were found while building A1 and both are
invisible from the outside — nothing fails, nothing logs, and the code reads as
though it already does the right thing.

---

## 1. `runCommand` commits a command that RETURNS a failure

`src/lib/commands/runCommand.ts`

An interactive Prisma transaction commits when its callback **resolves** and
rolls back only when it **throws**. `runCommand` returns a failed result
normally:

```ts
const result = await execute(tx)
if (!result.ok) return result        // resolves -> COMMITS
```

So anything `execute` wrote before deciding to fail is committed **with** the
failure the caller is told about.

**Why nothing has broken yet.** Every command written before A1 decides to fail
*before* it writes, so what commits is an empty transaction. The hazard needs a
command that writes first and fails second.

**Why A1 did not fix it.** `publishEvent` is the first such command. Fixing the
runner would change the failure semantics of every existing command in one
edit — with no test of any of them covering it — so A1 instead makes
`publishEvent` **never return a failure from inside `execute`**: it throws a
sentinel the caller converts back into a result. The scope of the workaround is
one file.

**The comment above the line is misleading.** `runCommand` says *"Failures roll
back. Nothing is recorded, and a retry runs cleanly."* That is true of the
`CommandExecution` row, which is written after the check — and false of whatever
`execute` already wrote. The sentence is not wrong about what it is describing;
it is wrong about what a reader will take it to mean.

**Pinned by a test, deliberately.** `publishEvent.integration.test.ts` asserts
the current behaviour directly: a write followed by a returned failure
**survives**, and the same write followed by a throw does not. If the runner is
ever fixed, that test fails — and the sentinel in `publishEvent` can then be
removed on purpose rather than found later by someone wondering why it is there.

**Owed:** a decision on the runner itself, with its own approval, covering every
command at once. Not a quiet edit.

---

## 2. The slug retry loop cannot retry

`src/commands/events/publishEvent.ts`, inside `execute` — **predates A1**,
unchanged by it.

```ts
for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt++) {
  try { ...update with candidateSlug(event.title)... }
  catch (e) { if (isUniqueViolation(e) && attempt < SLUG_ATTEMPTS - 1) continue; throw e }
}
```

The intent is sound: `candidateSlug` appends a random five-character suffix, so a
collision is rare and a fresh attempt should take a different slug. The intent is
reached by a route that does not exist. **A unique violation aborts the
PostgreSQL transaction**: every statement after it fails with `25P02`
(`current transaction is aborted, commands ignored until end of transaction
block`) until a rollback. The second `update` therefore cannot succeed — it
raises a different error, which is not a unique violation, so it is rethrown.

**What that costs, and what it does not.** The outcome of a slug collision is a
rollback and an error, not a wrong write: nothing is published, nothing is
claimed, and the organizer can retry. So this is a *dead retry*, not a
correctness hole — which is exactly why it has never shown up. With a 32-letter
alphabet over five characters, a collision needs two events with the same title
to draw the same suffix.

**Confidence, stated honestly.** This is read from the code and from the
documented behaviour of an aborted transaction block. It is the same mechanism
A1's own collision handling is built around — the reason `resolveClaimCollision`
runs **after** the rollback is that it cannot read anything before it — and that
much is proven by the A1 publish suite. The loop itself is **not** yet covered by
a test.

**Owed:** a test that forces a slug collision inside the transaction and records
what actually happens, then a decision. The likely fix is a savepoint, or moving
slug assignment out of the colliding statement — both are changes to a published
code path and need approval.

---

---

## 3. A failed hook or cleanup can produce a GREEN CI result — **IMPLEMENTED, AWAITING CI VERIFICATION**

`.github/workflows/ci.yml` — the completeness gate, `check_suite`

**A failed top-level test hook or cleanup operation must not be able to produce a
successful CI result.** Today it can.

Found while applying the A1 correction. The gate-independence suite's `after`
hook failed with `23503` — it deleted events while vanity rows still referenced
them — and **all seven of its tests had passed**. `node --test` still exited
**0**. `check_suite` reads the four TAP counters (`# tests`, `# pass`, `# fail`,
`# skipped`), compares the count against a required minimum, and greps for SKIP
and TODO directives. None of those notice a hook. The suite is reported green
while having leaked every row it meant to remove.

Two things make this worse than a cosmetic gap:

- **The leak is cumulative and shared.** One CI job runs every suite against one
  disposable database, in order. Rows a failing cleanup leaves behind are still
  there when the next suite runs.
- **It hides exactly the class of failure a new constraint causes.** The hook
  broke *because* A1 added a deliberate `ON DELETE RESTRICT`. The next table with
  a restricting foreign key will break another suite's cleanup the same way, and
  CI will say nothing.

What the gate does have is a `not ok` line in the TAP output — the suite-level
one, which a failed hook does produce (`failureType: 'hookFailed'`). That is the
signal `check_suite` does not read.

### Status: corrected in code, **not yet proven on Linux CI** (§12.35)

`scripts/ci-suite.sh` now judges every suite on four independent signals — the
recorded exit status, a top-level TAP `not ok` (which is what a failed test, a
failed setup hook and a failed cleanup hook all produce), the four counters
against the suite's documented minimum, and the absence of any SKIP or TODO
directive. A failed suite leaves a sentinel, so the suites after it refuse to
execute and are reported as **NOT RUN** rather than green. The completeness gate
re-judges every suite from the recorded output and exit status, so it does not
trust the step that produced the file.

`scripts/ci-suite.test.sh` proves it against real `node --test` runs of throwaway
fixtures, including the exact case this item exists for: tests all passing,
cleanup hook failing, **node exiting 0**, every counter green.

Measured on node 22.19, which is what the four signals are sized against:

| what happened | exit | tests | pass | fail | skipped | top-level `not ok` |
|---|---|---|---|---|---|---|
| every test passes | 0 | 2 | 2 | 0 | 0 | no |
| an assertion fails | 1 | 2 | 1 | 1 | 0 | yes |
| a **setup** hook fails | 1 | 2 | **0** | **0** | 0 | yes |
| a **cleanup** hook fails | **0** | 2 | **2** | **0** | 0 | **yes** |
| a test skips itself | 0 | 2 | 1 | 0 | 1 | no (SKIP directive) |

There were **two** holes, not one. The cleanup row is invisible to every counter;
only the `not ok` line distinguishes it from a clean run. The setup row fails
today only incidentally, because `pass != tests` — nothing was looking at the
hook.

**This item stays open until a Linux CI run has exercised the new gate.** The
correction changes how every suite in the job is judged, and a gate that behaves
differently on the runner than it does locally is exactly the thing it is meant
to prevent. It closes when CI has run green with it, and not before.

**One deliberate reversal, recorded because it overturns a documented choice.**
`ci.yml` used to say, in as many words, that every suite runs even if an earlier
one failed — so that a capacity failure could not hide the state of sign-ups.
That was a sound trade while the failure under consideration was a bad assertion,
because cleanup still runs and the shared database stays clean. It does not hold
for a failed cleanup: the rows stay, and every later suite runs against a state
nobody intended. Diagnostic breadth was traded for not publishing a green result
from a dirty database.

---

## 4. The merch migration history discrepancy

**Not a code defect, and not ours to reconcile.** Carried here so the register is
complete; the authority is addendum §12.25.

Dev holds `20261026000000_daali_merch_questions_max5` as applied. It exists on
the branches `merch-questions-5` and `merch-standalone` and is absent from `main`
and `integration/daali-event`, so `prisma migrate status` against dev reports the
divergence and exits 1 from the integration branch. That is **expected** and is
not by itself a stop condition.

Two standing rules from §12.23, unchanged:

- **No history edit and no `migrate resolve`.** The discrepancy is recorded, not
  concealed.
- **Do not assume a future merge replays it.** Prisma normally skips a
  successfully applied migration with the same name. Validate the exact
  behaviour in a disposable container when that branch is considered for
  integration.

---

## Where these came from

| Item | Found | Recorded | Status |
|---|---|---|---|
| `runCommand` commits returned failures | A1 review round 2 | §12.29, `slice-a1-page-address.md` | open; needs its own approval |
| Slug retry loop cannot retry | A1 review round 3 | §12.29, this file | open; confirm with a test, then decide |
| A failed hook can produce a green CI result | applying the A1 correction | §12.31, §12.35, this file | **implemented; open until a Linux CI run proves it** |
| Merch migration history discrepancy | Slice A deployment | §12.25, this file | open; **no reconciliation authorized** |

Three of the four are unchanged. The fourth is implemented and stays open until
CI has exercised it. Each needs its own approval, and the first three touch code
that every command or every suite depends on.
