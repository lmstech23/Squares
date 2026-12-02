/**
 * "Continue your draft" - which unfinished event, and where it goes.
 * M1a slice B (addendum 12.49 ruling 1, 12.52 ruling 2; review sheet Board 1).
 *
 * WHAT COUNTS AS UNFINISHED WORK, after 12.52 ruling 2:
 *
 *   - an accessible draft that has not converted (the anonymous cookie's draft,
 *     or a signed-in organizer's own), and
 *   - an owned event that HAS converted but is not published yet.
 *
 * The second half is what the ruling added. Conversion happens at the first
 * complete save, so an organizer who typed a name, a date and a zone already
 * has an event - and before this, "Continue your draft" would have gone quiet
 * exactly when there was most to come back to.
 *
 * ONE URL EITHER WAY. The editor's address stays `/events/drafts/<draftId>`
 * (ruling 2: "Preserve the existing draft URL and authorized recovery
 * mechanism"), so every candidate is keyed by its draft row. An unpublished
 * event with no draft row - one made by some other path - has no editor address
 * in M1a and is not offered; it is not lost, it is simply not reachable from
 * here until a later slice gives events their own editor URL.
 *
 * THE SELECTION RULE IS TOTAL, which is what "deterministic" has to mean:
 *
 *   1. latest `touchedAt` wins               - the thing they were last doing
 *   2. then latest `createdAt`               - the newer piece of work
 *   3. then the higher `draftId`             - never a coin toss
 *
 * Rule 3 is not decoration. Two saves inside the same millisecond, or two rows
 * carrying the same timestamps after a restore, must still resolve the same way
 * on every render, or the landing page offers a different draft each reload.
 *
 * PURE. No Prisma, no Next, no clock.
 */

export const UNTITLED_EVENT = 'Untitled event'

export type UnfinishedWork = {
  /** The draft row, which is also the editor's address. */
  draftId: string
  /** Set once the draft has become an event. */
  eventId: string | null
  title: string | null
  /** Last save, or last update when nothing has been saved yet. */
  touchedAt: Date
  createdAt: Date
}

const ms = (d: Date) => (d instanceof Date && !Number.isNaN(d.getTime()) ? d.getTime() : 0)

/** The one piece of work to offer, or null. */
export function chooseUnfinished(items: readonly UnfinishedWork[]): UnfinishedWork | null {
  let best: UnfinishedWork | null = null
  for (const item of items) {
    if (!best) {
      best = item
      continue
    }
    const t = ms(item.touchedAt) - ms(best.touchedAt)
    if (t > 0) { best = item; continue }
    if (t < 0) continue

    const c = ms(item.createdAt) - ms(best.createdAt)
    if (c > 0) { best = item; continue }
    if (c < 0) continue

    if (item.draftId > best.draftId) best = item
  }
  return best
}

/** Board 1's second line: the name, or "Untitled event" when it has none. */
export function continueLabel(work: UnfinishedWork): string {
  const t = work.title
  return t && t.trim() !== '' ? t.trim() : UNTITLED_EVENT
}

export function continueHref(work: UnfinishedWork): string {
  return `/events/drafts/${work.draftId}`
}
