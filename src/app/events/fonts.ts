import { Inter_Tight, Oswald, Outfit, Playfair_Display } from 'next/font/google'

/**
 * The approved typefaces, loaded on every Events page - §12.56 ruling 2.
 *
 * WHY THEY HAVE TO BE LOADED. The mockup and the December designs name four
 * families, and the screens were drawn in them: Inter Tight for everything,
 * Outfit for the wordmark, Playfair Display for the details on the flyer and
 * for the Serif title-font preview, and Oswald for the Condensed one. Until now
 * none of them was loaded, so every screen rendered in whatever the device
 * happened to have - the wordmark in a system sans, the Serif preview in
 * Georgia - and an organizer picking a title font was choosing between fonts
 * they could not see.
 *
 * OSWALD IS THE THIRD TITLE FONT (12.60 ruling 4). Condensed was the one option
 * still falling back, to Arial Narrow, which is not condensed on a Mac and
 * absent on most phones - so the choice an organizer was shown was not the
 * choice they would get. Clean and Daali blue remain the defaults; loading a
 * font changes what the third option LOOKS like, not what is selected.
 *
 * `next/font` IS PART OF NEXT, not a new dependency (§12.52 ruling 10 stands:
 * `package.json` is untouched). It fetches each family at BUILD time and serves
 * it from this origin, so there is no render-blocking request to a font CDN at
 * runtime, no third party in the page, and nothing for an ad blocker to remove.
 *
 * `display: 'swap'` IS DELIBERATE. Text is readable in a fallback for the few
 * milliseconds before the file arrives, rather than invisible. A flash of the
 * wrong font is a smaller harm than a flash of nothing, and on a draft someone
 * is typing into it is much smaller.
 *
 * EXPOSED AS CSS VARIABLES, not as class names, because the Events screens set
 * their type inline - the mockup's own values, kept comparable to it line by
 * line - and a variable is what an inline `fontFamily` can read.
 */

export const interTight = Inter_Tight({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-inter-tight',
  display: 'swap',
})

export const outfit = Outfit({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-outfit',
  display: 'swap',
})

export const oswald = Oswald({
  subsets: ['latin'],
  weight: ['500', '700'],
  variable: '--font-oswald',
  display: 'swap',
})

export const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['700'],
  variable: '--font-playfair',
  display: 'swap',
})

/** All four, for the element that scopes them to the Events pages. */
export const eventsFontVariables =
  `${interTight.variable} ${outfit.variable} ${playfair.variable} ${oswald.variable}`
