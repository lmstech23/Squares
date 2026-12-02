import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  toPathKey,
  checkVanityPath,
  suggestVanityPath,
  isReserved,
  RESERVED_PATH_KEYS,
  PATH_KEY_MIN,
  PATH_KEY_MAX,
} from "./vanity.ts";

// Vanity path addendum Rev 4 §4 and §9, with the rulings in addendum 12.11.
// Pure unit tests: this module touches no database and no framework.

describe("page address normalization (V4)", () => {
  test("case and hyphens collapse to one key", () => {
    const key = toPathKey("HUHomecomingTailgate");
    assert.equal(key, "huhomecomingtailgate");
    assert.equal(toPathKey("huhomecomingtailgate"), key);
    assert.equal(toPathKey("hu-homecoming-tailgate"), key);
    assert.equal(toPathKey("HU-Homecoming-Tailgate"), key);
  });

  test("display casing is preserved separately (V5)", () => {
    const r = checkVanityPath("HUHomecomingTailgate");
    assert.ok(r.ok);
    assert.equal(r.displayPath, "HUHomecomingTailgate", "flyer casing must survive");
    assert.equal(r.pathKey, "huhomecomingtailgate");
  });
});

describe("what an organizer may type (Rev 4 §4)", () => {
  const accepted = [
    "HUHomecomingTailgate",
    "hu-homecoming-tailgate",
    "Skyline",
    "a1b2",
    "2026-skyline",
    "A".repeat(PATH_KEY_MAX),
  ];
  for (const v of accepted) {
    test(`accepts ${JSON.stringify(v.slice(0, 24))}`, () => {
      assert.ok(checkVanityPath(v).ok, `${v} should be accepted`);
    });
  }

  const refused: [string, string][] = [
    ["", "empty"],
    ["   ", "whitespace only"],
    ["abc", "shorter than the minimum key length"],
    ["a-b", "hyphens do not count toward length"],
    ["A".repeat(PATH_KEY_MAX + 1), "longer than the maximum"],
    ["-skyline", "starts with a hyphen"],
    ["skyline-", "ends with a hyphen"],
    ["sky--line", "consecutive hyphens"],
    ["sky.line", "dot"],
    ["sky/line", "slash"],
    ["sky_line", "underscore"],
    ["sky line", "space"],
    ["skyline!", "punctuation"],
    ["café-party", "non-ascii letter"],
  ];
  for (const [v, why] of refused) {
    test(`refuses ${JSON.stringify(v)} — ${why}`, () => {
      const r = checkVanityPath(v);
      assert.equal(r.ok, false, `${v} should be refused`);
      if (!r.ok) assert.equal(r.reason, "VANITY_PATH_INVALID");
    });
  }

  test("a dot can never reach the router — the rule that protects public/", () => {
    // public/ holds landing.html, how-to.html, onboarding.html. They are safe
    // only because a dot is illegal in an address.
    for (const v of ["landing.html", "how-to.html", "onboarding.html"]) {
      assert.equal(checkVanityPath(v).ok, false);
    }
  });

  test("length is measured on the key, not the typed form", () => {
    assert.equal(toPathKey("a-b-c").length, 3);
    const r = checkVanityPath("a-b-c");
    assert.equal(r.ok, false, "5 typed characters but only 3 real ones");
    assert.equal(toPathKey("a-b-c-d").length, 4);
    assert.ok(checkVanityPath("a-b-c-d").ok, `${PATH_KEY_MIN} real characters is enough`);
  });
});

describe("reserved addresses (Rev 4 §4, 12.11 R-1)", () => {
  test("T2 — the named cases are refused", () => {
    for (const v of ["login", "Board", "h-o-s-t", "home", "Setup"]) {
      const r = checkVanityPath(v);
      assert.equal(r.ok, false, `${v} must be refused`);
      if (!r.ok) assert.equal(r.reason, "VANITY_PATH_RESERVED", `${v} is reserved, not malformed`);
    }
  });

  test("merch is reserved — it is a real route on the integration branch (R-1)", () => {
    const r = checkVanityPath("merch");
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "VANITY_PATH_RESERVED");
  });

  test("reserved matching is normalized, so spellings cannot evade it", () => {
    for (const v of ["SIGNIN", "sign-in", "S-I-G-N-I-N", "Game-Day", "gameday", "GAMEDAY"]) {
      const r = checkVanityPath(v);
      assert.equal(r.ok, false, `${v} must be refused`);
      if (!r.ok) assert.equal(r.reason, "VANITY_PATH_RESERVED");
    }
  });

  test("every stored reserved key is already normalized", () => {
    for (const k of RESERVED_PATH_KEYS) {
      assert.equal(k, toPathKey(k), `${k} is stored unnormalized and would never match`);
    }
  });

  test("an extra list can be supplied without this module importing one", () => {
    // The profanity list is not yet supplied (12.28). The seam exists for it.
    assert.equal(isReserved("someword"), false);
    assert.equal(isReserved("someword", new Set(["someword"])), true);
    const r = checkVanityPath("someword", new Set(["someword"]));
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "VANITY_PATH_RESERVED");
  });
});

describe("the prefill on the Publish step (12.11, R-3)", () => {
  test("builds a valid address from an ordinary title", () => {
    assert.equal(suggestVanityPath("Skyline All-White Day Party"), "Skyline-All-White-Day-Party");
  });

  test("keeps the title's casing, for the flyer", () => {
    const s = suggestVanityPath("HU Homecoming Tailgate");
    assert.equal(s, "HU-Homecoming-Tailgate");
  });

  test("collapses punctuation runs rather than producing double hyphens", () => {
    const s = suggestVanityPath("Rooftop   party!!! 2026");
    assert.ok(s && checkVanityPath(s).ok, `${s} must itself be valid`);
    assert.ok(s && !s.includes("--"));
  });

  test("returns null rather than inventing an address", () => {
    // R-3: when no valid address can be generated, the field is left EMPTY and
    // the organizer enters their own.
    assert.equal(suggestVanityPath(""), null);
    assert.equal(suggestVanityPath("!!!"), null);
    assert.equal(suggestVanityPath("の"), null, "non-Latin yields nothing to use");
    assert.equal(suggestVanityPath("Hi"), null, "too short once normalized");
  });

  test("returns null when the title lands on a reserved word", () => {
    assert.equal(suggestVanityPath("Home"), null);
    assert.equal(suggestVanityPath("Sign In"), null);
    assert.equal(suggestVanityPath("Merch"), null);
  });

  test("whatever it returns is always acceptable to the claim command", () => {
    const titles = [
      "Skyline All-White Day Party", "HU Homecoming Tailgate", "2026 Spring Gala",
      "A Night Under The Stars", "Block-Party", "The  Cookout",
    ];
    for (const t of titles) {
      const s = suggestVanityPath(t);
      if (s !== null) assert.ok(checkVanityPath(s).ok, `${t} -> ${s} must be claimable`);
    }
  });

  test("a very long title is truncated to a claimable length", () => {
    const s = suggestVanityPath("The Annual " + "Very ".repeat(30) + "Long Event Name");
    assert.ok(s !== null);
    assert.ok(toPathKey(s!).length <= PATH_KEY_MAX);
    assert.ok(checkVanityPath(s!).ok);
  });
});

// M1a slice B: the Events landing page and editor live under /events, so that
// address must be unclaimable. Next matches a static route before the dynamic
// [vanity] segment, so without this an organizer could hold daali.app/events
// and have every printed flyer quietly stop reaching their page.
describe("reserved: the Events routes", () => {
  test("events is reserved, and reserved rather than malformed", () => {
    assert.ok(isReserved(toPathKey("events")));
    assert.ok(RESERVED_PATH_KEYS.has("events"));
    const r = checkVanityPath("events");
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "VANITY_PATH_RESERVED");
  });

  test("case and hyphens do not get around it", () => {
    for (const v of ["Events", "EVENTS", "e-vents", "E-Vent-s"]) {
      const r = checkVanityPath(v);
      assert.equal(r.ok, false, `${v} must be refused`);
    }
  });

  test("a word that merely contains it is still claimable", () => {
    assert.ok(checkVanityPath("eventsbyliyah").ok);
    assert.ok(checkVanityPath("myevents").ok);
  });
});
