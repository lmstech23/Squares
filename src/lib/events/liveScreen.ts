/**
 * "YOUR EVENT IS LIVE!" - what the screen shows, decided here so it can be
 * tested (the page is TSX).
 *
 * A one-time event: its own address, "View guest list", and nothing else
 * changes. A REPEATING event (R2, §12.260): the address is on the series, so
 * "Event link" is the series address and "View event page" opens the series
 * page; "View guest list" and the "N more dates are live" line are left off,
 * since each date's guest list is on the series page. The owner only; anyone
 * else, a draft, or no address at all is not found.
 */
export type LiveScreenEvent = {
  status: string
  organizerUserId: string
  slug: string | null
  displayPath: string | null
  seriesAddress: string | null
  seriesId: string | null
}
export type LiveScreen = {
  /** The link the host copies, without the slash: "Paint-and-Sip". */
  address: string
  /** "View guest list", or null when it is left off. */
  guestsHref: string | null
  /** Whether "N more dates are live, each with its own link" may show. */
  showMoreDates: boolean
}

export function liveScreen(ev: LiveScreenEvent | null, viewerUserId: string | null): LiveScreen | null {
  if (!ev || !viewerUserId || ev.organizerUserId !== viewerUserId || ev.status === 'DRAFT') return null
  if (ev.seriesId) return ev.seriesAddress ? { address: ev.seriesAddress, guestsHref: null, showMoreDates: false } : null
  if (!ev.displayPath) return null
  return { address: ev.displayPath, guestsHref: `/e/${ev.slug}/guests`, showMoreDates: true }
}
