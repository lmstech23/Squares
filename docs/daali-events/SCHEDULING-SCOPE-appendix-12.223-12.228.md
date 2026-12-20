# Scheduling scope, appendix: "Repeat until", "Never end", two lines removed, no silent "Save and continue" (§12.223 to §12.228)

**What this file is.** An appendix to the approved scheduling scope, `SCHEDULING-SCOPE.md` (SHA256 `a19aaf66f23f98e1fe7c57c4766a7410dcc48b64503f0b81c17260d9d6cdf6a9`, approved in §12.206). **The scope itself is not edited**, and its SHA256 is unchanged. This appendix records what §12.223 to §12.228 of the design addendum change on the built Scheduling step (G7), and where the approved text no longer describes the screen.

Visual reference: `daali-scheduling-g2-mockup-dec19` (its `SHA256SUMS.txt` hashes to `3b2906929f544343f216ab1c754acd0522e2b956d47a040123c5d51c98035a46`). These rounds use `V5UntilNever.html` (approved, §12.225), `V5UntilDate.html`, `V2Monthly.html`, `V2PhoneMonthly.html`, `V2Custom.html` and `V2PhoneCustom.html`. Where older files show "Ends", "After N sessions" or replacement dates, the V5 files govern.

## A. "Repeat until" and "Never end" (§12.223, §12.224, §12.225)

1. The "Ends" label is now **"Repeat until"**.
2. The drop-down and its "Choose when it ends" placeholder are gone.
3. "Repeat until" is a **calendar date field**, the same field as "Starts on". It is empty until the host picks a date. This is the default state.
4. Under it is a tick box, **"Never end"**, in the editor's checkbox style. It is unticked by default.
5. When "Never end" is ticked:
   - the date field is greyed out (the app's page colour and muted ink) and not required;
   - the line under the tick box reads: "Daali creates your sessions for the next 12 months, up to 60." (§12.248 removed "You can add more as they pass.");
   - the "Your dates" header shows the count and the last date, for example "50 sessions will be created · last date Dec 14, 2027".
6. **What "Never end" creates.** Exactly what the existing limits allow: the 12-month horizon, 60 upcoming and 60 per publish (scope §4). It produces the same dates as a "Repeat until" date at the horizon. Nothing generates dates in the background; automatic generation stays deferred (§12.202 rulings 10 and 11). Adding more as they pass is "Add more dates" (R4), which is not built.
7. **"After a number of sessions" is off the screen.** This changes the screen under §12.202 ruling 7. The engine's support for it, its validation and its approved tests are unchanged and unused. No approved test was deleted or weakened. The "one date skipped, one added" note (§12.208 item 8) can no longer arise for an organizer.
8. Edit schedule, Back and forward, and resuming a draft restore the tick box and the date (AC6 to AC12).

**How it is stored. No new migration.**
- **In the draft:** the `schedule` ending is `{ "kind": "NEVER" }`. The strict reader (`scheduling/schedule.ts`) accepts that exact shape and nothing added to it. A `null` ending still means "not chosen yet", so N4 ("no ending with any repeating rule is refused") holds unchanged.
- **On publish:** the series row is written with `ending`, `endingCount` and `endingDate` all empty. The applied migration `20261219000000_daali_scheduling_rules` already allows that (S11, S12).
- **What changes from the scope:** the scope reserved an empty series ending for hand-picked dates only, held by the command (S11). An empty ending on a series with a repeating rule now means "Never end". Nothing in the code reads the series ending back today.

## B. Two lines removed (§12.226, §12.227)

9. Monthly: the line "Both choices come from your start date. To repeat on a different day, change Starts on." is removed. The two "Repeat on" choices are unchanged and still follow the start date.
10. Custom dates: the line "Pick at least 2 dates. One session a day for now." is removed. The rules behind it are unchanged. A host who tries to continue with one date sees the planner's message "A repeating event needs at least 2 dates." at that moment (item 11).

## C. "Save and continue" is never silent (§12.228)

**The defect.** With Custom dates and one date, the planner refused the schedule with "A repeating event needs at least 2 dates.". It files that message as an ending problem. The step showed ending problems only under "Ends", which Custom dates does not draw. The dates header was hidden for the same reason, and "Choose a schedule first." showed only when there were no errors at all. So the press was refused, nothing on the screen said why, and there was nothing to scroll to.

11. Every refused "Save and continue" on this step now says why in plain words, beside the field concerned, and scrolls that message into view. `repeatState.ts` `scheduleProblem` names the reason and the field; the step draws it there as an alert (`data-refusal`); the editor scrolls to it first. The cases:

| Case | Message | Shown beside |
|---|---|---|
| Fewer than 2 dates (Custom) | A repeating event needs at least 2 dates. | the dates and "+ Add a date" |
| No "Repeat until" date, "Never end" unticked | Choose a date, or tick Never end. | "Repeat until" |
| An unanswered clock-change night | Choose a time for this date, or skip it. (with several: "each of the N marked dates") | the first marked date's panel |
| No weekday chosen | Choose at least one day to repeat on. | "Repeat on" |
| No schedule yet | Choose a schedule first. | "Your dates" |
| No start date or start time | Choose a start date. / Choose a start time. | "Starts on" / "Session time" |
| Any other refusal from the planner | the planner's own message | "Repeat until", or "Your dates" |

A test sweep over 1,080 states checks two things: every refusal has a message, and no message appears where the step may continue. **One addition:** an "After N sessions" ending carried in from before §12.223 asks for a date or "Never end" instead of continuing with a choice the screen no longer shows. None exists today; this was checked read-only on her development database.

12. The existing warning style only (the editor's warning ink and round mark, and the 2px warning border on the field concerned). No new colour or component.

## Unchanged

- `events.setSchedule` keeps its AI classification (never for AI).
- Every mutating operation is still a command; `runCommand` is not modified.
- The architecture guard is unchanged; `ci-db-exclusions.txt` stays empty.
- No migration and no change to migration history.
- No extraction, authentication or payment change.
