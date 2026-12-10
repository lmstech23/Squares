// Where a person goes after signing in — Daali Slice 1, S1.5, with /home from
// S1.6.
//
// Auth spec, "Post-auth gate and routing" and "Allowlisted next":
//   - an allowlisted `next` under /host or /invite needs only a non-anonymous
//     signed-in user, so an organizer mid-setup can still follow a link
//     straight to their fundraiser or invitation;
//   - a `next` of /home requires COMPLETE;
//   - a `next` of /gameday/<token> (S1.7) comes back once setup is done: an
//     incomplete account goes to /setup carrying it, and /setup returns it there
//     after the last step (ruled Oct 11). The page itself works in any state;
//   - a `next` of /events (M1a slice B) and of /events/drafts/<id> (slice A2)
//     are treated the same way,
//     and for the same reason: an organizer who started an event before signing
//     in is usually signing in for the FIRST time, so they are NO_PROFILE or
//     SETUP_INCOMPLETE and would otherwise be sent to /setup and left there.
//     Carrying it means the promise "Sign in to keep your draft and access it
//     later" survives onboarding. The landing page needs the same treatment for
//     the same reason: sending a first-time organizer to /setup and leaving
//     them there is how "Continue your draft" is lost (12.49, ruling 2);
//   - otherwise the organizer state decides:
//       SIGNED_OUT                   /sign-in
//       NO_PROFILE, SETUP_INCOMPLETE /setup
//       COMPLETE                     /home
//
// No path here leads to /host/boards, /host/payment-setup or /host/stripe
// (T16). Those pages still open for anyone who goes to them directly.
//
// NO_PROFILE goes to /setup too: a confirmed-email user never stays there
// (finalize creates the row first), so what remains is an existing account
// with no email, whose next step is adding one at /setup.
//
// PURE. Both /auth/callback and completeSignIn use it.

import { allowedNext } from "@/lib/next-path";
import type { OrganizerState } from "@/lib/organizer-state";

/** Your Daali. Where a COMPLETE organizer lands when there is no allowlisted next. */
export const HOME = "/home";

export function postAuthDestination(state: OrganizerState, next: string | null | undefined): string {
  if (state === "SIGNED_OUT") return "/sign-in";
  const allowed = allowedNext(next);
  if (allowed && (allowed.startsWith("/host/") || allowed.startsWith("/invite/"))) return allowed;
  if (
    allowed &&
    (allowed.startsWith("/gameday/") ||
      allowed === "/events" ||
      allowed === "/events/mine" ||
      allowed.startsWith("/events/drafts/"))
  ) {
    return state === "COMPLETE" ? allowed : `/setup?next=${encodeURIComponent(allowed)}`;
  }
  return state === "COMPLETE" ? HOME : "/setup";
}
