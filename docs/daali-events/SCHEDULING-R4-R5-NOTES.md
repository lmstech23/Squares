# Scheduling: notes the approved scope relies on for R4, R5 and later (G3)

**What this file is.** One of the G3 documents named by `SCHEDULING-SCOPE.md` §9 ("the R4/R5 notes this scope relies on"). It collects, in one place, what the approved scope and its appendix already say about later gates. It decides nothing and authorizes nothing: R2, R4, R5 and R6 each need their own approval.

**Sources:**
- `SCHEDULING-SCOPE.md` (SHA256 `a19aaf66…f6a9`);
- `SCHEDULING-SCOPE-acceptance-conditions.md` (AC1 to AC5);
- `SCHEDULING-INTERFACE.md`;
- §12.204, §12.206, §12.211 to §12.213.

## R4: after publishing

| Capability | What the scope fixes | Tests named for it |
|---|---|---|
| **Add more dates** | All or nothing. A request over the room left is refused with the number that can still be added, and the selection comes back to revise. Nothing is ever partly created (§12.204; scope §4.2). Locks the series row first; re-reads rules, live exceptions and existing slots under the lock; dates unticked in the request become `SKIP` rows written before the dates (scope §2.7.4–2.7.5) | D16 (count excludes cancelled and ended), D17 (two concurrent requests never exceed 60), D18 (respects a moved date, never recreates its slot), D20 (over capacity refused whole); the command parts of X1 and X6; X9 (command part) |
| **Restore this date** (approved, §12.206) | One explicit command. Withdraws a live `SKIP` (the row is kept, with who and when) and creates the date in the same transaction. Passes every check "Add more dates" passes (AC2). If it fails, the skip stays in force and no date is created (AC3). Never reopens a cancelled date (AC4) | X5, X10, X11, X12 |
| **Cancel one date** | The existing `cancelEvent`. The cancelled date keeps its slot and is never recreated (scope §2.3; X4). Cancelling writes no exception | D7, X3, X4 |
| **Stop repeating** | A series state (planned since §12.153, D9). Not yet specified beyond the scope | — |

The R4 screen is drawn as `V2After` in the approved mockup (`SCHEDULING-INTERFACE.md` §5).

## R5: editing

| Capability | What the scope fixes | Open |
|---|---|---|
| **This date** (move one date) | Keeps the event id, link and registrations (ruling 24). Checked against overlap with every other non-cancelled date, under the series-row lock (scope §2.2) | `updateEvent` stays byte-identical until R5, so R5 needs its own approved change, or a series-aware wrapper command. **Until then, nothing checks a moved date** (a gap recorded in `ASSESSMENT.md` §2) |
| **All upcoming** | Ends the old rule at a date (`endsBefore`), adds a new rule from that date, and plans through the "Add more dates" path (scope §2.4) | What happens to the old rule's dates on or after that date (shared with R6, below) |
| **The override record** | R6 cannot tell an individually edited date from a copied value unless R5 records which fields a date keeps as its own (scope §6, question 3) | To be specified in R5 |

Test: D19 (with R5), moving onto an overlap is refused and the moved date keeps its id, link and registrations.

## R6: "this and following"

Not reduced. The scope's §6 lists nine questions:
- registrations;
- dates without registrations;
- overrides;
- cancelled dates;
- moved dates;
- overlaps;
- guest emails;
- the series ending;
- concurrency.

They are to be ruled before R6 is sized finally.

## Later piece, planned only: a flyer that lists days

Approved as a design in §12.213 item 4 (`V4FlyerVerify`, `V4FlyerScheduling`).

**What it does:**
- A flyer that lists days adds Scheduling and ticks those days as a weekly schedule.
- The start date, the ending and the dates are the host's.
- A one-time class does not get Scheduling.

**Building it is NOT authorized.** It needs:
- her approval of a change to the extraction instructions and output;
- its own tests, with no paid calls and no use of her 20 hands-on flyers;
- the AI writing only through the draft-saving command it is already allowed.

**It changes how scope ruling 15 applies:** the flyer may cause Scheduling to be added and the days ticked, and nothing else (§12.211, §12.212).

## Production readiness items these gates touch

See `release-readiness.md` §4 to §8:
- the email queue under backward clock steps;
- the per-publish limit's validation;
- the 5-second transaction limit;
- R1's temporary address arrangement;
- the change-email volume from R5 and R6.
