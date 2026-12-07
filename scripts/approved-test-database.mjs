// THE ONE PLACE THAT DECIDES WHETHER A TEST PROCESS MAY TALK TO A DATABASE.
//
// §12.101 B: "Every automated test command must refuse to run unless its
// target database is explicitly verified as an approved test database. A
// development or production database must never be a fallback target,
// including when DATABASE_URL is missing and .env is present."
//
// WHY THIS FILE EXISTS. On 7 December the integration suites were run by hand
// without DATABASE_URL exported. Their bootstrap set no connection string, so
// the application's Prisma singleton read `.env` on import and the suites
// wrote 313 drafts, 63 events, 75 sections, 4 vanity paths, 329 command rows
// and 120 quota rows into `daali_dev` - the database Daaliyah's local
// application uses. Nothing refused, because nothing was asked to.
//
// THE SHAPE OF THE FIX IS AN ALLOWLIST, NOT A BLOCKLIST. A blocklist has to
// name every database that must be protected, which means a database nobody
// thought of is permitted by default - and `daali_dev` was exactly the
// database nobody thought of. Here, one location is approved and everything
// else is refused: a new Supabase project, a production pooler, a second dev
// container, a colleague's laptop, a typo. None of them has to be predicted.
//
// EXPORTED AND PURE, so the guarantees in
// `src/db/approved-test-database.test.ts` are TESTS rather than a command
// somebody has to remember to run - and so they can be proved without
// connecting to anything.

import { readFileSync } from "node:fs";

/**
 * The approved test databases, as host + database name.
 *
 * This is the disposable container `test-db.mjs` creates and destroys
 * (`daali-test-db`, port 55432, `daali_test`). Both spellings of the loopback
 * host are approved because the npm scripts write `localhost` and CI writes
 * `127.0.0.1`; they are the same server, and refusing one of them would only
 * teach somebody to work around the check.
 *
 * NOTHING IS ADDED HERE WITHOUT A SECTION NUMBER. The point of the list is
 * that it is short enough to read.
 */
export const APPROVED_TEST_DATABASES = [
  "localhost:55432/daali_test",
  "127.0.0.1:55432/daali_test",
];

/**
 * The application's own database, named so the refusal can say which one it
 * is. Kept as a literal rather than imported from `dev-db.mjs` so that this
 * module stays free of side effects and cheap to import from a bootstrap;
 * `approved-test-database.test.ts` asserts the two agree.
 */
export const DEV_DATABASE_LOCATION = "localhost:55433/daali_dev";

/**
 * Hosts that are somebody's real infrastructure rather than a local
 * container. Redundant while the allowlist above holds - and that is the
 * point: if the allowlist is ever widened by a hand that did not read this
 * comment, these still refuse.
 */
const HOSTED_PROVIDER = /supabase|pooler|neon\.tech|rds\.amazonaws|azure|render\.com|railway|heroku/i;

/**
 * Where a connection string points, as host + database. Null if unparseable.
 *
 * Credentials are deliberately excluded: two strings with different passwords
 * address the same database, and identity is the database, not the password.
 *
 * @param {unknown} url
 * @returns {string | null}
 */
export function databaseLocation(url) {
  try {
    const parsed = new URL(String(url));
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    return null;
  }
}

/**
 * Every connection string `.env` points the application at.
 *
 * @param {string | undefined} envText
 * @returns {string[]}
 */
export function appDatabaseLocations(envText) {
  const found = new Set();
  const pattern = /^(?:DATABASE_URL|DIRECT_URL)\s*=\s*["']?([^"'\r\n]+)/gm;
  let match;
  while ((match = pattern.exec(envText ?? "")) !== null) {
    const location = databaseLocation(match[1]);
    if (location) found.add(location);
  }
  return [...found];
}

function readEnvFiles() {
  let text = "";
  for (const file of [".env", ".env.local"]) {
    try {
      text += readFileSync(file, "utf8") + "\n";
    } catch {
      /* absent is fine - and absent must not mean approved */
    }
  }
  return text;
}

/**
 * Is this connection string an approved test database?
 *
 * Returns `{ ok: true, url, location }` or `{ ok: false, reason }`. A verdict
 * rather than a boolean, because a refusal that cannot say WHICH database it
 * refused gets worked around instead of read.
 *
 * The order is deliberate: the specific refusals come first so the message
 * names the real problem, and the allowlist comes last as the one that cannot
 * be forgotten.
 *
 * @param {unknown} url
 * @param {{ envText?: string }} [options]
 * @returns {{ ok: true, url: string, location: string } | { ok: false, reason: string }}
 */
export function verdict(url, { envText } = {}) {
  if (url === undefined || url === null || String(url).trim() === "") {
    return { ok: false, reason: "no connection string was offered at all" };
  }

  const location = databaseLocation(url);
  if (location === null) {
    return { ok: false, reason: "the connection string does not parse as a URL" };
  }

  let protocol;
  try {
    protocol = new URL(String(url)).protocol;
  } catch {
    return { ok: false, reason: "the connection string does not parse as a URL" };
  }
  if (protocol !== "postgres:" && protocol !== "postgresql:") {
    return { ok: false, reason: `the connection string is ${protocol}, not postgres` };
  }

  if (HOSTED_PROVIDER.test(location)) {
    return {
      ok: false,
      reason: `${location} is hosted infrastructure, not a disposable local container`,
    };
  }

  if (location === DEV_DATABASE_LOCATION) {
    return {
      ok: false,
      reason: `${location} is the database the application itself uses`,
    };
  }

  const text = envText === undefined ? readEnvFiles() : envText;
  if (appDatabaseLocations(text).includes(location)) {
    return {
      ok: false,
      reason: `${location} is where .env points the application`,
    };
  }

  if (!APPROVED_TEST_DATABASES.includes(location)) {
    return {
      ok: false,
      reason: `${location} is not an approved test database`,
    };
  }

  return { ok: true, url: String(url), location };
}

/**
 * The connection string a test process may use, or an exception.
 *
 * For a command whose tests genuinely need a database. `command` appears in
 * the refusal so the message says what to fix rather than what went wrong.
 *
 * @param {unknown} url
 * @param {{ command?: string, envText?: string }} [options]
 * @returns {string}
 */
export function requireApprovedTestDatabase(url, { command = "this test command", envText } = {}) {
  const result = verdict(url, { envText });
  if (result.ok) return result.url;
  throw new Error(
    [
      `REFUSED: ${command} has no approved test database.`,
      "",
      `  ${result.reason}.`,
      "",
      "A test run will not fall back to the application's database, and will",
      "not guess. Start the disposable container and point TEST_DATABASE_URL",
      "at it:",
      "",
      "  npm run test:db:up",
      `  TEST_DATABASE_URL=postgresql://postgres:daali@${APPROVED_TEST_DATABASES[0]} …`,
      "",
      "§12.101 B. This refusal is the fix for 7 December, when a run with no",
      "connection string reached daali_dev and wrote 904 rows into it.",
    ].join("\n"),
  );
}

/**
 * A connection string that cannot reach any database, for a test process that
 * does not need one.
 *
 * The unit suite mocks `@/lib/prisma`, so no client is ever constructed and no
 * string is ever read - but it must not INHERIT one either, because that is
 * precisely how `.env` was reached. Port 1 on the loopback interface is not
 * somebody's database by accident; a test that does build a client fails on
 * connect, loudly, instead of quietly finding Daaliyah's data.
 */
export const NO_DATABASE = "postgresql://nobody@127.0.0.1:1/daali-refused-by-test-bootstrap";

/**
 * What a bootstrap should put in DATABASE_URL: the approved test database if
 * one was offered and verified, and an unreachable address otherwise.
 *
 * AN UNAPPROVED STRING IS NEVER DOWNGRADED TO `NO_DATABASE` - it throws. The
 * difference matters: "no database was offered" is an ordinary unit-test run,
 * while "a database was offered and it was the wrong one" is the mistake that
 * cost 904 rows, and it must stop the process rather than be tidied away.
 *
 * @param {Record<string, string | undefined>} [env]
 * @param {{ command?: string, envText?: string }} [options]
 * @returns {string}
 */
export function resolveTestDatabaseUrl(env = process.env, { command, envText } = {}) {
  const offered = env.TEST_DATABASE_URL;
  if (offered === undefined || String(offered).trim() === "") return NO_DATABASE;
  return requireApprovedTestDatabase(offered, { command, envText });
}
