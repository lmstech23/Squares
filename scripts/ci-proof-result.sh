#!/usr/bin/env bash
# Judge the output of scripts/ci-suite.test.sh — the gate's own proof.
#
#   ci-proof-result.sh <proof-output> <minimum-checks> [<proof-exit-status>]
#
# Exits 0 only when all of these hold, and says what it found either way:
#
#   1. the output carries exactly ONE summary line of the documented shape
#   2. its failed count is exactly zero
#   3. its passed count is at least <minimum-checks>
#   4. the proof script's own exit status, when passed in, was zero
#
# WHY THE COUNTS ARE PARSED AND NOT MATCHED. The summary line ends in
# "<n> failed", so a test for the SUBSTRING "0 failed" accepts "10 failed" as
# well — the worst available misreading, because it turns the loudest possible
# failure into a pass. The counts are therefore read as numbers and compared as
# numbers, and a line that does not have the documented shape is rejected
# instead of being searched for something reassuring.
#
# WHY THE MINIMUM. A proof that silently stops running checks reports
# "0 failed" quite truthfully. The count is the only thing that notices checks
# going missing, so it is pinned: the number in CI is raised deliberately, by
# the same change that adds the checks, and never lowered to make a job pass.
#
# WHY CHECK 4 IS SEPARATE. The summary is written by the proof; its exit status
# is reported by the kernel. Either alone can mislead — a proof killed after
# printing its summary still exits non-zero, and a proof that dies before
# printing one leaves no summary to read at all.

set -u

file="${1:-}"
min="${2:-}"
proof_exit="${3:-}"

if [ -z "$file" ] || [ -z "$min" ]; then
  echo "usage: ci-proof-result.sh <proof-output> <minimum-checks> [<proof-exit-status>]" >&2
  exit 2
fi
case "$min" in
  ''|*[!0-9]*) echo "ci-proof-result.sh: minimum-checks must be a whole number, got '$min'" >&2; exit 2;;
esac

PATTERN='^ci-suite gate: [0-9]+ passed, [0-9]+ failed$'

rc=0
reasons=""
note() { reasons="${reasons}${reasons:+; }$1"; rc=1; }

if [ ! -s "$file" ]; then
  echo "PROOF RESULT FAILED: $file is missing or empty — the proof produced no output at all"
  exit 1
fi

lines="$(grep -cE "$PATTERN" "$file")"
[ -n "$lines" ] || lines=0

passed=""
failed=""

if [ "$lines" -eq 0 ]; then
  if grep -q 'ci-suite gate:' "$file"; then
    note "the summary line is malformed: '$(grep -m1 'ci-suite gate:' "$file")'"
  else
    note "no summary line at all — the proof did not reach the end"
  fi
elif [ "$lines" -gt 1 ]; then
  note "$lines summary lines, expected exactly one — this output does not describe a single run"
else
  # The pattern above guarantees both fields are whole numbers.
  read -r passed failed <<COUNTS
$(grep -E "$PATTERN" "$file" | awk '{print $3, $5}')
COUNTS
  [ "$failed" -eq 0 ] || note "$failed proof check(s) FAILED"
  [ "$passed" -ge "$min" ] || note "only $passed proof check(s) passed, and at least $min are required — checks have gone missing"
fi

if [ -n "$proof_exit" ] && [ "$proof_exit" != 0 ]; then
  note "the proof script itself exited $proof_exit"
fi

if [ "$rc" -eq 0 ]; then
  echo "PROOF RESULT OK: $passed proof checks passed, 0 failed (minimum $min)"
else
  if [ -n "$passed" ]; then
    echo "PROOF RESULT FAILED: $reasons (it reported $passed passed, $failed failed)"
  else
    echo "PROOF RESULT FAILED: $reasons"
  fi
fi
exit "$rc"
