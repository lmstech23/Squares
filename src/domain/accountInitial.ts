/**
 * The letter in the account circle - M1a slice B, §12.66.
 *
 * The approved mockups show a dark circle with the organizer's initial where
 * "Sign in" sits for a signed-out visitor. This is the whole of that decision,
 * in one tested function, because the circle appears in two places and the
 * answer must not differ between them.
 *
 * THE LOCAL PART ONLY. "daaliyah@example.com" is D, not E for the domain, and
 * not @ for the first character of anything. Leading punctuation is skipped,
 * so ".daaliyah@" and "_d@" still answer D - an address can begin with
 * characters nobody thinks of as its first letter.
 *
 * NULL IS A REAL ANSWER. An organizer who signed in by phone has no email, and
 * the mockups do not cover that case; rather than invent a letter for them,
 * this returns null and the circle shows a neutral mark instead. A wrong
 * initial is worse than no initial: it is someone else's.
 */
export function accountInitial(email: string | null | undefined): string | null {
  if (!email) return null
  const at = email.indexOf('@')
  const local = at === -1 ? email : email.slice(0, at)
  for (const ch of local) {
    if (/\p{Letter}|\p{Number}/u.test(ch)) return ch.toUpperCase()
  }
  return null
}
