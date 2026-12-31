import type { FieldError } from './eventValidation'
import { ADDITIONAL_INFO_MAX } from './draftLimits'
import {
  TIMEZONE_SOURCES, TITLE_FONTS, PAGE_THEMES, HEX_COLOR, validateOwnColors,
} from './draftValidation'

/**
 * The five presentation fields an event keeps editable after conversion -
 * M1a slice B (addendum 12.52, ruling 3).
 *
 * WHY THIS EXISTS. A draft and the event it becomes hold the same columns, but
 * until slice B only the draft could write these five: `additionalInfo` (3.4 as
 * limited by D-8), the three Page Style columns (12.18) and `timezoneSource`
 * (12.5, C-2). Conversion happens at the first complete save by a signed-in
 * organizer - very early - so without this the editor stopped being able to
 * change them the moment the event appeared, silently.
 *
 * VALIDATED BEFORE THE WRITE, and that is the point. `pageCustomColor` is
 * allowed only alongside `pageTheme = CUSTOM`, a rule the database enforces
 * with the `daali_events_page_custom_color` CHECK - and a CHECK violation
 * arrives as a raw database error, not as a field an organizer can fix.
 *
 * MERGED, NOT THE PATCH ALONE. The colour is only wrong relative to the theme,
 * and the theme may have been saved ten minutes ago. Same reasoning as
 * `validateDraftPatch`, and the allowed values come from that module so the two
 * paths cannot disagree about what an enum is.
 *
 * PURE. No Prisma, no Next, no clock.
 */

export type EventPresentation = {
  additionalInfo?: string | null
  titleFont?: string | null
  pageTheme?: string | null
  pageCustomColor?: string | null
  /** R2 (scope 4.1). */
  pageBackgroundColor?: string | null
  pageBoxColor?: string | null
  pageTextColor?: string | null
  timezoneSource?: string | null
}

export function validateEventPresentation(merged: EventPresentation): FieldError[] {
  const e: FieldError[] = []
  const add = (field: string, message: string) => e.push({ field, message })

  const info = merged.additionalInfo
  if (info !== null && info !== undefined) {
    if (typeof info !== 'string') {
      add('additionalInfo', 'This field must be text.')
    } else if (info.trim().length > ADDITIONAL_INFO_MAX) {
      add('additionalInfo', `This field is too long (at most ${ADDITIONAL_INFO_MAX} characters).`)
    }
  }

  if (merged.timezoneSource && !TIMEZONE_SOURCES.includes(merged.timezoneSource)) {
    add('timezoneSource', 'Unknown time zone source.')
  }
  if (merged.titleFont && !TITLE_FONTS.includes(merged.titleFont)) {
    add('titleFont', 'Unknown title font.')
  }
  if (merged.pageTheme && !PAGE_THEMES.includes(merged.pageTheme)) {
    add('pageTheme', 'Unknown page theme.')
  }

  const custom = merged.pageCustomColor
  if (custom !== null && custom !== undefined) {
    if (merged.pageTheme !== 'CUSTOM') {
      add('pageCustomColor', 'A custom colour needs the custom page theme.')
    }
    if (!HEX_COLOR.test(custom)) {
      add('pageCustomColor', 'Use a six-digit hex colour, like #1D4ED8.')
    }
  } else if (merged.pageTheme === 'CUSTOM') {
    add('pageCustomColor', 'The custom page theme needs a colour.')
  }
  e.push(...validateOwnColors(merged))

  return e
}
