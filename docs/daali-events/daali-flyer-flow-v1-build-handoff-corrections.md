# Flyer flow V1 build handoff — corrections and decision log

**Read with:** `claude/daali-flyer-flow-v1-build-handoff.md`. **Where the two differ, this document wins.**
**Written:** November 21, 2026, in claude.ai. **Revision 3, same evening:** adds §6, the response to Claude Code's revised M1a plan and its mockup findings M1–M9.
**Status:** Corrections C1–C7 are facts from the repository and accepted. §3 records what Daaliyah has decided and what is open. Nothing here authorises code, a merge or a migration.

---

## 1. Corrections to the build handoff

The build handoff was written from the project specs without sight of the repository.

| # | The handoff said | The repository shows | Effect |
|---|---|---|---|
| C1 | §7: the engine has a public page `/e/[slug]` | No `src/app/e/`, no `src/app/events/`, no `/e/` route. API routes only | The guest page, both previews, the Publish step and the published page are **new construction** |
| C2 | §7, §8: vanity paths are chosen at publish | `publishEvent` generates the slug: slugified title plus a random 5-character suffix. `vanity-path-addendum.md` is not in the repo | The organizer-chosen address is **specified but not built**. In V1 scope: D-2 |
| C3 | §7, §8 call the model `Event` | The Events-path model is **`DaaliEvent`**. `Event` is the legacy board model | Read every "Event" in the handoff's data sections as `DaaliEvent` |
| C4 | "Read first" lists two docs | `daali-phase-0a-0d-plan.md` and `vanity-path-addendum.md` are project documents only. `README-0D.md` exists in the repo and should be read too | Daaliyah supplies the two project documents |
| C5 | §7: decide how a section counts against capacity | As built, a reserved section would count as zero | See D-7 |
| C6 | §5 rule 4: time zone is a gap | `DaaliEvent.timezone` is required with no default | Resolved in the mockup: see D-5 and §6 M1 |
| C7 | "See §12" for open decisions | They are in §13 | Section-number slip |
| C8 | §5 rule 4: "the mockup does not show a time zone field" | True on Nov 20. The field was added to the mockup on Nov 21 | The handoff sentence is out of date |

**Still not done:** comparing the handoff against the Nov 12 gap assessment. Claude Code cannot open it.

---

## 2. Changes required to the first draft M1a plan (all now reflected in the revised plan)

1. Trim slice A to what M1a displays. No reservation or payment tables.
2. Add the organizer-chosen page address (D-2).
3. Add drafts before sign-in (D-3).
4. Say when a real model replaces the fixture (D-4).

---

## 3. Decisions

### Made by Daaliyah, November 21

| # | Decision |
|---|---|
| D-1 | **Sections before payments exist:** the section and its price are **shown on the guest page as information, marked not yet bookable.** It is not a button and nothing can be reserved. This is a deliberate, named exception to F6, for M1a only. Wording not set; "Reservations opening soon" is a proposal. **This answers O-A.** It is neither "hide" nor "do not publish" |
| D-2 | **The organizer chooses the page address:** `daali.app/EventName`, per `vanity-path-addendum.md` Revision 4. Already documented as required at launch |
| D-3 | **Upload before sign-in: yes.** Anyone can upload and build the whole draft. Sign-in is required to publish or share. **This answers O-D** |
| D-6 | **Fundraising waits until Events is fully implemented.** Not an "Add to your page" option in V1 |
| D-10 | **Publishing requires sign-in always, and payment setup only when payment is expected** (the event sells tickets or sections). Payments are not built, so **M1a has no payment-setup gate and no stub of one** |
| D-12 | **Pricing is not advertised in the top navigation.** The organizer sees pricing at payment setup, before publishing. Landing page only; no effect on M1a |

### Recommended, not objected to, treated as accepted unless Daaliyah says otherwise

| # | Decision | Position |
|---|---|---|
| D-4 (O-C) | Vision model | Not chosen. Decided by a test on 20 to 30 real flyers, not by price. See §6 |
| D-5 (O-E) | Time zone | Suggested from the city, confirmed by the organizer, shown with the time. Publish blocked until confirmed. In the mockup |
| D-8 (O-F) | "Add to your page" in M1a | **Additional Info only.** The mockup lists nine options as plain text blocks; that is a mockup convenience, not the M1a scope |
| D-9 (O-H) | Nov 20 look everywhere on Events | Yes |
| D-11 | Seats required for sections | **A section appears to guests only when it has both a price and a seat count.** Recommended in response to M6; awaiting Daaliyah |

### Still open

| # | Question | Position so far |
|---|---|---|
| Q-2 (O-G) | Upload checks | Undecided. Proposed: file type and size limits, rate limits (needed because of D-3), and one line at publish confirming the organizer may use the image. Screening of image content deferred |
| Q-3 | The numbers in the anonymous-draft limits (§6) | Proposed by Claude Code. Awaiting Daaliyah |
| D-7 (C5) | How a section counts against capacity | Decide with M1b. Starting position: its full seat count |
| O-B | A-1, V-15, fees | Unchanged. Blocks M1b |

---

## 4. Mockup changes made November 21, awaiting Daaliyah's approval

- **Time zone** on the Build event page, with Confirm.
- **Choose your page address** on the Publish step.
- **Sign in to publish** sheet, with nothing about payment.
- **Demo opening** now plays by itself (sample flyer uploads, details are read). Demo only.
- **Landing page:** no buttons at the top, "See Demo" under the picture, tappable cards, Pricing removed from the navigation. Out of M1a scope.

Not in the mockup: the payment-setup step (D-10) and D-1's "not yet bookable" state.

---

## 5. What Claude Code has in place of the mockup link

`daali-flyer-mockup-source.html`, a prototype for labels and rules. **Not code to copy.** Plus screenshots from Daaliyah for layout. Where the mockup source and the documents disagree, report it and do not pick.

---

## 6. Response to Claude Code's revised M1a plan (evening of Nov 21)

### Slice order: accepted

A (trimmed schema) → A1 (page address) → A2 (drafts before sign-in) → B (draft-saving command, editor, time zone) → C (one guest-page renderer) → D (flyer reading, fixture only) → E (published page, publish guard, free RSVP). Folding the time zone into B is accepted.

### Findings on the mockup

| # | Finding | Ruling |
|---|---|---|
| M1 | The mockup has a time zone field, but offers four US zones as abbreviations while the engine stores IANA zones | **Accepted.** Store IANA. Map the city to a suggested zone. Offer a fuller list. The four abbreviations are a mockup shortcut |
| M2 | The mockup's page-address rules differ from the shipped slug | **Do not build from the mockup's rules or from the `addressKey` column idea.** Rev 4 governs, and it differs: the address is **its own table**, not a column on `DaaliEvent` (V2); the generated slug stays and keeps working (V3); matching is case-insensitive and hyphen-blind (V4); display casing is kept (V5); a path that has resolved publicly never goes to anyone else (V6); the page renders at the address with no redirect (V7); and **changing the address after publish is allowed**, with the old one forwarding, so it is not immutable. The reserved list in Rev 4 is longer than the mockup's. Wait for the document |
| M3 | Thumbnails on three screens crop the flyer, and every flyer box assumes 4:5 | **Accepted as a correction to the mockup.** F7 stands with no exceptions: store the upload's intrinsic width and height and size every flyer box from them. A thumbnail shows the whole flyer inside its box. The fixed 4:5 is a mockup shortcut because both samples are 4:5 |
| M4 | All nine "Add to your page" options exist as text blocks | See D-8. **Additional Info only in M1a** |
| M5 | The "Sections has no price" notice fires on events with no sections | **Accepted. Mockup bug.** Rule for the build: Sections is a step only when the flyer mentions sections or the organizer adds one. Notices about a step appear only when that step exists. The option list therefore needs a way to add Sections by hand |
| M6 | A price alone reveals the section; seats are optional | See D-11: recommended that both are required |
| M7 | No contradiction on F1, F2, F4, F6, F8, F9, F11 | Noted |
| M8 | No payment gate anywhere in the mockup | Correct under D-10 |
| M9 | Demo chrome on the guest screen | **Agreed. Do not build** the address line, "This is what your guests see", the sample-flyer switch, or any "demo only" text |

### O-A is answered, and it is not a two-way choice

The revised plan says trimming slice A leaves only "hide" or "do not publish", because F6 forbids a non-functional button. D-1 is a third answer: **show the section as information, not as a button.** That needs no reservation table and is consistent with trimming slice A. Slice E renders a priced section as a non-interactive block with the not-yet-bookable wording.

### Drafts before sign-in (A2): shape accepted, numbers awaiting approval

Accepted: a separate anonymous-draft record and not a `DaaliEvent` with no owner; the same draft input schema before and after sign-in; attaching at "Sign in and publish" through one idempotent command; reading a flyer once per uploaded image and storing the result; downsampling before sending.

Awaiting Daaliyah (Q-3): 7-day expiry extended on each save; one flyer per draft; 3 readings per anonymous session; 10 per IP per day; 20 per signed-in organizer per day; a daily spend ceiling.

One consequence to state plainly in the plan: if the cookie is lost, an unsigned draft is gone. The editor should say so before someone invests an hour in it.

### The real reader and its cost

The swap conditions are accepted, including "never invented a value" as a hard pass condition.

**The price table has not been verified here.** Check current prices on Anthropic's pricing page before Daaliyah decides. The conclusion does not depend on the exact figures: by the plan's own numbers a reading costs a few cents at most, so **accuracy on real flyers decides the model, not cost.** Run the real-flyer set against all the candidates and take the cheapest one that reads correctly and never invents a value.

"Opus as the build default" is a proposal, not a decision. No real model is called until D-4 is settled.

### Still needed from Daaliyah

`vanity-path-addendum.md` Revision 4 (the copy in the project root, not the older one under `claude/`); D-11; Q-2; Q-3; approval of the mockup changes in §4; screenshots for slice C; and a separate yes or no on the F-3 fix.
