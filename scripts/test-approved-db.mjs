// Verifies the target database and nothing else, via `node --import`.
//
// §12.101 B. FOUR SUITES BUILD THEIR OWN CLIENT. `confirm-square`,
// `board-lock`, `settlement-tender` and `contribution-checks` do not go
// through `@/lib/prisma`; each reads TEST_DATABASE_URL itself and constructs
// `new PrismaClient({ datasources: { db: { url } } })`. That is why they
// survived 7 December untouched - they never consult DATABASE_URL, so `.env`
// was never in their path.
//
// BUT THEY WOULD OBEY ANY STRING THEY WERE GIVEN, including one naming
// `daali_dev`, and they would obey it with a real client against real tables.
// The rule is that every test command verifies its target, so they verify
// theirs here, in the one place all three bootstraps share.
//
// WHY NOT `test-env-first.mjs`. That file also registers the `@/` resolver and
// rewrites DATABASE_URL, neither of which these four need; this bootstrap does
// the one thing they do need and nothing else, so adding it cannot change how
// their modules resolve.
//
// THE REFUSAL IS THE WHOLE FILE. A process that gets past this line has an
// approved target or no target at all.

import { resolveTestDatabaseUrl } from "./approved-test-database.mjs";

resolveTestDatabaseUrl(process.env, {
  command: "an integration suite that builds its own Prisma client",
});

// NO BILLABLE READER MAY RUN IN A TEST PROCESS - the same kill switch the other
// two bootstraps set, for the same reason: importing anything that loads `.env`
// brings Daaliyah's authorization and key with it, and `liveReadiness` checks
// this before the reader selection, the authorization and the key.
process.env.DAALI_NO_LIVE_READER = "1";
