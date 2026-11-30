#!/usr/bin/env bash
# Run one CI test suite, or judge one that already ran.
#
# WHY THIS FILE EXISTS.
#
# The completeness gate used to judge a suite from four numbers — `# tests`,
# `# pass`, `# fail`, `# skipped` — plus a grep for SKIP and TODO directives.
# That is not enough, and the gap was found the hard way: a suite whose seven
# tests all passed and whose `after` hook then failed with 23503 was reported
# GREEN. Measured with node 22.19:
#
#   mode                     exit   tests  pass  fail  skipped   top-level `not ok`
#   all tests pass             0      2      2     0      0            no
#   an assertion fails         1      2      1     1      0            yes
#   a SETUP hook fails         1      2      0     0      0            yes
#   a CLEANUP hook fails       0      2      2     0      0            yes
#   a test skips itself        0      2      1     0      1            no (SKIP directive)
#
# Two holes, not one. A failed cleanup hook exits ZERO with every counter green:
# nothing but the top-level `not ok` line distinguishes it from a clean run. A
# failed setup hook reports `tests 2, pass 0, fail 0` — caught today only
# because pass != tests, and not because anything looked at the hook.
#
# So this script judges a suite on FOUR independent signals, and any one of them
# failing fails the job:
#
#   1. the test process's exit status, recorded at the moment it exited
#   2. a top-level TAP `not ok` line — what node emits for a failed test, a
#      failed setup hook (`failureType: 'hookFailed'`) and a failed cleanup hook
#   3. the four counters, which must be present, numeric, and satisfy the suite's
#      documented minimum with every test passing and none skipped
#   4. no SKIP or TODO directive anywhere in the output
#
# AND IT STOPS THE REST. These suites share one disposable database, in order.
# A suite whose cleanup failed leaves its rows behind, so every suite after it
# runs against a state no one intended and its result means nothing either way.
# When a suite fails, this script leaves a sentinel; later suites then refuse to
# execute and say why, and the gate reports them as not run rather than green.
#
# This SUPERSEDES the earlier rule that every suite runs even if an earlier one
# failed. That rule bought diagnostic breadth — a capacity failure not hiding
# sign-ups — and it was a reasonable trade while the only failure mode
# considered was a failing assertion, which leaves the database clean because
# cleanup still runs. A failed cleanup does not, and a green result from a dirty
# database is worse than a missing one.
#
# Usage:
#   ci-suite.sh run   <label> <min-tests> <outfile> -- <command> [args...]
#   ci-suite.sh check <label> <min-tests> <outfile>
#
# `run` executes the suite, records its output and exit status, judges it, and
# sets the sentinel on failure. `check` judges a recorded suite again, writes the
# summary row, and is what the completeness gate calls — the gate does not trust
# the step that produced the file.
#
# RESETTING THE SENTINEL LOCALLY. The sentinel is `.ci-suite-failed` in the
# working directory, or $CI_SUITE_SENTINEL. It is NOT cleared between suites —
# that is the whole mechanism, and clearing it there would quietly restore the
# behaviour this file exists to end. It is cleared ONCE, by hand, before a fresh
# run of the whole sequence:
#
#   cat .ci-suite-failed                      # read why the last run stopped
#   rm -f .ci-suite-failed .ci-suite-totals event-db-*.txt event-db-*.txt.exit
#
# Clear the totals and the per-suite files in the same breath, or the gate ends
# up judging a mixture of this run and the last one. In CI there is nothing to
# clear: every job starts from a fresh checkout.
#
# TIMEOUTS. Set CI_SUITE_TIMEOUT to a whole number of seconds and `run` bounds
# the test process with `timeout`, so a hung suite fails on its own terms
# instead of running the job out of time and taking the summary table with it.
# A suite killed that way is a failure like any other: it sets the sentinel, and
# the suites after it do not run. Unset means no bound, which is what a local
# run of one suite usually wants.
#
# A SUITE THAT FINISHES IS NEVER REPORTED AS KILLED, however long it took.
# timeout(1) says when it had to interrupt a command - 124, or 137 after
# --kill-after had to SIGKILL it - and that answer does not depend on what the
# child did with the signal, which matters because node's test runner handles
# SIGTERM and exits 1. Elapsed time cannot say it. SECONDS counts whole
# seconds, so a suite that finished inside its bound still measures
# `elapsed >= CI_SUITE_TIMEOUT` whenever its run spans a tick, and a bound of 0
# disables timeout(1) altogether while leaving every elapsed time >= 0. A
# killed run always fails, so elapsed time is kept only to CORROBORATE a
# failing run, for a timeout(1) that does not report 124. A suite that passed
# must never be told it was terminated: the one thing worse than a missing
# result is a wrong reason for one.
#
# A STALE EXIT RECORD IS REMOVED BEFORE THE SUITE STARTS. `<outfile>.exit` is
# written only when the test process returns, so an execution that is
# interrupted — cancelled job, killed runner, killed script — never writes one.
# Were a previous successful run's record left in place, the interrupted run
# would inherit its `0` and be judged complete. `run` removes it first, so the
# ABSENCE of a record is itself the evidence that the suite did not finish.

set -u

SENTINEL="${CI_SUITE_SENTINEL:-.ci-suite-failed}"
TOTALS="${CI_SUITE_TOTALS:-.ci-suite-totals}"
MARKER='# ci-suite: NOT RUN - an earlier suite or its cleanup failed'

err() { printf '::error title=%s::%s\n' "$1" "$2"; }

row() {
  [ -n "${GITHUB_STEP_SUMMARY:-}" ] || return 0
  printf '%s\n' "$1" >> "$GITHUB_STEP_SUMMARY"
}

# The last occurrence wins: node prints the summary once, at the end.
num() { grep -oE "^# $2 [0-9]+" "$1" 2>/dev/null | awk '{print $3}' | tail -1; }

# ---------------------------------------------------------------------------
# judge <label> <min> <file> <write-row: yes|no>
# Prints every reason it fails, not just the first: one run should tell you
# everything that is wrong with a suite.
# ---------------------------------------------------------------------------
judge() {
  local label="$1" min="$2" file="$3" write_row="$4"
  local rc=0

  if [ ! -s "$file" ]; then
    err "$label" "No output. The suite did not run, so its guarantees are unproven."
    [ "$write_row" = yes ] && row "| $label | - | - | - | - | - | - | $min | **DID NOT RUN** |"
    return 1
  fi

  if grep -qF -- "$MARKER" "$file"; then
    err "$label" "Did not run: an earlier suite or its cleanup failed, so the shared database could not be trusted."
    [ "$write_row" = yes ] && row "| $label | - | - | - | - | - | - | $min | **NOT RUN (earlier failure)** |"
    return 1
  fi

  # 1. the exit status, as recorded when the process exited
  local exit_code=""
  if [ -f "$file.exit" ]; then
    exit_code="$(tr -d '[:space:]' < "$file.exit")"
  fi
  if [ -z "$exit_code" ] || ! printf '%s' "$exit_code" | grep -qE '^[0-9]+$'; then
    err "$label" "The test process's exit status was not recorded. Completeness unknown, treated as failure."
    rc=1
    exit_code="?"
  elif [ "$exit_code" -ne 0 ]; then
    err "$label" "The test process exited $exit_code."
    rc=1
  fi

  # 2. a top-level TAP failure: a failed test, a failed setup hook, or a failed
  #    cleanup hook. Subtests are indented, so an unindented `not ok` is the
  #    suite itself reporting failure - including the case where every test
  #    passed and the process still exited 0.
  if grep -qE '^not ok ' "$file"; then
    local what
    what="$(grep -E '^not ok ' "$file" | head -3 | sed 's/^/          /')"
    err "$label" "A top-level TAP failure is present (a failed test, setup hook or cleanup hook). A green exit status does not override this."
    printf '%s\n' "$what"
    if grep -q "failureType: 'hookFailed'" "$file"; then
      err "$label" "The failure is a HOOK failure. Tests may all have passed; the suite's setup or cleanup did not."
    fi
    rc=1
  fi

  # 3. the counters
  local t p f s c d
  t="$(num "$file" tests)"; p="$(num "$file" pass)"; f="$(num "$file" fail)"
  s="$(num "$file" skipped)"; c="$(num "$file" cancelled)"; d="$(num "$file" todo)"

  if [ -z "$t" ] || [ -z "$p" ] || [ -z "$f" ] || [ -z "$s" ] || [ -z "$c" ] || [ -z "$d" ]; then
    err "$label" "Could not read the test summary. Completeness unknown, treated as failure."
    [ "$write_row" = yes ] && row "| $label | ${t:-?} | ${p:-?} | ${f:-?} | ${s:-?} | ${c:-?} | ${d:-?} | $min | **UNREADABLE** |"
    return 1
  fi

  [ "$t" -ge "$min" ] || { err "$label" "Only $t test(s) ran; at least $min are required. A skipped suite looks like this."; rc=1; }
  [ "$p" -eq "$t" ]   || { err "$label" "$p of $t test(s) passed."; rc=1; }
  [ "$f" -eq 0 ]      || { err "$label" "$f test(s) failed."; rc=1; }
  [ "$s" -eq 0 ]      || { err "$label" "$s test(s) skipped. A skip is a failure in this job."; rc=1; }
  [ "$c" -eq 0 ]      || { err "$label" "$c test(s) cancelled."; rc=1; }
  [ "$d" -eq 0 ]      || { err "$label" "$d test(s) marked todo."; rc=1; }

  # 4. directives
  if grep -qE '# (SKIP|TODO)' "$file"; then
    err "$label" "A SKIP or TODO directive appears in the output."
    rc=1
  fi

  if [ "$write_row" = yes ]; then
    local verdict="pass"
    [ "$rc" -eq 0 ] || verdict="**FAIL**"
    row "| $label | $t | $p | $f | $s | $c | $d | $min | $verdict (exit $exit_code) |"
    printf '%s %s %s %s\n' "$t" "$p" "$f" "$s" >> "$TOTALS"
  fi

  return "$rc"
}

mode="${1:-}"
case "$mode" in
  run)
    label="${2:?label}"; min="${3:?min}"; outfile="${4:?outfile}"
    shift 4
    [ "${1:-}" = "--" ] && shift
    [ "$#" -gt 0 ] || { echo "ci-suite.sh run: no command given" >&2; exit 2; }

    if [ -e "$SENTINEL" ]; then
      printf '%s\n' "$MARKER" > "$outfile"
      rm -f "$outfile.exit"
      err "$label" "Not executed: an earlier suite or its cleanup failed. The shared database is no longer in a known state."
      exit 1
    fi

    # Remove any previous run's exit record FIRST. If this execution is
    # interrupted it will never write one, and a leftover `0` would make an
    # unfinished suite look complete. The absence of a record is how an
    # interrupted suite is recognised, so there must be nothing to inherit.
    rm -f "$outfile.exit"

    # Bound the suite when asked to. --kill-after covers a process that ignores
    # SIGTERM. A requested bound that cannot be applied is said out loud rather
    # than dropped silently, but it does not stop the tests from running: the
    # judgement below does not depend on it.
    timed=""
    if [ -n "${CI_SUITE_TIMEOUT:-}" ]; then
      if printf '%s' "$CI_SUITE_TIMEOUT" | grep -qE '^[0-9]+$' && command -v timeout >/dev/null 2>&1; then
        timed="yes"
      else
        printf '::warning title=%s::%s\n' "$label" "CI_SUITE_TIMEOUT=$CI_SUITE_TIMEOUT was not applied: it is not a whole number of seconds, or the timeout utility is missing. The suite runs unbounded."
      fi
    fi

    # No pipefail or tee: the exit status is captured directly from the process,
    # then the output is printed to the step log. A pipeline cannot lose it.
    started="$SECONDS"
    if [ -n "$timed" ]; then
      timeout --kill-after=10s "${CI_SUITE_TIMEOUT}s" "$@" > "$outfile" 2>&1
    else
      "$@" > "$outfile" 2>&1
    fi
    code=$?
    elapsed=$(( SECONDS - started ))
    printf '%s\n' "$code" > "$outfile.exit"
    cat "$outfile"

    # Say plainly when the clock killed it, because the counters below will be
    # missing or short and the reason is not a test. But say it ONLY then: see
    # the header. A run that exited 0 finished, so it was not killed - whatever
    # the elapsed seconds measured. 124 and 137 are timeout's own verdict and
    # settle it; elapsed time only corroborates a failing run, and needs a real
    # bound to corroborate against.
    killed=""
    if [ -n "$timed" ] && [ "$code" -ne 0 ]; then
      if [ "$code" -eq 124 ] || [ "$code" -eq 137 ]; then
        killed="yes"
      elif [ "$CI_SUITE_TIMEOUT" -gt 0 ] && [ "$elapsed" -ge "$CI_SUITE_TIMEOUT" ]; then
        killed="yes"
      fi
    fi

    if [ -n "$killed" ]; then
      err "$label" "The suite did not finish within ${CI_SUITE_TIMEOUT}s and was killed (ran ${elapsed}s, exited ${code}). Treated as a failure: its guarantees are unproven."
    elif [ -n "$timed" ] && [ "$CI_SUITE_TIMEOUT" -gt 0 ] && [ "$elapsed" -ge $(( CI_SUITE_TIMEOUT / 2 )) ]; then
      # Not an error - it finished. Said anyway, because a suite drawing this
      # close to its bound is the one that starts failing on a slower runner.
      printf '  note: %s used %ss of its %ss bound.\n' "$label" "$elapsed" "$CI_SUITE_TIMEOUT"
    fi

    if ! judge "$label" "$min" "$outfile" no; then
      : > "$SENTINEL"
      err "$label" "Suite failed. Later database suites will not execute, because they share this database."
      exit 1
    fi
    ;;

  check)
    label="${2:?label}"; min="${3:?min}"; outfile="${4:?outfile}"
    judge "$label" "$min" "$outfile" yes
    ;;

  *)
    echo "usage: ci-suite.sh run|check <label> <min-tests> <outfile> [-- <command>]" >&2
    exit 2
    ;;
esac
