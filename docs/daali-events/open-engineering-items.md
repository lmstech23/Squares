# Open engineering items — shared command infrastructure

Recorded under addendum §12.29. **Neither item was changed by M1a Slice A1**, and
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

## Where these came from

| Found | By | Recorded |
|---|---|---|
| `runCommand` commits returned failures | A1 review round 2 | addendum §12.29, `slice-a1-page-address.md` |
| Slug retry loop cannot retry | A1 review round 3 | addendum §12.29, this file |
