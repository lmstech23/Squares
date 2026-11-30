# Open engineering items

Recorded under addendum §12.29 and §12.31. **Neither item was changed by M1a Slice A1**, and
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

## 3. A failed hook or cleanup can produce a GREEN CI result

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

**Not implemented now** (§12.31). Prioritized as a **separate engineering PR
after A1's dev deployment is verified**, because the change affects how every
suite in the job is judged and could fail the job for reasons unrelated to A1.
Whatever form it takes must be checked against every suite's current output
first: a gate that cries wolf gets switched off.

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
| A failed hook can produce a green CI result | applying the A1 correction | §12.31, this file | open; **separate PR after A1 dev deployment** |
| Merch migration history discrepancy | Slice A deployment | §12.25, this file | open; **no reconciliation authorized** |

None of the four has been changed. Each needs its own approval, and the first
three touch code that every command or every suite depends on.
