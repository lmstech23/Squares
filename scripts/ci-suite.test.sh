#!/usr/bin/env bash
# Proof for scripts/ci-suite.sh.
#
# Every negative case here is a REAL node:test run against a throwaway fixture
# in a temporary directory, not hand-written TAP. The point is to pin node's
# actual reporting — especially that a failed cleanup hook exits ZERO with every
# counter green — rather than to assert what this script believes about it.
#
# NOT WIRED INTO CI, deliberately. Its negative cases are supposed to fail, and
# a job whose log is full of deliberate `::error` lines and `not ok` output
# teaches people to ignore both. Run it locally when touching ci-suite.sh:
#
#   bash scripts/ci-suite.test.sh
#
# It creates nothing outside its own temporary directory and touches no
# database.

set -u
cd "$(dirname "$0")/.." || exit 1
SUITE="$PWD/scripts/ci-suite.sh"

WORK="$(mktemp -d 2>/dev/null || mktemp -d -t citest)"
trap 'rm -rf "$WORK"' EXIT
cd "$WORK" || exit 1

export CI_SUITE_SENTINEL="$WORK/.ci-suite-failed"
export CI_SUITE_TOTALS="$WORK/.ci-suite-totals"
unset GITHUB_STEP_SUMMARY
# The job sets CI_SUITE_TIMEOUT for the real suites. This proof must not inherit
# it: one case below sets its own bound deliberately, and every other case has
# to run with none, or an inherited value would decide what it proves.
unset CI_SUITE_TIMEOUT

pass=0; fail=0
ok()  { pass=$((pass+1)); printf '  ok   %s\n' "$1"; }
bad() { fail=$((fail+1)); printf '  FAIL %s\n' "$1"; }

# expect <0|nonzero> <label> -- <command...>
expect() {
  local want="$1" label="$2"; shift 3
  local out; out="$("$@" 2>&1)"; local got=$?
  if { [ "$want" = 0 ] && [ "$got" -eq 0 ]; } || { [ "$want" != 0 ] && [ "$got" -ne 0 ]; }; then
    ok "$label (exit $got)"
  else
    bad "$label — wanted ${want}, got $got"
    printf '%s\n' "$out" | sed 's/^/         /' | head -12
  fi
}

# ---------------------------------------------------------------- fixtures ---
mk() { mkdir -p fixtures; cat > "fixtures/$1.test.mjs"; }

mk good <<'EOF'
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
describe("fixture suite", () => {
  before(() => {});
  test("alpha", () => assert.equal(1, 1));
  test("beta",  () => assert.equal(2, 2));
  after(() => {});
});
EOF

mk assertion <<'EOF'
import { test, describe } from "node:test";
import assert from "node:assert/strict";
describe("fixture suite", () => {
  test("alpha", () => assert.equal(1, 1));
  test("beta",  () => assert.equal(2, 3));
});
EOF

mk setuphook <<'EOF'
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
describe("fixture suite", () => {
  before(() => { throw new Error("deliberate setup failure"); });
  test("alpha", () => assert.equal(1, 1));
  test("beta",  () => assert.equal(2, 2));
});
EOF

mk cleanuphook <<'EOF'
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
describe("fixture suite", () => {
  test("alpha", () => assert.equal(1, 1));
  test("beta",  () => assert.equal(2, 2));
  after(() => { throw new Error("deliberate cleanup failure"); });
});
EOF

mk selfskip <<'EOF'
import { test, describe } from "node:test";
import assert from "node:assert/strict";
describe("fixture suite", () => {
  test("alpha", () => assert.equal(1, 1));
  test("beta", { skip: "no database" }, () => assert.equal(2, 2));
});
EOF

# A promise that never settles is NOT a hang: node notices the event loop has
# drained and fails the test in milliseconds. A pending timer is a real hang.
mk hang <<'EOF'
import { test, describe } from "node:test";
describe("fixture suite", () => {
  test("alpha", () => {});
  test("never finishes", async () => {
    await new Promise((resolve) => setTimeout(resolve, 600000));
  });
});
EOF

run_fixture() {  # run_fixture <name> <min> -> uses out/<name>.txt
  mkdir -p out
  bash "$SUITE" run "fixture: $1" "$2" "out/$1.txt" -- \
    node --test --test-reporter=tap "fixtures/$1.test.mjs"
}

echo
echo "=== POSITIVE: a healthy suite passes, at run and at check ==="
expect 0 "a successful suite passes (run)"   -- run_fixture good 2
expect 0 "a successful suite passes (check)" -- bash "$SUITE" check "fixture: good" 2 "out/good.txt"
rm -f "$CI_SUITE_SENTINEL"

echo
echo "=== NEGATIVE: each failure mode fails CI ==="

expect 1 "a normal assertion failure fails" -- run_fixture assertion 2
rm -f "$CI_SUITE_SENTINEL"

expect 1 "a failed SETUP hook fails" -- run_fixture setuphook 2
rm -f "$CI_SUITE_SENTINEL"

# The defect this whole change exists for: node exits 0 and every counter is
# green, so the only evidence is the top-level `not ok`.
expect 1 "a failed CLEANUP hook fails even though node exits 0 and all tests passed" \
  -- run_fixture cleanuphook 2
echo "       node's own exit status for that run: $(cat out/cleanuphook.txt.exit)  (0 = the old gate saw nothing wrong)"
echo "       counters it reported: $(grep -oE '^# (tests|pass|fail|skipped) [0-9]+' out/cleanuphook.txt | tr '\n' ' ')"
rm -f "$CI_SUITE_SENTINEL"

expect 1 "a self-skipped test is rejected under the existing rules" -- run_fixture selfskip 2
rm -f "$CI_SUITE_SENTINEL"

echo
echo "=== NEGATIVE: the output itself cannot be trusted ==="

: > out/empty.txt; printf '0\n' > out/empty.txt.exit
expect 1 "empty output is rejected" -- bash "$SUITE" check "fixture: empty" 2 out/empty.txt

printf 'TAP version 13\nok 1 - alpha\n' > out/partial.txt; printf '0\n' > out/partial.txt.exit
expect 1 "output with no summary counters is rejected" -- bash "$SUITE" check "fixture: partial" 2 out/partial.txt

printf 'TAP version 13\nok 1 - alpha\n# tests 2\n# pass 2\n# fail 0\n' > out/incomplete.txt
printf '0\n' > out/incomplete.txt.exit
expect 1 "a summary missing skipped/cancelled/todo is rejected" -- bash "$SUITE" check "fixture: incomplete" 2 out/incomplete.txt

expect 1 "a missing output file is rejected" -- bash "$SUITE" check "fixture: absent" 2 out/absent.txt

cp out/good.txt out/noexit.txt; rm -f out/noexit.txt.exit
expect 1 "an unrecorded exit status is rejected, even with a perfect summary" \
  -- bash "$SUITE" check "fixture: no exit file" 2 out/noexit.txt

cp out/good.txt out/badexit.txt; printf '7\n' > out/badexit.txt.exit
expect 1 "a non-zero test process exit fails, even with a perfect summary" \
  -- bash "$SUITE" check "fixture: non-zero exit" 2 out/badexit.txt

cp out/good.txt out/short.txt; cp out/good.txt.exit out/short.txt.exit
expect 1 "fewer tests than the documented minimum is rejected" \
  -- bash "$SUITE" check "fixture: below minimum" 9 out/short.txt

echo
echo "=== NEGATIVE: an interrupted run must not inherit a stale exit status ==="
rm -f "$CI_SUITE_SENTINEL"

# A previous successful run of this suite: output and exit status both on disk,
# and judged a pass, so that inheriting it would be indistinguishable from one.
cp out/good.txt out/interrupted.txt
cp out/good.txt.exit out/interrupted.txt.exit
if bash "$SUITE" check "fixture: the run before the interruption" 2 out/interrupted.txt >/dev/null 2>&1; then
  ok "the earlier run's record is a pass, so inheriting it would read as one"
else
  bad "the fixture for this test is not itself a pass, so it proves nothing"
fi

# Interrupt a fresh run of the same suite by killing ci-suite.sh itself, which
# is what a cancelled job or a killed runner does: it never reaches the line
# that records an exit status.
# The shell prints its own "Killed" notice for this next command. That notice
# is the proof, not a defect, so it is announced rather than hidden - a reader
# scanning a CI log should meet the explanation before the word Killed.
echo "       (one ci-suite.sh run is deliberately killed here; the shell's"
echo "        'Killed' notice on the next line is expected)"
bash "$SUITE" run "fixture: interrupted" 2 out/interrupted.txt --   bash -c 'kill -9 $PPID' >/dev/null 2>&1
if [ -f out/interrupted.txt.exit ]; then
  bad "the earlier run's exit record survived the interruption: $(cat out/interrupted.txt.exit)"
else
  ok "the stale exit record did not survive the interrupted execution"
fi
expect 1 "and the interrupted suite is rejected instead of inheriting that pass"   -- bash "$SUITE" check "fixture: interrupted" 2 out/interrupted.txt
rm -f "$CI_SUITE_SENTINEL"

echo
echo "=== NEGATIVE: a suite that outruns its timeout fails ==="
export CI_SUITE_TIMEOUT=3
mkdir -p out
run_fixture hang 2 > out/hang.console 2>&1
hang_rc=$?
if [ "$hang_rc" -ne 0 ]; then
  ok "a hung suite is killed at CI_SUITE_TIMEOUT and fails (exit $hang_rc)"
else
  bad "a hung suite was accepted"
fi
hang_code="$(cat out/hang.txt.exit 2>/dev/null || echo 'none')"
if [ "$hang_code" != 'none' ] && [ "$hang_code" != 0 ]; then
  ok "the recorded exit status is a failure ($hang_code), not a pass"
else
  bad "the recorded exit status after a timeout was '$hang_code'"
fi
# node's test runner handles SIGTERM and exits 1, so the exit code alone cannot
# say the clock did it. The elapsed time can, and the operator has to be told.
if grep -q 'did not finish within 3s' out/hang.console; then
  ok "the log says the clock killed it, not a test"
else
  bad "nothing in the log says the suite was killed by its own timeout"
fi
if [ -e "$CI_SUITE_SENTINEL" ]; then
  ok "a timed-out suite sets the sentinel, so the suites after it do not run"
else
  bad "a timed-out suite left no sentinel, so later suites would run on a hung database"
fi
unset CI_SUITE_TIMEOUT
rm -f "$CI_SUITE_SENTINEL"

echo
echo "=== NEGATIVE: later suites must not execute after a failure ==="
rm -f "$CI_SUITE_SENTINEL"
run_fixture cleanuphook 2 >/dev/null 2>&1   # sets the sentinel
if [ -e "$CI_SUITE_SENTINEL" ]; then ok "the failed cleanup set the sentinel"; else bad "no sentinel after a failed cleanup"; fi

expect 1 "the next suite refuses to execute" -- run_fixture good 2
if grep -q 'NOT RUN' out/good.txt; then
  ok "its output records why it did not run, so the gate cannot read it as green"
else
  bad "the skipped suite's output does not say it was not run"
fi
if [ -f out/good.txt.exit ]; then
  bad "a stale exit file survived and could be mistaken for a real run"
else
  ok "no exit file is left behind for a suite that never ran"
fi
expect 1 "and the gate reports it as not run" -- bash "$SUITE" check "fixture: good" 2 out/good.txt

# Prove the suite really did not execute: node never ran, so no TAP appears.
if grep -q '^TAP version' out/good.txt; then
  bad "the suite executed anyway"
else
  ok "the suite's tests never executed (no TAP output at all)"
fi

echo
printf '%s\n' "----------------------------------------------------------------"
printf 'ci-suite gate: %d passed, %d failed\n' "$pass" "$fail"
[ "$fail" -eq 0 ] || exit 1
