import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { postAuthDestination, HOME } from "./post-auth-destination";

// Where a person goes after signing in. ADDED BY M1a SLICE A2, which touches
// this file, and written to pin the EXISTING behaviour first: the Board and
// Game Day destinations must be exactly what they were (addendum 12.42, r.6).

const BOARD = "/host/boards/3f2504e0-4f89-11d3-9a0c-0305e82c3301";
const INVITE = "/invite/" + "a".repeat(22);
const GAMEDAY = "/gameday/" + "b".repeat(22);
const DRAFT = "/events/drafts/" + "c".repeat(25);

describe("existing destinations, unchanged by slice A2", () => {
  test("a signed-out person goes to sign-in, whatever they asked for", () => {
    assert.equal(postAuthDestination("SIGNED_OUT", BOARD), "/sign-in");
    assert.equal(postAuthDestination("SIGNED_OUT", DRAFT), "/sign-in");
  });

  test("a board link is honoured in every signed-in state", () => {
    for (const state of ["NO_PROFILE", "SETUP_INCOMPLETE", "COMPLETE"] as const) {
      assert.equal(postAuthDestination(state, BOARD), BOARD);
    }
  });

  test("an invite link is honoured in every signed-in state", () => {
    for (const state of ["NO_PROFILE", "SETUP_INCOMPLETE", "COMPLETE"] as const) {
      assert.equal(postAuthDestination(state, INVITE), INVITE);
    }
  });

  test("a Game Day link waits for setup, then returns", () => {
    assert.equal(postAuthDestination("COMPLETE", GAMEDAY), GAMEDAY);
    assert.equal(
      postAuthDestination("SETUP_INCOMPLETE", GAMEDAY),
      `/setup?next=${encodeURIComponent(GAMEDAY)}`,
    );
  });

  test("with no next, the organizer state decides, as before", () => {
    assert.equal(postAuthDestination("COMPLETE", null), HOME);
    assert.equal(postAuthDestination("SETUP_INCOMPLETE", null), "/setup");
    assert.equal(postAuthDestination("NO_PROFILE", undefined), "/setup");
  });

  test("/home still requires a complete organizer", () => {
    assert.equal(postAuthDestination("COMPLETE", "/home"), HOME);
    assert.equal(postAuthDestination("SETUP_INCOMPLETE", "/home"), "/setup");
  });

  test("a malicious next is ignored and the state decides", () => {
    for (const bad of ["//evil.com", "/\evil.com", "https://evil.com", "%252f%252fevil.com", "/host/boards/new"]) {
      assert.equal(postAuthDestination("COMPLETE", bad), HOME);
      assert.equal(postAuthDestination("SETUP_INCOMPLETE", bad), "/setup");
    }
  });
});

describe("the Events draft return path (slice A2)", () => {
  test("a complete organizer goes straight back to the draft", () => {
    assert.equal(postAuthDestination("COMPLETE", DRAFT), DRAFT);
    // My Events (§12.143) is carried the same way.
    assert.equal(postAuthDestination("COMPLETE", "/events/mine"), "/events/mine");
  });

  test("an organizer mid-onboarding carries it through /setup", () => {
    for (const state of ["NO_PROFILE", "SETUP_INCOMPLETE"] as const) {
      assert.equal(postAuthDestination(state, DRAFT), `/setup?next=${encodeURIComponent(DRAFT)}`);
    }
  });

  test("a draft path of the wrong shape is refused like any other stranger", () => {
    for (const bad of [
      "/events/drafts/../../etc/passwd",
      "/events/drafts/TOO-SHORT",
      "/events/drafts/" + "c".repeat(25) + "/sections",
      "/events/drafts",
    ]) {
      assert.equal(postAuthDestination("COMPLETE", bad), HOME);
    }
  });
});

// M1a slice B. The landing page is carried through onboarding for the same
// reason a draft path is: an organizer who started an event before signing in
// is usually signing in for the first time, so they are NO_PROFILE or
// SETUP_INCOMPLETE and the plain rule would strand them at /setup - losing the
// "Continue your draft" link that 12.49 ruling 2 exists to preserve.
describe("postAuthDestination: the Events landing page", () => {
  test("a complete organizer goes straight back to it", () => {
    assert.equal(postAuthDestination("COMPLETE", "/events"), "/events");
  });

  test("an incomplete organizer carries it through setup", () => {
    for (const state of ["NO_PROFILE", "SETUP_INCOMPLETE"] as const) {
      assert.equal(
        postAuthDestination(state, "/events"),
        "/setup?next=%2Fevents",
        `${state} must carry /events`,
      );
    }
  });

  test("signed out still goes to sign-in", () => {
    assert.equal(postAuthDestination("SIGNED_OUT", "/events"), "/sign-in");
  });

  test("a near miss is not the landing page", () => {
    for (const bad of ["/events/", "/events/new", "/eventsfoo"]) {
      assert.equal(postAuthDestination("COMPLETE", bad), HOME, `${bad} must fall back`);
    }
  });
});
