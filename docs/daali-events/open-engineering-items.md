# Open engineering items

Recorded under addendum §12.29, §12.31, §12.35, §12.36, §12.37 and §12.38. **Neither item was changed by M1a Slice A1**, and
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

## 3. A failed hook or cleanup can produce a GREEN CI result — **CLOSED**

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

### What was corrected (§12.35, §12.36, §12.37)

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

### The four adjustments ruled in §12.36

An independent Linux review of the first implementation found four things. Three
were ruled as corrections and are now in the code; the fourth was ruled out of
scope for this PR.

**A stale exit record can no longer survive an interrupted run.** `<file>.exit`
is written only when the test process returns, so an execution that is cut short
— a cancelled job, a killed runner, a killed script — never writes one. A
previous successful run's record left in place would have been inherited, and
the unfinished suite judged complete. `run` now removes it before the suite
starts, so the ABSENCE of a record is itself the evidence that the suite did not
finish, and the gate fails it for that reason.

**The sentinel reset procedure is documented, and nothing clears it
automatically.** It is not cleared between suites — that is the whole mechanism.
It is cleared once, by hand, before a fresh local run of the whole sequence, and
the file is worth reading first because it is the record of why the last run
stopped:

```
cat .ci-suite-failed                      # why the last run stopped
rm -f .ci-suite-failed .ci-suite-totals event-db-*.txt event-db-*.txt.exit
```

The totals and the per-suite files go in the same breath, or the gate judges a
mixture of this run and the last one. In CI there is nothing to clear: every job
starts from a fresh checkout. The full note is in the header of
`scripts/ci-suite.sh`, which is where someone hitting a stuck sentinel will look.

**Each suite is bounded by a measured timeout.** Over seven clean local runs
against the same disposable container, gate independence took 5.7–8.2s and every
other suite 1.2–2.3s. `CI_SUITE_TIMEOUT` is set once, at job level, to **120s**
— roughly 15x the slowest run observed and 50x the rest. That is far beyond any
plausible runner slowness and still far short of a hang: a suite sitting on a
lock has nothing useful to add after two minutes. One number rather than seven
deliberately — seven would drift, and a new suite would not know which tier it
belonged to. A suite killed by the bound is a failure like any other: it sets
the sentinel, so the suites after it do not run. `timeout-minutes: 5` sits
underneath as a backstop, set well above the script's own bound so the script is
what fires; if GitHub cancels the step instead, nothing records an exit status
and the gate fails that suite for exactly that reason.

The same review noted that a bounded suite's log is no longer streamed. The
partial output is still printed: the test process writes to the file as it goes,
and `run` prints the file after the process dies, so whatever node managed to
emit before the kill is in the step log.

**The gate's own regression tests now run in Linux CI**, which reverses the
earlier decision to keep them out. The reason for keeping them out still holds
— a job whose annotation list is full of deliberate errors teaches people to
ignore annotations — so the step captures the proof's output and prints it with
every `::error` and `::warning` prefix defused. The evidence survives, the only
annotation the step can raise is a real one, and a failed proof fails the job.
It runs before the database container starts, because it needs nothing but node
and a broken gate is worth knowing about before anything else is spent.

**Not in this PR:** the transient `exit 127` seen once during local simulation
remains unexplained. It did not recur in four full simulations after the
correction, and §12.36 rules that it is recorded as a separate engineering item
if it recurs, rather than investigated here.

### The three corrections ruled in §12.37

An independent Linux review of the pushed PR found three reporting defects.
None of them could produce a false green — each either attached a wrong reason
to a correct verdict, or left a hole in the proof's own validation — and all
three are corrected here.

**A suite that finished is never reported as terminated.** The bound was decided
on elapsed time, with `timeout`'s own 124 and 137 as corroboration. That reads a
successful suite wrongly: `SECONDS` counts whole seconds, so a suite that
completed inside its bound can still measure `elapsed >= CI_SUITE_TIMEOUT`
whenever its run spans a tick. The review reproduced it with a 2.3-second suite
under a 3-second bound, which passed and was told it "did not finish and was
killed". The decision is now inverted: a run that exited 0 finished, so it was
never killed, however long it measured. 124 and 137 settle it, because they are
`timeout`'s verdict and not the child's — node's test runner handles SIGTERM and
exits 1 — and elapsed time only corroborates a FAILING run, against a bound
greater than zero. A successful suite that used half its bound or more prints a
plain note instead, because that is the suite which starts failing on a slower
runner.

**The proof's result is parsed, not matched.** The step tested whether the
summary line ended in `0 failed`, which `10 failed` also satisfies — the worst
available misreading, since it turns the loudest possible failure into a pass.
`scripts/ci-proof-result.sh` now reads both counts as numbers from a line that
must have the documented shape, and rejects a summary that is missing,
malformed, duplicated or empty. The proof script's own exit status stays an
independent requirement: the summary is written by the proof and the exit status
is reported by the kernel, and either one alone can mislead.

**The proof must say how many checks it ran.** Nothing required a minimum, and a
proof that quietly stops running checks reports zero failures quite truthfully.
`MIN_PROOF_CHECKS` in the CI step pins the count — 39 here, raised from 26 by
the thirteen checks this correction adds — and is raised by whichever change adds
checks, never lowered to make a job pass.

So the proof now runs **39 checks, with all 26 earlier ones unchanged**: four on
the timeout-reporting rule, including a successful suite whose elapsed time
reaches its bound, and nine on the result parser, including the `10 failed` trap,
a reduced check count, a malformed summary, two summary lines and an empty file.
Disabling one of the gate's four signals in a disposable copy fails 7 of the 39,
reports all three reasons — failed checks, a count below the minimum, and a
non-zero exit status — and still emits exactly one real annotation.

### Status: CLOSED — merged on 2026-11-30 (§12.35, §12.36, §12.37, §12.38)

Merged into `integration/daali-event` as `619c948`, a merge commit whose parents
are `f646e84` (the approved base) and `cb5be83` (the approved head), closing
PR #9. §12.38 authorized the merge and ruled this item CLOSED on it. The record
is kept rather than deleted, because the defect it describes is the kind that
comes back: it is invisible, it reads as a pass, and the only thing standing
against it is a gate nobody looks at while CI is green.

**The evidence at closure.**

| | |
|---|---|
| gate proof checks | **39 passed**, 0 failed, on Linux CI and locally |
| Event database suites | **49 tests passed**, 0 failed, 0 skipped, across seven suites |
| unit regression baseline | **627 tests, 625 passed, 0 failed, 2 established skips** — unchanged |
| Linux CI checks at `cb5be83` | **all five successful**, Node 22.19.0 |
| false timeout annotations | **none**: a suite that finished is never reported as terminated |
| proof result | summary validation and a minimum check count are enforced in CI |

The near-timeout informational note — a plain log line when a successful suite
uses half its bound or more — is accepted as ruled, and is not an error.

**The transient `exit 127` remains unexplained.** It has not recurred: not in
seven local simulations, and not on the runner. It is not resolved, and §12.38
rules that it is investigated only if it recurs.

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

## 5. No developer identity: an operation under the organizer's own identity is never a workaround

**A standing limitation, not a defect to fix.** Ruled by Daaliyah in §12.220.

The application has no administrative or developer actor. Every write goes
through a command, and every command attributes its actor: a person
(`HUMAN`, by user id), an agent acting for one (`AGENT`), or a guest. An
operation that is not the organizer's own - removing a test draft, repairing a
record - can therefore only be run by giving a command the organizer's user id
as a `HUMAN` actor. The record it leaves then says the organizer did it.

The rule, in her words (§12.220): "running an administrative or developer
operation under my organizer identity is not a development workaround. The
December 19 deletions were a specific authorization and set no precedent. Do
not repeat such an operation without my explicit authorization each time."

So:

- **Explicit authorization, each time.** Any operation run under her organizer
  identity needs her explicit authorization for that operation, every time. An
  earlier authorization does not carry over to the next case.
- **December 19 is not a precedent.** On that day two extra drafts were removed
  through the product's own delete-draft command (`deleteDraft`), with her user
  id as a `HUMAN` actor, on her authorization in §12.218 for exactly those two.
  That authorization covered those two drafts and nothing else.
- **No authentication redesign is authorized.** A developer or administrative
  actor would be a change to authentication and to every command's
  authorization. It is not approved, and this item does not propose one.
- **Test data stays out of her database.** Screens are captured and behaviour
  is exercised on a copy of the app pointed at the disposable test database,
  never by creating drafts in hers.

---

## Where these came from

| Item | Found | Recorded | Status |
|---|---|---|---|
| `runCommand` commits returned failures | A1 review round 2 | §12.29, `slice-a1-page-address.md` | open; needs its own approval |
| Slug retry loop cannot retry | A1 review round 3 | §12.29, this file | open; confirm with a test, then decide |
| A failed hook can produce a green CI result | applying the A1 correction | §12.31, §12.35, §12.36, §12.37, §12.38, this file | **CLOSED** — corrected, proven on Linux CI, merged as `619c948` |
| Merch migration history discrepancy | Slice A deployment | §12.25, this file | open; **no reconciliation authorized** |
| No developer identity; operations under the organizer's identity | the December 19 deletions | §12.218, §12.220, this file | **standing rule**: her explicit authorization each time; no authentication redesign authorized |

Item 5 is a standing rule rather than an open defect. Of the first four, three are still open and unchanged. The fourth is closed: corrected,
proven on Linux CI and merged. Each needs its own approval, and the first three touch code
that every command or every suite depends on.
