import { additionalFlagOn, directionsOffFrom, guestChangesOffFrom, keptTimesFrom, sectionsFlagOn, sectionsFrom, sectionsStepOn, startDateFrom, ticketTypesFrom, ticketsStepFrom, vipPackagesFrom, type DraftSection, type DraftTicketType, type DraftVipPackage } from '@/domain/draftDetails'
import type { LoadedEvent } from './editorFields'

/**
 * A draft row, as the editor page loads it - lifted out of the page so the
 * end-to-end regression (§12.105 item 3) can prove the SAME mapping the page
 * uses, from the stored row to the editor's fields, rather than a copy of it.
 */
export function loadedFromDraft(draft: {
  title: string | null
  startsAt: Date | null
  endsAt: Date | null
  timezone: string | null
  timezoneSource: 'AUTO' | 'MANUAL' | null
  venueName: string | null
  venueAddress: string | null
  description: string | null
  additionalInfo: string | null
  capacity: number | null
  titleFont: LoadedEvent['titleFont']
  pageTheme: LoadedEvent['pageTheme']
  pageCustomColor: string | null
  pageBackgroundColor?: string | null
  pageBoxColor?: string | null
  pageTextColor?: string | null
  details: unknown
}, stored?: { on: boolean; free: boolean } | null): LoadedEvent {
  return {
    title: draft.title,
    startsAt: draft.startsAt ? draft.startsAt.toISOString() : null,
    endsAt: draft.endsAt ? draft.endsAt.toISOString() : null,
    timezone: draft.timezone,
    timezoneSource: draft.timezoneSource,
    venueName: draft.venueName,
    venueAddress: draft.venueAddress,
    description: draft.description,
    additionalInfo: draft.additionalInfo,
    capacity: draft.capacity,
    titleFont: draft.titleFont,
    pageTheme: draft.pageTheme,
    pageCustomColor: draft.pageCustomColor,
    pageBackgroundColor: draft.pageBackgroundColor ?? null,
    pageBoxColor: draft.pageBoxColor ?? null,
    pageTextColor: draft.pageTextColor ?? null,
    sections: sectionsFrom(draft.details),
    sectionsOn: sectionsStepOn(draft.details),
    vipPackages: vipPackagesFrom(draft.details),
    // A date kept without a start time (§12.106).
    startDate: startDateFrom(draft.details),
    // Times kept without a date (§12.130).
    ...keptTimesFrom(draft.details),
    ...ticketsFrom(draft.details, draft.capacity, stored),
    ticketTypes: ticketTypesFrom(draft.details),
    directionsOff: directionsOffFrom(draft.details),
    additionalOn: additionalFlagOn(draft.details),
    guestChangesOff: guestChangesOffFrom(draft.details),
  }
}

/** The Tickets step (§12.124 T2) in the loaded shape. */
function ticketsFrom(
  details: unknown,
  capacity: number | null,
  /** The setting's own stored row (§12.129), when the caller has read it. */
  stored?: { on: boolean; free: boolean } | null,
): { ticketsOn: boolean; ticketsFree: boolean } {
  const t = stored ?? ticketsStepFrom(details, capacity)
  return { ticketsOn: t.on, ticketsFree: t.free }
}

/**
 * A converted event, as the editor page loads it - the same mapping for the
 * page and for "Upload new flyer" on an unpublished event (§12.116 ruling 4),
 * so the form after a replacement is exactly what a reload would show.
 */
export function loadedFromEvent(
  e: {
    title: string
    startsAt: Date
    endsAt: Date | null
    timezone: string
    timezoneSource: 'AUTO' | 'MANUAL' | null
    venueName: string | null
    venueAddress: string | null
    description: string | null
    additionalInfo: string | null
    capacity: number | null
    titleFont: LoadedEvent['titleFont']
    pageTheme: LoadedEvent['pageTheme']
    pageCustomColor: string | null
    pageBackgroundColor?: string | null
    pageBoxColor?: string | null
    pageTextColor?: string | null
  },
  sections: DraftSection[],
  vipPackages: DraftVipPackage[] = [],
  /**
   * The details document of the event's own draft row, where the Tickets step
   * is kept for an event (§12.124 T2: no column, no migration).
   */
  draftDetails: unknown = null,
  /** From `readEventTicketTypes`; absent, the draft row's copy is read. */
  ticketTypes?: DraftTicketType[],
  /** From `readTicketsSetting` (§12.129); absent, the document is read. */
  stored?: { on: boolean; free: boolean } | null,
): LoadedEvent {
  return {
    title: e.title,
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt ? e.endsAt.toISOString() : null,
    timezone: e.timezone,
    timezoneSource: e.timezoneSource,
    venueName: e.venueName,
    venueAddress: e.venueAddress,
    description: e.description,
    additionalInfo: e.additionalInfo,
    capacity: e.capacity,
    titleFont: e.titleFont,
    pageTheme: e.pageTheme,
    pageCustomColor: e.pageCustomColor,
    pageBackgroundColor: e.pageBackgroundColor ?? null,
    pageBoxColor: e.pageBoxColor ?? null,
    pageTextColor: e.pageTextColor ?? null,
    sections,
    vipPackages,
    // Chosen with nothing in it yet stays chosen (Jan 1), from the flag alone.
    sectionsOn: sectionsFlagOn(draftDetails),
    ...ticketsFrom(draftDetails, e.capacity, stored),
    ticketTypes: ticketTypes ?? ticketTypesFrom(draftDetails),
    // "Get directions" switched off (§12.150 item 2): on the draft row.
    directionsOff: directionsOffFrom(draftDetails),
    additionalOn: additionalFlagOn(draftDetails),
    // "Guests can change or cancel their RSVP" (§12.158): on the draft row too.
    guestChangesOff: guestChangesOffFrom(draftDetails),
  }
}
