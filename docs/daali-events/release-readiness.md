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
