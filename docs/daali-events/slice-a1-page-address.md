# Slice A1 — Page Address: what was built, and what is owed

Implementation note for M1a slice A1, built to `vanity-path-addendum.md`
Revision 4 under the rulings in the design addendum §12.11, §12.28 and §12.29.

This file records two things the code cannot: the decisions behind it, and the
obligations it deliberately leaves to later slices. **Nothing here overrides a
product decision** — where this and the addendum disagree, the addendum wins.

---

## What A1 contains

| Piece | File |
|---|---|
| Table and enum | `prisma/schema.prisma` → `DaaliVanityPath`, `DaaliVanityPathStatus` |
| Migration | `prisma/migrations/20261129120000_daali_m1a_slice_a1_vanity_paths/migration.sql` |
| Undo | the `undo.sql` beside it — not run by Prisma |
| Validation and normalization | `src/domain/vanity.ts` — pure, no Prisma, no Next |
| Claim, inside publish | `src/commands/events/publishEvent.ts` |
| Route | `src/app/api/events/[id]/publish/route.ts` |
| Reserved-address guard | `scripts/check-reserved-addresses.mjs`, `npm run check:reserved-addresses` |
| Tests | `src/domain/vanity.test.ts` (36), `src/db/vanity-paths.integration.test.ts` (10), `src/commands/events/publishEvent.integration.test.ts` (10) |
| Open items in shared code | `open-engineering-items.md` — **neither changed by A1** |

## The decisions, and where each comes from

**The address is claimed inside the publish transaction.** `runCommand` already
wraps `execute` in one `prisma.$transaction`, so the claim and the publish
commit together or not at all. There is no second command and no nested
transaction (§12.28, safeguards 2 and 3). A separately committed claim is
exactly how an address ends up owned by an event that never went live.

**The claim happens before the slug loop, and only once.** If the slug cannot be
assigned, the whole transaction rolls back and the address is released with it.

**The generated slug is preserved, not repurposed** (Rev 4 V3, §12.28 safeguard
4). `/e/<slug>` remains an independent, never-retiring way in; the vanity
address is an addition. This is also the one mitigation in `undo.sql`: dropping
every address does not make any event unreachable.

**Uniqueness is an insert, not a check** (Rev 4 §5). "Is it free? then take it"
races. The code inserts and lets the unique index decide.

**A collision is diagnosed after the rollback, never inside the aborted
transaction** (§12.29, correction 1). A unique violation aborts the PostgreSQL
transaction: every further statement answers `25P02` until a rollback, so the
question that decides what to tell the caller — *is this address this event's or
somebody else's?* — cannot be asked where the violation was caught. The claim
therefore throws a sentinel carrying only the kind of collision, and
`resolveClaimCollision` reads the answer afterwards, on `prisma`.

**The double click is answered with the truth, not an error.** Two publish
requests for the same event with the same address is the ordinary accident. The
second INSERT blocks on the unique index until the first transaction finishes,
then raises — so by the time the second request is answered the first has
COMMITTED, and the honest answer is the one the idempotent short-circuit at the
top of the command would have given a moment later: *your event is published, at
the address you asked for.* Both callers receive the same `ok` payload, read from
the same committed row. Telling the second caller "that address is already taken"
would send an organizer off to invent a second address for their own successful
publish. The event is checked FIRST for that reason; only once it is ruled out is
the address treated as another organizer's.

**`pathKey` is unique across ACTIVE and RETIRED together.** That is how V6 — a
path that has resolved publicly never goes to anyone else — becomes a database
guarantee. A partial index here would quietly free every retired address.

**Column naming is camelCase**, matching every other `daali_*` table, rather
than Rev 4's draft snake_case with `@map` (§12.28, safeguard 1). The Prisma
schema, the SQL, the CHECK and both indexes all use the same quoted camelCase
names.

**Three distinct error codes.** `VANITY_PATH_INVALID` (422),
`VANITY_PATH_RESERVED` (422) and `VANITY_PATH_TAKEN` (409). A typo, a reserved
word and somebody already holding the address are three different things for an
organizer to act on, so the Publish step must be able to tell them apart.

**The prefill returns null rather than inventing an address** (§12.11, R-3).
When a title yields nothing valid — too short, non-Latin, all punctuation, or it
normalizes onto a reserved word — the field is left empty and the organizer
types their own. A generated fallback would put a meaningless address on a
printed flyer.

## The reserved-address guard

Next matches a static route before a dynamic `[vanity]` segment. That protects
the app from organizers; it does **not** protect organizers from the app. The
day someone adds `src/app/rewards/`, every flyer printed with
`daali.app/rewards` stops reaching its event — silently, and after the paper
exists.

The guard therefore requires every top-level route and every applicable
`public/` entry to be reserved **already**. It compares **normalized** keys
(§12.28, safeguard 7), so `sign-in` is covered by `signin` and a future
`my-account` is caught by `myaccount`. It skips route groups (not URL
segments), private `_`-prefixed folders, dynamic `[…]` segments, and dotted
files — a dot is illegal in an address, which is what makes `landing.html` safe.

`src/domain/vanity.ts` is the single source of the list; the guard imports it
rather than keeping a second copy that could drift.

---

## Owed by Slice E

| # | Obligation |
|---|---|
| **T7** | A path on a draft event shows the holding page — never a 404 for a known path, never private state |
| **T9** | `/e/[slug]` 307s to the active vanity path; with none, it renders |
| **T11** | The address persists: an RSVP and a volunteer claim complete without the address bar changing. Canonical link and `og:url` equal the vanity address |
| **T12** | A differently-spelled request 307s to the exact `displayPath` |
| **`firstResolvedAt`** | Recorded **atomically on the first successful public resolution, and never overwritten** (§12.28, C-5). A1 creates the column and writes it never |
| **Session refresh** | The middleware matcher covers nearly everything, so every public vanity request runs a Supabase session refresh. Documented now, revisited in Slice E (§12.28, C-6) |

Resolution is page-based, not a middleware rewrite (§12.28, C-3), and the
`[vanity]` route is built **with Slice E** — there is no placeholder route
(§12.28, C-2).

## Deferred with the change-address capability

`changeVanityPath` is not built. **T5** (change after resolution; the old path
forwards) and **T6** (change before resolution; the old key is freed) are
deferred with it. `status`, `RETIRED`, `firstResolvedAt` and `retiredAt` are
retained so that work is an addition rather than a rewrite (§12.28, C-5).
Nothing in M1a produces a RETIRED row or writes `retiredAt`.

## Owed by a later slice — the availability check

**Rev 4 §5 specifies `GET /api/vanity/check?path=…`**, returning
`{ available, reason, normalized, suggestion }`, advisory only, with the claim
command remaining the authority. **It is not built in A1.**

Without it the Publish step cannot tell an organizer an address is taken until
they press Publish and the claim fails. A1 is still correct — the claim is the
authority and it refuses properly — but the organizer learns late.

**Owed by Slice E**, with the publish screen that consumes it. It is listed
there rather than in A1 because it is a UI affordance for a screen A1 does not
build, and because `checkVanityPath` already returns everything it needs.

## Two findings from the A1 review, recorded

**`runCommand` commits a returned failure**, and **the slug retry loop cannot
retry.** Both are in code every command shares, both are recorded in
`open-engineering-items.md` with the evidence and what is owed, and **neither was
changed by A1** (§12.29). What A1 does instead is never return a failure from
inside `execute`: it throws a sentinel the caller converts back, scoped to one
file. `publishEvent.integration.test.ts` pins the runner's current behaviour, so
if it is ever fixed the sentinel can be removed deliberately rather than found
later by someone wondering why it is there.

**`IDEMPOTENCY_KEY_CONFLICT` is structurally unreachable here.** The key is
recorded only on success; success means the event is published; and a published
event short-circuits before `runCommand` is reached. The protection it exists to
give is enforced instead by comparing the requested address to the active one:
asking to publish an already-published event at a *different* address returns
`CONFLICT`, never `ok`. Without that comparison the caller would be told `ok`
while nothing of theirs was claimed.

**A published event with no address cannot acquire one.** Any event published
before A1 has no vanity row, and A1 adds no way to claim one for it — claiming
happens only during publish, and changing is deferred. Dev holds **0** events,
so there are no such rows today, but it is a gap to close before any event is
published without an address.

## One existing suite had to be updated, and why

Publishing now requires an address (§12.11, R-3), so a publish request without
one is a 422. `src/lib/event-gate-independence.integration.test.ts` published
with an empty body, and four of its seven cases failed the moment the address
became required — **not a gate regression, a contract change**. Those tests now
send a unique, non-reserved address, the way the organizer's own Publish step
does; nothing about what they assert changed, and all seven pass.

It is recorded here because of how it was found: the first two A1 verification
runs never ran that suite, so the only thing that would have caught it was CI
on the PR. The suites a change can break are not always the suites it looks
related to.

## Required before public launch

**`releaseVanityPath` does not exist** (§12.28, C-1). Until it does there is **no
way to free an address** that is abusive, impersonating, or claimed by mistake —
not by the organizer, and not by an administrator. The repository has an admin
mechanism to build it on (`src/lib/admin.ts`, `DAALI_ADMIN_USER_IDS`), but that
variable is not currently set in the dev environment, so admin capability is
inert there today.

**The profanity and slur list is not supplied.** Rev 4 §4 requires one.
`checkVanityPath` and `isReserved` take it as an argument, so it can be passed
once it exists without this module growing an import or a hidden global. Until
then, only the route and structural reservations apply.
