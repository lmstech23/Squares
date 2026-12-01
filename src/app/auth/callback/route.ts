import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { finalizeOrganizerProfile } from "@/lib/finalize-organizer";
import { resolveOrganizerState } from "@/lib/organizer-state";
import { postAuthDestination } from "@/lib/post-auth-destination";
import { allowedNext } from "@/lib/next-path";

// CREATES NOTHING IN `hosts`. It exchanges the code, runs finalize (the
// organizer_profiles row, insert-or-nothing) and redirects through the
// post-auth gate (post-auth-destination.ts): an allowlisted /host or /invite
// `next`, else /setup while setup is incomplete, else today's default. A Host
// is still created lazily by getHostOrNull the first time a legacy page needs
// one (Auth + Onboarding spec, "Host creation guard").
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      await finalizeOrganizerProfile(data.user);
      const destination = postAuthDestination(await resolveOrganizerState(data.user), searchParams.get("next"));
      return NextResponse.redirect(`${origin}${destination}`);
    }
  }

  // Auth failed — redirect to sign-in with error hint, KEEPING WHERE THEY WERE
  // GOING (M1a slice A2, addendum 12.42 ruling 5). This used to drop `next`, so
  // a cancelled or failed sign-in landed the person on a bare sign-in page with
  // no way back to the thing they were doing. Revalidated through the one
  // allowlist on the way out, exactly as the success path does: a `next` that
  // arrived on this URL is attacker-supplied either way.
  const retry = allowedNext(searchParams.get("next"));
  const back = retry ? `?error=auth&next=${encodeURIComponent(retry)}` : "?error=auth";
  return NextResponse.redirect(`${origin}/sign-in${back}`);
}
