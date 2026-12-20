# Scheduling interface (G3): the approved G2 design, written down

**What this file is.** The scheduling interface section that `SCHEDULING-SCOPE.md` §8 left open until the mockup was approved. It is a new file beside the approved scope. **`SCHEDULING-SCOPE.md` itself is not edited.** Its SHA256 stays `a19aaf66f23f98e1fe7c57c4766a7410dcc48b64503f0b81c17260d9d6cdf6a9`.

**Sources:**
- §12.208 to §12.213 (G2 approved in §12.213);
- the mockup `daali-scheduling-g2-mockup-dec19` (34 HTML files and `README.md`; `SHA256SUMS.txt` = `9191c21a3c791f46d45c23e1184e9935a56d162178889859e13da779f25ecdbc`, verified Dec 19, 35 of 35 entries OK);
- her rulings sent with the G3 instruction.

**Status.** This file describes screens. It authorizes nothing. G6 (publishing) was authorized in §12.214 and G7 (these screens) in §12.220; what G7 built against this file is recorded in §6. **Every new or changed screen uses the app's existing colours, fonts, wordmark and components.** Anything a screen needs that the app does not have is shown to her before it is built (§12.209).

---

## 1. What the design settles

| # | Settled | From |
|---|---|---|
| 1 | One Scheduling step, "When does your event happen?", with **"Schedule"** on the left and **"Your dates"** on the right; on a phone "Your dates" sits under "Schedule". The editor's own **Back** and **Save and continue** at the foot | §12.208, mockup V2/V3 |
| 2 | **Placement:** the step sits in the editor beside the editor's own left column (steps and "Add to your page"), **with no guest page preview on this step**. The preview stays on every other step, including after a flyer is uploaded | §12.211 rulings 1–2, §12.213 item 2, `V4EditorScheduling` |
| 3 | The editor's **own top bar and left column** are used. The V2/V3 screens' top bar, **"Save & exit"** and **"Step 2 of 4"** line are not part of the design and are **not built** | her G3 instruction, `README.md` |
| 4 | Frequency choices: **One time, Daily, Weekly, Every 2 weeks, Monthly, Custom dates**. No "no end" (ruling 8). "One time" keeps the event a single date: no dates list, nothing repeats | `V2Frequency` |
| 5 | **Weekly and every 2 weeks:** day squares (M T W T F S S). One session time, or **"+ Different times for other days"**, giving one time per chosen day; **"Use one time for all days"** goes back | rulings 3–5; `V2Weekly`, `V2WeeklyTimes` |
| 6 | **Monthly:** "Starts on" **first**, then two choices **worded from that date**: "The 9th of every month" and "The second Saturday of every month". A line under them: "Both choices come from your start date. To repeat on a different day, change Starts on." **No free lists.** A fifth weekday offers "last" and "fifth" as R1 does (§12.154 c). No test changes | her ruling 1; §12.213 item 1; `V2Monthly`, `V2PhoneMonthly` |
| 7 | **Custom dates:** hand-picked dates, each with its own time, "+ Add a date". "Pick at least 2 dates. One session a day for now." | rulings 5–6; `V2Custom` |
| 8 | **Ends:** "After N sessions" or "On a date" | ruling 7 |
| 9 | **"Your dates":** every date with a tick box, grouped by month, **"Show N more"** for long lists; an unticked date stays listed as **"Skipped"**; the count line reads "N sessions will be created · M skipped" | ruling 13; `V2WeeklyTimes` |
| 10 | **After N with a date unticked:** N are still created and the next date is marked **"Added to keep N sessions"**; a note in "Schedule" says so. With "On a date", unticking makes one fewer | scope §5.1 tests 15–16; `V3Replace` |
| 11 | **Limit:** "After N" above 60 upcoming sessions is refused **at the Ends field**: "A schedule can have up to 60 upcoming sessions. Choose 60 or fewer." "Your dates" shows "No sessions yet"; Save and continue is off | ruling 9; scope §4.1; `V3Limit` |
| 12 | **Booking horizon:** dates stop at 12 months, with a note naming the last date ("Dates stop at Dec 14, 2027. Sessions can be offered up to 12 months ahead."); Save and continue stays on | ruling 9; `V3Horizon` |
| 13 | **Clock change** inside "Your dates", on the flagged date. **Clocks forward:** "Choose an end (or start) time for this date", three times that exist that night plus **"Another time"**, or **"Skip this date"**. **Clocks back:** "Choose which 1:30 AM…", "(the first)" / "(the second, one hour later)", or **"Skip this date"**. Save and continue is off until every flagged date is answered or skipped | §12.155; scope §2.7; `V2Clock`, `V3ClockBack` |
| 14 | **First open:** the date, time and time zone already entered on Verify Details are filled in ("From Verify Details: Tue, Jan 5, 2027 · 6:00 PM – 7:00 PM · Eastern Time"); one date shows until a frequency is chosen | `V3CarryIn` |
| 15 | **After Save and continue:** the schedule is saved and the organizer goes straight to their next selected step, with a one-line confirmation ("Schedule saved. 8 sessions, Jan 5 to Jan 28, 2027."). **No review screen** | `V3AfterContinue` |
| 16 | **Step numbering** counts the steps the organizer chose plus Publish, shown in the editor's existing step list. **A one-time event with Scheduling not added never sees the step** | ruling 12; `V3Steps` |
| 17 | **Verify Details once a repeating schedule is set:** the date and time become one summary line ("Every Tuesday & Thursday · 6:00 PM – 7:00 PM / 8 sessions, January 5–28, 2027") with **"Edit schedule"**. **The time zone stays on Verify Details** ("The date and time now come from Scheduling. The time zone is still set here.") | §12.208 call (d); `V4EditorVerify` |
| 18 | **Publish:** a compact **Scheduling card** (the rule, the time, the range and time zone, "N scheduled sessions") that opens to list every session, with "Publishing will create all N scheduled sessions." **It is added to the existing Publish step.** The rest of that step is the existing one (see §3) | §12.208 item 13; `V3Publish`, `V3PublishOpen` |
| 19 | **"Add to your page":** Scheduling is a row in the compact list built in `2757283` (approved, §12.213 item 3), placed second as drawn (Tickets, Scheduling, Sections & VIP, Additional Info) | `V4Rails` |
| 20 | **The time zone** is shown on the Scheduling step ("Time zone: Eastern Time") and in the Publish card | §12.208 item 16 |

## 2. How the screens map to the approved scope (nothing new is decided here)

**Choices to rule rows (scope §1.1):**
- each weekday with its own time, each custom date, and each monthly or daily choice becomes rule rows;
- "One time" stores no repeat.

**Before publishing:** the choices live in the draft's details document, as in R1. The flat R1 shape stays valid (ruling 20).

**Unticked dates and clock-change answers:**
- before publishing, they are the draft's;
- at publish, they become schedule exception rows (scope §2.7, approved storage model).

**What the dates list shows:** the planner's output. **The engine is the single source of truth for every date, flag, "Skipped" and "Added to keep N" label.** The screen calculates nothing itself.

**Limits come from the scheduling settings** (scope §4.1), never from billing.
- **The "60" in the limit message is the setting's value.**
- **Dependency:** the per-publish limit is set by measurement at G6. If it comes out below 60, the limit message names that number instead, and that wording is shown to her before it is built.

**One session a day** is refused by the planner and the commands (ruling 5): N5 and N6 in the scope.

**Server rules:** publishing refuses an invalid repeat (ruling 21) and checks overlaps (§2.2). The screens only show what the server would also refuse.

## 3. A one-time event: unchanged

Her instruction: a one-time event's editor is not changed in any way, **"View original flyer" and "Upload new flyer" included** (`V4OneTimeEditor`, `V4OneTimePublish`). Proven at G7 by the comparison the scope requires (§8): the editor and the guest page for a single event, before and after, with build ids normalised as CLAUDE.md describes.

**The comparison will show exactly two differences, both from the approved design. Everything else must be identical:**
1. **"Add to your page" gains a "Scheduling" row**, not added, with a plus. That is the only way to add Scheduling (§1 item 19).
2. **R1's "Does this event repeat?" control leaves Verify Details** (from under Time zone). Scheduling replaces it (`ASSESSMENT.md` §4; scope §8).

**For her to confirm at G7:** these two are the expected differences, and the comparison passes when nothing else differs.

**The mockup's Publish frames** (`V3Publish`, `V4OneTimePublish`) draw a "Review & publish" page with "Date and time" and "Admission" cards. That is **not** the editor's existing Publish step.
- **What gets built:** per her instruction and §12.208 call (f), the existing Publish step is kept exactly. For a scheduled event, the compact Scheduling card is the only addition. A one-time event's Publish step is unchanged.
- **Before building:** where the card sits within the existing step is shown to her at G7.

## 4. Components: what is reused, and what must be shown first

**Reused as they are:**
- the editor's top bar, step list, compact "Add to your page" rows, cards, field style (`FIELD_EDGE`, 52 px), time-zone select, Back and Save and continue;
- the colour tokens in `chrome.tsx`: `INK`, `MUTED`, `PAGE`, `CARD`, `EDGE`, `FIELD_EDGE`, `BLUE`, `SURFACE`;
- the "Current step" light blue `#E8EEFC`;
- R1's date-row wording and clock-change messages (`seriesDates.ts`).

**Drawn in the mockup, with no exact match in the editor today. Each will be checked against the app at G7, and any that needs a new style will be shown to her before it is built (§12.209):**
- the day squares (a selected day as a filled Daali-blue tile);
- tick boxes in "Your dates";
- radio choices (monthly);
- the "Frequency" and "Ends" drop-downs;
- the month group headings and "Show N more" link;
- the clock-change answer buttons;
- the "Added to keep N sessions" and "Skipped" labels.

## 5. Later, not authorized

**R4, after publishing (`V2After`):**
- "Your schedule";
- "+ Add more dates", with "You can add N more dates, up to <date>. A schedule holds 60 upcoming dates.";
- **all or nothing:** "You can add 3 more dates. You picked 5. Uncheck 2 and try again.";
- **"Restore this date"** on a skipped date.

See `SCHEDULING-R4-R5-NOTES.md`.

**Flyer that lists days, planned only** (`V4FlyerVerify`, `V4FlyerScheduling`; §12.211, §12.212, §12.213 item 4):
- **The design:**
  - a flyer that lists days (for example Tuesdays and Saturdays) adds Scheduling and ticks those days as a weekly schedule;
  - Verify Details says so in one line;
  - the Scheduling step opens with those days ticked and nothing else: no start date, no ending, no dates, and Save and continue off;
  - a one-time class does not get Scheduling.
- **Building it is not authorized.** It needs her approval of a change to the extraction instructions and output.
- **Nothing in this build touches the extraction instructions, schema or prompts.**

## 6. As built at G7 (§12.220)

Built from §1 to §4 above and the approved mockup. Nothing here is a new design decision; each line says how the build met the design with what the app already has.

**Colours.** Only `chrome.tsx`'s tokens, the "Current step" light blue and the editor's existing slim-warning colours. Where the mockup drew a colour the app does not have:

| Mockup | Built with |
|---|---|
| amber clock-change panel (`#FDF8E6`, `#E3CF85`, `#8A6100`) | the editor's slim-warning background `#FBEFE9` and its round mark `#B4381A` |
| limit red (`#B42318`) on the Ends field and its message | the editor's warning mark `#B4381A` and warning ink `#8A2A12` |
| light dividers and greys (`#E6E6E6`, `#D9D7D1`, `#B5B3AD`, `#6B6963`, `#6B6B6B`, `#B9B9B9`) | `EDGE` and `MUTED` |
| triangle warning icon | the editor's round warning mark |
| calendar icon (Verify Details, Publish card) | the guest page's existing calendar drawing |

**Components (§4).** The editor's field style (`FIELD_EDGE`, 52 px, radius 10), field label and card are reused as they are; the mockup's 48 px fields and 16 px cards are not. The §4 items checked: day squares are buttons filled with `BLUE` when chosen; tick boxes and radios are the browser's own, in `BLUE`; "Frequency" and "Ends" are the editor's select; month headings, "Show N more" and the link buttons use existing type sizes and `BLUE`; the clock-change answers are radio choices, as the mockup draws them; "Skipped" is `INK` and "Added to keep N sessions" is `BLUE`. No new font, colour or component style.

**Layout.** The step drops the guest page preview column (`.dr-grid.dr-no-preview`); "Schedule" and "Your dates" sit side by side (`.sch-two`) and stack below 859 px, the one breakpoint. On a phone, Back takes Preview's place on this step. "Session time" is two time fields (start, end) where the mockup draws one; "Ends" is the select plus a number or date field.

**Placement of the Publish card (§3, for her to confirm).** Under the unfinished rows and above "Choose your page address"; "Publishing will create all N scheduled sessions." sits under the address card, where R1's "This publishes N dates." was. The rest of the Publish step is unchanged.

**Saving.** `events.setSchedule` (never for AI) writes the draft's `schedule` and removes R1's `repeat`, after the details save. The event's own date and times are set from the first session. A draft holding R1's `repeat` opens with Scheduling added and is saved in the new shape on its next save.

**Ruled (§12.248, settling AC11):** an answer given for one clock time never settles a different one. If the start date, the session time or the time zone changes after a clock-change question was answered, every answer affected by that change is cleared and the night is asked about again: a session time change clears the answers for the slots that time belongs to (one day's time clears only that day's); a time zone change clears every answer; a start date change clears the answers for dates no longer in the schedule and keeps the others. Switching "Different times for other days" on or off keeps the unticked dates and the answers whose session time is unchanged. Unticked dates stay with their original calendar dates through all of these (`keepValidAnswers`, `afterZoneChange`, `withDifferentTimes` in `repeatState.ts`; tests in `scheduling-g7.test.ts`).

## 7. Changed after G7 (§12.223 to §12.228)

On the built step, "Ends" is now "Repeat until": a date field, empty by default, with "Never end" as its own tick box. "After a number of sessions" is off the screen. The monthly and Custom dates explanatory lines are removed. Every refused "Save and continue" now says why beside its field. The detail, the storage (no new migration) and the defect's cause are in `SCHEDULING-SCOPE-appendix-12.223-12.228.md`. Where §6 above says "Ends", read "Repeat until".
