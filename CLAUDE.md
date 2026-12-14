# Daali — Working Agreement

Read this before touching anything. It applies to every session, not just the current task.

---

## What Daali is

Board management infrastructure for hosted social competitions. Two board types:

- **Game Day** — the original squares product. Football grids, scores, winners by digit match.
- **Fundraiser** — squares as contributions to a cause, with an optional prize drawing. No scores, no axis math, no digit assignment.

A host runs a board. Contributors claim squares. Daali never moves prize money — the host pays winners externally.

## Where we're going

Fundraiser boards are gaining **optional event admission**. A contribution can also grant admission passes to an associated event, so the host stops running check-in off a printed spreadsheet at a folding table.

The through-line: **Daali handles the seam between money collected and people admitted.** Everything else is deferred.

**Phase A** is a no-prize fundraiser plus admission — the Hampton configuration. Prize boards, the draw, and free entry are **deferred to Phase B** by decision, not configuration. A host cannot switch prizes on in Phase A, and the prize fields do not render on the form. Build order is v2 §16.

Admission itself is three slices: schema and activation, then contributor and host UI, then the check-in gate.

**Check-in staff, not volunteers.** Authority to scan at the gate is a permission,
not a contribution. The Prisma model is `CheckinStaffAccess`; the physical table is
still `volunteer_access` and is pinned with `@@map`, because it holds issued records
and a physical rename during a rolling deploy would break the gate mid-event.
Sign-up addendum §2.

---

## Build state

**Verify build state by reading `prisma/schema.prisma`. Never infer it from a document.**

The fundraiser spec was written long before any of it was built, and a brief was once written against a schema nobody had checked. That is the failure this section exists to prevent.

**Phase A is complete. A1 through A10 are all built and deployed**, verified
against the code on 2026-08-31 rather than from a status column — both status
tables were stale and said otherwise.

```
A1  A1b  A2  A3  A4  A4b  A5  A6      done
A8   admission activation   0a55b79   done  — minting inside the confirmation
                                              transaction, shared confirmSquares
A7   CLOSING + final total  6ec9686   done
A9   passes screen, donate  da6aa39   done
A10  check-in surface, QR   99bb516   done
```

Verified build state beyond Phase A:

```
S0: done (d36129d)
Legacy S1 sign-up sheets   shipped — e0cf25b; migration
                           20260831150000_s1_signup_sheets; tables on production
Legacy S2/S3 surfaces      present — api/host/boards/[id]/signup-sheet,
                           signup-slots, src/app/signup/[token]/page.tsx
S4: not started (no code in src writes NotificationDelivery)
S5: not started (last recorded Aug 31; not re-verified)
Phase 0A: not in the repo. Bundle had 32 files; 5 recovered
          so far (per the Sep 9 build chat).
Phase 0B, 0C, 0D.0: not in the repo. Built and tested in the
          Sep 9 build chat; not yet recovered.
```

New persistence uses the Daali prefix (see `AUTHORITY.md`).

**S1 shipped (e0cf25b). See build state above.** The addendum's dependency note — *"S3 onward
depends on A8"* — is satisfied: A8 shipped in `0a55b79`, so eligibility can read
`EventSupporter.status = active`. Confirmed by reading `src/lib/confirm-square.ts`,
not the table: `mintPasses` runs inside `confirmSquares`, takes
`SELECT … FOR UPDATE` on the supporter row, and CAS-writes `status: "active"`.

### Before S1 creates a single table

Historical: written before S1 shipped. Whether each precondition was applied is unverified.

Three preconditions from the baseline and containment work. Full reasoning in
`PHASE-2-BACKLOG.md` under "S1 checklist"; the short form, because a backlog
file nobody opens is not a control:

1. **Assert `SELECT current_user` = `postgres` over `DIRECT_URL`.** The
   `ALTER DEFAULT PRIVILEGES` lines in `0_init` are scoped `FOR ROLE postgres`
   and govern only objects *that role* creates. Tables created by any other
   role fall outside the revoke entirely. `verify-containment.mts` asserts this
   over `DATABASE_URL` (the pooler); migrations run over `DIRECT_URL`, and the
   assertion belongs on the connection that creates the tables.
2. **Make the RLS table-name-set diff repeatable** across the six new tables,
   deriving both name sets rather than hardcoding either. RLS is per-table —
   there is no schema-wide `ENABLE ROW LEVEL SECURITY` — so coverage drifts
   table by table and only a name-set diff catches it.
3. **Do not count the three sequence statements as coverage.** No model uses
   `autoincrement()` and production has zero sequences in `public`, so they act
   on an empty set. If S1 adds one, the default-privilege line is what protects
   it.

Board dates are stored in UTC and entered as wall clock in `Board.timezone`
(one zone per board, covering early bird, close, draw, and event). Convert with
`src/lib/zoned-time.ts` — never `new Date(localString)`, which reads as UTC on
Vercel and silently moves a deadline. `npm test` covers the DST boundaries.

Concurrency guarantees are covered by real-database tests, not mocks:

```
npm run test:db:up        disposable Postgres in Docker, schema rebuilt by replaying prisma/migrations
npm run test:integration  the 8 confirmation/minting cases
npm run test:db:down
```

`npm test` alone reports **2 skipped** when that database is absent. Both are
conditional coverage indicators, not permanent test exclusions — each is a
single marker test that stands in for a real-database suite which runs only
when `TEST_DATABASE_URL` is set. A skip is the signal that the coverage behind
it went unverified, not noise:

- **Fundraiser admission concurrency marker** — "concurrency + backfill coverage
  (set TEST_DATABASE_URL to run)", `src/lib/confirm-square.integration.test.ts`.
  Signals that confirmation, minting and backfill concurrency were not checked
  against a real database. Runs with `TEST_DATABASE_URL` set; the real tests run
  with `npm run test:db:up && npm run test:integration`.
- **Merch real-database marker** — "merch real-database coverage (set
  TEST_DATABASE_URL to run)", `src/domain/merch/merch.integration.test.ts`.
  Signals that merch orders, stock, refunds and notification concurrency were
  not checked against a real database. Runs with `TEST_DATABASE_URL` set; the
  real tests run with `npm run test:db:up && npm run test:integration:merch`.

**The test database is rebuilt by replaying migrations. Never provision it with
`db push`.** `db push` builds DDL from the Prisma models and does not preserve
CHECK constraints that exist only in migration SQL — which is every CHECK this
project relies on — so a pushed database silently accepts the rows those
constraints exist to reject, and a test asserting the rejection passes or fails
for the wrong reason. `scripts/test-db.mjs` replays, then asserts the replayed
database matches `schema.prisma`.

**No gate on fundraiser creation.** An allowlist was built and removed — it
protected a population that does not exist, since there are no Game Day
customers. Bring it back only if Daali has hosts who are not the person
building it *and* A9 plus a ticket email still do not exist. v2 §14.

**One email per purchase, both board types.** Confirmation email is a shared
path in `src/lib/confirmation-email.ts` — never a per-square loop. This is a
deliberate exception to "Game Day is untouched": two email paths would drift,
and the one that drifts is whichever gets tested less. Decided Aug 28, 2026.

**`prisma/migrations/0_init` is this repo's first reproducible database history — it is not a consolidation of an existing one.** There was never a replayable base. Replaying the eleven hand-applied files against a clean database fails on the very first one: `add_monetization.sql` expects `hosts` to exist, and nothing in version control ever created `hosts`, `boards`, or `squares`. They were made by `db push` or by hand and never recorded. Eleven files patched an undocumented state. `0_init` is built from the physical catalog and is the first thing in this project that can rebuild the database from nothing.

Those eleven files stay at repo-root `migrations/` as **provenance**. They must never move into `prisma/migrations/` — Prisma reads only that directory, so their *location* is what keeps them out of the replay chain. A header comment would not.

Migration SQL lives in `migrations/`, applied by hand. Note `.gitignore` ignores `*.sql` with a `!migrations/*.sql` exception — without it a new migration silently never commits. A `.sql.pending` file is **not** runnable — it is kept for reference and its precondition is in `PHASE-2-BACKLOG.md`.

**RLS and role grants are invisible to `prisma/schema.prisma`.** `migrate diff` reports zero drift whether or not the database is exposed, `db pull` never introspects them, and `migrate` never restores them. On Aug 30, 2026 every table in `public` was found granting `anon` and `authenticated` full DML — 1,300 contributor rows readable and writable over the Data API — caused by `pg_default_acl`, which grants those roles on every **new** table automatically. Closed by `migrations/secure_data_api.sql`.

**The guarded migration path now runs the containment check itself.** `npm run db:migrate:production` applies the migration and then runs `verify-containment.mts` against the same database, exiting non-zero if it does not pass. It used to print the command and trust it would be run, which is exactly how `entry_reservations` and `entry_reservation_lines` reached production without RLS on 2026-09-07 and sat that way for a day — the reminder prints after `migrate deploy` has already committed.

Set `VERIFY_SITE_URL` on that invocation, or the run exits 2:

```
DIRECT_URL=… VERIFY_SITE_URL=https://beta.daali.app npm run db:migrate:production
```

To run it on its own — after a hand-applied `migrations/*.sql`, or to re-check:

```
VERIFY_SITE_URL=https://beta.daali.app node --experimental-strip-types scripts/verify-containment.mts
```

**Run by hand it reads `DATABASE_URL` from `.env`, which in this repo does not name production.** The migrate path hands it the guarded string instead, so it always checks the database that was just migrated. A hand run can connect somewhere else entirely and report PASS about a database nobody touched — pass `DATABASE_URL` explicitly if you are not going through the migrate path.

It reports two independent conclusions — **DATABASE CONTAINMENT** and **PRODUCTION SITE SMOKE**. Without `VERIFY_SITE_URL` the second reads `LOCAL ONLY / PRODUCTION UNVERIFIED` and exits 2, because `NEXT_PUBLIC_URL` is `localhost:3000` and a healthy database says nothing about the deployed app. Exit 0 means both passed; 1 means something failed.

**This is detection, not prevention.** A table without RLS still reaches production; you just cannot finish the command without being told. Prevention means rehearsing the chain on a disposable database before applying — `PHASE-2-BACKLOG.md`, deferred until after the pilot event.

**A 404 from the Data API is not evidence of containment.** On 2026-09-08 the two RLS-less tables returned 404 to an anon probe, which read as "not exposed" and was not: `PGRST205` is the same 404 a table that never existed returns, and it meant PostgREST's schema cache was stale. What actually protected them was zero grants — `42501 permission denied`, which is a 401. Read the catalog for containment; treat probe status codes as corroboration only.

It is catalog-driven and fails closed, so a new table is checked without anyone adding it to a list. A table that genuinely should be client-readable goes in its `CLIENT_ACCESSIBLE` map with a reason, still requiring RLS and a policy — never a silent pass.

---

## Document authority

| Document | Authority over |
|---|---|
| `fundraiser-money-state-machine.md` | Money, drawing eligibility, pricing. Owns invariants 1–22 and 48–50. **Wins every conflict — AS AMENDED by the documents registered in `invariant-registry.md`.** Invariants 2, 16, 21 and 49 are amended; the amended text is in its §9 and governs |
| `invariant-registry.md` | **Numbering authority.** Which document owns which invariant number, and what each one says |
| `fundraiser-admission-addendum.md` | Admission model and schema. **v2.0.** Invariants 23–33 |
| `fundraiser-board-v2.md` | All fundraiser flows and screens. **Flow authority for fundraiser work** |
| `fundraiser-signup-addendum.md` | **Sign-up sheets and volunteer flow. v1.6.** Authority for S0–S5 |
| `fundraiser-donations-addendum.md` | **Donations, the `Contribution` ledger, and the A1 migration. v2.3.** Invariants 51–70 |
| `fundraiser-launch-readiness-addendum.md` | **Deferred pricing, dietary attributes, volunteer interest. v2.1.** Invariants 71–90 |
| `board-collaborators-addendum.md` | **Owner/manager roles and the audit trail. v2.2.** Invariants 91–109, 106 amended |
| `slice-1-handoff.md` | Admission Slice 1 (A8) build brief. Derives from the three above. **Numbering corrected to 23–33** |
| `system-flow-port.md` | The three admission edits for SYSTEM-FLOW. **Already applied** |
| `SYSTEM-FLOW.md` | Game Day only. Fundraiser backfill is deferred and blocks nothing |
| `CLOSE-PROCEDURE.md` | **Operator runbook, not a spec.** How a board selling direct-payment entry tickets is closed by hand, and why scheduled close is not relied on. Carries no dates and no board id, deliberately |
| `daali-merchandise-architecture.md` | **Merchandise (standalone merch sales). Revision 3.5.** Production host `https://beta.daali.app`. Separate domain: `daali_merch_*` tables, `src/domain/merch`, its own webhook. Touches no Board money path and owns no invariant number |
| `daali-merchandise-migration-impact.md` | The merch migration's tables, privileges, configuration and forward-only rollback. Companion to the above |
| `docs/daali-events/` | **Daali Events — the flyer flow and milestone M1a.** `daali-events-design-addendum.md` is the authority: its §12 is the decision log and §8 is the M1a scope. Then `daali-flyer-flow-v1-build-handoff-corrections.md` (Revision 3), which wins over `daali-flyer-flow-v1-build-handoff.md`; `vanity-path-addendum.md` (Revision 4) for organizer-chosen page addresses; and `daali-flyer-mockup-source.html`, **a prototype for labels and rules, not code to copy.** Separate domain: `DaaliEvent`, never the legacy `Event` |

### The frozen package, and what supersedes it

The fundraiser specification package was frozen on 2026-09-03 from `files (63)`:
donations **v2.2**, launch readiness **v2.1**, collaborators **v2.1**, plus
`invariant-registry.md`.

**Collaborators v2.2 supersedes v2.1**, ruled 2026-09-08 from a verification
pass against the freeze commit `91c9a98`. Its §"Version 2.2" changelog records
each change and the evidence behind it. Invariant 106 is amended; no new numbers
were allocated.

**Donations v2.3 supersedes v2.2 for §13 — the A1 migration, backfill and
correctness gate.** Ruled 2026-09-04 from three read-only production queries.
v2.2 was genuinely frozen and is not being rewritten out of history: v2.3's
§13.5 changelog records each of the nine changes against it, and the reasoning
for each is in the section it amends.

**The authoritative set is now:**

| Document | Version |
|---|---|
| `fundraiser-donations-addendum.md` | **v2.3** — supersedes v2.2 for §13 |
| `fundraiser-launch-readiness-addendum.md` | v2.1 — unchanged since the freeze |
| `board-collaborators-addendum.md` | **v2.2** — supersedes v2.1; capability additions, blast radius, invite requirement, winner-SMS pinning |
| `invariant-registry.md` | unversioned; numbering authority |
| `fundraiser-admission-addendum.md` | v2.0 |
| `fundraiser-signup-addendum.md` | v1.6 |

**A freeze is not immutability.** It means changes are versioned, evidenced and
changelogged rather than made in passing. v2.3 met that bar; nothing else in the
package has been touched since, and the four open numeric cross-reference
rulings recorded in `PHASE-2-BACKLOG.md` remain open and unrepaired.

Consistent as of admission addendum **v2.0** and sign-up addendum **v1.6**,
reconciled 2026-08-31; donations **v2.3**, launch readiness **v2.1** and
collaborators **v2.1**, reconciled 2026-09-04.

**The sign-up addendum was missing from this repository until then.** S0 was
built from a copy in a Downloads folder, and this file cited a "§2" nobody
could open. Two versions existed side by side there — v1.5.1 and v1.6, which
disagree about S0 — and v1.6 is the one that was built. That is the same
off-repo-truth failure the baseline exercise uncovered. **If a spec is not in
this repository, it is not authoritative; import it before building from it.**

Note that admission **v2.0** and sign-up **v1.6** are different documents, not
two versions of one. Every admission copy outside this repo is v1.2 or older
and is superseded.

**If two documents disagree, that is a bug. Report it. Do not choose.**

---

## Deployment reality

**Production baseline: `06ebe46`, deployment `dpl_HwKrgDa95kpzHKBGNvkrovTccDZG`.**

**Every push to `main` deploys to production.** There is no preview environment —
every Vercel deployment targets Production, and `beta.daali.app` plus three
`vercel.app` hostnames alias the same deployment. **Docs-only commits deploy
too.** A commit that changes nothing but markdown still rebuilds and re-aliases
production, and it pushes the previous deployment one step further down the
rollback list.

"Deploy to beta" has always meant deploy to production, against the production
database, with real contributor rows.

**Comparing a page across a deploy. Byte-identical HTML is not achievable and
never was.** Three things rotate on every single deployment regardless of code
— the Vercel deployment id stamped into every asset URL (`?dpl=dpl_...`), the
chunk filename hashes, and the Next.js build id inside the RSC flight payload.
All three are FIXED-LENGTH substitutions, which is what makes the method below
sound rather than merely convenient.

A fourth applies to any client component: **RSC serialises client-component PROP
NAMES into the flight payload**, so renaming a prop shows up in the bytes even
when the rendered result is identical. On 2026-09-07 a change whose whole
purpose was folding three props into one was measured against a byte-identical
criterion no correct implementation could have passed.

So: **normalise the deployment id, the chunk filename hashes and the build id,
then compare.** They are build artifacts, not output, and the code changing is
already known — hiding it costs nothing. What is being tested is whether the
RENDERED RESULT changed.

Two things make the reading reliable. Because the normalised tokens are
fixed-length, a real markup difference cannot hide inside them — it would add
bytes on top. And a behavioural difference varies with the data, so run several
boards with different row counts and states: a delta IDENTICAL across all of
them is structural, one that varies is behavioural. Nine boards at exactly +20
bytes each, accounted for to the byte by a single prop rename, is the shape of
a pass.

Do not run a byte comparison across a change whose point is a visible
difference. Show the before and after page instead.

**Package-import safeguard.** When replacing a spec package from similarly named
ZIPs, **compare file hashes, not byte length.** Two same-length revisions have
already shipped in this project: `files (58)` vs `(59)` differed in the
collaborators addendum at an identical 31955 bytes, and `(62)` vs `(63)` differed
in the donations addendum at an identical 54831 bytes. A size or date check would
have accepted the wrong one both times.

---

## Change process

Order is always: **MOCKUP → DOCUMENT → CODE.** No step starts until the one
before it is approved by the person asking for the change.

1. **MOCKUP**
   - Show every affected screen, before and after.
   - List what changes and what stays the same.
   - Wait for explicit approval.

2. **DOCUMENT**
   - Update the spec/addendum and any invariants to match the approved
     mockup, and nothing beyond it.
   - Show the doc changes. Wait for explicit approval.

3. **CODE**
   - Build only what the approved mockup and document describe.
   - Do not add fields, defaults, prompts, validation, or behavior that
     weren't approved. If something seems missing or unclear, stop and ask.

**Specs and docs alone are never approval to code.**

Added 2026-09-18, after the memo/confirmation-field removal was coded before
the mockup step. Rule 1 below is the older two-step form of the same idea and
still holds; this section puts a mockup in front of it, because the round it
came from had the documented behaviour and the wanted behaviour disagreeing
in ways only a screen would have shown.

---

## Rules

1. **Document first, code second.** Every change gets written down before it is built. For fundraiser work that means `fundraiser-board-v2.md`, not `SYSTEM-FLOW.md`.

2. **Cite SYSTEM-FLOW rules by name, not number.** That file has gained rules over time, so numbers drift between copies. Say "the document-first rule," not "Rule 7."

3. **Check the flow docs before pushing.** Walk every section the change touches. If the change would break any documented flow, stop and fix the approach first. This rule exists because on Feb 26, 2026, working code was destroyed by changes that ignored the documented flow.

4. **Invariants are not suggestions.** If a test fails against an invariant, the model is right and the code is wrong. If you believe an invariant is wrong, say so and stop — do not work around it.

5. **Stay in scope.** Do not refactor adjacent code, rename things, upgrade dependencies, or improve unrelated files. A diff should contain only what the task asked for. This includes formatters — `prisma format` realigns the whole schema and buries a real change in 163 lines of noise.

6. **Game Day is untouched.** Every fundraiser and admission change must leave Game Day behavior and tests exactly as they were.

7. **Ask rather than assume.** File paths, field names, and existing behavior are knowable — read the repo. Product decisions are not — ask.

8. **Catalog first, tool output second.** A `prisma migrate diff` line is a
   proposal, not a fact about the database. Before acting on one — or calling it
   cosmetic — read `pg_index`, `pg_constraint`, `pg_policies`, `pg_trigger`.
   Three times in one session a summary was wrong where the catalog was right:
   "four missing indexes" were three existing *partial* ones, a category count
   hid six unexamined statements, and "26 cosmetic FK statements" were thirteen
   real changes to `ON DELETE`. Classify every statement individually and check
   the arithmetic.

8. **Never overwrite `SYSTEM-FLOW.md` from a circulating copy.** The repo's is newer than any zip or project-knowledge version and carries the double-grid feature. Port edits onto it by hand — `system-flow-port.md`.

9. **`prisma generate` before any verification, whenever `schema.prisma` changed.** TypeScript, the tests and the build all read the GENERATED client, not the schema file, so a green suite against a stale client proves only that the OLD client still compiles. Not hypothetical: `raffleEnabled` passed tsc and 169 tests while being invisible to TypeScript, because nothing referenced it yet — the first line that did failed instantly. (The numbers in this list are unreliable and always have been; two rules are numbered 8. Cite by name.)

---

## Untouchable without explicit approval

- The **drawing ticket concept**. There is no `Ticket` table and none should be built. Admission never touches it.
- Invariants 1–22 in the money doc, **except 2, 16 and 21**, which are amended by
  `fundraiser-donations-addendum.md` §3. Invariants 48–50 — renumbered from 42–44,
  which no longer exist — except 49, which is amended by the same document.

**Numbering is allocated by `invariant-registry.md`, not by whoever writes next.**
The next free number is the one the registry's last line names — read it there.
This file names no number on purpose: it said 110 while the registry had reached
120, and any number written here goes stale the same way. Environment invariants
**E1–E5** are lettered and consume no product number. Never reuse a retired
number; a renumbering leaves the old number dead, not available.
- Any Game Day flow, route, or test.
- Adding admission columns to `Board` or `Square`. The model deliberately puts none there. If the code seems to need one, the model is being misread.

---

## The drawing ticket is derived — there is no `Ticket` table

```
paid drawing ticket  = Square where paymentStatus = paid
                       AND isHostEntry = false
                       AND board.prizePoolPercent > 0
free entry ticket    = FreeEntry row, F sequence, its own atomic counter
eligible draw pool   = a query over those two, not a table
```

Money doc §5 is the authority. Two consequences:

- **Confirmation does not write a ticket.** Drawing eligibility follows from the square reaching `paid`. On a Phase A no-prize board `prizePoolPercent = 0`, so no ticket exists at all.
- **The only index this implies is `FreeEntry (boardId, sequenceNumber)`.** The `(boardId, ticketNumber)` uniqueness line describes a guarantee already held by `Square (boardId, position)` — not an index to create.

---

## Pricing

`prizeBasisCents` is the **sum of `Square.pricePaidCents`** over confirmed squares. Never `count × price` — invariant 49, as amended by `fundraiser-donations-addendum.md` §3. `raisedCents` is the sum of `totalPaidCents` over confirmed contributions and includes donations; **prize math never reads it.**

Price is fixed the moment a square leaves `open`, at claim or at cash reservation, and never recomputed — invariant 48. A cash square reserved at the early-bird price and confirmed a week later is still owed the early price, and the host's cash panel must show the amount that square was reserved at.

---

## Vocabulary — enforced in code and UI

The purchase unit is named by what the buyer actually gets. One resolver,
`purchaseUnit()` in `src/lib/board-vocabulary.ts`, keyed on the same
`hasEvent` / `hasPrize` predicates that drive the CTA. **Never branch this copy
inside a component** — the point is that a screen written six months from now
cannot say "squares" on a fundraiser.

```
Square          a position on a Game Day board — and genuinely what it is
Ticket          the purchased unit on an event fundraiser
Entry           the purchased unit on a prize-only fundraiser
Contribution    the purchased unit on a standard fundraiser (no event, no prize)
Pass            event admission credential. ALWAYS "pass", never "ticket"
Supporter       one person's identity on one event, across purchases
```

**Reserve "pass" for admission.** A supporter buys fundraiser **tickets**; what
gets them through the gate is an admission **pass**. Both were briefly called
"ticket", which reads fine at one-to-one and falls apart the moment someone
ticks "I won't be attending" and holds 1 ticket and 0 tickets. That sentence
must not be constructible.

Precedence on a board that is both ticketed and prize-bearing: **`hasEvent`
wins.** Admission is something the buyer needs at a gate; a drawing is a chance.

Display only. `Square`, database columns, API fields, routes (`/tickets/[token]`,
`/api/tickets/[token]/qr`) and every schema concept are unchanged. Game Day
remains squares throughout.
