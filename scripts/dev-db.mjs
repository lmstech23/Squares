#!/usr/bin/env node
// Daaliyah's own local database, for hands-on testing.
//
//   npm run dev:db:up       create it if it is not there, and bring the schema up to date
//   npm run dev:db:status   say whether it is running, and what is in it
//
// WHY THIS EXISTS (§12.91 item 3). Her local application used to share
// `daali_test` with the integration suite, and `npm run test:db:up` DELETES
// that container before rebuilding it. So running the regression wiped every
// draft she had made by hand. This is a different container, on a different
// port, with a different database name, and NOTHING in the test path names it.
//
// THERE IS NO `down`, AND THAT IS DELIBERATE. A command that throws her drafts
// away is the thing this file exists to prevent; if the container ever has to
// go, `docker rm -f daali-dev-db` is explicit enough to be typed on purpose.
//
// `up` IS SAFE TO RE-RUN. It creates the container only when it is absent and
// otherwise leaves it alone, then applies any migrations the database has not
// seen. It never resets, never drops and never deletes.

import { execFileSync } from "child_process";
import { mkdtempSync, writeFileSync, readFileSync, cpSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { pathToFileURL } from "url";
import net from "net";

export const NAME = "daali-dev-db";
export const PORT = 55433;
export const DB = "daali_dev";
// Local to the container, as in test-db.mjs. Not a secret and not reachable
// from anywhere but this machine.
const PASSWORD = "daali";
export const DEV_URL = `postgresql://postgres:${PASSWORD}@localhost:${PORT}/${DB}`;

const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { stdio: "inherit", shell: true, ...opts });

const quiet = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { stdio: "pipe", shell: true }).toString();
  } catch {
    return null;
  }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A real TCP connect, for the same reason test-db.mjs does not trust pg_isready. */
function canConnect() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port: PORT });
    socket.setTimeout(1000);
    socket.on("connect", () => { socket.destroy(); resolve(true); });
    socket.on("error", () => resolve(false));
    socket.on("timeout", () => { socket.destroy(); resolve(false); });
  });
}

function exists() {
  const out = quiet("docker", ["ps", "-a", "--filter", `name=^/${NAME}$`, "--format", "{{.Names}}"]);
  return (out ?? "").trim() === NAME;
}

function running() {
  const out = quiet("docker", ["ps", "--filter", `name=^/${NAME}$`, "--format", "{{.Names}}"]);
  return (out ?? "").trim() === NAME;
}

async function up() {
  if (!quiet("docker", ["info"])) {
    console.error("Docker is not running. Start Docker Desktop and try again.");
    process.exit(1);
  }

  if (!exists()) {
    console.log(`Creating ${NAME} on port ${PORT} …`);
    run("docker", [
      "run", "-d",
      "--name", NAME,
      "--restart", "unless-stopped",
      "-e", `POSTGRES_PASSWORD=${PASSWORD}`,
      "-e", `POSTGRES_DB=${DB}`,
      "-p", `${PORT}:5432`,
      "postgres:16-alpine",
    ]);
  } else if (!running()) {
    console.log(`Starting the existing ${NAME} …`);
    run("docker", ["start", NAME]);
  } else {
    console.log(`${NAME} is already running. Nothing was recreated.`);
  }

  process.stdout.write("waiting for Postgres");
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    process.stdout.write(".");
    ready = (await canConnect()) && quiet("docker", ["exec", NAME, "psql", "-U", "postgres", "-d", DB, "-c", "select 1"]) !== null;
    if (!ready) await sleep(500);
  }
  if (!ready) {
    console.error(`\n${NAME} did not become ready. Try: docker logs ${NAME}`);
    process.exit(1);
  }
  console.log(" ready");

  // The schema is brought up to date by REPLAYING prisma/migrations, from a
  // copy of schema.prisma with the URL written in - the same technique
  // test-db.mjs uses, and for the same reason: an env override that silently
  // failed would otherwise point this at whatever DATABASE_URL happens to say.
  //
  // `migrate deploy` applies only what is missing. It does not reset.
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  const replaced = schema.replace(
    /datasource db \{[^}]*\}/,
    `datasource db {\n  provider = "postgresql"\n  url      = "${DEV_URL}"\n}`,
  );
  if (replaced === schema) {
    console.error("Could not rewrite the datasource block — aborting.");
    process.exit(1);
  }
  const dir = mkdtempSync(join(tmpdir(), "daali-dev-schema-"));
  const path = join(dir, "schema.prisma");
  writeFileSync(path, replaced);
  cpSync("prisma/migrations", join(dir, "migrations"), { recursive: true });
  run("npx", ["prisma", "migrate", "deploy", "--schema", path]);

  console.log(`\nReady. Your application's database is ${DEV_URL}`);
  console.log("No test command creates, resets or destroys it.");
}

function status() {
  if (!exists()) {
    console.log(`${NAME} does not exist. Run: npm run dev:db:up`);
    return;
  }
  console.log(`${NAME}: ${running() ? "running" : "stopped"} on port ${PORT}, database ${DB}`);
  const sql =
    "select 'drafts=' || (select count(*) from daali_event_drafts) || " +
    "' events=' || (select count(*) from daali_events)";
  const counts = quiet("docker", [
    "exec", NAME, "psql", "-U", "postgres", "-d", DB, "-t", "-A", "-c", JSON.stringify(sql),
  ]);
  if (counts) console.log("  " + counts.trim());
  else console.log("  (could not read the counts; the schema may not be applied yet)");
}

// ONLY WHEN RUN DIRECTLY. The guard above is exported so a test can prove it,
// and a test that imported this file used to trip the CLI below instead.
const runDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (runDirectly) {
  const cmd = process.argv[2];
  if (cmd === "up") await up();
  else if (cmd === "status") status();
  else {
    console.error("usage: node scripts/dev-db.mjs up|status");
    process.exit(1);
  }
}
