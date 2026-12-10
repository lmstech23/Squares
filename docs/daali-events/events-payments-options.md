# Daali Events: how events could take payments (report only)

Prepared Dec 10, 2026, as §12.129 asks: "a short statement of the options and what each needs, so the decision can be put to her once." **Nothing here is built or authorized.** Paid tickets, paid sections and VIP purchases stay unavailable until Daaliyah decides.

## Where M1a stands

- **Free RSVP works end to end.**
- **Paid tickets** can be set up and shown with their prices, and a paid event can be published. But a guest cannot buy: the published page shows the prices with no buy button.
- **Sections and VIP packages** show "Online reservations unavailable." (§12.5).
- **Paid changes, cancellations and refunds** are deferred to the paid Events milestone (§12.50 ruling 4).

## What Daali already has, outside Events

- **Fundraiser boards** take card payments through the host's **own Stripe account, connected to Daali** (Stripe Connect). They also take direct payments (Zelle, Cash App, Venmo, PayPal) that the host confirms by hand.
- **Merch** uses the same Connect model with its own webhook. Its money model is in `daali-merchandise-architecture.md`.
- **Daali never holds or pays out the money itself.** The host's account receives it (CLAUDE.md; the money state machine).

## The options

| | A. Card checkout to the host's connected Stripe account | B. Direct payment, confirmed by the host | C. A link to the host's own checkout | D. Daali collects and pays hosts |
|---|---|---|---|---|
| **How it works** | Guest picks tickets, pays by card on a Stripe Checkout page; the money lands in the host's Stripe account; Daali can take a fee | Guest reserves; pays the host by Zelle, Cash App, Venmo or PayPal; the host marks it paid; unpaid holds expire | The host pastes a link (their own Stripe Payment Link, Eventbrite, Square, Cash App); Daali shows it on the page | Daali's own Stripe account takes the money and later pays each host |
| **Reuses** | The Connect onboarding and webhook patterns of fundraisers and merch | The fundraiser direct-rail and cash-confirmation patterns | Nothing new beyond a field | Little |
| **Guest experience** | Best: pay and get the ticket at once | Slower: the reservation waits for the host | Leaves Daali; Daali cannot tell who paid | Like A |
| **Host work** | One-time Stripe onboarding | Watching for payments and confirming each one | Managing a second system | None |
| **What Daali would need to build** | Orders and order lines, payment state, a webhook, ticket issuance after payment, capacity holds during checkout, receipts, refund and cancellation rules, a host payout/fee screen | Reservations with a hold timer, a host "mark paid" screen, expiry, reminders | A link field and its display | Everything in A, plus payouts, balances and reconciliation |
| **Migrations** | Yes: new order, line and payment tables | Yes: reservation and payment-status tables | Possibly none (a column or a details key) | Yes, the most |
| **Decisions she would need to make** | Daali's fee, if any; who pays Stripe's fee; the refund policy; early-bird pricing at checkout; tax handling (merch decided this per seller) | Which rails; how long a hold lasts; what happens to unpaid holds | Whether a page can be published with only an outside link | Whether Daali takes on holding money (money-transmission and tax questions; a legal review) |
| **Risk** | Card disputes land on the host's account; Stripe review of the platform | Payments the host never confirms | Duplicate or mismatched guest lists | Highest: Daali would be holding other people's money, which it does nowhere today |

## Recommendation, for her to decide

**Option A, card checkout to the host's own connected Stripe account.**
- It matches how Daali already takes money for fundraisers and merch: the host's account receives it, and Daali never holds it.
- It gives guests a ticket at once.
- Option B could follow as a second rail for hosts who prefer Cash App or Zelle, as fundraisers already offer.
- Option D is not recommended.

**What saying yes to A would start:**
- a design for the paid checkout screens (the mockup has "Pay $N" and "You're going!");
- a plan for its migrations, brought to her single approval stop as usual;
- Stripe in test mode only, until production is separately authorized.
