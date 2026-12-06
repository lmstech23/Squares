// Organizer-chosen public page addresses — `daali.app/<displayPath>`.
//
// Vanity path addendum Revision 4, with the rulings in addendum 12.11 and
// 12.28.
//
// PURE. No Prisma, no Next, no I/O. The claim command and the availability
// check both call this, so they cannot give different answers to "is this
// address allowed?" — which is the whole reason it lives here and not in a
// route handler.
//
// WHAT IS NOT HERE, DELIBERATELY:
//   * changing an address after publishing (`changeVanityPath`) — deferred;
//   * `releaseVanityPath` — deferred, and REQUIRED BEFORE PUBLIC LAUNCH
//     (12.28, C-1). Until it exists there is no way to free a path that is
//     abusive, impersonating, or claimed by mistake.

/** The normalized form that carries uniqueness: lowercase, hyphens stripped (V4). */
export function toPathKey(displayPath: string): string {
  return displayPath.toLowerCase().replaceAll("-", "");
}

export const PATH_KEY_MIN = 4;
export const PATH_KEY_MAX = 40;

export type VanityRejection =
  | "VANITY_PATH_INVALID"
  | "VANITY_PATH_RESERVED";

export type VanityCheck =
  | { ok: true; pathKey: string; displayPath: string }
  | { ok: false; reason: VanityRejection; message: string };

// ---------------------------------------------------------------------------
// RESERVED ADDRESSES
//
// Rev 4's list, plus `merch` (12.11, R-1), which is a real top-level route on
// integration/daali-event and was missing from the addendum's list.
//
// EVERY ENTRY IS ALREADY A pathKey — lowercase, no hyphens. `sign-in` needs no
// entry of its own because its pathKey is `signin`; `game-day` normalizes to
// `gameday`. The CI guard compares NORMALIZED names for the same reason, so a
// future route called `my-account` is caught by `myaccount`.
// ---------------------------------------------------------------------------
const RESERVED_SOURCE = [
  // Top-level routes on main, Oct 1 2026 [REPO]
  "api", "auth", "board", "gate", "host", "invite", "login", "passes",
  "privacy", "reservation", "signup", "terms", "tickets", "hbcu",
  // Routes on unmerged branches — Slice 1 and the Event port
  "start", "setup", "home", "dev", "e",
  // Present on integration/daali-event (12.11, R-1)
  "merch",
  // M1a slice D1: the one permanent flyer address, /f/<flyerId>. A flyer is
  // private until its event is published, and a vanity path called "f" would
  // shadow every flyer address Daali has handed out.
  "f",
  // M1a slice B: the Events landing page and the editor beneath it
  // (/events, /events/drafts/<id>). Added in the same change that creates
  // src/app/events, because scripts/check-reserved-addresses.mjs fails the
  // moment that directory exists - which is the guard doing its job: a route
  // that is not reserved can shadow an address an organizer already printed.
  "events",
  // sign-in normalizes to signin
  "signin",
  // Committed or obvious next routes
  "events", "dashboard", "settings", "account", "admin", "help", "support",
  "about", "pricing", "contact", "blog", "new", "create", "edit", "manage",
  "logout", "signout", "register", "static", "assets", "images", "img",
  "favicon", "robots", "sitemap", "www", "mail", "app", "daali", "squares",
  "fundraisers", "fundraiser", "raffles", "raffle", "pay", "checkout",
  "gameday", "game-day",
] as const;

/** Reserved pathKeys. Normalized on the way in so the list cannot drift from the rule. */
export const RESERVED_PATH_KEYS: ReadonlySet<string> = new Set(
  RESERVED_SOURCE.map(toPathKey),
);

/**
 * Profanity and slurs come from a maintained list (Rev 4 §4). It is not in this
 * file and is NOT yet supplied — see 12.28. `isReserved` takes the extra list as
 * an argument so the caller can pass one once it exists, without this module
 * growing an import or a hidden global.
 */
export function isReserved(
  pathKey: string,
  extraReserved: ReadonlySet<string> = new Set(),
): boolean {
  return RESERVED_PATH_KEYS.has(pathKey) || extraReserved.has(pathKey);
}

const SHAPE = /^[A-Za-z0-9-]+$/;

/**
 * Validate what an organizer typed. Returns the normalized key and the display
 * form, or the reason it was refused.
 *
 * NO DOTS, SLASHES OR UNDERSCORES. Dots are the important one: they are what
 * would let an address collide with a file in `public/` or slip past the
 * middleware's static-asset exclusion.
 */
export function checkVanityPath(
  input: string,
  extraReserved?: ReadonlySet<string>,
): VanityCheck {
  const displayPath = input.trim();

  if (!displayPath) {
    return { ok: false, reason: "VANITY_PATH_INVALID", message: "Choose a page address." };
  }
  if (!SHAPE.test(displayPath)) {
    return {
      ok: false,
      reason: "VANITY_PATH_INVALID",
      message: "Use letters, numbers and hyphens only.",
    };
  }
  if (!/^[A-Za-z0-9]/.test(displayPath) || !/[A-Za-z0-9]$/.test(displayPath)) {
    return {
      ok: false,
      reason: "VANITY_PATH_INVALID",
      message: "Start and end with a letter or a number.",
    };
  }
  if (displayPath.includes("--")) {
    return {
      ok: false,
      reason: "VANITY_PATH_INVALID",
      message: "Use one hyphen at a time.",
    };
  }

  const pathKey = toPathKey(displayPath);

  // Length is measured on the KEY, not the typed form, so `a-b-c` cannot
  // sneak past a minimum it only meets because of its hyphens.
  if (pathKey.length < PATH_KEY_MIN) {
    return {
      ok: false,
      reason: "VANITY_PATH_INVALID",
      message: `Use at least ${PATH_KEY_MIN} letters or numbers.`,
    };
  }
  if (pathKey.length > PATH_KEY_MAX) {
    return {
      ok: false,
      reason: "VANITY_PATH_INVALID",
      message: `Use at most ${PATH_KEY_MAX} letters or numbers.`,
    };
  }
  if (isReserved(pathKey, extraReserved)) {
    return {
      ok: false,
      reason: "VANITY_PATH_RESERVED",
      message: "That address is reserved. Try another.",
    };
  }

  return { ok: true, pathKey, displayPath };
}

/**
 * The address prefilled on the Publish step, built from the event title
 * (12.11, R-3).
 *
 * RETURNS NULL RATHER THAN INVENTING ONE. If the title cannot produce a valid
 * address — too short, non-Latin, entirely punctuation, or it normalizes onto a
 * reserved word — the field is left EMPTY and the organizer types their own.
 * A generated fallback would put a meaningless address on a printed flyer.
 */
export function suggestVanityPath(
  title: string,
  extraReserved?: ReadonlySet<string>,
): string | null {
  const candidate = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, PATH_KEY_MAX);

  const trimmed = candidate.replace(/-+$/g, "");
  if (!trimmed) return null;

  const checked = checkVanityPath(trimmed, extraReserved);
  return checked.ok ? checked.displayPath : null;
}
