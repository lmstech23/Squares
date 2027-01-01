import { repeatFrom, scheduleFrom, type DraftRepeat } from '@/domain/draftDetails'
import type { DraftSchedule } from '@/domain/scheduling/schedule'
import { repeatStateFrom, repeats } from './repeatState'
import type { EditorFields } from './editorFields'

/**
 * "ADD TO YOUR PAGE" AS THE HOST LEFT IT (Jan 1, her standing rule: "all tasks
 * a host add to their event should be editable and show when the host edits").
 * What the editor starts with, before and after publishing, on any date.
 */

/** The schedule the host chose: the draft's own, else (a further date of a series) the series' first date's. */
export function editorRepeat(ownDetails: unknown, seriesDetails: unknown = null): DraftSchedule | DraftRepeat | null {
  return scheduleFrom(ownDetails) ?? repeatFrom(ownDetails) ?? scheduleFrom(seriesDetails) ?? repeatFrom(seriesDetails)
}

export type AddToYourPage = {
  tickets: boolean
  scheduling: boolean
  /** Listed: always before publishing; after, when the host chose it (a one-time event gets no Scheduling, pending her ruling). */
  schedulingListed: boolean
  sections: boolean
  additional: boolean
}

export function initialChoices(
  fields: Pick<EditorFields, 'ticketsOn' | 'sectionsOn' | 'additionalInfo' | 'additionalOn'>,
  initialRepeat: DraftSchedule | DraftRepeat | null,
  published: boolean,
): AddToYourPage {
  const scheduling = repeats(repeatStateFrom(initialRepeat))
  return {
    tickets: fields.ticketsOn,
    scheduling,
    schedulingListed: !published || scheduling,
    sections: fields.sectionsOn,
    additional: fields.additionalOn === true || fields.additionalInfo.trim() !== '',
  }
}
