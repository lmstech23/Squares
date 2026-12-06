#!/usr/bin/env node
// Disposable Postgres for the integration tests.
//
//   npm run test:db:up      start the container and build the schema
//   npm run test:integration run the real-database tests against it
//   npm run test:db:down    throw it away
//
// Why a container rather than a Supabase project: it costs nothing, starts in
// seconds, never auto-pauses, and is disposable — a failed test run is fixed by
// deleting it. Nothing here can reach production.
//
// The schema is built by REPLAYING prisma/migrations, from a COPY of
// schema.prisma with the URL hardcoded, never from an env override. If a
// variable ever failed to override .env, the command would run against
// production; the copy makes that impossible rather than unlikely, and it is
// generated fresh each run.
//
// Why replay and not `db push`: db push generates DDL from the Prisma models,
// and a CHECK constraint is invisible to them. Every CHECK this project relies
// on exists only in migration SQL, so a db push database silently ACCEPTS the
// rows those constraints exist to reject — a test asserting the rejection then
// fails for a reason that has nothing to do with the code under test. Replay
// gives the tests the same database production has.
//
// db push had one property replay does not: the test database could not drift
// from schema.prisma. That property is now stated rather than free — the
// `migrate diff` below asserts the replayed database matches the models, and
// fails the build if a migration and the schema have parted ways.

import { execFileSync } from "child_process";
import { readFileSync, writeFileSync, mkdtempSync, cpSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { pathToFileURL } from "url";

const NAME = "daali-test-db";
const PORT = 55432;
const DB = "daali_test";
// Fixed, local, and not a secret: this database exists only inside the
// container and is thrown away with it. Named once here so the connection
// string and the readiness probe below cannot drift apart.
const PASSWORD = "daali";
export const TEST_URL = `postgresql://postgres:${PASSWORD}@localhost:${PORT}/${DB}`;

const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { stdio: "inherit", shell: true, ...opts });

const quiet = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { stdio: "pipe", shell: true }).toString();
  } catch {
    return null;
  }
};

/**
 * REFUSE TO TOUCH THE DATABASE THE APPLICATION USES.
 *
 * §12.91 item 3. `up` deletes the container before rebuilding it, so when the
 * application and the integration suite shared one database, running the
 * regression wiped Daaliyah's hand-made drafts. The suite now has its own
 * container (`daali-test-db`, port 55432, `daali_test`) and the application
 * has its own (`daali-dev-db`, port 55433, `daali_dev`).
 *
 * This is the check that keeps it that way: if `.env` ever points the
 * application at THIS database, `up` and `down` stop rather than destroy it.
 * A comment would not have stopped it; this does.
 */
/**
 * Where a connection string points, as host + database. Null if unparseable.
 *
 * EXPORTED AND PURE so the guarantee below is a TEST, not a command somebody
 * has to remember to run - and a test can prove it without deleting anything.
 */
export function databaseLocation(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    return null;
  }
}

/**
 * Does the application's own DATABASE_URL point at the disposable test
 * database?
 *
 * §12.91 item 3. `up` DELETES the container before rebuilding it, so while the
 * application and the integration suite shared one database, running the
 * regression wiped Daaliyah's hand-made drafts. The suite keeps
 * `daali-test-db` (port 55432, `daali_test`); the application now has
 * `daali-dev-db` (port 55433, `daali_dev`).
 *
 * This is what keeps them apart. A comment would not have.
 */
export function appSharesTestDatabase(envText, testUrl = TEST_URL) {
  const appUrl = /^DATABASE_URL\s*=\s*["']?([^"'\r\n]+)/m.exec(envText ?? "")?.[1];
  if (!appUrl) return false;
  const app = databaseLocation(appUrl);
  return app !== null && app === databaseLocation(testUrl);
}

function refuseIfTheAppLivesHere(verb) {
  let env = "";
  for (const file of [".env", ".env.local"]) {
    try {
      env += readFileSync(file, "utf8") + "\n";
    } catch {
      /* absent is fine */
    }
  }
  if (!appSharesTestDatabase(env)) return;
  console.error(
    [
      `REFUSED. .env points the application at ${databaseLocation(TEST_URL)},`,
      `which is the disposable test database this command would ${verb}.`,
      "",
      "That is how hand-made test drafts get erased by a regression run.",
      "Give the application its own database first:",
      "",
      "  npm run dev:db:up",
      "",
      "then point DATABASE_URL and DIRECT_URL in .env at it.",
    ].join("\n"),
  );
  process.exit(1);
}

function up() {
  refuseIfTheAppLivesHere("delete and rebuild");
  if (!quiet("docker", ["info"])) {
    console.error(
      "Docker is not running. Start Docker Desktop and try again."
    );
    process.exit(1);
  }

  quiet("docker", ["rm", "-f", NAME]);
  run("docker", [
    "run", "-d",
    "--name", NAME,
    "-e", `POSTGRES_PASSWORD=${PASSWORD}`,
    "-e", `POSTGRES_DB=${DB}`,
    "-p", `${PORT}:5432`,
    "postgres:16-alpine",
  ]);

  // READINESS IS A REAL QUERY OVER TCP. NOT pg_isready, AND NOT THE SOCKET.
  //
  // The official image initialises in two phases: it runs initdb, starts a
  // TEMPORARY server that listens on the UNIX SOCKET ONLY, applies
  // POSTGRES_DB and POSTGRES_PASSWORD, then shuts that server down and starts
  // the real one with TCP. `pg_isready -U postgres` goes over the socket and
  // answers YES during phase one — so a loop that trusts it can hand control
  // to `migrate deploy`, which connects over TCP, while the server is still
  // restarting. The failure is `FATAL: the database system is starting up` or
  // a refused connection, it lands on a command that has nothing to do with
  // the cause, and it is intermittent, which is the worst kind. It cost a
  // whole verification step on 2026-11-18.
  //
  // Two changes close it. The probe uses 127.0.0.1 — the TCP path the
  // migration itself uses, which the socket-only phase cannot answer at all —
  // and it runs a real statement whose RESULT is checked, so accepting a
  // connection is not mistaken for being able to serve one. Three consecutive
  // successes a second apart mean the shutdown gap between the two phases
  // cannot read as ready.
  //
  // THE STATEMENT MUST SURVIVE BOTH SHELLS. `quiet` runs through a shell, so
  // the argument is handed to cmd.exe on Windows and to /bin/sh on Linux,
  // unquoted in each. `select+1` is written with no spaces so neither shell
  // splits it, and with no quotes because /bin/sh strips those: an earlier
  // draft used `select'ready'`, which reaches psql intact on Windows but
  // arrives on Linux as `selectready` — a syntax error, so the probe could
  // never succeed on the ubuntu-latest runner CI uses. `+` is special to
  // neither shell, and to postgres it is just unary plus, so the query
  // returns the string 1, which is what the loop checks for.
  const probe = () =>
    quiet("docker", [
      "exec", "-e", `PGPASSWORD=${PASSWORD}`, NAME,
      "psql", "-h", "127.0.0.1", "-p", "5432",
      "-U", "postgres", "-d", DB,
      "-tAc", "select+1",
    ]);

  process.stdout.write("waiting for postgres");
  let streak = 0;
  for (let i = 0; i < 60 && streak < 3; i++) {
    streak = (probe() || "").trim() === "1" ? streak + 1 : 0;
    process.stdout.write(streak ? "+" : ".");
    if (streak < 3) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  }

  // EXHAUSTING THE ATTEMPTS IS A FAILURE. The old loop simply fell through,
  // so a server that never came up produced a confusing migration error
  // instead of saying what was actually wrong.
  if (streak < 3) {
    console.error("");
    console.error(
      "Postgres never answered three consecutive queries over TCP (60 attempts, ~60s)."
    );
    console.error("The container is left running so it can be inspected:");
    console.error(`  docker logs ${NAME}`);
    console.error("  npm run test:db:down   # when finished");
    process.exit(1);
  }
  console.log(" ready");

  // Hardcode the URL into a throwaway copy of the schema. See the note above.
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  const replaced = schema.replace(
    /datasource db \{[^}]*\}/,
    `datasource db {\n  provider = "postgresql"\n  url      = "${TEST_URL}"\n}`
  );
  if (replaced === schema) {
    console.error("Could not rewrite the datasource block — aborting.");
    process.exit(1);
  }

  const dir = mkdtempSync(join(tmpdir(), "daali-schema-"));
  const path = join(dir, "schema.prisma");
  writeFileSync(path, replaced);
  // migrate deploy resolves prisma/migrations relative to the schema it is given.
  cpSync("prisma/migrations", join(dir, "migrations"), { recursive: true });
  run("npx", ["prisma", "migrate", "deploy", "--schema", path]);

  // The property db push gave for free, now asserted. A null result is a
  // non-zero exit from --exit-code: the replay and the models disagree.
  const drift = quiet("npx", [
    "prisma", "migrate", "diff",
    "--from-url", JSON.stringify(TEST_URL),
    "--to-schema-datamodel", JSON.stringify(path),
    "--exit-code",
  ]);
  if (drift === null) {
    console.error(
      "\nThe replayed database does not match prisma/schema.prisma.\n" +
        "A migration and the models have drifted. To see the difference:\n" +
        "  npx prisma migrate diff --from-url " + JSON.stringify(TEST_URL) +
        " --to-schema-datamodel prisma/schema.prisma --script"
    );
    process.exit(1);
  }

  console.log(`\nReady. TEST_DATABASE_URL=${TEST_URL}`);
}

function down() {
  refuseIfTheAppLivesHere("destroy");
  quiet("docker", ["rm", "-f", NAME]);
  console.log("test database removed");
}

// ONLY WHEN RUN DIRECTLY. The guard above is exported so a test can prove it,
// and a test that imported this file used to trip the CLI below instead.
const runDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (runDirectly) {
  const cmd = process.argv[2];
  if (cmd === "up") up();
  else if (cmd === "down") down();
  else {
    console.error("usage: node scripts/test-db.mjs up|down");
    process.exit(1);
  }
}
