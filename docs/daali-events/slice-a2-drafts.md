# Slice A2 — Drafts Before Sign-in: what was built, and what is owed

Implementation note for M1a slice A2, built to the rulings in the design
addendum §12.2 (E-1), §12.4, §12.5 (C-7), §12.6, §12.7, §12.11, §12.41 and
§12.42.

This file records two things the code cannot: the decisions behind it, and the
obligations it deliberately leaves to later slices. **Nothing here overrides a
product decision** — where this and the addendum disagree, the addendum wins.

---

## What A2 contains

| Piece | File |
|---|---|
| Tables and enum | `prisma/schema.prisma` → `DaaliEventDraft`, `DaaliAnonDraftQuota`, `DaaliEventDraftSource` |
| Migration | `prisma/migrations/20261130220000_daali_m1a_slice_a2_drafts/migration.sql` |
| Undo | the `undo.sql` beside it — not run by Prisma |
| Versioned details | `src/domain/draftDetails.ts` — pure |
| Draft-tolerant validation | `src/domain/draftValidation.ts` — pure |
| Completeness | `src/domain/draftReadiness.ts` — pure |
| Token and the one expiry helper | `src/domain/draftToken.ts` |
| Authorized reads, the row lock, cleanup | `src/db/eventDrafts.ts` |
| The per-IP creation limit | `src/db/anonDraftQuota.ts` |
| Commands | `src/commands/events/{createDraft,updateDraft,claimDraft,deleteDraft}.ts` |
| The handoff | `src/commands/events/convertDraft.ts` — not a command, and not a route |
| Cookie and trusted address source | `src/lib/events/draftSession.ts` |
| The claim hook | `src/lib/events/claimDraftForSession.ts` — Events path only |
| Routes | `src/app/api/events/drafts/route.ts`, `.../drafts/[draftId]/route.ts`, `src/app/api/cron/expire-drafts/route.ts` |
| Shared auth, three changes | `src/lib/next-path.ts`, `src/lib/post-auth-destination.ts`, `src/app/auth/callback/route.ts` |
| Limits, in one place | `src/domain/draftLimits.ts` |
| Bounded body reader | `src/lib/events/requestBody.ts` |
| Tests | 66 unit, 82 integration (77 + 5) |

**No pages.** A2 builds no screens (§12.42, ruling 7). There is no placeholder
editor and no placeholder landing page.

## The decisions, and where each comes from

**The draft record holds the work; the event is created at the first complete
save that has an authenticated owner** (§12.2 E-1 as refined by §12.42, ruling
2). `daali_events` requires a title, a start and a time zone, and
`organizerUserId` is a Supabase user id with no null (rule E1). An anonymous
organizer may fill in every detail; there is simply nobody to record as the
owner until they sign in, and **no placeholder identity is ever invented** — a
CHECK says so in the database.

**Conversion happens inside the request that completes the draft**, never in a
second one: a complete save by an owner, or the claim of an already-complete
anonymous draft. A tab that closes between two requests cannot leave an event
uncreated.

**The row lock is the mechanism; the unique `eventId` is the backstop**
(§12.41, ruling 2). `SELECT … FOR UPDATE` on the draft row is taken first by
every write path — save, claim, replacement, conversion, delete — so they
serialize. A unique column alone could not help: two concurrent attempts would
insert two *different* events and then race to stamp the draft, and the loser
would overwrite rather than collide.

**`runCommand` is unchanged, and worked around the way A1 worked around it.**
An interactive Prisma transaction commits when its callback resolves, and
`runCommand` returns a failed result normally — so anything written before a
returned failure is committed with it (open engineering item 1). Every A2
command therefore validates before writing and **throws** a sentinel for any
failure discovered after a write. The scope of the workaround is these files.

**Exactly one ownership mechanism, not at least one** (§12.42, ruling 5).
`num_nonnulls("ownerUserId","anonTokenHash") = 1`. The claim is one statement
that assigns the owner, retires the token hash, clears the expiry and records
the timestamp, so a stale cookie has nothing left to match — in the database,
not by convention.

**Seven days from the last successful save, in both halves.**
`draftLifetime()` derives the row expiry and the cookie `Max-Age` from one
timestamp. A save refreshes both; a read refreshes neither.

**Expiry is applied on every read and write**, so an expired anonymous draft is
unreachable whether or not cleanup has run. The filter is
`"expiresAt" IS NULL OR "expiresAt" > now()` — a claimed draft has NULL there,
and a bare `> now()` would hide every signed-in draft, because a NULL
comparison is NULL rather than true.

**A replacement is create-then-discard, in one transaction** (§12.41, ruling 4).
Starting again from the landing page gives a clean row — nothing inherited —
and the previous *unclaimed anonymous* draft is deleted only after the new one
exists. A failure rolls back and the organizer keeps what they had. A claimed
draft is never discarded.

**`ON DELETE CASCADE`, not `RESTRICT`.** The host area's trash can must be able
to delete an eligible draft event, and the draft row goes with it rather than
becoming an orphan (§12.41, ruling 3). A1's `RESTRICT` on a claimed address is
untouched, so a published event still refuses deletion.

**Only `FLYER` is accepted** (§12.42, ruling 4). The enum carries all three
approved entry paths so the later two are an addition rather than a rewrite; the
server refuses `DESCRIBED` and `MANUAL` today. Correcting an uploaded flyer's
details by hand is part of Flyer-to-Event, not a separate entry path.

**Typed columns plus one versioned JSONB field** (§12.41, ruling 6). Every
scalar the M1a editor writes has a mirrored column, so conversion is a copy and
the field mapping is checked column by column in the tests. `details` holds the
one shape that becomes rows — sections — validated strictly on every save: an
unknown key or an unsupported version is rejected, never stored.

**The claim runs only on the Events path** (§12.42, ruling 5):
`claimDraftForSession`, called from the draft route handlers. Nothing in
`/auth/callback`, the middleware, or any Board or Game Day flow calls it.

## The per-IP creation limit

**30 anonymous creations per IP per UTC day**, configurable through
`ANON_DRAFT_CREATES_PER_IP_PER_DAY`, signed-in organizers exempt. Separate from
the flyer scan limits in §12.7.

- The trusted address comes from `x-vercel-forwarded-for`, then `x-real-ip`.
  **`x-forwarded-for` is deliberately not read**: any client can send it, and
  believing it would let one machine mint unlimited buckets.
- With no platform header the caller is bucketed as `unidentified`, which is
  **stricter** than per-address counting, never an exemption.
- Only an HMAC of the address is stored, under `ANON_DRAFT_IP_HASH_SECRET`. The
  raw address is never written to the database, a log or an error message.
- A missing secret **throws**; a malformed limit falls back to 30. Neither can
  silently disable enforcement.
- Check and increment are one `INSERT … ON CONFLICT … RETURNING`, so concurrent
  requests cannot both take the last slot. A refused attempt rolls its own
  increment back and stays refused, because the committed count is already at
  the ceiling.
- Refusal is `RATE_LIMITED`, returned through the ordinary command-failure shape
  with **HTTP 429**.

**Cleanup deletes expired anonymous draft rows only** (§12.42, ruling 7), from a
`CRON_SECRET`-guarded endpoint that fails closed when no secret is configured.
**It deletes no images**: A2 has no upload.

## The §12.43 corrections

**The cover belongs to the upload slice, not to a draft save** (ruling 1). A2
accepts **no** cover field from a browser: `coverImageUrl`, `coverImageWidth`,
`coverImageHeight` and `coverSource` in a request body are refused with 422
naming the field, rather than quietly dropped, so a client that thinks it set a
cover learns that it did not. The columns stay in the schema and conversion
carries them, which is tested through the path the upload slice will use — a
server-side write. The draft's CHECK now **mirrors `daali_events_cover_complete`
statement for statement**: all four columns together with positive dimensions,
or all four null. The first version only paired the two dimensions, which was
looser than the event's and would have let a draft hold an address with no
dimensions, pass every save, and then fail at conversion with a raw database
error on every later save.

**Every accepted field is bounded** (ruling 2), with the bounds in
`src/domain/draftLimits.ts` and split there into two kinds:

| Product, reused from the approved design | |
|---|---|
| title | ≤ 140 (`validateEventDraft`) |
| capacity | ≥ 1 (`validateEventDraft`) |
| section guests / quantity | ≥ 1 (the slice A CHECKs) |
| section price | ≥ 0 (the slice A CHECK) |
| sections per draft | ≤ 50 |

| Safety, proposed by this round — not product rules | |
|---|---|
| venue name / address | ≤ 200 / ≤ 300 |
| description / Additional Info | ≤ 5,000 each |
| time zone / cover URL | ≤ 64 / ≤ 2,048 |
| capacity | ≤ 1,000,000 |
| section guests / quantity | ≤ 10,000 each |
| section price | ≤ 100,000,000 (one million dollars, in cents) |
| details document | ≤ 65,536 bytes |
| request body | ≤ 131,072 bytes, refused with 413 before it is parsed |
| dates | 2000-01-01 .. 2100-01-01 |

They exist because an unauthenticated visitor can write these rows and every
numeric column is a PostgreSQL `integer` — a value past its range arrives as a
raw database error rather than a field an organizer can fix. Each is set far
above anything the approved design asks for, so **no approved flow can reach
one**: the fifty-section maximum is still accepted in full, and a two-character
title still saves.

**A retry after a lost response now recovers a working cookie** (ruling 3). The
create route used to mint a new random token on every request, so a retry with
the same idempotency key replayed the first draft's id with a cookie that did
not match it — the draft stayed unreachable, which is the opposite of what
idempotency is for. The token is now **derived** from the request key:

```
token = HMAC(ANON_DRAFT_TOKEN_SECRET, 'daali-draft-token:v1:' + requestKey)
```

(§12.44 moved this to its own secret and made a strong key mandatory — below.)

the same derivation `accessToken.ts` uses for participant links, and for the
same reason: idempotent issuance with no secret at rest. A retry returns the
same token, the recovered cookie opens the draft it names, no second draft is
created and no second allowance is consumed. An anonymous create without a strong
key is refused outright (§12.44); there is no random fallback, because a token
nobody can reproduce cannot survive a lost response. **No plaintext token is stored** —
not in the row, not in the recorded command result, not in a log; only its
SHA-256 is kept, and a test asserts both.

**One clock** (ruling 6). The application's `now` — `ctx.now ?? new Date()`,
injectable for tests — decides the expiry, the claim timestamp, the
successful-save timestamp and the UTC quota window. No A2 statement reads the
database's `now()`; three that did were corrected. The cookie's `Max-Age` and
the row's `expiresAt` come from that one instant through `draftLifetime`, and a
test asserts the row's expiry is exactly the cookie's lifetime past the save.

**Migration history is not edited** (ruling 5). The undo script no longer tells
an operator to delete a `_prisma_migrations` row. It states what it is for — a
disposable database that is rebuilt by replaying the chain — and that on a
tracked database migrations are forward-only, with a new approved migration as
the way back rather than a history edit or `migrate resolve`.

## The §12.44 corrections

**A retry survives a network change** (ruling 1). `runCommand` matches a retry
on the hash of the `input` it is given, and the address hash was in it — so a
phone moving from Wi-Fi to cellular looked like the same key with different
data and got a **409**, the one case idempotency exists to serve. The command
now hands the runner only what makes the request *this* request — the entry path
and the request key's digest — and reads the address inside `execute`, where the
quota still counts by network. The shared runner is untouched.

**The request key is a recovery credential, and is treated as one** (ruling 2).
The browser token is derived from it, so whoever holds the key can recover that
draft:

- An anonymous create **requires** a strong key: a canonical UUIDv4, or at least
  32 URL-safe characters with at least 12 distinct ones. Anything UUID-shaped is
  held to v4, so the nil UUID and v1 keys are refused; the diversity floor
  refuses `A` thirty-two times. Missing, malformed and weak keys are refused
  with 422 before any row exists.
- **No random fallback.** A token that cannot be reproduced cannot survive a
  lost response, which is the whole point.
- The runner is given **`sha256('daali-draft-request-key:v1:' + key)`**, never
  the key: `runCommand` records `idempotencyKey` on the execution row, and the
  raw key can mint the cookie. A test asserts no row exists under the raw key.
- **A cookie is issued only if it actually opens that draft.** A replay returns
  the first create's answer, which may be stale — the draft may have been
  claimed, deleted or expired — so the derived token is checked against what is
  live before it is set. Three tests cover those three cases; none regains
  anonymous access.
- A signed-in create needs no key: its draft is reached by ownership.

**Malformed save bodies change nothing** (ruling 4). Unparseable JSON used to be
read as `{}`, which made a corrupted request a successful empty save — it
refreshed `lastSavedAt`, slid the expiry seven days and re-issued the cookie.
It is now **400 `MALFORMED_BODY`**, and a test asserts the fields, both
timestamps, the expiry and the cookie are all untouched. An empty body is still
a legitimate no-op save.

**A body that cannot be READ is refused too** (§12.45). `req.text()` rejects
when the request stream errors — a dropped connection, a truncated upload, a
client that went away mid-body — and that rejection used to fall through as
`{}`, one step before the malformed-JSON check that §12.44 fixed. So a
half-arrived request was a successful empty save: it refreshed `lastSavedAt`,
slid the expiry seven days, re-issued the cookie, and on create it made a
draft. It is now **400 `MALFORMED_BODY`**, with the same guarantee as the
other two: a request Daali could not read changes nothing. There are three
ways a body can be unusable — too large, unreadable, or not an object — and a
test covers each.

**Two secrets, not one** (ruling 5). They were briefly the same value, which was
wrong: the token secret is a recovery credential, the address secret only salts
a hash nobody can act on, and one key with two jobs means rotating it for one
reason takes the other with it.

| Variable | Required | What it does |
|---|---|---|
| `ANON_DRAFT_IP_HASH_SECRET` | **yes**, ≥32 chars | keys the stored address hash for the per-IP quota |
| `ANON_DRAFT_TOKEN_SECRET` | **yes**, ≥32 chars | derives the anonymous draft token from the request key |
| `ANON_DRAFT_CREATES_PER_IP_PER_DAY` | no | the limit; a malformed value falls back to 30, never to unlimited |
| `CRON_SECRET` | for cleanup | the cleanup endpoint refuses everyone without it |

Both secrets **fail closed**: a missing or short value makes anonymous draft
creation fail rather than falling back to an unkeyed hash or a limit nobody
enforces. Neither is generated or stored in this repository.

**Rotating `ANON_DRAFT_TOKEN_SECRET`:** cookies already issued keep working,
because what is stored is the hash of the token the browser holds. What stops
working is **retrying an older create** — the same key now derives a different
token, so a browser that lost its response cannot recover that draft. The draft
is unharmed and still expires on its own schedule. Rotate when outstanding
retries do not matter, or accept that window.

## Owed by the editor slice: generating the request key

The editor must send an **`Idempotency-Key` on every anonymous draft creation**,
generated with a cryptographically secure source — `crypto.randomUUID()` in the
browser is exactly right — and **kept for the length of that attempt** so a
retry after a lost response can present the same one. It is a recovery
credential: it belongs in memory for the attempt, not in a URL, a log or
analytics. The server refuses a weak or missing one, so a client that cuts this
corner fails loudly rather than silently losing drafts.

## Deployment obligations

**Two secrets are required configuration** (§12.43 ruling 7, §12.44 ruling 5).
Both must exist with **at least 32 characters** in every environment where
anonymous draft creation runs: `ANON_DRAFT_IP_HASH_SECRET` for the stored
address hash, and `ANON_DRAFT_TOKEN_SECRET` for the derived token. The table
above is the full list.

- **Fail-closed:** a missing or too-short value makes anonymous draft creation
  **fail**. Neither falls back to an unkeyed hash, a guessable token or a limit
  nobody enforces.
- Signed-in draft creation does not use it.
- A value is not generated or stored here. It is a deployment secret, set in the
  environment, and no production credential appears in this repository.
- `ANON_DRAFT_CREATES_PER_IP_PER_DAY` is optional; a malformed value falls back
  to 30, never to "unlimited".
- `CRON_SECRET` gates the cleanup endpoint, which refuses everyone without it.

**The trusted address assumption, checked against Vercel's documentation.**
`vercel.com/docs/headers/request-headers` states, for `x-forwarded-for` only:
*"we currently overwrite the X-Forwarded-For header and do not forward external
IPs. This restriction is in place to prevent IP spoofing."* `x-vercel-forwarded-for`
and `x-real-ip` are documented merely as "identical to the x-forwarded-for
header", with **no** statement that a client-sent value is stripped — while the
same page does say exactly that for another header ("Vercel removes any
`x-vercel-waf-source` header that the client sends"). So A2 reads
`x-forwarded-for` first and treats the other two as fallbacks for off-platform
runs.

**What this requires of the deployment:** the app must run **directly on
Vercel**. Behind another proxy, or with the Enterprise "trusted proxy" feature
that deliberately lets a custom `X-Forwarded-For` through, the value is only as
trustworthy as that proxy — and the per-IP limit is only as good as the value.
The code cannot check this, which is why it is written down here.

## The three shared-auth changes, and nothing else

| Change | Why |
|---|---|
| `next-path.ts` gains `^/events/drafts/<cuid>$` | the one allowlist had no Events destination at all |
| `post-auth-destination.ts` carries that path through `/setup` | a first-time signer-in is `NO_PROFILE` or `SETUP_INCOMPLETE` and would otherwise be left at onboarding |
| `/auth/callback` keeps a validated `next` on failure | it dropped it, so a cancelled sign-in landed on a bare page with no way back |

**Tested and unreachable until the editor page exists.** Nothing in A2 emits
that `next`, because A2 builds no pages. The Board and Game Day destinations are
pinned by new tests in `src/lib/post-auth-destination.test.ts`, which did not
exist before this slice.

## Tests

| Suite | Count |
|---|---|
| `src/domain/draftDetails.test.ts` | 10 |
| `src/domain/draftValidation.test.ts` + `draftReadiness.test.ts` | 15 |
| `src/domain/draftToken.test.ts` + `src/db/anonDraftQuota.test.ts` | 18 |
| `src/lib/post-auth-destination.test.ts` | 10 |
| `src/lib/events/draftSession.test.ts` | 10 |
| `src/lib/events/claim-location.test.ts` | 3 — the claim stays on the Events path |
| `src/db/event-drafts.integration.test.ts` | **77**, registered in the CI gate |
| `src/db/event-drafts-rollback.integration.test.ts` | **5**, its own gate entry: it mocks the conversion to fail after a write |

§12.45 added a save and a create whose body cannot be read, each refused with
nothing touched.

The §12.44 round added: a retry from a **different IP address** recovering the
same draft with a working cookie, no duplicate and no extra allowance; a missing,
weak or malformed request key refused before any row exists; one organizer's key
failing to recover another's draft; claimed, deleted and expired drafts each
refusing to regain anonymous access through an old create; and a malformed save
body changing no field, no timestamp, no expiry and no cookie.

The §12.43 round added, among those: the cover refusal and the mirrored CHECK;
every field limit and the 413 body bound; the lost-response retry; sign-in
failure at the callback itself for Board, Game Day and a malicious return path;
both orderings of a concurrent save and conversion, with the loser's work
replayed onto the event; the expiry boundary a millisecond either side; and the
write-then-fail rollback for each command that writes.

The integration suite exercises the commands and the route handlers, not SQL
equivalents of them; only Supabase auth is faked, because `createClient()` calls
`next/headers` outside a request scope.

## Owed by later slices

| Slice | Obligation |
|---|---|
| Upload | **An image reaper.** A2 deletes draft rows and never images, so a discarded or expired draft can leave one behind |
| Editor (B/C) | The pages; section and page-style editing; retargeting a `DRAFT_CONVERTED` save to the event; **an option to resume an unfinished anonymous draft from the landing page**, for consideration during editor design (§12.42, ruling 8); the customer-facing rate-limit wording |
| Flyer reading (D-4) | The scan-limit ledger of §12.7 and its IP key. A2 provides the two identities a draft ever has, and adds no path that could trigger a scan on edit, save or reopen |
| Host area | The event-delete command the trash can needs. A2 owes it only the cascade |
| Deployment | The `vercel.json` entry for `/api/cron/expire-drafts`, deferred to deployment preparation (§12.42, ruling 1) |

## Environment

| Variable | Required | Meaning |
|---|---|---|
| `ANON_DRAFT_IP_HASH_SECRET` | **yes**, ≥32 characters | HMAC key for the stored address hash. Missing: anonymous creation fails |
| `ANON_DRAFT_TOKEN_SECRET` | **yes**, ≥32 characters | HMAC key for the derived draft token. Missing: anonymous creation fails. Rotating it invalidates outstanding create retries, not issued cookies |
| `ANON_DRAFT_CREATES_PER_IP_PER_DAY` | no | the limit. Default 30; a malformed value falls back to 30 |
| `CRON_SECRET` | for cleanup | the cleanup endpoint refuses everyone without it |
