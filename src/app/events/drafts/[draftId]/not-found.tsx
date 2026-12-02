import { EventsShell, EventsHeader, EventsFooter } from '../../_components/chrome'
import { DraftUnavailable } from './draft-unavailable'

/**
 * Board 4 at the editor's own address, with a 404 - M1a slice B.
 *
 * A not-found boundary rather than a route of its own, because that is what
 * gives the approved screen the right status code: the page calls `notFound()`
 * for an expired, deleted or someone-else's draft, and Next renders this with
 * 404. One page, three causes, no second URL to keep in step.
 */
export default function DraftNotFound() {
  return (
    <EventsShell>
      <EventsHeader signedIn={false} next="/events" />
      <DraftUnavailable />
      <EventsFooter />
    </EventsShell>
  )
}
