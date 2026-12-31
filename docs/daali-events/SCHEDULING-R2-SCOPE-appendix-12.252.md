# R2 scope, appendix: the correction ruled in §12.252

Written for Daaliyah, Dec 31, 2026. This appendix is the one correction §12.252 made to the approved R2 scope.

**What it amends:** `SCHEDULING-R2-SCOPE.md`, SHA256 `bc0537eaea8f5553fa30b58e9f6108ca271026ac4745b17e4bb50847007e1034`, approved in §12.252. That file is not edited. Where it and this appendix differ, this appendix governs.

## The correction: section 5.3 gains a fifth check

**Why it is needed.** The scope's 5.3 checked the Button colour against the Box only. Two buttons sit directly on the Background:
- "Share" on the series page;
- the fixed RSVP button on a date's page.

A Button colour close to the Background would make either hard to see.

**The checks, as amended:**

| Pair | At least |
|---|---|
| Text on Background | 4.5:1 |
| Text on Box | 4.5:1 |
| The button's label on Button | 4.5:1 |
| Button against Box | 3:1 |
| **Button against Background** (new) | **3:1** |

**The fifth check follows the other four in every way:**
- **The measure:** WCAG contrast, `contrast()` in `src/lib/events/guestPage.ts`.
- **The message:** a short message under the Button colour field, in the same pattern as the others, for example "Button is hard to see on Background."
- **What it blocks:**
  - the draft still saves;
  - Publish, and saving a published page's style, are refused until it passes, with the same message beside the colour;
  - `events.setSeriesPageStyle` refuses it the same way.
- **What Daali does on its own:** nothing. It never changes the host's colour.

## What else this changes in the scope

Section 8.2 of the scope: `src/lib/events/pageColors.test.ts` covers five checks instead of four. It gains these tests:
- a Button colour that passes against the Box but fails against the Background is reported and refused at Publish;
- one that passes both is accepted.

`src/db/series-page-r2.integration.test.ts` likewise refuses such a colour in `events.setSeriesPageStyle`.

Nothing else in the scope changes.
