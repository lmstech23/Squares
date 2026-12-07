// Registers "@/" resolution for the node:test runner, and nothing else.
//
// WHY THIS EXISTS ALONGSIDE test-env-first.mjs. That file also registers the
// alias loader, but it FAILS CLOSED without TEST_DATABASE_URL — deliberately,
// because the route tests it bootstraps talk to a real database and must never
// reach the ambient DATABASE_URL.
//
// A route test that mocks `@/lib/prisma` outright has no database to protect:
// the singleton in src/lib/prisma.ts never evaluates, so no PrismaClient is
// ever constructed and no connection string is ever read. Requiring a disposable
// Postgres for such a test would mean it could not run in the default `npm test`
// suite — which is exactly where a guard against a deleted gate needs to live.
//
// So this bootstrap does the one thing those tests do need, and none of what
// they do not.

// The alias resolution itself lives in `alias-only.mjs`, so the comparison
// harness can have it WITHOUT the kill switch below.
import "./alias-only.mjs";

// NO BILLABLE READER MAY RUN IN A TEST PROCESS.
//
// Daaliyah's authorization and the Anthropic key live in `.env`, and importing
// a Next route loads `.env` as a side effect - so without this line a route
// test that sets DAALI_FLYER_READER=claude to prove the gate SHUT goes
// through it and spends real money. It happened once; the $5 ceiling is what
// kept it to pennies.
//
// Next's env loader only sets what it finds in the files and never clears
// anything, so this survives the route's import. `liveReadiness` checks it
// before the reader selection, the authorization and the key.
process.env.DAALI_NO_LIVE_READER = "1";

// NO TEST RUN MAY REACH THE DATABASE THE APP IS USING.
//
// THIS COST HER 313 ROWS. §12.91 gave her local app a database of its own
// precisely so no test command could create, reset or destroy anything in it,
// and `.env` points DATABASE_URL at that database - `daali_dev`. The eleven
// integration suites are bootstrapped by THIS file, which until now set no
// connection string at all, so they ran against whatever was ambient. In CI
// that is safe, because every suite's step sets DATABASE_URL to the
// disposable container. Run by hand without that export, the app's Prisma
// singleton reads `.env` on import and the suites write their fixtures
// straight into her working database. On 7 December four runs did exactly
// that: 313 drafts, 63 events, 75 sections, 4 vanity paths and 329 command
// rows, all removed afterwards from a dump taken first.
//
// A GUARANTEE THAT DEPENDS ON THE CALLER REMEMBERING IS NOT A GUARANTEE, so
// the choice is made here instead:
//
//   TEST_DATABASE_URL set    - use it IF IT IS APPROVED, exactly as
//                              `test-env-first.mjs` does. The caller no longer
//                              has to pass DATABASE_URL as well, and cannot
//                              pass a different one by accident.
//   TEST_DATABASE_URL unset  - point at a host that does not exist. The unit
//                              suite mocks `@/lib/prisma` and never builds a
//                              client, so nothing notices; a test that DOES
//                              build one now fails loudly on connect instead
//                              of silently finding her data.
//
// §12.101 B HARDENED THIS FURTHER. Choosing TEST_DATABASE_URL was not enough:
// TEST_DATABASE_URL could itself name `daali_dev`, and then this file would
// have handed the suite the very database it exists to protect. The decision
// now goes through one verified allowlist for every test command -
// `approved-test-database.mjs` - which approves the disposable container and
// refuses everything else, including anything `.env` points the application
// at.
//
// TWO OUTCOMES, AND THE DIFFERENCE IS THE POINT:
//
//   nothing offered    an unreachable address. `npm test` mocks `@/lib/prisma`
//                      and needs no database, so it still runs - which it must,
//                      because the guards against a deleted gate live in it.
//                      A test that DOES build a client fails on connect.
//   offered and wrong  the process THROWS and the suite does not run. A wrong
//                      database is not tidied away into the unreachable one;
//                      it is the 7 December mistake, and it stops the run.
import { resolveTestDatabaseUrl } from "./approved-test-database.mjs";

process.env.DATABASE_URL = resolveTestDatabaseUrl(process.env, {
  command: "`npm test`",
});
process.env.DIRECT_URL = process.env.DATABASE_URL;
