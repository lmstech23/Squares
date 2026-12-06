// Runs BEFORE any test module is evaluated, via `node --import`.
//
// ORDER IS THE WHOLE POINT. src/lib/prisma.ts calls `new PrismaClient()` at
// module scope, and PrismaClient reads DATABASE_URL when it is CONSTRUCTED.
// Setting the variable inside a test file is too late: importing the route
// under test imports the singleton first, and the singleton has already
// resolved a connection string by then — the production one, if a .env put it
// there. This file exists so that cannot happen.
//
// FAILS CLOSED. Without TEST_DATABASE_URL it throws rather than letting the
// tests run against whatever DATABASE_URL happens to hold.

import { register } from "node:module";

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  throw new Error(
    "TEST_DATABASE_URL is not set. Refusing to run route tests against the " +
      "ambient DATABASE_URL — start the disposable database with " +
      "`npm run test:db:up`."
  );
}

// The route handler and everything it imports now talk to the test database.
process.env.DATABASE_URL = url;
process.env.DIRECT_URL = url;

register("./test-alias-loader.mjs", import.meta.url);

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
