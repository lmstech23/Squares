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

    # No pipefail or tee: the exit status is captured directly from the process,
    # then the output is printed to the step log. A pipeline cannot lose it.
    "$@" > "$outfile" 2>&1
    code=$?
    printf '%s\n' "$code" > "$outfile.exit"
    cat "$outfile"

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
