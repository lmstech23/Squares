# Slice B — the landing page and the editor: what was built, and what is owed

M1a slice B, authorized by addendum §12.52 and corrected by §12.53. It builds
the two screens that sit on top of the A2 draft foundation, and the engine
parity the editor needs the moment a draft becomes an event.

**The §12.53 corrections, and where each one lives:**

| Ruling | Correction | Where |
|---|---|---|
| 1 | The save payload sends only what changed, so an unchanged locked time zone stops refusing unrelated edits | `editorFields.ts` → "Only what changed" below |
| 2 | The flyer-to-event-page illustration restored; the title font tiles no longer clip; short, human-readable zone labels | `landing-start.tsx`, `editor.tsx`, `timezoneChoices.ts` |
| 3 | An end time earlier than the start is the next day | "Events that run past midnight" below |
| 4 | Partial save: accurate feedback, preserved section edits, a retry that does not repeat what landed | `savePlan.ts` |
| 5 | The approved wording; "Never mind" removed; confirmation only when the step holds entered information | `startNewEvent.ts`, `editorFields.ts` |

Approved sources: the mockup `daali-flyer-mockup-source-CURRENT-nov29.html`,
addendum §1.1, §2, §3.1, §3.2 (free case), §3.3 as limited by §12.4 and §12.5,
§3.4 as limited by D-8, §8, §12.3, §12.18, §12.49, §12.50 and §12.52; review
sheet Boards 1 to 4.

**No schema change and no migration.** Every column and enum this slice writes
was created by slice A and slice A2.

---

## The two pages

| Route | Screen |
|---|---|
| `/events` | The landing page (§2), with Board 1's "Continue your draft" and Board 2's creation-limit state |
| `/events/drafts/<draftId>` | The editor (§3.1–§3.4, §12.18), Board 3's sign-in prompt and save-failure message, and Board 4 when the draft is not reachable |

`/events/drafts/<id>` was not a free choice: A2 wrote it into the post-auth
allowlist (`src/lib/next-path.ts`) and branched on it in
`src/lib/post-auth-destination.ts` so that this slice would add a page and
nothing else. The landing page is its parent.

**`events` is now a reserved address.** Next matches a static route before the
dynamic `[vanity]` segment, so the day `src/app/events/` exists an organizer
holding `daali.app/events` would silently stop reaching their page.
`scripts/check-reserved-addresses.mjs` fails until the word is on the list, and
it is on the list in the same change that created the route.

---

## The landing page's illustration (§12.53, ruling 2)

The hero holds the approved flyer → arrow → event page illustration: the one
thing on the page that explains the product without a sentence. It was dropped
from the first implementation and is restored.

**With no photograph.** The mockup fills both panels with a sample flyer served
from its own blob store, which is not an asset this repository has and not one
this slice is authorized to add. The flyer panel uses the mockup's **own flyer
placeholder** — the same warm gradient and image mark it shows wherever a flyer
has not been read yet — so the layout, typography, colors and spacing are the
approved ones and nothing new was designed. The real cover arrives with the
upload slice, which is where flyers come from.

It carries **one label for assistive technology** and its panels are hidden
from it: a screen reader announcing "Sat, Dec 12 · 2 PM" from a decorative
sample would be announcing an event that does not exist.

## What the editor holds in M1a

| Step | Content | Source |
|---|---|---|
| First step | Event name; Date, Starts, Ends; Time zone; Venue name; Address | 3.1, 12.53 r3 |
| Tickets | The free case only: an informational "This is a free event" / "Guests can RSVP at no cost.", and the RSVP cap | 3.2, §8, 12.52 ruling 6 |
| Sections & VIP | Only when the organizer adds it. Sections, information-only. No VIP packages | 3.3, 12.4, 12.5, D-1 |
| Additional Info | The single "Add to your page" block in M1a | 3.4 as limited by D-8 |
| Page Style | Title font (Serif / Clean / Condensed) and Page colors (Navy and gold / Daali blue / Black and white / Choose your own) | 12.18, 12.53 r2 |

**The first step's wording follows the cover, not the source.** "Verify Details"
and "Review your event page." when a flyer is attached; "Event details"
otherwise. In slice B a `FLYER` draft has no flyer yet, because the upload is
slice D's, and §1.1 says the editor must not assume one. §12.52 ruling 8 settled
it: use the approved no-cover state when no flyer exists.

**The title font tiles are arranged to the width they are given** (§12.53,
ruling 2). Three fixed columns in the 280px rail left each tile about 56px for
a word that needs the best part of 80, and Serif and Condensed clipped by
different amounts — so the previews could not be compared, which is the only
thing they are for. Below `lg` the panel is full width and three fit
comfortably; in the rail they stack. Same typography, same colors, same
spacing.

**There is no Publish step and no phone Preview control.** Both belong to slice C
(§12.51 ruling 5, §12.52 ruling 8), and a step that leads nowhere is the
non-functional control the build handoff forbids.

**The "This is a free event" checkbox is hidden** (§12.52 ruling 6). M1a has no
ticket-type storage and no payments, so there was nothing behind it. The fact
remains on the screen as information.

---

## The recovery gap, and how it is closed

Before slice B the draft row was the only thing the editor could read. But
conversion happens at the **first complete save by a signed-in owner**, inside
that save's own transaction, and A2 never writes the draft row again — so an
editor that kept reading the draft would show an organizer their work as it was
at the moment of conversion and silently discard everything since.

§12.52 ruling 2 closed that. Now:

```
before conversion   the draft row is authoritative
after conversion    the event and its section rows are authoritative
```

- **Reloading the editor reads the event** (`findEditableEventForOwner`), not the
  frozen draft snapshot.
- **The URL does not change.** It stays the draft's, which is the address the
  allowlist and the sign-in prompt already carry.
- **"Continue your draft" offers both** an accessible unconverted draft and an
  owned, converted-but-unpublished event — the state an organizer is most likely
  to be coming back to.
- **A published event is finished work** and is not offered.

### The selection rule, when there is more than one

`chooseUnfinished` is total, and it has to be: two rows that tie must resolve the
same way on every render, or the landing page offers a different draft each time
it is reloaded.

```
1. the latest touchedAt wins      — what they were last doing
2. then the latest createdAt      — the newer piece of work
3. then the higher draftId        — never a coin toss
```

`touchedAt` is read from whichever row is authoritative: the event's `updatedAt`
once it exists, otherwise the draft's `lastSavedAt` (or `updatedAt` before the
first save), so the comparison is like with like.

An unpublished event with **no draft row** has no editor address in M1a and is
not offered. It is not lost; it is simply unreachable from here until a later
slice gives events their own editor URL.

---

## Event-side editing parity (§12.52, ruling 3)

Five columns existed from slice A but had no mutability entry and no patch field,
and `isMutable` answers **false** for a field it does not know. So after
conversion the editor could not change them at all:

| Field | Why it is editable again |
|---|---|
| `additionalInfo` | The one "Add to your page" block in M1a (3.4, D-8) |
| `titleFont`, `pageTheme`, `pageCustomColor` | Page Style (12.18) |
| `timezoneSource` | Whether the zone was derived or chosen (12.5, C-2) |

All four presentation fields stay mutable on a **published** event — an organizer
fixing a parking note or a colour on a live page is the ordinary case, and none
of them moves a commitment anybody made. The rules that do protect commitments,
`slug` and `timezone`, are untouched. `timezoneSource` follows `timezone`:
frozen once someone has RSVPed, because the two describe one decision.

**Validated before the write.** The `pageCustomColor` pairing rule is also the
database CHECK `daali_events_page_custom_color`, and a CHECK violation arrives as
a raw error rather than as a field an organizer can fix. `validateEventPresentation`
catches it first, using the allowed values exported from `draftValidation.ts`, so
the draft side and the event side cannot drift apart.

### Sections after conversion

`convertDraft` used to be the **only** writer of `daali_event_sections` in the
repository. `replaceEventSections` is the Sections step on a converted event:
organizer-only, the event row locked first, the whole list replaced in one
transaction, validated by the draft's own `validateDraftDetails` so the rules and
the error field paths are identical on both sides.

> **Whole-list replacement must be reassessed before paid section reservations.**
> In M1a sections are information-only (D-1): nothing references a section row,
> so replacing the list is exactly what editing the step means. The day a guest
> can reserve an 8-person section, a replace would delete the row their
> reservation points at. That milestone needs per-row edits with their own rules,
> not this command with a wider type.

**Why the lock.** A delete-then-insert pair run twice at once can interleave
under READ COMMITTED: the second delete re-evaluates its predicate after the
first commits and does not see the rows the first inserted, so the table ends up
holding both lists. `lockEventForSeating` — the project's one event lock — is
taken first. There is a test.

---

## The A2 obligations, discharged

| Obligation | How |
|---|---|
| A strong request key, generated in the browser | `crypto.randomUUID()`, in `requestKey.ts`. No `Math.random()` path: the server would refuse it, and a guessable key is a guessable draft |
| Kept for the length of the attempt, reused on retry | A holder, in memory only — never localStorage, the URL, a log or analytics. `retire()` is called once the draft is confirmed reachable |
| Retarget a save that returns `DRAFT_CONVERTED` | The editor adopts `details.eventId` and **replays the same payload** against the event. Dropping it loses what was just typed |
| "Success but no access" on a replayed create | A2 issues the cookie only if the derived token actually opens the returned draft, so a 201 can arrive with no usable cookie — and a client cannot read an HttpOnly cookie. A create is not believed until `GET /api/events/drafts/<id>` succeeds; a 404 discards the key and creates again, **once**, then stops at Board 4 |
| The section and styling commands | Above |
| The customer-facing rate-limit wording | Board 2, shown after a refused create. No probe endpoint: a read that reports how much of a rate limit is left is a surface worth not having |

---

## Protecting an anonymous draft (§12.52, ruling 5)

An anonymous draft holding saved work is never silently discarded. The CTA asks
first, in the approved words (`REPLACE_CONFIRM`), and dismissing preserves the
draft. Saying yes goes through A2's existing safe replacement — the create route
is handed the cookie's token hash as `replaceTokenHash` and replaces the old row
inside the same transaction, so there is never a moment with two drafts or none.

Signed-in organizers are **not** asked, because nothing is replaced: A2's create
route passes `replaceTokenHash` only for an anonymous caller.

**There is no dismiss control** (§12.53, ruling 5). "Never mind" was removed,
so the two approved actions are the whole dialog; dismissing is Escape or a tap
outside the card, and focus is kept inside while it is open — without the trap,
tabbing walks into the page behind a modal that covers it, and the first thing
back there is the CTA that opened the dialog.

**Removing the Sections step asks only when there is a decision.** A step
holding entered information is work, and removing it without asking is the
silent discard ruling 5 forbids; an empty step is not work, and confirming its
removal would be the unnecessary confirmation ruling 7 forbids. One function,
`sectionsHaveEntries`, decides both — and a freshly added row's quantity of 1
is a default, not something typed.

"Saved work" is read generously — `lastSavedAt`, or any field holding content.
One extra confirmation costs a tap; a missed one costs an organizer's event.

---

## Time zone (§12.52, ruling 7)

- The **device zone is the fallback**, applied only when the event has no zone at
  all, and stored as `AUTO`.
- The list is **comprehensive and editable**, from `Intl`, with the four US zones
  first so an organizer in Atlanta does not scroll past Africa/Abidjan.
- Labels are **short and human-readable** — "Eastern Time", not
  "Eastern Time — America/New_York" (§12.53, ruling 2). The IANA identifier is
  the option's value and what gets stored; it is never something an organizer
  has to read. Where a zone has no generic name the label is a **GMT offset**,
  the fallback 12.11 R-5 approved.
- **One option per label.** A comprehensive list holds a dozen zones that all
  read "Eastern Time", and printing the identifier was how they were told
  apart; collapsing them to the first id per label is what makes the readable
  label sufficient. The list fell from 418 options to 182.
  A stored zone is seeded in first, so it always has an option of its own and
  keeps its own id — otherwise a draft holding `America/Toronto` would match no
  option, the control would show the first entry, and the next save would move
  the event to it.
- There is **no "ET" line under the field** any more: the option now reads
  "Eastern Time", so the short form only repeated it (§12.53, ruling 7).
- A **manually chosen zone is never overwritten automatically**. No confirmation
  behaviour was ever approved, so there is none: a MANUAL zone simply stands.
  `mayAutoReplace` is the named rule, ready for the slice that adds city lookup.
- **City lookup and flyer-derived location are deferred** to their own slice. The
  approved first step has no city field; the city arrives with the flyer reading.

**The zone list is built after mount, deliberately.** Node's time zone data and
Chromium's are not the same list with the same names, so rendering it on the
server and again in the browser caused a hydration mismatch and React discarded
and rebuilt the tree. Until the effect runs the control holds exactly the saved
zone, which both sides render identically.

---

## Only what changed (§12.53, ruling 1)

`updateEvent` decides what may be written by the **keys** a patch carries:
every key is put to `immutableReason`. So a body that restates a locked field
is refused even when it restates it identically.

The editor used to send the whole form on every save. The moment one guest
RSVPed, the time zone froze — correctly — and froze Page Style and Additional
Info with it, which was not correct at all: an organizer fixing a parking note
on a live page was told the time zone cannot change.

`eventPatchBody(fields, saved)` now diffs the form against the state the event
actually holds and sends only the difference.

```
nothing edited          {}                      no request is made
a theme change          { pageTheme }           succeeds while the zone is locked
an actual zone change   { timezone, startsAt }  still refused, as it must be
```

**The rule is not weakened.** A real time zone change still arrives as a key
and is still refused; the regression test asserts both halves, and both are
CI guarantees required by name. `saved` moves forward only when a save lands,
which is also what makes the ruling 4 retry send one request instead of two.

A selection that re-picks the zone the event already has is not a change: it no
longer flips `timezoneSource` on its own, because that would be refused as a
time zone change over a selection that moved nothing.

## Events that run past midnight (§12.53, ruling 3)

The approved first step has one Date with a Starts and an Ends time. An event
from 10 PM to 2 AM is an ordinary party, not a mistake, so the day is worked
out behind the scenes:

```
end later than start     the same calendar day
end EARLIER than start   the next calendar day, in the event's own zone
end EQUAL to the start    the same day - and therefore refused
```

**Equal times are deliberately not overnight.** Reading 10 PM to 10 PM as a
24-hour event is a decision the organizer did not make. The end instant then
does not follow the start, and the engine answers with the field error it
already had: "End time must be after the start time."

**The day is a calendar day, not 24 hours.** `nextCalendarDate` does the date
arithmetic and `parseZoned` resolves that date's wall time in the event's zone,
so a DST transition between the two is accounted for: across the fall-back the
event runs five real hours, across the spring-forward four. Adding 86,400,000
ms to the start instant would have landed at 1 AM or 3 AM instead.

**No label, badge, extra date control or confirmation** — nothing on the screen
says "Ends next day" (§12.53, rulings 3 and 7). It reloads and saves again
without drifting, because the Date field holds the start date either way.

## Partial save (§12.53, ruling 4)

Once the draft has converted, the scalars are a PATCH on the event and the
sections are a PUT on their own route. **That stays** — sections are rows, and
a row list is replaced, not patched. What was wrong was the feedback.

| Before | After |
|---|---|
| A failed sections PUT reported "Your changes weren't saved." | The approved wording: "Your event details were saved, but your sections weren't. Please try again." |
| The retry re-sent the details that had already succeeded | The details patch is empty, so no PATCH is made at all |
| "Saved." appeared on the strength of one half | "Saved." only once everything pending has been saved |

Each half reports `saved`, `failed` or `skipped`, and `savePlan.ts` turns that
pair into the one message the organizer sees. `skipped` is not a failure: an
unchanged half has nothing to write. That is why `details: 'skipped'` with a
failed sections half is still the partial message — the details really are
saved, which is exactly why there was nothing to send.

The section edits are never discarded, so the retry is the same button.

## Testing

There is **no UI test harness in this repository** — no testing-library, no
jsdom, no Playwright — and §12.52 ruling 10 does not authorize adding one. So
every decision lives in a pure module with `node --test` coverage and the
components hold markup and handlers:

```
src/lib/events/unfinishedWork.ts    which work to continue, deterministically
src/lib/events/editorFields.ts      form state, wall clock to UTC, request bodies
src/lib/events/editorSteps.ts       which steps M1a renders, and their help lines
src/lib/events/saveOutcome.ts       every response branch
src/lib/events/startNewEvent.ts     the replacement confirmation decision
src/lib/events/requestKey.ts        the recovery credential
src/domain/timezoneChoices.ts       the zone rules
src/domain/eventPresentation.ts     the five fields, validated before the write
```

The database half is `src/commands/events/editor-parity.integration.test.ts`,
registered in CI as **M1a slice B editor** with a minimum of 27 and two named
guarantees the gate requires by name: the rollback case and the handoff case.

**What is not covered automatically:** rendered markup, click paths, focus order
and layout. Screenshots stand in for a harness this repository does not have, and
the visual acceptance is Daaliyah's.

---

## Owed by later slices

| Slice | Obligation |
|---|---|
| C | The guest-page renderer, both previews, and the Publish step — including the phone Preview control that takes Back's place in the bottom bar |
| D | The file picker, the reading, the unreadable-flyer page (2.1), wrong-file-type and file-size messages, and the city → IANA resolution that sets an `AUTO` zone |
| E1 | Publication, the page address and the live link |
| E2 | Free RSVP, the confirmation email, private RSVP management, the start-time cutoff — and the guest list with CSV export (§12.51) |
| Any slice | Webfont loading for the three title fonts. The Page Style panel names them with the mockup's own stacks and no webfont is loaded, so Serif and Condensed fall back today. The fonts matter when a guest sees the page, which is C's screen |
| C | The guest page must render an overnight event's two dates correctly — the instants are right (§12.53, ruling 3); showing them is C's screen |

## A note for whoever edits the middleware

`scripts/check-event-isolation.sh` prints a manual check for rule E3: confirm no
matcher in `src/middleware.ts` covers the Event paths. It does — the matcher
covers everything except static assets, `api/health`, `api/webhooks` and
`api/cron` — but **no gate applies to them**: `requiresSignIn` names only
`/host`, `/setup` and `/home`. What the Event paths get from it is a Supabase
session refresh on every request, which is the public-page concern already
documented as C-6 for slice E. Anyone narrowing or widening that matcher should
read this paragraph first.
