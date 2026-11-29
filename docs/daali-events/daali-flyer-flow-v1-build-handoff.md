# Daali Events V1 — flyer-to-event build handoff (for Claude Code)

**Status:** Mockup approved by Daaliyah on November 20, 2026 as the V1 build target. This document is the DOCUMENT step for that mockup. **No code, merge or migration starts until the execution plan in §11 is shown and approved.**
**Written:** November 20, 2026, in claude.ai, from the approved mockup and the project specs.
**Approved mockup (clickable, desktop and phone):** [Daali Events · See Demo flow](https://claude.ai/artifact/8QqDbgi2gCGAHkME7QqLRZ#play-Main)
**Read first:** `claude/daali-events-handoff.md` (branch, rollback points, working rules), `event-path-gate-independence.md` (rules E1–E4), `daali-phase-0a-0d-plan.md`, `README-0A.md` to `README-0C.md`, `vanity-path-addendum.md`.
**Supersedes:** `claude/daali-flyer-entry-points-draft.md` (Nov 19). Keep it for history only.

**Authority.** The mockup governs layout, wording and what each screen contains. This document governs behaviour and rules. The existing engine specs govern everything this document does not mention. Where §3 changes an earlier approved rule, §3 wins. When two sources disagree and §3 does not settle it, report the disagreement and do not pick.

**What I did not verify.** I did not re-read the Nov 12 gap assessment (L0–L7) while writing this, and I have not seen the repository since the Nov 18 handoff. Table and column names in §7 marked *proposed* are suggestions, not facts about the repo. Check both before planning.

---

## 1. The milestone

**M1: one real end-to-end flow.** A promoter uploads their own flyer, Daali drafts the event, the promoter fills in what is missing, previews the guest page, and publishes a working link.

**Acceptance scenario: Skyline.** A flyer that reads "Skyline All-White Day Party · Atlanta, GA · Sat Dec 12 2026 · 2PM to 8PM · Free entry with RSVP · Sections available".

1. Daali drafts: name, date, start and end time, city, free admission. It adds Tickets (free) and Sections under Steps. Sections reads "Add section price".
2. The promoter enters $300 per section, 8 guests, 6 sections.
3. The guest page shows RSVP (Free) and Reserve a section ($300 per section · Seats up to 8) together.
4. The promoter publishes and gets a link.
5. A guest opens the link and RSVPs free. Another guest reserves a whole section.

Step 5's second half takes money. See §9: it is blocked on a decision that is not made.

---

## 2. In and out of M1

| In | Out (later, or separate work) |
|---|---|
| Upload a flyer → draft | Describe your event (text to draft) |
| Build event page editor with Steps | Generating a flyer |
| Tickets step, Sections step, Additional Info | Tables, VIP package, Volunteers, FAQs, Agenda, Parking, Age requirement, Photo gallery as real features. In M1 they may appear as options only if they work; otherwise leave them off the list |
| Page style: title font and page colors | Explore events / marketplace (mockup under review separately) |
| Live guest preview (desktop) and full-screen preview (phone) | The public landing page and the See Demo walkthrough itself |
| View original flyer | Check-in, communications, dashboards |
| Publish step and a working public link | Waitlist, refunds, assigned seating |
| Free RSVP on the guest page (reuse 0B) | |
| Section reservation (see §9) | |

The "sample flyer" switch in the mockup is a review tool. It is not a product feature.

---

## 3. Decisions made Nov 19–20 that change earlier rules

| # | Decision | What it replaces |
|---|---|---|
| F1 | "This is a free event" is a quiet checkbox **on the Tickets step**. It is not shown on the Build event page. | Nov 12: the checkbox sits on the Build event page |
| F2 | **Tickets is always a step**, free or paid. It is where the checkbox lives. | Nov 12: no separate admission page |
| F3 | The flyer sets the starting value. Flyer says free → ticked. Flyer prints a ticket price → unticked, with that price filled in. With no flyer, the Nov 12 default (ticked) stands. | — |
| F4 | A step's details show **only when that step is selected**. The Build event page holds event details only. | Nov 12: all admission setup on the Build event page |
| F5 | Anything the flyer implies becomes a step automatically (Tickets, Sections). Anything the organizer adds from "Add to your page" becomes a step. | — |
| F6 | **The guest page and every preview show only what a guest can use.** No ticket button without a price. No Reserve a section without a price. No empty added sections. Setup prompts live in the editor. | — |
| F7 | **A flyer is never cropped.** It is shown whole, at its own proportions, everywhere. | Earlier mockups cropped the cover to a banner |
| F8 | The Publish step **is** the full guest page, tagged "Draft · not published", with Edit and Publish event. | Earlier Publish checklist screen |
| F9 | Guest buttons are a short name with the price beneath: "RSVP / Free", "General admission / $10", "Reserve a section / $300 per section · Seats up to 8". No other sub text. | — |
| F10 | The Events path says **Tickets**. The fundraiser rule against the word "ticket" stays in force on the fundraiser path only. | Open decision D6 in the Nov 19 draft |
| F11 | Typeface is Inter Tight; the product look is the Nov 20 landing direction (light, blue). | Cream, Lora and clay styling of the earlier Events mockups. **Confirm with Daaliyah before restyling anything already built.** |

F1, F2, F4 and F8 change the Nov 12 builder rules. The L1 Build event page specification has not been written yet; write it from this document and the approved mockup.

---

## 4. The flow, screen by screen

Reference the mockup for every label. Summary:

**Upload.** The organizer picks an image from their device. On a phone this is the system photo picker.

**Reading.** Daali lists what it found as it finds it.

**Draft editor.** Three areas:
- *Left:* Steps, then "Add to your page" (collapsible, closed by default, shows a count), then Page style with Title font and Page colors (each collapsible, closed by default, showing the current choice).
- *Middle:* the selected step.
- *Right (desktop only):* a live guest preview, visible on every editing step, updating on each change.

On a phone the order is Steps (a row that swipes sideways), the selected step, Page style, then a bar that stays at the bottom with **Preview** and **Save and continue**. Preview opens the guest page full-screen, labelled as a draft. "Back to editing" returns to the same scroll position and field with nothing lost.

**Build event page step.** "Here's your draft.", a "View original flyer" link, then Event name, Date and time, Location, Street address. Fields read from the flyer are marked "From your flyer". View original flyer opens the whole upload, uncropped, and closing it returns to the same spot.

**Tickets step.** The free-event checkbox. When unticked: General admission, price per ticket, how many.

**Sections step.** Marked "From your flyer" when the flyer mentions sections. Shows "Add section price" until a price exists. Fields: price per section, guests it seats, how many sections.

**Added steps.** Each has its own screen and "Remove from page". Additional Info is free text.

**Publish step.** The guest page in full. Notices above it name anything unfinished and link to the step that fixes it. A ticketed event with no ticket price cannot be published.

**Guest page.** The whole flyer, title in the chosen title font, date, place, the buttons per F9, description, then added sections that have content.

---

## 5. What Daali reads from a flyer, and what it never guesses

Put the reader behind one interface so the model can be swapped and tests can run without it.

```
readFlyer(image) → FlyerReading
```

*Proposed shape.* Every field is either a value read from the flyer or absent. Nothing is inferred into a value field.

```
FlyerReading {
  title?            string
  date?             { year?, month, day, weekday? }
  startTime?        "HH:MM"
  endTime?          "HH:MM"
  city?             string        // "Atlanta, GA"
  venueName?        string
  streetAddress?    string
  admission?        { kind: "free" } | { kind: "tickets", prices: [{ label?, amountCents }] }
  sections?         { mentioned: true, priceCents?, seats?, count? }
  otherText?        string[]      // lines that fit nothing above, e.g. "All-white attire"
  style?            { titleLettering?: "serif"|"sans"|"condensed"|"script", palette?: string[] }
}
```

**Rules.**
1. **Read, do not invent.** A value appears only if it is printed on the flyer.
2. **Never guessed:** section price, section seats, number of sections, ticket quantity, street address, end time. These stay empty and the editor asks.
3. **Year.** If the flyer prints no year, do not fill one silently. Offer the next date on which that day and weekday match, marked as needing confirmation.
4. **Time zone.** `Event.timezone` is required and is not taken from the browser. A flyer almost never prints it. **The mockup does not show a time zone field. This is a gap to resolve in the plan**, for example a suggested zone from the city that the organizer confirms.
5. **Provenance.** Each field Daali fills is recorded as from-flyer. Once the organizer edits it, it is the organizer's.
6. **Title font.** Daali cannot reuse the flyer's own font. It classifies the lettering and picks the closest from a small licensed set. The mockup uses Playfair Display, Inter Tight and Oswald; all are free to use commercially.
7. **Page colors.** A palette from the flyer is a starting suggestion. Button text colour is chosen for contrast against whatever colour is picked. The organizer can pick a preset or their own main colour.
8. **AI never publishes.** Reading ends at a draft.
9. **AI writes only through the draft-saving command interface**, with the actor recorded as the agent, as the engine already does for agent actions.
10. **Failure is a normal outcome.** An unreadable image, a non-flyer, or a reading with no title still opens the editor, blank, with the image attached.

**Not decided:** which vision model, what one reading costs, per-organizer limits, and whether anyone can upload before signing in. See §12.

---

## 6. Preview and guest page: one renderer

The side preview, the phone preview, the Publish step and the published page must be the **same component fed the same draft data**. The mockup deliberately uses one guest-page block in all four places. A separate preview implementation will drift, and F6 depends on them agreeing.

---

## 7. Data: what exists and what M1 adds

**Exists (Phase 0A–0D, on `integration/daali-event`, per the Nov 18 handoff):** `Event` with title, slug, description, startsAt, endsAt, timezone, venueName, venueAddress, status (DRAFT → PUBLISHED → CLOSED), capacity; `Registration` with party size and derived capacity; sign-up sheets; notifications; `runCommand` with idempotent replay; create, update, publish and close commands; public page `/e/[slug]`; vanity paths chosen at publish.

**M1 needs (all *proposed*, to be designed in the plan):**

| Need | Notes |
|---|---|
| Page content on the event | Flyer image reference, title font choice, page colors, the free-event flag. The Nov 18 handoff already lists a migration for photos, theme, branding and the free-event flag |
| Flyer storage | Original upload kept whole. Size and type limits. Private until the event is published |
| Field provenance | Which fields came from the flyer and which the organizer has confirmed or changed |
| Ticket types | Name, price, quantity. One type in M1 |
| Sections | Price per section, seats, count or labels, and which are reserved. Reserved whole, by one person |
| Added sections | An ordered list of titled text blocks on the event. Additional Info is one |
| A draft-saving command | The single interface manual editing and flyer reading both use. This is the first L1 task in the Nov 18 handoff |

**Section reservation and concurrency.** Two people must never hold the same section. 0C's positional-claim model (a unique index on slot and position, no lock, no counter) is the proven pattern in this codebase for "one of N, each individually held". Evaluate reusing it before designing something new.

**A section is not an RSVP.** A reserved section admits up to its seat count. Decide in the plan how that counts against `Event.capacity`, and say so explicitly.

---

## 8. Reuse, do not rebuild

- Free RSVP is Phase 0B. The guest page's RSVP button uses `registerForEvent`.
- Publishing uses the existing publish command and the vanity path step.
- Every write goes through `runCommand`.
- Notifications use the 0D outbox.

---

## 9. Payments: the blocker inside M1

"Free RSVP and paid sections work together" requires taking money for a section. As of the Nov 18 handoff:

- **Payment architecture (A-1) is undecided** and the Stripe questions (V-15) are outstanding.
- The standing instruction is **no financial architecture on unverified assumptions**, and free-event engineering proceeds independently.
- `event-path-gate-independence.md` requires that a free event can be created and published with no Stripe account and no payment preference.

**So M1 is planned in two parts.**

| Part | Contains | Blocked? |
|---|---|---|
| **M1a** | Upload → draft → edit → preview → publish → working link → free RSVP. Sections are configured, priced and shown on the guest page | No |
| **M1b** | A guest pays for and holds a section. Paid tickets | **Yes, on A-1 and V-15** |

**Decision needed from Daaliyah before M1a ships:** what the Reserve a section button does on a published page while M1b is blocked. Options: (a) hide it until payment exists, which is consistent with F6; (b) hold a section without payment and let the organizer collect, which needs its own rules and is not approved; (c) do not publish events with sections until M1b. Do not choose silently.

Fees are not designed. The mockup shows the section total as a flat price with no fee line.

---

## 10. Isolation from the live boards

All standing rules in `claude/daali-events-handoff.md` apply. In particular:

- Work on branches into `integration/daali-event`. **Never push to `main`**; every push to `main` deploys production.
- **Never contact the production database.** Dev migrations only through the guarded `npm run db:deploy`, one at a time, each separately approved.
- Rules E1–E4 hold. No file on the Event path imports `getHost`, reads `hosts`, or references payment preference, board credits or Stripe fields. The isolation guard in CI must keep passing, and new Event paths are added to its scan list.
- No change to any Board, Game Day, legacy fundraiser or merch file. If one seems necessary, stop and report.
- Each change on its own branch and pull request, tested in CI, shown, then applied by fast-forward.
- New database test files must be added to the CI job by hand (open item F-5).

---

## 11. First actions for Claude Code

**Read-only first. Then a plan. Then wait.**

1. Confirm the branch state against the Nov 18 handoff: `integration/daali-event` head, CI green, the four Event migrations on dev.
2. Read this document, the approved mockup, and the Nov 12 gap assessment. List every place they disagree.
3. Inventory what M1 can reuse and what is missing, file by file.
4. Produce the **M1a execution plan**: slices in order, the branch for each, the migration for each with its undo, the tests for each, and the rollback point. Include how the time zone gap (§5 rule 4) and section capacity (§7) are handled.
5. Stop and present the plan for approval.

**Suggested slice order for M1a** (adjust in the plan):

| Slice | Contents |
|---|---|
| A | Page content, flyer storage, provenance, ticket type, sections, added sections: schema and migration only |
| B | Draft-saving command; the editor with Steps, Tickets, Sections, Additional Info; manual path working end to end |
| C | One guest-page renderer; desktop preview, phone preview, Publish step |
| D | Flyer upload, `readFlyer` behind its interface with a fixture mode, draft filled from a reading, View original flyer |
| E | Publish to a working link; free RSVP on the new guest page; Page style applied to the published page |

Slice D depends on the model decision in §12. Slices A to C and E do not.

---

## 12. Acceptance tests for M1a

1. **Skyline, fixture reading.** The draft has the name, date, times, city and free admission, with Tickets and Sections as steps, and no section price.
2. **Nothing guessed.** Section price, seats, count, street address and ticket quantity are empty after reading.
3. **Truthful preview.** No Reserve a section button until a price is saved; it appears when $300 is entered and shows seats when 8 is entered.
4. **Additional Info** appears in the preview only once it has text and disappears when removed.
5. **Paid flyer.** A flyer printing "Tickets: $10" yields an unticked free-event box and a $10 ticket type.
6. **Publish guard.** A ticketed event with no ticket price cannot be published, and the Publish step says why.
7. **Preview keeps the draft.** Opening any preview never changes the event's status.
8. **Phone preview round trip.** Scroll position and typed values survive opening and closing the preview and the original flyer.
9. **Whole flyer.** The flyer is never cropped on any screen at any width.
10. **Same renderer.** The published page matches the last preview.
11. **No host record.** A user with no `hosts` row and no payment preference completes the whole M1a flow (T1 in the gate-independence spec).
12. **Isolation guard passes** with the new paths in its scan list.
13. **Unreadable upload** opens a blank draft with the image attached.

---

## 13. Open decisions

| # | Decision | Owner |
|---|---|---|
| O-A | What Reserve a section does before payments exist (§9) | Daaliyah |
| O-B | A-1 payment architecture, V-15 Stripe questions, and fees | Daaliyah |
| O-C | Vision model, cost per reading, limits per organizer | Daaliyah, with a cost estimate from the plan |
| O-D | Upload before sign-in, or sign-in first | Daaliyah |
| O-E | Time zone: how it is set when the flyer does not print one | Plan proposes, Daaliyah approves |
| O-F | Which "Add to your page" options ship in M1 beyond Additional Info | Daaliyah |
| O-G | Organizer confirms they may use the uploaded image; checks on uploads | Daaliyah |
| O-H | Whether the Nov 20 look (F11) replaces the earlier Events styling everywhere | Daaliyah |
| O-I | How well reading works on real flyers. Needs a test set of real flyers before launch | Build |

---

## 14. Not in this handoff

Explore events and the Atlanta marketplace, including curated outside events. That mockup is under review and has no approved behaviour yet. Do not build toward it.
