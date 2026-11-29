# Vanity Path Addendum — Organizer-Chosen Public URLs

**Status:** Proposed. No code written.
**Revision 4 (Oct 10):** the organizer's address now **stays in the address bar** — the page renders at the vanity path instead of redirecting to `/e/[slug]`. Required at launch, in Slice 4. Legacy Boards removed from scope. Standalone Fundraisers named as the second target. Organizer-owned domains assessed as a separate capability (§11). Revision history at the end.
**Depends on:** Phase 0A (`DaaliEvent`, public page component behind `/e/[slug]`), product Slice 4 (Event manage + public)
**Governing sources:** Phase 0A–0D Technical Plan and Event Path Gate Independence Spec for the Event target; Product Flow Spec for where the organizer chooses the address; the standalone Fundraiser architecture spec, once approved, for the Fundraiser target.

Per the document-first rule, this lands before any code.

**Terminology.** The person who claims a path is the **Organizer**.

Claims are tagged where it matters: **[REPO]** checked in the repository, **[VERCEL]** / **[NEXT]** from platform documentation, **[ASSUME]** to confirm, **[DECIDE]** needs your approval.

---

## 1. The requirement

An organizer chooses the public address they advertise:

```
daali.app/HUHomecomingTailgate
```

Visitors who open that address **see that address** in the browser for the whole visit. It goes on flyers, group texts and QR codes, so it has to be short, readable, and keep working after it is printed.

---

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| V1 | Vanity paths live at the **root**: `daali.app/<path>` | That is the address organizers print |
| V2 | A vanity path is **its own table**, not a column on `DaaliEvent` | One table serves Events now and standalone Fundraisers later, and neither root model changes |
| V3 | The generated slug **stays** and keeps working as an internal route | Links already sent, token emails and Stripe return URLs keep resolving. It forwards visitors to the vanity path (§6) |
| V4 | Matching is **case-insensitive and hyphen-blind** | `HUHomecomingTailgate`, `huhomecomingtailgate` and `hu-homecoming-tailgate` are one address owned by one organizer |
| V5 | Display casing is **kept as the organizer typed it** | `HUHomecomingTailgate` reads better on a flyer |
| V6 | Once a path has resolved publicly, it **never goes to anyone else** | A printed flyer must never lead to a stranger's page |
| V7 | **Rev 4: the page renders at the vanity path.** No redirect to `/e/[slug]` | Your requirement: the chosen address stays visible. Replaces Rev 1–3's 307 redirect |
| V8 | The Event target is **`DaaliEvent`**, never the legacy fundraiser `Event` | Oct 4 persistence decision |
| V9 | Vanity paths are **free** | Every flyer that reads `daali.app/…` advertises Daali |
| V10 | **Rev 4: legacy Boards are out of scope.** No Board target, no Board column, no read of `Host` | Your direction: do not modify legacy Boards. Also removes the only file that would have read the `Host` model |
| V11 | **Rev 4: targets are `DaaliEvent` now, standalone Fundraiser later** | Events first, then Fundraisers, per your direction |
| V12 | **Rev 4: one active public address per item** | The address bar, the share button, emails, Open Graph tags and the canonical link all show the same address |

---

## 3. Schema

```prisma
model DaaliVanityPath {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  pathKey         String    @unique @map("path_key")        // lowercase, hyphens stripped
  displayPath     String    @map("display_path")             // as the organizer typed it
  ownerUserId     String    @map("owner_user_id")            // Supabase user id; no Host FK
  daaliEventId    String?   @map("daali_event_id")           // → daali_events.id
  status          DaaliVanityPathStatus                       // ACTIVE | RETIRED
  firstResolvedAt DateTime? @map("first_resolved_at") @db.Timestamptz(6)
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  retiredAt       DateTime? @map("retired_at") @db.Timestamptz(6)

  daaliEvent DaaliEvent? @relation(fields: [daaliEventId], references: [id], onDelete: Restrict)

  @@index([daaliEventId])
  @@map("daali_vanity_paths")
}

enum DaaliVanityPathStatus {
  ACTIVE
  RETIRED
  @@map("daali_vanity_path_status")
}
```

**Column type follows the port.** `daali_events.id` is TEXT with `cuid()` under Port Plan decision D8 **[REPO, port branch]**, so `daali_event_id` is TEXT, not uuid. Rev 1–3 said uuid; that would not have matched.

Hand-written in the migration:

```sql
-- exactly one target. Written with num_nonnulls so the Fundraiser target is an added argument, not a rewrite
ALTER TABLE daali_vanity_paths
  ADD CONSTRAINT daali_vanity_paths_one_target
  CHECK (num_nonnulls(daali_event_id) = 1);

-- one ACTIVE path per target; RETIRED rows are unlimited
CREATE UNIQUE INDEX daali_vanity_paths_active_event
  ON daali_vanity_paths (daali_event_id) WHERE status = 'ACTIVE' AND daali_event_id IS NOT NULL;
```

Containment matches the port and Slice 1: RLS enabled, per-table revoke, and the fail-closed catalog self-check in the migration.

**`onDelete: Restrict`.** Events are closed, not deleted. A delete attempt fails instead of orphaning a printed path.

**`ownerUserId` is a Supabase user id, not a `Host` FK** — same reason as Rule E1 of the gate-independence spec.

**`pathKey` is unique across both statuses.** A RETIRED row still holds its key; that is how V6 is enforced by the database.

**Fundraiser target, later (V11).** Adds `daali_fundraiser_id`, changes the CHECK to `num_nonnulls(daali_event_id, daali_fundraiser_id) = 1`, and adds a matching partial unique index. Written as a revision of this addendum together with the Fundraiser architecture spec.

---

## 4. What an organizer may type

```
pathKey = displayPath.toLowerCase().replaceAll('-', '')
```

| Rule | Value |
|---|---|
| Characters | `A–Z a–z 0–9 -` only |
| Length of `pathKey` | 4 to 40 |
| Starts and ends with | a letter or digit |
| Consecutive hyphens | not allowed |
| Dots, slashes, underscores | not allowed |

**No dots** keeps vanity paths from ever colliding with files in `public/` or the middleware's static-asset exclusion.

### Reserved words

Refused with `VANITY_PATH_RESERVED`:

**Top-level routes on `main`** as of Oct 1, 2026 **[REPO]**:

```
api auth board gate host invite login passes privacy reservation
signup terms tickets hbcu
```

**Routes on unmerged branches** — Slice 1 (`feat/daali-slice1-auth`) and the Event port:

```
start setup home dev e
```

**Committed or obvious next routes:**

```
events dashboard settings account admin help support about pricing
contact blog new create edit manage logout signin signout register
static assets images img favicon robots sitemap www mail app
daali squares fundraisers fundraiser raffles raffle pay checkout
gameday game-day
```

`sign-in` needs no entry: its `pathKey` is `signin`.

**Profanity and slurs**, from a maintained list.

The list lives in `src/domain/vanity.ts` with the validator, with no Prisma or Next imports, so the claim command and the availability check give the same answer.

### The route-shadowing guard

Next.js matches static routes before a dynamic `[vanity]` segment **[NEXT]**. That protects app routes from organizers, but not organizers from future routes. Two guards:

1. **CI test.** Every top-level directory in `src/app` (route groups such as `(daali)` are looked inside, not listed) and every top-level entry in `public/` must be on the reserved list. It runs on `main` **and** `integration/daali-event`.
2. **Pre-deploy check.** Every new top-level route is checked against `daali_vanity_paths.path_key` in production before deploy. A collision is a stop.

---

## 5. Commands

| Command | Who | Notes |
|---|---|---|
| `claimVanityPath` | Event organizer | `daaliEventId`, `displayPath`. Fails if the event already has an ACTIVE path |
| `changeVanityPath` | Event organizer | Retires the ACTIVE row and inserts the new one in one transaction. The old path keeps working (V6) |
| `releaseVanityPath` | Daali admin only | The only way a key becomes free: abuse, impersonation, or a support request |

All three go through `runCommand` with an idempotency key, and appear in the capability contract's mutability rules so the organizer UI and the agent read the same answer to "can I still change this?"

**Uniqueness is an insert, not a check.** Insert and catch the unique violation on `path_key` → `VANITY_PATH_TAKEN`.

**Never-resolved paths are freely changeable.** If `firstResolvedAt` is null, changing the path deletes the row instead of retiring it, so fixing a typo during setup does not burn the old key.

**Availability check**

```
GET /api/vanity/check?path=HUHomecomingTailgate
→ { available: boolean, reason?: 'TAKEN' | 'RESERVED' | 'INVALID', normalized: string, suggestion?: string }
```

Advisory only. The claim command is the authority. `suggestion` offers a free variant when the request is taken (for example with the event year appended).

**AI path.** The agent may propose an address in the plan for the organizer to accept on the publish step. It never claims or changes one by itself.

---

## 6. Resolution — the address stays visible (Rev 4)

```
src/app/[vanity]/page.tsx
```

1. Normalize the incoming segment to a `pathKey`. Invalid shape → `notFound()`.
2. Look up the row. Missing → `notFound()`.
3. **RETIRED row** → 307 to the target's current ACTIVE path. The visitor ends on the organizer's current address, not on `/e/…`.
4. **ACTIVE row, but the request's spelling differs from `displayPath`** (other casing or hyphens) → 307 to the exact `displayPath`. One address per page.
5. Target not public (draft) → plain holding page: *"This event isn't available."* Never a 404 for a known path, never private state.
6. Set `firstResolvedAt` if null.
7. **Render the public Event page here**, through the same server component `/e/[slug]` uses. No redirect.

**Why a page, not a middleware rewrite.** A `NextResponse.rewrite` in middleware also keeps the address **[NEXT]**, but it would need a database lookup on every root-level request in middleware, and the repo's middleware today only refreshes the session and guards `/host*` **[REPO]**. A dynamic root page does the lookup only for paths no static route claimed. Recommendation: the page. **[DECIDE — U1]**

**What `/e/[slug]` does now (V3).** When the event has an ACTIVE vanity path, `/e/[slug]` answers with a 307 to it, so every visitor — from old links, token emails or Stripe returns — lands on the organizer's address. With no vanity path it renders as before. **[DECIDE — U2]**: this assumes every published event has a vanity path (U3); if that stays optional, `/e/[slug]` renders directly for events without one.

**Requirements on the shared public page component**, because it now renders at two addresses:

| Item | Rule |
|---|---|
| Canonical link and `og:url` | `https://daali.app/<displayPath>` when an ACTIVE path exists |
| Forms and API calls | Absolute paths (`/api/registrations`, `/api/slots/…`), never relative to the page URL |
| Emails and share buttons | Use the vanity address once one is active |
| Stripe success and cancel URLs (later) | Use `/e/[slug]`, which never retires and forwards to the current address |
| Caching | Dynamic render; a path change must not be served stale from cache |
| Gate independence | No `getHost`, `paymentPreference`, `boardCredits` or `stripe*` reference in the vanity route or domain file (§7) |

---

## 7. Gate independence and price

**Claiming or changing a vanity path requires no Stripe account, no payout setup, no `paymentPreference`, and no credit.** Covered by the gate-independence static guard: the vanity route tree and `src/domain/vanity.ts` contain zero references to `getHost`, `paymentPreference`, `boardCredits`, or any `stripe*` field, and are added to the isolation guard's scan list.

**Free (V9).** No entitlement, plan or credit check, and no `CreditTransaction` row. If pricing ever changes, it lands as a decision memo and a check inside the claim command, never a gate on the route, and existing paths stay free.

---

## 8. Where the organizer chooses it — Slice 4

The Product Flow Spec creates an Event as a draft in Slice 3 and publishes it from the management workspace in Slice 4. The address is chosen **at publish**, which is when it becomes public.

- **Publish step.** "Publish event" opens a short step: *Choose your page address*, prefilled with a suggestion built from the event name, with live availability as the organizer types and a preview of the full `daali.app/…` address. Publishing claims the path and publishes in one approved action.
- **After publish.** The workspace's public-page area shows the address with Copy and Change. Change warns that the old address will keep working and forward to the new one.
- **Required or optional — [DECIDE — U3].** Recommendation: **required at publish, always prefilled**, so every public page has one address and V12 holds without exceptions. The organizer can accept the suggestion in one tap.
- **No Figma frame exists** for either surface. Both go through the Product Flow Spec's visual review for frameless screens.

---

## 9. Acceptance tests

**T1 — case and hyphens.** Claim `HUHomecomingTailgate`. Another organizer's claims of `huhomecomingtailgate` and `hu-homecoming-tailgate` return `VANITY_PATH_TAKEN`.

**T2 — reserved.** `login`, `Board`, `h-o-s-t`, `home` and `Setup` return `VANITY_PATH_RESERVED`.

**T3 — route-tree guard.** Adding an unreserved `src/app/rewards/` fails CI on both `main` and the integration branch.

**T4 — concurrent claims.** 20 parallel claims of one path: exactly one succeeds.

**T5 — change after resolution.** Claim, resolve, change. The old path 307s to the new path; the new path renders the page; nobody else can claim the old path.

**T6 — change before resolution.** Claim, never resolve, change. The old key is free.

**T7 — non-public target.** A path on a draft event shows the holding page.

**T8 — no gates, no charge.** A user with no `hosts` row, null `paymentPreference` and zero credits claims a path and it renders. No `CreditTransaction` row.

**T9 — internal route.** `/e/[slug]` 307s to the active vanity path; with none, it renders the page.

**T10 — correct root.** The only Event foreign key references `daali_events(id)`. No legacy `prisma.event`, `EventSupporter`, `events`, `boards` or `hosts` reference anywhere in the feature.

**T11 — address persists (Rev 4).** A browser test opens `daali.app/HUHomecomingTailgate`, completes an RSVP and a volunteer claim, and the address bar never changes. The canonical link and `og:url` equal the vanity address.

**T12 — spelling normalizes.** `daali.app/hu-homecoming-tailgate` 307s to `daali.app/HUHomecomingTailgate`.

T3, T5 and T11 matter most: T3 keeps a deploy from breaking a flyer, T5 keeps a flyer from reaching a stranger, T11 is your requirement.

---

## 10. Explicitly out of scope

Legacy Boards (V10) · organizer-owned domains (§11, separate capability) · paid vanity paths · QR code generation · per-path analytics · organizer-facing release · trademark review beyond the reserved list and admin release.

---

## 11. Organizer-owned domains (`events.organization.com`) — assessment only

Not in Slice 4. A separate capability with its own spec if approved.

**What the platform supports [VERCEL]:** Vercel's multi-tenant platform features let one project serve many customer domains. Pro plans have unlimited custom domains per project, subject to a soft limit of 100,000. SSL certificates are issued automatically for verified domains. Domains are added through Vercel's API, limited to 100 additions and 50 verifications per hour per team. DNS can take 24–48 hours to propagate.

**What Daali would have to build:**

| Piece | Work |
|---|---|
| Domain record | A `daali_custom_domains` table: hostname, owner, target, verification state |
| Connect flow | Organizer enters a hostname; Daali adds it through Vercel's API and shows the DNS records to create (usually a CNAME for a subdomain); a verification poller with clear states (waiting for DNS, verifying, live, failed) |
| Routing | Middleware reads the request host; unknown hosts get a 404; known hosts render their target. This is the one place a host-based lookup in middleware is unavoidable |
| Auth and cookies | Organizer sign-in stays on `daali.app` only. Custom domains serve public pages, never the organizer app, so no session cookie is ever set on a customer's domain |
| Checkout (later) | Stripe return URLs stay on `daali.app` |
| Abuse | Hostname ownership proof, a blocklist for look-alike domains, takedown in the admin release flow |
| Removal | If the organizer's DNS stops pointing at Daali, the page simply stops loading there; `daali.app/<path>` still works |

**Open questions:** whether it is free or paid; apex domains (`organization.com`) as well as subdomains, since apex records are harder for non-technical organizers; how many domains per organizer; support load for DNS help. **[DECIDE — U4]**

**Recommendation:** after Fundraisers ship, as a paid or limited capability. It is mostly support and abuse work, not code, and `daali.app/<path>` already meets the launch need.

---

## Revision history

| | Change |
|---|---|
| Rev 1 (Oct 7) | First draft: root paths, case- and hyphen-blind keys, 307 redirect to the canonical page |
| Rev 2 (Oct 7) | Organizer terminology; `DaaliEvent` target; free |
| Rev 3 (Oct 10) | Reserved list includes Slice 1 routes; placed in the rollout |
| **Rev 4 (Oct 10)** | **Render in place (V7, §6); `/e/[slug]` forwards to the vanity path; legacy Board target removed (V10); Fundraiser named as the second target (V11); one public address per item (V12); TEXT foreign key matching the port's `cuid()` ids; chosen at publish in Slice 4 (§8); T11 and T12 added; organizer-owned domains assessed (§11)** |

*End of spec.*
