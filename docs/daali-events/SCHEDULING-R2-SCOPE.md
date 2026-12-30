# Scheduling R2: the series page, the address, "All dates" and the host's own page colours (DOCUMENT ONLY, for approval)

Written for Daaliyah, Dec 30, 2026, under addendum §12.250. Nothing in this document is built until she approves it.

**Sources:**
- the addendum `C:\Users\dtate\Downloads\daali-events-design-addendum-CURRENT-nov29.md`, SHA256 `19d9849f1da094fc5575072ba1c29383dd8d53a8cbbf2852aec230ef13de4869`, 1,003,812 bytes, 9,782 lines, through §12.250. Read: §12.250 (the rulings), §12.187, §12.133, §12.134, §12.243 and §12.245;
- `SCHEDULING-SCOPE.md` (not edited; SHA256 `a19aaf66…cdf6a9`, checked before and after), and the files beside it;
- the approved pictures in `C:\Users\dtate\Downloads\daali-series-page-r2-mockup-dec30\`: R2-1 to R2-8. They are pictures of the interface, not code to copy. `LATER-R2-10-HostPage.html` is not part of R2;
- the code at `9662389` on `feat/daali-events-slice-d1`;
- her development database, read only, Dec 30 (section 6.3).

**What was not done for this document:** no code, migration file, SQL, database change, Docker change or test change.

**Not in R2, and not scoped here:**
- the host's page (R2-10), which is its own feature with its own chat (§12.245);
- a class name and description per day (Option A, ruled no for now);
- payments;
- flyer extraction changes.

**Standing restrictions:**
- `runCommand` is not modified.
- The architecture guard (`scripts/check-event-isolation.sh`) is not weakened.
- `ci-db-exclusions.txt` stays empty.
- `setSchedule` stays NEVER for AI.
- `publishEvent` stays byte-identical.
- No hosted or production database, no merge, no deployment.
- `main` and pull request #12 are not touched.

---

## One-page summary

**What R2 delivers:**

| Part | What it does |
|---|---|
| 1. The series page | The page a repeating event's address opens. It is drawn in R2-1 to R2-4, R2-6 and R2-7: the host, the title, the schedule line, the venue line and "Share"; then "Dates", one box with a row per upcoming date; then "About this event" and "Location". There is no flyer picture and no fixed RSVP button. A guest picks a date with that row's "RSVP". The host sees "‹ My events" and "Share" at the top, and "N going" and "View guest list" on each date. |
| 2. The address | The address the host chose belongs to the series and opens the series page. Every date keeps its own `/e/` link, which now always shows that date and never redirects to the address. A series published under R1 has its address moved from its first date to the series by the migration. Single events behave exactly as today. |
| 3. "‹ All dates" | On each date's page, "‹ All dates" goes back to the series page (R2-5). Nothing else on that page changes. |
| 4. Page colours | The host's choice. "Choose your own" gains Background, Box, Text and Button (R2-8). The flyer no longer colours any page, single events included. The flyer picture stays on single-event and date pages and is not on the series page. |
| 5. The five open questions | Answered in section 5, each with a recommendation. |

**Commands:**
- **One new command:** `events.setSeriesPageStyle`, proposed NEVER for AI.
- **Changed:** `events.publishSeries`, `updateDraft`, `updateEvent` and `events.setPageLook`. Each keeps its present AI classification.

**Database:** one forward migration, described in section 6 and not written:
- one new column on addresses, so that an address can belong to a series;
- three new colour columns, on events and on drafts;
- two data steps:
  - move each R1 series' address to its series;
  - record "Dark" for every page that shows dark today only because of its flyer, so no published page changes look.

  On her development database the first step moves 0 rows and the second records 3.

**No new table.** Row-level security coverage is unchanged.

**Approved behaviour this changes:** listed in section 7.
- Six behaviour changes, each ruled in §12.250 or one of its consequences.
- One that is not yet ruled: whether the background glow goes. It is put to her in section 5.6.

Every changed approved test is named in section 7 with its reason. **One new database test file becomes a named CI suite** (section 9).

---

## 1. The series page (R2-1 to R2-4, R2-6, R2-7)

### 1.1 What it shows, top to bottom

Drawn at 1200px for desktop (R2-1, R2-2) and 390px for phone (R2-3, R2-4), in one column centred on the page. The phone layout has the same parts in the same order.

1. **The Daali wordmark** at the top left, leading to the Daali Events home page, as on every event page (§12.244).
2. **The host's name**, centred, with the initials mark the event page already draws. With no display name set it is left out, as on the event page.
3. **The title**, in the host's title font.
4. **The schedule line**, for example "Tuesdays and Saturdays · Jan 5 – Mar 27, 2027" (section 1.3).
5. **The venue line**: the venue name, then " · ", then the address. Either one alone if only one is set; left out if neither is.
6. **The button row:**
   - guest: "Share" only;
   - host: "‹ My events", then "Share".

   "Share" shares the series address. "Edit event" is not on the series page until R5 is built (her small call). The host view has no "View guest list" at the top; it is on each date.
7. **"Dates"**, one box with a row per upcoming date (section 1.2).
8. **"About this event"**: the description, as the event page shows it. The heading appears only when there is a description.
9. **"Location"**: the venue and address, with "Get directions →". It follows the date pages' setting (§12.150), so if a date page would not show directions, the series page doesn't either.
10. **"Powered by Daali"** at the foot.

**Not on the series page:**
- the flyer picture (her ruling);
- a fixed RSVP button (her small call: a guest picks a date first);
- ticket, section and VIP rows (each date's page carries them);
- Additional Info (it stays on each date's page; R2-1 does not draw it).

**Where the series page's content comes from.**
- **The series' first date** supplies the title, description, venue, address, host and page style. That is the host's own original event, the one the series was published from. It exists for the whole life of the series, because the slot guard keeps a date's series fixed and nothing deletes a published date.
- **Each date's own row** supplies that row's day, time, capacity and status.
- R5 brings editing for all dates. Until then, a host who edits one date's title through that date's editor changes that date's page only.

### 1.2 The "Dates" box

**A row** (her small calls, as drawn):
- a small date tile ("JAN 5");
- the weekday and date ("Tuesday, Jan 5");
- the time with its zone ("6:00 PM – 7:00 PM ET"), written the way the event page writes it, overnight end included;
- on the right, the row's action:
  - **Guest:** "RSVP", which opens that date's page at `/e/<slug>`. "N spots left" shows under the button only when the date is nearly full. A full date shows "Full" in place of the button.
  - **Host:** "N going" and "View guest list", which opens `/e/<slug>/guests`. "N going" is the same count that date's guest list shows, read by the same function, so the two can never disagree.

**Which dates are listed:**
- dates of the series that are published or closed and have not started yet;
- the "past" rule My Events already uses: a date is past once its start time has passed;
- sorted by start time;
- cancelled dates are never listed.

**Proposed by this scope (small calls, hers to overrule):**
- **"Nearly full"** means 5 or fewer places left on a date with a capacity. A date with no capacity never shows "spots left" or "Full". The mockup's "4 spots left" fits this.
- **A closed date** (RSVPs closed by the host) shows "Closed" in place of the button, in the same place and style as "Full".
- **When no date is upcoming**, the box shows the single line "No upcoming dates" and no rows.

**How many:** the next six upcoming dates, then "Show all N dates", where N counts every upcoming date (her small call). It opens the rest in place, in the same box; there is no new page.

### 1.3 The schedule line

**Form:** "<pattern> · <first date> – <last date>". The range runs from the earliest to the latest date of the series that is published, closed or cancelled. The year is written once if both ends fall in the same year, and on both ends if not ("Nov 3, 2026 – Feb 2, 2027").

| The series' rules | Pattern |
|---|---|
| Weekly, one weekday | "Tuesdays" |
| Weekly, several weekdays, or several rules on different weekdays ("Different times for other days") | "Tuesdays and Saturdays"; three or more: "Mondays, Wednesdays and Fridays" |
| Every two weeks | "Every other Tuesday" (several days: "Every other Tuesday and Saturday") |
| Every day | "Every day" |
| Monthly by weekday | "First Tuesday of each month" (the existing month-week words) |
| Monthly by date | "Monthly on the 5th" |
| Hand-picked dates only | "Selected dates" |
| A mix of kinds | "Selected dates" |

**"Never end"** series have a last created date like any other, so the range is the same (the 12 months / up to 60 dates rule of §12.248 is unchanged). The words come from one function with a test for each row of the table.

### 1.4 The two looks, desktop and phone

- **Desktop:** the header block, the "Dates" box, then "About this event" and "Location", in one column as drawn.
- **Phone (R2-3, R2-4):**
  - the same order;
  - the row's button stays on the right of the date at 390px, as drawn;
  - the host's row (R2-4) shows "N going" above "View guest list" where the width needs it.
- **Colours and font:** the page uses the host's page style exactly as their date pages do (section 4), so R2-6 (Serif title, the host's colours) and R2-7 (Condensed title, another host's colours) come out of the same component. Those colours are examples of a host's choice, not additions to the Daali theme.

### 1.5 Who sees the host view

The signed-in owner of the series, by the same owner check the event page uses for "‹ My events" (`livePageProps.ts`, §12.244). Everyone else, signed in or not, sees the guest view.

### 1.6 Files touched

| File | Change |
|---|---|
| `src/app/events/_components/series-page.tsx` | **New.** The series page, guest and host view, desktop and phone, in the existing components, colours and fonts |
| `src/lib/events/seriesPage.ts` | **New, pure** (no React, no clock, no network): builds the page as data from the series' rows: the schedule line, the date rows and their states, "Show all N dates", and the header buttons |
| `src/db/seriesPage.ts` | **New, read only:** loads a series, its first date, its upcoming dates with their capacity counts, and its address. Reads only; rule (c) of the guard is untouched |
| `src/app/[vanity]/page.tsx` | An address whose target is a series renders the series page (section 2) |
| `src/lib/events/eventOptions.ts` | Two constants: the "Show all N dates" text, and "‹ All dates" (part 3) |

---

## 2. The address and every date's own link

### 2.1 The rule

- **The address belongs to the series.** `daali.app/<address>` opens the series page.
- **Every date keeps its own `/e/<slug>` link.** That link always shows that date's page and never redirects to the address, because the address now shows something else.
- **Single events are unchanged.** For a single event, `/e/<slug>` still answers 307 to its address, and the address still shows the event page.

### 2.2 How R1's temporary arrangement ends

Under R1 (§12.187 answer 1; `SCHEDULING-SCOPE.md` section 8), `publishSeries` claimed the host's address for the **first date**, and the other dates had only their `/e/` link. R2 ends that in three places, all in one build:

1. **Storage.**
   - An address gains a second possible target, the series. The address table was designed for this: its target column is nullable "so a second target can be added later as another column; a hand-written CHECK requires exactly one target to be set" (`schema.prisma`).
   - The migration adds that column and re-creates the CHECK over both columns, still exactly one target.
   - It adds one ACTIVE address per series, enforced in the database the same way one ACTIVE address per event is today.
2. **Publishing.** `events.publishSeries` claims the address for the series it creates, inside the same transaction, instead of for the first date. Everything else about the claim is unchanged:
   - case and hyphens are one address;
   - a retired address still blocks its key;
   - two publishes of one draft still make one series, because the address claim serialises them;
   - a taken address is refused with the same words.
3. **Reading.** `[vanity]/page.tsx` renders the series page when the address's target is a series. `/e/[slug]/page.tsx` stops redirecting a date in a series to an address.

**The alternative, not recommended:** leave the address on the first date and render the series page whenever an address's event has a series. That needs no schema change. It keeps the temporary shape as permanent data, though, and it would mislead the deferred address change (`changeVanityPath`), My Events (R3) and the host's page. All three need to know what an address points at.

### 2.3 What happens to a series already published under R1

- **The migration moves it, in the same transaction as the schema change.**
  - Every address row whose event is a series' first date is changed to point at that date's series, and its event target is cleared.
  - ACTIVE and RETIRED rows are both moved, so a retired spelling still redirects.
- **Nothing else on the row changes:** the address text, its key, its status, when it was created, and when it was first visited.
- **After the migration:**
  - the host's address shows the series page;
  - the first date's own `/e/` link shows the first date;
  - its guests, RSVPs, capacity and emails are untouched.
- **Guest emails for any date already link to `/e/<slug>`** (`src/notifications/deliver.ts`). Today a first date's link redirects to the address. After R2 it lands on the guest's own date, which is what the email is about.
- **Her development database today has 0 series**, so this step moves 0 rows there (section 6.3). The step is still required, and tested (section 8), for any database where an R1 series exists.

### 2.4 What `/e/<slug>` does, case by case

| The event | `/e/<slug>` today | `/e/<slug>` after R2 |
|---|---|---|
| A single event with an ACTIVE address | 307 to the address | **unchanged** |
| A single event with no address | renders the event page | **unchanged** |
| A draft | the holding page | **unchanged** |
| The first date of a series | 307 to the address | **renders that date's page**, with "‹ All dates" |
| Any other date of a series | renders that date's page | renders that date's page, with "‹ All dates" |
| A cancelled date | renders it as cancelled, as today | **unchanged**, plus "‹ All dates" |

**What else stays the same under `/e/<slug>`:**
- `/e/<slug>/rsvp/…`, `/e/<slug>/guests`, `/e/<slug>/guests/export` and `/e/<slug>/calendar.ics` are unchanged. Each works per date, as today.
- **Canonical address:**
  - a date page names its own `/e/<slug>`;
  - the series page names the address;
  - a single event's page still names its address.

### 2.5 Everything else that reads an address

| Where | Today | After R2 |
|---|---|---|
| "Share" on a date's page (`livePageProps.ts`) | the first date shares the address; the others share `/e/<slug>` | every date shares its own `/e/<slug>` (the first date no longer holds the address) |
| "Share" on the series page | — | the address |
| Retired spelling of a series address | redirects to the first date's ACTIVE address | redirects to the series' ACTIVE address |
| My Events "Manage" (`myEvents.ts`) | the first date's card goes to the address; the other dates' cards have **no** "Manage" | every date's card goes to that date's `/e/<slug>`. R3 replaces the cards with one per series |
| The editor of a published date, and after "Cancel event" (`drafts/[draftId]/page.tsx`, `eventPageHref`) | the first date reads its own address | a date in a series reads the series' address for display; "Cancel event" lands on that date's `/e/<slug>` |
| The address-available check (`api/vanity/check`) | by key | **unchanged** (it reads keys, not targets) |
| First-visit stamp (`vanityFirstVisit.ts`) | on the address row | **unchanged**; the series page sets it on the first visit, as the event page does |

### 2.6 Files touched

- `prisma/schema.prisma` (described in section 6; no `prisma format`);
- `src/commands/events/publishSeries.ts` (the claim, and the collision answer reading the series' address);
- `src/app/[vanity]/page.tsx`;
- `src/app/e/[slug]/page.tsx`;
- `src/lib/events/publicEvent.ts` (a date's series address, for "‹ All dates" and the editor);
- `src/lib/events/livePageProps.ts`;
- `src/db/myEvents.ts` and `src/lib/events/myEvents.ts`;
- `src/app/events/drafts/[draftId]/page.tsx`.

Read and confirmed to need no change, with tests showing it (section 8): `src/app/api/vanity/check/route.ts`, `src/db/vanityFirstVisit.ts`, `src/domain/vanity.ts`, `src/app/e/[slug]/guests/*`, `src/app/e/[slug]/rsvp/[token]/page.tsx`, `src/commands/events/deleteDraft.ts`, `src/commands/events/publishEvent.ts`.

---

## 3. "‹ All dates" on each date's page (R2-5)

**What it adds:** on the page of a date in a series, "‹ All dates" sits first in the button row and goes to the series' address. As R2-5 draws it, the guest's row becomes "‹ All dates", then "Share".

**The host's row** keeps everything it has today, with "‹ All dates" added after "‹ My events": "‹ My events", "‹ All dates", "View guest list", "Edit event", "Share". *Small call by this scope, hers to overrule;* R2-5 draws the guest view only.

**Nothing else on the date's page changes.** It keeps:
- the flyer picture;
- the date, time, venue and directions;
- tickets, sections and VIP rows;
- About and Additional Info;
- the fixed RSVP button;
- "Powered by Daali".

A single event's page gets no "‹ All dates", and its row stays exactly as built in §12.244.

**Files touched:**
- `src/app/events/_components/guest-page.tsx`: one optional link in the row, beside the existing `myEventsLink`;
- `src/app/events/_components/live-guest-page.tsx`;
- `src/lib/events/livePageProps.ts`: `allDatesLink`, the series address for a date in a series, else null;
- `src/lib/events/eventOptions.ts`.

**The editor's preview** of a date shows the link drawn but not linked, as it already does for the wordmark (§12.244).

---

## 4. Page colours are the host's choice (R2-8)

### 4.1 What changes

1. **"Choose your own" gains four colours** under "Page colors": Background, Box, Text and Button, each a colour field showing its hex value, as R2-8 draws them. The panel's place and frame in the editor stay as built.
   - Today "Choose your own" contributes one colour, the button, and derives the rest.
   - The existing one-colour value becomes "Button". No column is renamed (section 6).
2. **The three existing colour sets** (Navy and gold, Daali blue, Black and white) stay exactly as they are.
3. **The flyer no longer colours any Daali page,** single events included:
   - the look no longer follows the flyer (§12.134 item 3, "a dark flyer starts dark");
   - the background glow is no longer made from the flyer's colours (§12.133, §12.135).

   Today, with an automatic look, a date that does not hold the flyer's id gets no flyer colours, so a series' first date can be dark while its other dates are light. Once the flyer no longer sets the look, that difference is gone.
4. **The flyer picture is not shown on the series page.** It stays on every single-event page and every date's page, as today.

### 4.2 What stays

- **The flyer's colours are still worked out at upload and kept** (`daali_flyer_palettes`). The page just stops reading them. Changing the upload route is outside R2. Whether to stop working them out is listed for later (section 10).
- **The Light / Dark choice** stays under Page style, above title font and page colours. What it applies to is section 5.2.
- The title font choice is unchanged.

### 4.3 Files touched

| File | Change |
|---|---|
| `src/lib/events/guestPage.ts` | `guestTheme` builds "Choose your own" from four colours; `effectiveLook` no longer takes the flyer; the glow follows section 5.6; the readability rules of section 5.3. The three sets' values are unchanged |
| `src/lib/events/publicEvent.ts` | stops reading the flyer palette for the page |
| `src/app/events/drafts/[draftId]/editor.tsx` | the four colour fields under "Choose your own"; Light / Dark shown only beside the three sets (section 5.2); a date in a series saves page style through the series command (section 5.5) |
| `src/lib/events/editorFields.ts`, `src/domain/draftValidation.ts`, `src/lib/events/saveErrors.ts` | the three new fields, validated as `#rrggbb` |
| `src/db/eventDrafts.ts`, `src/db/eventEditor.ts`, `src/lib/events/loadDraft.ts` | read and write the three new fields |
| `src/commands/events/updateDraft.ts`, `updateEvent.ts`, `setPageLook.ts`, `publishSeries.ts`, `convertDraft.ts` | section 6.1 |
| `src/app/api/events/drafts/[draftId]/route.ts`, `src/app/api/events/[id]/route.ts`, `src/app/api/events/drafts/[draftId]/page-look/route.ts` | pass the new fields through |
| `src/app/api/events/series/[seriesId]/page-style/route.ts` | **new**, the series command's route (section 5.5) |

---

## 5. The questions §12.250 leaves open, answered

### 5.1 What "Page look" is when the host has not chosen

**Recommended: Light.** Every page with no recorded choice is Light, whatever its flyer, single events included.

**Reasons:**
- **Light is already the starting look for an event with no flyer** (§12.134 item 3).
- **It is the look of every approved R2 picture.**
- **It is one rule** with nothing to explain.

The host can switch to Dark at any time, and a choice once made is never changed by Daali. That part of §12.134 stands.

**Existing pages** that are dark today only because of their flyer keep Dark (section 5.4).

### 5.2 How Light / Dark and the three colour sets sit beside four chosen colours

**Recommended:**

| Page colors | Light / Dark | What the page uses |
|---|---|---|
| Navy and gold, Daali blue, Black and white | **shown, and applies** | each set's light values, or its dark version, exactly as today |
| Choose your own | **hidden, and does not apply** | the host's four colours as given; Background is the page, so it is the host's light or dark |

**How the editor behaves:**
- Choosing "Choose your own" hides the Light / Dark choice, and choosing a set brings it back.
- A host's Light / Dark choice is kept while it is hidden. Switching back to a set restores it, so nothing is lost by trying "Choose your own".

**Reasons:**
- Four chosen colours already say whether the page is light or dark.
- A Dark switch on top would have to overrule the host's own Background, which is the opposite of her ruling ("the colors should be hosts choice").
- Hiding a choice that does nothing needs no explanatory text (§12.231).

### 5.3 What keeps a host's four colours readable

**Recommended: four contrast checks, using the measure the page already uses for its looks (WCAG contrast, `contrast()` in `guestPage.ts`):**

| Pair | At least |
|---|---|
| Text on Background | 4.5:1 |
| Text on Box | 4.5:1 |
| The button's label on Button | 4.5:1. The label is black or white, whichever reads, as today (`inkOn`), so this fails only for mid-tones where neither reads |
| Button against Box (the date rows' buttons sit in the box) | 3:1 |

**The softer text and the box's edge are derived, never chosen.**
- The secondary text (times, "N spots left") is the host's Text mixed toward the Background, as far as it can go while keeping 4.5:1 on both Background and Box.
- The box's edge is the Text at low strength.
- So a host who passes the four checks always gets readable secondary text, with nothing more to pick.

**When a check fails:**
- the colour field shows a short message under it, for example "Text is hard to read on Background.";
- the draft still saves, so the host never loses work;
- **Publish, and saving a published event's page style, are refused** until it reads, with the same message beside the colour, as other publish problems are shown;
- Daali never changes the host's colour silently.

That last point is the same principle §12.248 applied to clock times: nothing moved without the host. The checks live in one pure function with a test over a grid of colours (section 8).

### 5.4 What existing published pages look like after the change

**Recommended: no published page changes look.** The migration records the look each page shows today wherever that look came only from the flyer.

**Her development database, read only:**
- **Her published event:** Daali blue, Clean title, a dark flyer and no recorded choice.
  - **Today:** Dark, with a glow from the flyer.
  - **After R2:** Dark, recorded as her choice; the Daali blue button as today; the flyer picture as today.
  - **What differs:** only the glow (section 5.6).
- **Drafts:** 8 rows, including the published event's own draft.
  - 3 with a dark flyer get "Dark" recorded, so they stay dark;
  - 2 with a light flyer and 3 with no flyer have no row and stay Light, as today.
- **"Choose your own" pages** keep the single colour they have as their Button. The three new colours are empty and render as today's values: Background white, Box white, Text `#0F1419`. Such a page looks exactly as it does now until the host picks more colours. Her database has 0 such events and 0 such drafts.

**The alternative, not recommended:** let every page with no recorded choice turn Light. Her published page would switch from dark to light without her doing anything.

### 5.5 Whether a series' colours and title font are edited in one place for all dates

**Recommended: yes.**
- A series has one page style: title font, colour set, four colours and Light / Dark.
- Changing it in the editor of any date of the series changes it for the series page and every date, in one step, through one new command, `events.setSeriesPageStyle` (section 6.1).
- **Every other field stays per date until R5** (edit one date or all).

**Reasons:**
- **The series page has one look**, and it would be confusing for its date pages to drift from it one by one.
- **Page style is not part of the schedule** and touches no registration, so writing it to all dates raises none of R5's or R6's open questions.
- **R5 is still needed** for everything else, and `SCHEDULING-R4-R5-NOTES.md` is unaffected.

**How it holds:**
- **One series command:** `events.setSeriesPageStyle` writes the style to every date of the series (published, closed, cancelled and past alike) and records the Light / Dark choice on every date's draft row. It runs in one transaction, holding the series row, all or nothing.
- **Single-date writers refuse a date in a series:** `updateEvent` refuses page-style fields on such a date, and `events.setPageLook` refuses that date's draft. Both point to the series command, so no path makes the dates drift.
- **Single events and unpublished drafts are unaffected:** for them both commands behave exactly as today.

**Before publishing**, a repeating draft is one draft with one style, which `publishSeries` already copies to every date. Nothing changes there.

### 5.6 One question this scope adds: the background glow

**What happens today:**
- with a flyer, the glow (§12.133) is made from the flyer's colours;
- without a flyer, it is made from the host's page colours.

**The pictures she approved for R2 have no glow:**
- R2-1 is flat Daali blue on `#F3F2EE`;
- R2-6 and R2-7 are flat in the host's colours.

**Recommended: no glow on any page.** Pages are flat, in the host's colours, as drawn. This also removes the page-colour glow from pages with no flyer, which §12.250 does not mention. That is why it is put to her rather than assumed.

**The alternative:** keep the page-colour glow on the three sets (both looks) and draw "Choose your own" flat. Then a date page would differ from its series page, which is drawn flat.

---

## 6. Commands, AI classification, schema and migration

### 6.1 Every new or changed command

All go through `runCommand`, which is not modified. The AI classification sources are `src/lib/commands/authorize.ts`; a command missing from that table is refused for AI.

| Command | New or changed | What changes | Proposed AI classification |
|---|---|---|---|
| `events.setSeriesPageStyle` | **New** | Sets title font, colour set, four colours and Light / Dark for the whole series (section 5.5). Owner only, by the same owner check as `updateEvent`. Locks the series row (`SELECT … FOR UPDATE`, as `publishSeries` does), updates every date and upserts every date's look row in one transaction. Idempotent: the same style again changes nothing. Refuses unreadable colours (section 5.3) with the publish message. Writes only through the command layer, so guard rule (c) holds | **NEVER.** It is not covered by an approved document, so it is denied by default (§12.177), and its single-event counterpart `events.setPageLook` is NEVER |
| `events.publishSeries` | Changed | Claims the address for the series instead of the first date (section 2.2). The collision answer reads the series' address. Copies the three new colours to every date with the existing page-style fields. Nothing else | **NEVER**, unchanged ("AI never publishes") |
| `updateDraft` | Changed | Accepts the three new colours, validated like `pageCustomColor` and only with "Choose your own" | **NEVER**, unchanged |
| `updateEvent` | Changed | Accepts the three new colours on a single event. **Refuses page-style fields on a date in a series**, pointing to the series command | **ALLOWED_WITH_APPROVAL**, unchanged. It already edits a single event's page colours with approval, and the new colours are the same setting. Put to her in section 11 |
| `events.setPageLook` | Changed | Refuses the draft of a date in a series, pointing to the series command. Unchanged for single events and unpublished drafts | **NEVER**, unchanged |
| `convertDraft` | Changed | Carries the three new colours from draft to event with the existing page-style fields | **unchanged** (it is internal to publishing) |

**Unchanged:**
- `publishEvent` stays byte-identical, with its checksum compared before and after;
- `setRepeat`, `setSchedule` (NEVER), `createDraft`, `deleteDraft`, `cancelEvent`, `closeEvent` and every registration command.

**The series page itself writes nothing,** except the existing first-visit stamp, through its existing named helper.

### 6.2 Schema and migration (described only; forward only; none written or applied)

**One migration, proposed name `20261231000000_daali_r2_series_page`.** It runs in one transaction. Nothing is dropped and no row is deleted.

1. **`daali_vanity_paths`: an address may belong to a series.**
   - Add `"daaliEventSeriesId"` text, nullable, with a foreign key to `daali_event_series(id)` ON DELETE RESTRICT (so a series with an address cannot be deleted, as for events), and an index on it.
   - Drop and re-create the exactly-one-target CHECK over both target columns, still exactly one.
   - Add a partial unique index allowing one ACTIVE address per series, the same shape as the existing one-per-event index.
   - Prisma: `daaliEventSeriesId String?` and its relation; `DaaliEventSeries` gains `vanityPaths`.
2. **`daali_events` and `daali_event_drafts`: three more colours.**
   - Add `"pageBackgroundColor"`, `"pageBoxColor"` and `"pageTextColor"`, text, nullable.
   - CHECKs as for `pageCustomColor`: `#rrggbb` only, and set only when the page theme is CUSTOM.
   - Existing rows are untouched (empty).
   - `pageCustomColor` is kept and is the Button colour; it is not renamed.
3. **Data step A: R1 addresses move to their series.**
   - For every address row whose event is a date of a series: set the series id and clear the event id.
   - R1 only ever claimed first dates, and the step asserts that. If any address points at a date that is not its series' first date, the migration raises and changes nothing.
   - **Her development database: 0 rows.**
4. **Data step B: today's flyer-made look is recorded.**
   - For every draft row that has no look choice and whose current flyer's palette is dark: insert a "Dark" look choice.
   - **Her development database: 3 rows**, one of them her published event's draft.

**Forward only:**
- There is no down migration.
- Undoing would be a new forward migration. The steps are additive, and the data steps only fill empty targets and missing rows.

**Safeguards (as §12.204 and the G4 rehearsal):**
- **Rehearsal first.** The migration is rehearsed on the disposable test database, seeded with an R1-shaped series and dark-flyer drafts, before her approval is asked. The rehearsal record goes beside `scheduling-migration-rehearsal-G4.md`.
- **Read-only preflight.** Immediately before asking her, a read-only preflight on her development database reports the counts each data step will touch.
- **Her yes before her database.** It is applied to `daali-dev-db` only with her yes, through the guarded path.
- **No new table, so row-level security coverage is unchanged.** The containment check still runs.
- `prisma generate` runs before any verification.

---

## 7. Approved behaviour and approved tests this changes

### 7.1 Behaviour

| Approved behaviour | Where approved | Becomes | Why |
|---|---|---|---|
| The address of a repeating event is held by the first date; other dates have only `/e/` | §12.187 answer 1 | The address belongs to the series and opens the series page | §12.250, "This ends R1's temporary arrangement" |
| `/e/<slug>` of the first date redirects to the address | vanity-path addendum Rev 4 §6, as applied to R1 | It renders that date | consequence of the above: the address shows the series |
| Before the host chooses, the look follows the flyer | §12.134 item 3 | Light (section 5.1), with today's flyer-made dark looks recorded (section 5.4) | §12.250: "The flyer no longer colours any Daali page" |
| The glow is made from the flyer's colours | §12.133, §12.135 | No glow, or the page-colour glow (section 5.6) | §12.250, same ruling |
| "Choose your own" is one colour | §12.17, §12.18 | Four colours | §12.250, R2-8 |
| Each date's page style is edited on its own | R1 (each date an ordinary event) | Edited once for the series | section 5.5, **if she approves it** |
| My Events: only the first date's card has "Manage" | R1 as built | Every date's card goes to its own `/e/` link | consequence of moving the address; R3 replaces the cards |

### 7.2 Approved tests whose expected results change

Each change touches only the named assertion. No other assertion in these files is weakened or removed. The proof is the same as `SCHEDULING-SCOPE.md` section 5.5: a per-file list of every changed line, checked against this table.

| Test file and test | What changes | Why |
|---|---|---|
| `src/db/series-r1.integration.test.ts`, "publishing a weekly series of 6 … the first holds the address" | The address row's target is the series, not the first date | §12.250 address ruling |
| same file, "each date's own link: /e/<slug> finds that date; the first date's address finds the first; other dates have no address yet" | The address finds the series; `/e/<slug>` finds every date, the first included | same |
| `src/lib/events/pageLook.test.ts`, "the starting look: the host's choice, else the flyer, else light" | "the host's choice, else light" | §12.250 flyer ruling |
| same file, "the glow is the flyer's colours; with no flyer, the host's page colours" | Replaced by "no page reads the flyer's colours" (and, if the glow stays, "the glow is the page colours") | same |
| same file, "DARK: text keeps 4.5:1 over the glow …", "LIGHT: … over the tint …", "the dark glow keeps the hue …" | If the glow goes (section 5.6), these three are replaced by the same 4.5:1 checks on the flat page. If it stays, they are kept with page colours as input | section 5.6 |
| `src/db/page-look-134.integration.test.ts`, "the colours are worked out from the flyer at upload; a dark flyer starts dark" | The colours are still worked out at upload; the page starts Light | §12.250 flyer ruling |
| same file, "the host's choice is kept, and a new flyer brings new colours without changing it" | Kept; "new colours" asserts the stored palette only, not the page | same |
| `src/db/vanity-paths.integration.test.ts`, "exactly one target, and it must be a real event" | Exactly one of event or series, and it must exist | the new target column |
| `src/lib/commands/ai-permissions.test.ts`, the command count (25) and the table | 26, with `events.setSeriesPageStyle` NEVER | the new command |
| `src/db/scheduling-g6.integration.test.ts`, `scheduling-g7.integration.test.ts`, `series-r1.integration.test.ts`, cleanup only | Clean-up also deletes addresses by series. Fixture shape only, no assertion | addresses now point at series |

**Tests that mention addresses and are expected to need no change** are listed in section 8.3. Each still passes unedited, or the build stops and reports.

---

## 8. Showing single events are otherwise unchanged, and the tests R2 adds

### 8.1 Single events unchanged: how it is shown

1. **Checksums before and after:** `publishEvent.ts`, `runCommand`, `scripts/check-event-isolation.sh`, `ci-db-exclusions.txt` (empty), `src/lib/zoned-time.ts`, and `SCHEDULING-SCOPE.md`.
2. **Approved tests pass unedited** except those named in 7.2, including `publishEvent.integration.test.ts`, `eventPageTop.test.ts` (§12.244), `guestPage.test.ts`, `publish-rsvp-129`, `informational-a`, `my-events-143` and `t1-email-cancel`.
3. **A property test:** for a single event, the page view built by the R2 code equals the view built by today's code for every combination of title font, colour set and Light / Dark. It differs only in the parts section 7.1 names: the flyer-made look and the glow. A test fixes that list, so nothing else can differ.
4. **Her published page compared after normalising build ids** (CLAUDE.md, "Comparing a page across a deploy"), on a copy against the test database. Because the glow change is visible, it is shown before and after as captures, not compared byte for byte.
5. **Her development database fingerprint** before and after the build, read only, apart from the migration's own counted rows once she approves it.
6. **Captures** on a copy against the test database on port 3011, never 3010, with a made-up host.

### 8.2 New tests

**Unit tests (`npm test`, no database):**
- `src/lib/events/seriesPage.test.ts` (new):
  - the schedule line, one test per row of section 1.3, plus the year rule;
  - six rows then "Show all N dates";
  - rows: RSVP, "N spots left" at 5 and not at 6, "Full", "Closed", no capacity;
  - past and cancelled dates are not listed;
  - "No upcoming dates";
  - guest row and host row;
  - header buttons: guest "Share"; host "‹ My events" and "Share"; never "Edit event";
  - no flyer picture and no fixed RSVP button;
  - "N going" equals the guest-list count function.
- `src/lib/events/pageColors.test.ts` (new):
  - the four checks of section 5.3 over a grid of colours;
  - the derived secondary text and edge keep 4.5:1 whenever the four checks pass;
  - an unreadable choice is reported and never changed;
  - the three sets' values are exactly today's;
  - a one-colour "Choose your own" renders as today;
  - Light / Dark has no effect with "Choose your own";
  - the same page with any two flyer palettes gives the identical theme.
- `src/lib/events/eventPageTop.test.ts` (added to; existing assertions untouched):
  - "‹ All dates" only on a date in a series, leading to the series address;
  - its place in the guest and host rows;
  - a single event's row exactly as §12.244.
- `src/lib/events/myEvents.test.ts` (added to): every series date's "Manage" goes to its `/e/` link; a single event's card is unchanged.

**One new database test file: `src/db/series-page-r2.integration.test.ts`.** It runs on the disposable test database only and fails closed otherwise.
- **Addresses:**
  - `publishSeries` gives the address to the series and none to any date;
  - the address renders the series page;
  - every date's `/e/` renders that date, with no redirect;
  - a single event's `/e/` still answers 307 to its address;
  - a retired series spelling redirects to the series' ACTIVE address.
- **Database rules:**
  - exactly one target;
  - one ACTIVE address per series;
  - a series with an address cannot be deleted;
  - 20 concurrent claims of one address: exactly one wins;
  - two publishes of one draft: one series, one address.
- **`events.setSeriesPageStyle`:**
  - every date and every date's look row change together;
  - a failure injected after the third date leaves every date as it was;
  - AI refused, a stranger refused, nothing written; the owner succeeds;
  - the same style twice changes nothing;
  - unreadable colours are refused.
- **Single-date writers:**
  - `updateEvent` refuses page style on a date in a series and accepts the new colours on a single event;
  - `events.setPageLook` refuses a series date's draft and works unchanged for a single draft.
- **Colour CHECKs:** on events and drafts, only `#rrggbb`, and only with CUSTOM.
- **The series page reads:** upcoming dates only, capacity states, and "N going" against the guest list.
- **The migration's data steps, on a database built at the 44th migration and seeded:**
  - an R1 address moves to its series with nothing else changed;
  - an address on a non-first date makes it refuse;
  - dark-flyer drafts without a choice get "Dark";
  - light-flyer and no-flyer drafts get nothing;
  - drafts with a choice keep it.

  If seeding at the 44th migration cannot be done inside the CI job, this part runs as the rehearsal of section 6.2 and is recorded there instead. Its place is fixed in the build.

### 8.3 Existing database tests that mention addresses, expected unchanged

`publishEvent.integration.test.ts`, `event-drafts.integration.test.ts`, `informational-a.integration.test.ts`, `my-events-143.integration.test.ts`, `publish-rsvp-129.integration.test.ts`, `t1-email-cancel.integration.test.ts`, `vanity-first-visit.integration.test.ts`, `ai-authorization.integration.test.ts` and `event-gate-independence.integration.test.ts` (T1–T7, minimum 7).

---

## 9. CI

- **One new named suite** in the "event database and concurrency suites" job: "Events - series page (R2)", running `src/db/series-page-r2.integration.test.ts`. It uses the same TAP gate, its minimum is the number of tests the file holds when built, and it fails on any skip.
- **The new unit tests run in "typecheck and tests"** through `npm test`, as every unit test does.
- **`scripts/check-db-test-coverage.mjs`** will see the new file. It is named in the job, so the completeness check passes without touching `ci-db-exclusions.txt`.
- **Verification before the report:**
  - typecheck;
  - `npm test` with the guard;
  - the CI database job in a clean worktree, one heavy command at a time;
  - T1–T7;
  - test containers stopped afterwards.

  Nothing is rerun to get a pass.

---

## 10. Left to R3, R4, R5 and R6, and to later

| Phase | What it keeps from R2, and what it adds |
|---|---|
| R3 | One My Events card per repeating event, leading to the series page. Until then each date keeps its own card (section 2.5) |
| R4 | Stop repeating; cancel one date (a cancelled date drops off the series page's list, already handled by 1.2); add more dates (new dates appear on the series page with no change to it); restore a date |
| R5 | Edit one date or all, for every field other than page style. "Edit event" on the series page's host view comes with it. The series page's title, description and venue then follow the "all dates" edit |
| R6 | "This and following", after its nine questions are ruled. The series page needs nothing from it |

**Later build phases, before go-live (§12.243):**
- the host's page (R2-10), its own feature and chat;
- whether to stop working out flyer colours at upload, a cleanup of the upload route with no visible effect;
- changing an address (`changeVanityPath`), which will now have to handle series targets.

**Unchanged by R2:** automatic date replenishment for "Never end" stays on the roadmap as ruled in §12.248.

---

## 11. Decisions for her, each with a recommendation

1. **Light when the host has not chosen (5.1).** Recommended: yes.
2. **Light / Dark applies to the three sets only and hides with "Choose your own" (5.2).** Recommended: yes.
3. **The four readability checks; the draft saves, Publish is refused until it reads (5.3).** Recommended: yes.
4. **Existing pages keep the look they show today, by recording "Dark" where the flyer made them dark (5.4).** Recommended: yes.
5. **One page style per series, edited in one place for all dates (5.5).** Recommended: yes.
6. **No glow on any page, as drawn (5.6).** Recommended: yes.
7. **The address moves to the series by a new column (2.2), not by keeping it on the first date.** Recommended: yes.
8. **`events.setSeriesPageStyle` NEVER for AI; `updateEvent` stays ALLOWED_WITH_APPROVAL for the new colours (6.1).** Recommended: yes.
9. **This scope's small calls:**
   - "nearly full" is 5 or fewer places left;
   - "Closed" in place of the button;
   - "No upcoming dates";
   - "‹ All dates" after "‹ My events" in the host's row;
   - the schedule-line words of 1.3.

   Recommended: yes.

**Build order once approved:**
1. the migration, rehearsed on the test database;
2. her yes for her development database;
3. the commands;
4. the pages;
5. the editor;
6. the tests and the CI suite;
7. regression;
8. captures and evidence.

Each stop is reported, and nothing is merged or deployed.
