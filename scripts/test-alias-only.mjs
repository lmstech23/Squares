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
