// DATABASE TEST COVERAGE COMPLETENESS CHECK (§12.188, §12.189).
//
// WHY. A green CI check is not evidence that database tests ran (§12.186):
// every `*.integration.test.ts` file skips itself without a database, and the
// `event-database` job runs only the files it NAMES. Until §12.187, 48 of the
// repo's 59 database test files were discovered and skipped by CI and run by
// nothing, and nobody had decided that. This check makes that state
// impossible to reach silently again.
//
// THE RULE. Every database test file tracked by git must be EITHER
//   - run by a `scripts/ci-suite.sh run` step of the `event-database` job in
//     .github/workflows/ci.yml, AND re-judged by that job's completeness gate
//     (`check_suite`), OR
//   - listed in ci-db-exclusions.txt with a reason AND Daaliyah's explicit
//     approval. §12.191: "Any future exclusion requires my explicit approval,
//     not merely a documented reason." The file is empty today.
// It also fails on anything that would make either list lie: a workflow step
// or an exclusion naming a file that does not exist, a file both run and
// excluded, an exclusion with no reason, a suite the gate never re-judges, or
// a gate line for a suite that never runs.
//
// No database, no network, no dependencies: it reads two committed files and
// asks git for the file list, so it runs in the `typecheck and tests` job.
//
//   node scripts/check-db-test-coverage.mjs            # this repo
//   node scripts/check-db-test-coverage.mjs <workflow> <exclusions>
//
// Exit 0 = complete. Exit 1 = a problem, every one printed.

import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const WORKFLOW = process.argv[2] ?? ".github/workflows/ci.yml";
const EXCLUSIONS = process.argv[3] ?? "ci-db-exclusions.txt";
const TEST_FILE = /^src\/.*\.integration\.test\.ts$/;

const problems = [];
const problem = (msg) => problems.push(msg);

// 1. Every database test file git knows about.
const tracked = execFileSync("git", ["ls-files", "*.integration.test.ts"], { encoding: "utf8" })
  .split("\n").map((s) => s.trim()).filter(Boolean)
  .filter((f) => TEST_FILE.test(f)).sort();

// 2. What the workflow's database job runs, and what its gate re-judges.
//    Read as text on purpose: the step lines are a fixed shape
//    (`bash scripts/ci-suite.sh run "<label>" <min> <outfile> -- \` followed by
//    continuation lines) and a YAML dependency would be one more thing to trust.
if (!existsSync(WORKFLOW)) {
  console.error(`check-db-test-coverage: workflow not found: ${WORKFLOW}`);
  process.exit(1);
}
const wf = readFileSync(WORKFLOW, "utf8").replace(/\r\n/g, "\n");
const jobStart = wf.indexOf("\n  event-database:");
if (jobStart < 0) {
  console.error("check-db-test-coverage: no `event-database` job in the workflow");
  process.exit(1);
}
const nextJob = wf.slice(jobStart + 1).search(/\n  [A-Za-z0-9_-]+:\n/);
const job = nextJob < 0 ? wf.slice(jobStart) : wf.slice(jobStart, jobStart + 1 + nextJob);
const lines = job.split("\n");

const runs = []; // { label, outfile, files[] }
for (let i = 0; i < lines.length; i++) {
  const m = /bash scripts\/ci-suite\.sh run "([^"]+)" (\d+) (\S+) -- \\\s*$/.exec(lines[i]);
  if (!m) continue;
  const files = [];
  let j = i + 1;
  for (; j < lines.length; j++) {
    for (const f of lines[j].match(/src\/\S+?\.integration\.test\.ts/g) ?? []) files.push(f);
    if (!/\\\s*$/.test(lines[j])) break;
  }
  runs.push({ label: m[1], min: Number(m[2]), outfile: m[3], files });
  i = j;
}
const checks = new Map(); // outfile -> label
for (const l of lines) {
  const m = /^\s*check_suite "([^"]+)"\s+(\S+)\s+(\d+)\s*$/.exec(l);
  if (m) checks.set(m[2], m[1]);
}

const runFiles = new Map(); // file -> label
for (const r of runs) {
  if (r.files.length === 0) problem(`suite "${r.label}" names no database test file`);
  if (!(r.min > 0)) problem(`suite "${r.label}" has no positive minimum`);
  for (const f of r.files) {
    if (runFiles.has(f)) problem(`${f} is run by two suites ("${runFiles.get(f)}" and "${r.label}")`);
    runFiles.set(f, r.label);
    if (!tracked.includes(f)) problem(`suite "${r.label}" runs ${f}, which is not a tracked file`);
  }
  if (!checks.has(r.outfile)) problem(`suite "${r.label}" (${r.outfile}) runs but the completeness gate never re-judges it (no check_suite line)`);
}
const outfiles = new Set(runs.map((r) => r.outfile));
for (const [outfile, label] of checks) {
  if (!outfiles.has(outfile)) problem(`the completeness gate checks "${label}" (${outfile}), but no step runs it`);
}

// 3. The recorded exclusions: `<path> | <reason> | <Daaliyah's approval>` per
//    line. The check can see that the approval field is filled in; it cannot
//    see that she gave it. That is what review of this file is for.
const excluded = new Map(); // file -> reason
if (!existsSync(EXCLUSIONS)) {
  problem(`exclusions file not found: ${EXCLUSIONS} (it must exist, even with no entries)`);
} else {
  readFileSync(EXCLUSIONS, "utf8").replace(/\r\n/g, "\n").split("\n").forEach((raw, n) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const parts = line.split("|").map((s) => s.trim());
    const where = `${EXCLUSIONS}:${n + 1}`;
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
      problem(`${where}: an exclusion needs "<path> | <reason> | <Daaliyah's approval: section number>", all three filled in. Every exclusion requires Daaliyah's explicit approval (§12.191); a documented reason alone is not enough`);
      return;
    }
    const [file, reason] = parts;
    if (!tracked.includes(file)) problem(`${where}: ${file} is not a tracked database test file`);
    if (excluded.has(file)) problem(`${where}: ${file} is excluded twice`);
    if (runFiles.has(file)) problem(`${where}: ${file} is excluded AND run by suite "${runFiles.get(file)}"`);
    excluded.set(file, reason);
  });
}

// 4. The rule itself.
const missing = tracked.filter((f) => !runFiles.has(f) && !excluded.has(f));
for (const f of missing) {
  problem(`${f} is neither run in CI nor excluded. Name it as a suite in the event-database job. Excluding it instead requires Daaliyah's explicit approval (§12.191), not merely a documented reason`);
}

const ran = tracked.filter((f) => runFiles.has(f)).length;
console.log(
  `database test files: ${tracked.length} tracked; ${ran} run in CI by ${runs.length} suites; ` +
  `${excluded.size} excluded (each requires Daaliyah's explicit approval); ${missing.length} unaccounted for`,
);
if (problems.length) {
  for (const p of problems) console.log(`::error title=Database test coverage::${p}`);
  console.log(`DATABASE TEST COVERAGE INCOMPLETE - ${problems.length} problem(s)`);
  process.exit(1);
}
console.log("DATABASE TEST COVERAGE COMPLETE");
