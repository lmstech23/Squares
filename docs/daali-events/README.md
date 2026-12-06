# Daali Events — the authoritative design set

These documents govern the Daali Events flyer flow and milestone M1a.
They were written in claude.ai and lived in a Downloads folder until now;
CLAUDE.md's rule is that a spec outside this repository is not authoritative,
so they are imported here. Daaliyah approved the import on 2026-11-29
(design addendum §12.17).

**Only the current revision of each is included.** Earlier copies are
deliberately excluded.

| File | What it governs | Revision |
|---|---|---|
| `daali-events-design-addendum.md` | The Events design, and every ruling made on it. §12 holds the decision log; §8 is the M1a scope | Nov 22–25, revised through Dec 6 (§12.87) |
| `daali-flyer-mockup-source.html` | The mockup source. **A prototype for labels and rules — not code to copy** | Nov 29 |
| `vanity-path-addendum.md` | Organizer-chosen public page addresses (`daali.app/<path>`) | Revision 4 |
| `daali-flyer-flow-v1-build-handoff-corrections.md` | Corrections to the build handoff, and the decision log that preceded §12 | Revision 3 |
| `daali-flyer-flow-v1-build-handoff.md` | The original build brief: F1–F11, the screens, the data notes. **Superseded wherever the corrections or the addendum say otherwise** | Nov 21 |
| `release-readiness.md` | Known blockers outside M1a's scope that would stop a release, and which no slice is authorized to fix (§12.82) | Dec 5 |
| `migration-history-incident-2026-12-06.md` | What was written by hand into each migration history table on the dev project, and what it can and cannot affect (§12.82) | Dec 6 |

## Implementation notes — written here, not imported

These are not authoritative and never override a ruling. They record what was
built and what it deliberately leaves owed, so the obligation outlives the
session that created it.

| File | What it records |
|---|---|
| `slice-a1-page-address.md` | M1a Slice A1, the page address: the decisions and their source, what Slice E owes, and what is required before public launch |
| `slice-a2-drafts.md` | M1a Slice A2, drafts before sign-in: the draft record, the anonymous token, the claim, conversion, the per-IP creation limit, and what later slices owe |
| `slice-b-editor.md` | M1a Slice B, the landing page and the editor: the two screens, the recovery gap closed at conversion, event-side editing parity, and what C, D, E1 and E2 owe |
| `open-engineering-items.md` | Two findings in code every command shares, **neither changed by A1**: `runCommand` commits a returned failure, and the slug retry loop cannot retry (§12.29) |

## The M1a implementation sequence

Approved in §12.51 ruling 5 and §12.52 ruling 1, **reordered by §12.67**, and
recorded here so it outlives the sessions that decided it:

```
B   the landing page and the editor            built
D   flyer upload and interpretation            <- moved ahead of C by §12.67
C   the guest page, both previews, Publish
E1  publication, the page address, the live link
E2  free RSVP, the confirmation email, private RSVP management,
    the start-time cutoff, and the guest list with CSV export
```

**D NOW COMES BEFORE C**, to reach flyer-upload testing sooner (§12.67). D
needs Slice B merged and an approved plan first; nothing in D depends on C -
see `slice-b-editor.md` for what each slice owes.

**Nothing is deployed before the guest experience is complete** (§12.51,
ruling 5). B exists behind no public entry point until C and E1 land, and
§12.67's reordering does not change that: D is tested the same way B is, on a
developer machine and on dev, not in front of guests.

## Which wins

From the addendum, §12.1: **the latest addendum and the latest mockup source
are authoritative.** The corrections document wins over the original build
handoff. The addendum's §9 lists, point by point, where it overrides earlier
documents.

So the order is: **addendum → corrections → build handoff**, with the mockup
as the reference for labels and wording only.

Two worked examples of the handoff being overridden, so the order is not
abstract. Its §5 rules 6 and 7 have Daali derive a title font and page colours
from the uploaded flyer; §12.18 rules that it does not, and that every event
starts CLEAN and DAALI_BLUE. Its "see §12" for open decisions means §13 —
corrections C7.

## What the mockup is not

It is a prototype. It carries labels, wording and rules, and its demo chrome is
not part of the product: the "Demo · n of 4" bar and "Exit demo", the
`daali.app/…` address bar drawn inside the page, "This is what your guests see
when they open your link.", every blue "Mockup only" switch, "Demo only. No
payment is taken.", and the pretend sign-in dialog. §12.10 lists them; none are
built.
