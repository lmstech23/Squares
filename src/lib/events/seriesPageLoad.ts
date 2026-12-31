import { loadSeriesFacts } from '@/db/seriesPage'
import { loadPublicEvent } from './publicEvent'
import { seriesPageData, type SeriesPageData } from './seriesPage'
import type { GuestPageView } from './guestPage'

/**
 * EVERYTHING THE SERIES PAGE SHOWS, LOADED (R2; SCHEDULING-R2-SCOPE.md 1.1,
 * 1.5): the first date's page view (host, title, font, about, venue, the
 * host's colours), the series' dates as rows, and whether the viewer is the
 * owner (the same owner check the event page uses). Null when the series has
 * no published first date. Reads only.
 */
export async function loadSeriesPage(
  seriesId: string,
  viewerUserId: string | null,
  now: Date = new Date(),
): Promise<{ view: GuestPageView; data: SeriesPageData; host: boolean; firstDateId: string } | null> {
  const facts = await loadSeriesFacts(seriesId)
  if (!facts) return null
  const first = await loadPublicEvent(facts.firstDateId, now)
  if (!first || first.status === 'DRAFT') return null
  const host = Boolean(viewerUserId) && viewerUserId === facts.ownerUserId
  const data = seriesPageData({
    rules: facts.rules,
    dates: facts.dates,
    venueName: first.view.venueName,
    venueAddress: first.view.venueAddress,
    isOwner: host,
    now,
  })
  return { view: first.view, data, host, firstDateId: facts.firstDateId }
}
