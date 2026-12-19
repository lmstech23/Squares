# Release readiness — known blockers outside M1a's scope

Kept under addendum §12.82, which requires the production-style build failure to
stay documented "for release readiness without expanding D1's scope."

This file records things that would stop a release and that **no M1a slice is
authorized to fix.** It is not a backlog of improvements.

---

## 1. `next build` does not complete without third-party keys

**Status: pre-existing. Not caused by any M1a slice. Not to be fixed in D1
(§12.82).**

### What happens

`npx next build` compiles and typechecks successfully, then fails while
collecting page data:

```
✓ Compiled successfully
  Running TypeScript ...
  Collecting page data ...
Error: STRIPE_SECRET_KEY is not set
> Build error occurred
Error: Failed to collect page data for /api/checkout/resume
```

Supply a placeholder `STRIPE_SECRET_KEY` and it fails on the next one:

```
Error: Missing API key. Pass it to the constructor `new Resend("re_123")`
Error: Failed to collect page data for /api/hbcu/onboard
```

### Why

Both routes construct their third-party client **at module scope**, so importing
the module throws when the key is absent — and `next build` imports every route
module to collect page data.

| Route | Needs | Where the client is built |
|---|---|---|
| `src/app/api/checkout/resume/route.ts` | `STRIPE_SECRET_KEY` | `src/lib/stripe.ts`, at module evaluation |
| `src/app/api/hbcu/onboard/route.ts` | a Resend API key | `new Resend(...)` at module evaluation |

Neither file is touched by any M1a Events slice. It is a cascade, not two
isolated cases: each failure only reveals the next, so the list above may not be
exhaustive — it is as far as a credential-free environment gets.

### Why it is not a CI failure

**CI does not run `next build`.** Its two jobs run the typecheck, the Event path
isolation guard, the reserved address guard and the test suites. So this does
not turn a check red, and fixing it would not turn one green.

### Why it matters anyway

**Vercel's build command *is* `next build`.** A deployment succeeds today only
because the production environment has both keys set. So this is not a latent
problem for production as it stands — it is a problem for:

- building in any environment that lacks those keys, including a clean clone, a
  contributor's machine, a preview environment, and any future CI step that adds
  a build;
- the credential-free capture environment M1a uses for screenshots, which is why
  it was found.

### The fix, when it is authorized

Make both clients lazy — construct inside the request handler, or behind a
getter — so importing the module cannot throw. It is a small change to two
host-app files.

**It is a host-application change and M1a is not authorized to make it.** It
needs its own authorization, and it should not be bundled into an Events slice:
a payment client's initialisation is not something to alter inside a flyer-upload
pull request.

---

## 2. Thirty-nine pre-existing lint problems

**Status: pre-existing, documented, not to be fixed (§12.75).**

`npm run lint` reports problems in host-application and loose script files, none
in Events code. The full inventory, by file, line and rule, is in the wordmark
evidence package (`LINT-EXISTING-40.md`). CI does not run `npm run lint`.

The highest-priority item there is a `react-hooks/purity` error in
`src/app/host/boards/[id]/cash-mode-toggle.tsx`, where a host's suggested PIN is
seeded from `Math.random()` in a `useState` initializer, so it can change
between renders. That is behaviour, not style, and it is in the live Squares
application.

---

## 3. The migration-history incident

See `migration-history-incident-2026-12-06.md`. The dev project carries one
stray row in `supabase_migrations.schema_migrations`; neither history entry is
to be changed without authorization. It does not affect `prisma migrate deploy`
or a production rollout, and the risk it does carry is to anyone reaching for
the Supabase CLI against dev.

---

## 4. Email queue ordering under backward clock adjustments

**Status: recorded (§12.202 item A, §12.204), report only. Nothing is to be
built for it without authorization.** Scope `SCHEDULING-SCOPE.md` §7.1.

The queue stamps its timing with the database clock (`CURRENT_TIMESTAMP` at
enqueue). On Dec 16 Docker's virtual machine clock stepped back 8.4 seconds
between a confirmation and a cancellation queued milliseconds apart: the
confirmation was left stamped in the future and not sent on that pass, and the
cancellation was ordered before it (database test T1 B6). Production clocks
rarely step, but virtual-machine migration or resynchronisation can, and
ordering and "is it due yet" should not depend on time never going backwards.
Options for later, none chosen: order by a database sequence; a small due
tolerance; a clock-step alert. Related, from §12.181: keep the queue on the
database clock and alert when database and application clocks differ by more
than a few seconds.

---

## 5. The scheduling per-publish limit, validated under production-like conditions

**Status: open until G6 and launch.** Scope §4.3 and §7.2.

The number of dates one publish may create is set by measurement at build gate
G6 on the disposable test database (realistic event, statement count recorded,
estimated at 1 to 20 ms round trips, worst case under 2.5 s, half of the 5 s
transaction limit). It must then be confirmed against a database at
production-like distance before launch, which needs hosted-database access
that is not authorized. Until R4's "Add more dates" exists, it is also the most
dates a host can have. If it comes out below 60, the Scheduling step's limit
message names that number instead (`SCHEDULING-INTERFACE.md` §2).

---

## 6. The 5-second transaction limit

**Status: recorded, not changed.** Scope §7.3.

`runCommand` uses Prisma's interactive transaction with default settings, so
any one write - publishing a series included - rolls back after 5 seconds.
`runCommand` is not modified; the limit is what every per-publish number is
measured against.

---

## 7. R1's temporary address arrangement

**Status: accepted as temporary on the feature branch only (§12.187); R2 must
resolve it.** Scope §7.3.

A published series' page address belongs to its first date; the other dates
are reached only by their own `/e/` link. Once the first date has passed, the
address points at a past date until R2 gives the series its own address.

---

## 8. Change-email volume when many dates are retimed

**Status: open for R5 and R6.** Scope §6 question 7, §7.3.

Retiming many dates of a series ("all upcoming", "this and following") would
send one change email per guest per changed date. Whether to combine them
depends on real email delivery, itself a production-readiness item.
