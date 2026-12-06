# Completing the Daali Events module — phased plan

**Written for Daaliyah and the design session**, under addendum §12.89: "Once I
have verified the flyer functionality, our next priority is completing the
ENTIRE Events module as originally designed and approved… Development can be
phased, but the approved product scope cannot be reduced."

Nothing here asks whether an approved feature is in scope. Everything in
§§1–6 of the addendum, plus the mockup, is treated as a requirement. What this
document does is put the requirements in a build order, say what each phase
delivers, and name the migrations and authorizations each one needs.

Written against the code, not against a status table: the build state below was
read from `prisma/schema.prisma`, `src/commands/events/` and `src/app/events/`
on 6 December 2026, at head `566e017`.

---

## What is already built

| | |
|---|---|
| **Engine** | `DaaliEvent`, `DaaliEventDraft`, `DaaliEventSection`, `DaaliVanityPath`, `DaaliRegistration` (with `partySize` and one-live-per-person), `DaaliEventPerson`, `DaaliEventPersonAccessToken`, `DaaliSignupSheet` / `Slot` / `HelperSignup`, `DaaliNotificationDelivery`, `DaaliFlyerReadQuota` |
| **Commands** | create/update/convert/claim/delete draft, create/update event, publish, close, replace sections, attach flyer, begin flyer read |
| **Screens** | the landing page, the editor (details, tickets, sections steps), the unreadable-flyer page, the flyer image route |
| **Not built** | every guest-facing screen, the Publish step, the host's area, and five of the six "Add to your page" items |

The engine is ahead of the screens. Most phases below are therefore more
front-end than schema, and several need **no migration at all** — which is
worth knowing, because a migration is the step that needs your authorization
each time.

---

## Phase D2 — real flyer reading *(in progress)*

**Delivers** the real reader behind the existing interface, the model in
configuration, the spend reserved before each call and reconciled after, and
the comparison harness ready to run 28 flyers on Haiku, Sonnet and Opus.

Built and tested against the stand-in. Everything is in place; what remains is
not code.

| | |
|---|---|
| Migrations | **none** |
| Needs from you | **an Anthropic API key**, and **authorization to make real API calls**. Then the comparison run, to choose the model |
| Then | you verify accurate extraction and correct population yourself, as §12.89 requires |

---

## Phase C — the guest page and the previews

**Delivers** the first thing a guest ever sees, and the previews the editor
promises.

- The guest page at the event's own address (`daali.app/<name>`): the whole
  flyer, never cropped; title, date with time zone, venue, address; Additional
  Info; the Daali mark at the bottom (§4, §5.3).
- **Sections shown as information only**, under "Sections & VIP", with the
  approved line "Online reservations unavailable." (§8 item 11, D-1).
- Desktop and phone **previews from the editor**, and `Preview` in the bottom
  bar's phone position (§3.1).
- The **owner-only** "View guest list" link on the host's own event page,
  enforced server-side (§4, §12.6 P-1).
- Nothing incomplete shows to a guest (§4).

| | |
|---|---|
| Migrations | **none.** `DaaliEvent`, `DaaliEventSection` and `DaaliVanityPath` already carry everything this renders |
| Needs from you | a PR, then merge |
| Risk | low. It is read-only rendering of rows that already exist |

---

## Phase E1 — the Publish step, publishing, and the live link

**Delivers** the step that turns a draft into a live event.

- The Publish step: "Almost there!" / "Your event is ready", the checklist with
  a "Finish" link per unfinished item, and a row only for a feature the build
  has (§3.8, E-9).
- "Choose your page address" with `daali.app/` and the field (§3.8).
- The publish guard enforcing the capability rule in §1.5 (E-6).
- Sign-in required to publish, with the approved sign-in card copy.
- **"Your event is live!"**: green check, the flyer thumbnail, the event link
  with "Copy link" → "Copied", "View event page", and "View guest list" until
  the dashboard exists (§3.9).

| | |
|---|---|
| Migrations | **none.** `publishEvent` and `DaaliVanityPath` are built and tested |
| Needs from you | a PR, then merge |
| Open, needs a ruling | **"Share link" before the event is published** (§3.8 OPEN). The recommendation on record is that it works only once the event is live |
| Open, needs a check | **whether the existing sign-in supports Google** (§3.8 CHECK). If not, the approved card offers a button that cannot work |
| Carried from §12.87 | the sign-in page does not match the Daali colour theme. It belongs to the host application, and the design session proposed drawing one in the Events style as a separate change |

---

## Phase E2 — RSVP and the guest list

**Delivers** a guest actually getting on the list, and the host seeing who.

- The RSVP flow: quantity with inline − and +, at most 20 per order (E-4),
  "Continue" → "Your details" (Name, Email; **email required in M1a**) →
  confirmation (§3.2 free case, §4.1).
- The confirmation screen: "You're on the list!", "See you there, [first
  name].", what was reserved, "Confirmation sent to …", **"Add to calendar"**
  (a calendar file plus a Google Calendar link) and "Back to event", and the
  "Change or cancel RSVP" link (§4.1).
- One live RSVP per guest (E-5); changing means cancelling and RSVPing again.
- The **basic guest list with CSV export** on its own page, laid out like the
  Guests tab: counts, search, the four filters, and the Guest / Registration /
  Quantity / Status columns (§8 item 10, §5.2).

| | |
|---|---|
| Migrations | **probably none.** `DaaliRegistration.partySize`, `DaaliEventPerson` and the access-token table already exist. A `capacity` cap per event is on `DaaliEvent`. To be confirmed against the final screens before the phase starts |
| Needs from you | a PR, then merge |
| Not designed, and E2 is not complete without them | **the confirmation email itself**, and **the screens behind "Change or cancel RSVP"** (§4.1). The notification engine exists; the wording and the screens do not |
| Security note | the guest list is personal data — names and email addresses — and the CSV export is a bulk download of it. Owner-only, server-side, with no token-guessable address; worth stating explicitly in the plan for that phase |

---

## Phase F — the six "Add to your page" items

§3.4 lists **Volunteers · FAQs · Agenda · Parking · Photo gallery ·
Additional Info**. Additional Info is built. The other five divide by cost, not
by importance, so they can land in a sensible order rather than all at once.

### F1 — Agenda and Parking

Plain text boxes in the mockup, not designed further (§3.4). Cheapest items in
the whole module.

| | |
|---|---|
| Migrations | **one**, adding two text columns to `DaaliEvent` and `DaaliEventDraft` — or one JSON column for all the plain-text additions, decided when the phase starts |
| Needs from you | the migration, then a PR and merge |

### F2 — FAQs

Quick-add for Refund policy, Dress code, Re-entry policy and Bag policy;
Question/Answer cards with a trash can; "+ Add another question"; no grey hint
text inside the boxes (§3.6).

| | |
|---|---|
| Migrations | **one.** An ordered list of question/answer pairs per event and per draft |
| Needs from you | the migration, then a PR and merge |

### F3 — Volunteers

Tasks and Items, the Shifts toggle, shifts with Starts/Ends/"How many?",
"+ Add shift" (§3.5). The engine for this already exists —
`DaaliSignupSheet` / `DaaliSignupSlot` / `DaaliHelperSignup`, with the
concurrency proofs — and the guest side is a collapsible "Volunteer Sign-Up"
section that starts closed (§4). No RSVP is needed to sign up.

| | |
|---|---|
| Migrations | **probably one.** §3.5 carries a [CHECK]: the engine stores a shift as one slot with one start and end, so a task with several shifts is either several slots sharing a name, or a new "task" level above slots. **The design session's proposal:** several slots sharing a `taskName`, because it needs no new table, keeps the existing concurrency guarantees untouched, and makes "4 of 6 open" a count over slots — which is what the guest page shows |
| Needs from you | that proposal confirmed or changed, the migration, then a PR and merge |

### F4 — Photo gallery (promotion photos)

The Promotion Photos card: upload area, thumbnails with an X, "+ Add more";
these show on the guest page (§6.1).

| | |
|---|---|
| Migrations | **one**, for the photo rows |
| **Blocker** | **a storage bucket.** Flyers currently use a local store in development; `DAALI_FLYER_STORE=supabase` refuses by name because no bucket exists, and storage creation is not authorized. Promotion photos cannot ship without one |
| Needs from you | **authorization to create the storage bucket**, a storage allowance decision, the migration, then a PR and merge |

---

## Phase G — paid tickets, Sections as bookable, VIP packages

**Delivers** the money half of the editor and the guest page: ticket types with
optional early-bird pricing (§3.2), sections reserved by size and quantity
(§3.3), standalone VIP packages, and one combined order across all of them
(§4).

| | |
|---|---|
| Migrations | **several.** Ticket types with early-bird price and end date; VIP packages; an order and order-line pair; a reservation per section unit. This is the largest schema change left in the module |
| **Blocker, and it needs a ruling** | **how Events takes money.** There is no payment path in the Events domain, and `check:event-isolation` — the guard that keeps Events separate from the Board product — **fails any Events file that imports `stripe` or `@/lib/stripe`, or names the Board's Stripe and credit fields**. Verified in `scripts/check-event-isolation.sh`. That guard is deliberate and has caught real mistakes. Taking payments therefore needs a decision about where the payment code lives: a separate Events payment surface with its own webhook, the way merchandise was done; or an explicit, narrow exception in the guard. It is not a routine technical decision, because either answer changes the isolation rule you approved |
| Also needed | the fee model, refunds, and what happens to a paid order when a host changes a live event (§5.2 OPEN: "What a host may still change on a live event once guests have RSVP'd or bought") |
| Needs from you | the payment-architecture ruling first, then the migrations, then PRs and merges |

---

## Phase H — the host's area

**Delivers** "Your events" and the full event dashboard.

- **Your events** (§5.1): Upcoming / Drafts / Past, with the pills and the
  buttons each section gets, and "Create event". Selecting several events at
  once was built by mistake and is not to be rebuilt.
- **The event dashboard** (§5.2): the header, "Manage event" and "Duplicate
  event", and the Overview and Guests tabs — Event Snapshot (ticket and section
  revenue, paid tickets sold with a bar, free RSVPs), Tickets & Sections with
  "N of M remaining", and the full Guests tab that E2's page was laid out from.
- "Go to dashboard" on the published screen replaces "View guest list" (§3.9).

| | |
|---|---|
| Migrations | **none expected.** Both pages are queries over rows that exist by then |
| Needs from you | a PR, then merge |
| Depends on | E2 for the guest counts, and G for any revenue figure |

---

## Phase I — the Recap Gallery

**Delivers** everything in §6: the builder's Recap Photo Gallery card with its
four settings and the master toggle off by default; the Recap Gallery tab that
unlocks only after the event ends; the "Allow guest uploads" switch; Pending
Review with Approve/Reject and Approve all/Reject all; the checkbox selection
bar with Download, Share and Delete; one-way "Publish gallery"; the Guest link
row; the guest gallery page; and the guest upload sheet with its five-photo
limit, optional name and note, the permission notice and the optional
promotions checkbox.

| | |
|---|---|
| Migrations | **several.** Gallery settings, photos with a review state, guest submissions with the stored promotions choice, and storage accounting |
| **Blockers** | the same storage bucket as F4, plus a **photo allowance** decision (§6.5 OPEN) |
| **Security concern, and a real one** | guest uploads are **unauthenticated by design** — no Daali account, no email. That is an abuse surface: rate limiting per address and per event, a size and count ceiling enforced server-side, and **screening uploads for explicit content before they reach the host** (§6.5 OPEN, and the only one of those open items that is a safety question rather than a product question). A host should not be shown illegal or abusive images by a feature Daali built |
| **Designed but not buildable as written** | **"Invited guests only"** for Gallery Visibility. Daali has no invitations, so there is no way to recognise a guest without an account (§6.5 OPEN). Either the setting becomes "anyone with the link" only, or invitations get designed |
| Also open (§6.5) | whether guest social sharing can change after the event; what "Report a photo" does and what happens when a host ignores a removal request; what per-photo Share does for a guest; sending the link by text (needs phone numbers and consent); how long a gallery stays up |
| Needs from you | the storage authorization, the allowance decision, the "Invited guests only" ruling, the migrations, then PRs and merges |

---

## Phase J — the other ways to start

**Delivers** the three starts that are not "Upload a flyer" (§2):
**Describe your event** (§2.2), **Build it yourself** (§2.3), and **Copy a past
event / Duplicate event** (§2.4) — the last being the "Duplicate" button Past
events already carry in §5.1.

| | |
|---|---|
| Migrations | **none for Build it yourself**; Duplicate is a copy of rows that exist. Describe your event is a reading path like the flyer's, and reuses D2's reader, its limits and its $5 ceiling |
| Needs from you | a PR, then merge. Describe your event also draws on the real reader, so it needs D2 settled first |
| Note | §2.2 is decided but the editor already does not assume a flyer (§1.1), so most of the work is the entry screen and the reading prompt |

---

## The order, and why

```
D2  real reading            ← you verify it yourself (§12.89)
C   guest page + previews   ← no migration; the first thing a guest sees
E1  publish + live link     ← no migration; makes an event real
E2  RSVP + guest list       ← probably no migration; makes an event useful
F1  Agenda, Parking         ← one small migration
F2  FAQs                    ← one migration
F3  Volunteers              ← one migration; engine already built
F4  Promotion photos        ← BLOCKED on a storage bucket
G   paid tickets, sections, VIP ← BLOCKED on the payment ruling
H   host area + dashboard   ← no migration; needs E2 and G for its numbers
I   Recap Gallery           ← BLOCKED on storage; several open questions
J   the other three starts  ← needs D2
```

C, E1 and E2 come first because they finish the one flow that already half
exists and need **no migration between them** — which means no authorization
from you beyond a PR and a merge each. F4, G and I are listed where they are
because each is blocked on something only you can decide, and it is better to
know that now than to reach them and stop.

---

## What needs you, collected

### Authorizations
1. An **Anthropic API key**, and **authorization for real API calls** — D2.
2. **The comparison run** — D2. A full 28-flyer, three-model run reserves at
   most **$3.33** and will probably cost about **$1.64**, against the $5 daily
   ceiling. It fits, with little room on the day it runs.
3. **A storage bucket** — F4 and I.
4. **One migration per phase that has one**, by the project's own command.
5. **A merge per phase.**

### Rulings only you can give
6. **How Events takes money** (G). The isolation guard forbids Stripe inside
   Events by design; paid tickets cannot be built until that is settled.
7. **"Invited guests only"** (I) — Daali has no invitations.
8. **The photo allowance** (F4, I).
9. **"Share link" before publishing** (E1).
10. **What a host may change on a live event** once guests have RSVP'd or
    bought (§5.2 OPEN) — G and H.

### Genuine gaps in the design
11. **The RSVP confirmation email** — not designed, and E2 is not complete
    without it.
12. **The "Change or cancel RSVP" screens** — not designed (§4.1).
13. **Explicit-content screening of guest photo uploads** — a safety question,
    not a product preference (I).
14. **The sign-in page's colour theme** (§12.87 finding 6), and **whether the
    existing sign-in supports Google** (§3.8 CHECK) — both E1.

### Routine technical, decided between the sessions
15. The Volunteers shift model: several slots sharing a task name (F3),
    proposed above, stated here so you can change it rather than decide it.
16. Whether the plain-text additions share one JSON column or take a column
    each (F1).
