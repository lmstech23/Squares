#!/usr/bin/env node
// ============================================================================
// RESERVED ADDRESS GUARD — vanity path addendum Rev 4 §4, "the route-shadowing
// guard", and addendum 12.28 safeguard 7.
//
// THE PROBLEM IT SOLVES. Next.js matches a static route before a dynamic
// `[vanity]` segment, so an app route always wins. That protects the app from
// organizers. It does NOT protect organizers from the app: the day someone adds
// `src/app/rewards/`, every flyer already printed with `daali.app/rewards`
// stops reaching its event — silently, and after the paper exists.
//
// So: every top-level route and every applicable public asset must ALREADY be
// on the reserved list, before it ships.
//
// NORMALIZED COMPARISON, NOT NAME COMPARISON (12.28, safeguard 7). Addresses
// match case-insensitively and hyphen-blind, so `sign-in` and `signin` are one
// address. A guard comparing raw directory names would demand a `sign-in` entry
// that could never be claimed anyway, and would miss a future `my-account`
// route that collides with a claimable `myaccount`. Both sides are normalized
// with the same `toPathKey` the claim command uses.
//
// WHAT IS SKIPPED, AND WHY EACH IS SAFE:
//   route groups  `(daali)` — not a URL segment; we look INSIDE them
//   private       `_auth`   — underscore-prefixed folders are not routes, and
//                             underscores are illegal in an address anyway
//   dynamic       `[id]`    — not a fixed name
//   dotted files  `*.html`  — dots are illegal in an address, so `landing.html`
//                             in public/ can never be collided with
//
// Exit 1 on any unreserved name. Wire into CI before merge.
// ============================================================================

import { readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { RESERVED_PATH_KEYS, toPathKey } from "../src/domain/vanity.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Top-level URL segments the app serves, looking inside route groups. */
function appRouteSegments() {
  const base = join(root, "src", "app");
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const name = e.name;
      if (name.startsWith("_")) continue;              // private folder, not a route
      if (name.startsWith("[")) continue;              // dynamic segment
      if (name.startsWith("(") && name.endsWith(")")) { // route group: look inside
        walk(join(dir, name));
        continue;
      }
      out.push(name);
    }
  };
  if (existsSync(base)) walk(base);
  return [...new Set(out)];
}

/** Entries in public/ that could be confused with an address. */
function publicEntries() {
  const base = join(root, "public");
  if (!existsSync(base)) return [];
  return readdirSync(base, { withFileTypes: true })
    .map((e) => e.name)
    // A dot is illegal in an address, so a dotted file can never be collided
    // with. Everything else — directories and extensionless files — can.
    .filter((n) => !n.includes("."));
}

const problems = [];
const check = (name, where) => {
  const key = toPathKey(name);
  if (!RESERVED_PATH_KEYS.has(key)) {
    problems.push({ name, key, where });
  }
};

const routes = appRouteSegments();
const assets = publicEntries();
routes.forEach((n) => check(n, "src/app"));
assets.forEach((n) => check(n, "public"));

console.log(
  `reserved address guard — ${routes.length} top-level route(s), ${assets.length} public entr(ies), ` +
    `${RESERVED_PATH_KEYS.size} reserved key(s)`,
);

if (problems.length) {
  console.error("");
  console.error("UNRESERVED NAMES. Each of these can shadow an organizer's printed address:");
  for (const p of problems) {
    console.error(`  ${p.where}/${p.name}   normalizes to "${p.key}" — not reserved`);
  }
  console.error("");
  console.error("Add the NORMALIZED key to RESERVED_SOURCE in src/domain/vanity.ts");
  console.error("(it is the single source of truth for both), then re-run.");
  console.error("");
  console.error("Before adding one, check it is not already claimed in production:");
  console.error("  select * from daali_vanity_paths where \"pathKey\" = '<key>';");
  process.exit(1);
}

console.log("reserved address guard OK — every route and public entry is reserved");
