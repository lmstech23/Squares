import type { FieldError } from './eventValidation'
import {
  TITLE_MAX, VENUE_NAME_MAX, VENUE_ADDRESS_MAX, DESCRIPTION_MAX, ADDITIONAL_INFO_MAX,
  TIMEZONE_MAX, COVER_URL_MAX, CAPACITY_MIN, CAPACITY_MAX, DATE_MIN, DATE_MAX,
} from './draftLimits'

/**
 * What a HALF-FINISHED event may hold - M1a slice A2.
 *
 * DELIBERATELY NOT `validateEventDraft`. That validator answers "is this an
 * event?" and requires a title of at least three characters; a draft is a
 * person typing. Refusing to save "Ho" would lose the keystrokes it was given,
 * which is the one thing this slice exists to prevent.
 *
 * So this answers a different question: is anything here IMPOSSIBLE, as opposed
 * to unfinished? A nonsense time zone, an end before a start, a capacity of
 * zero, a custom colour with no custom theme. Each of those would be rejected
 * by the event or by a CHECK later, and the organizer deserves a field error
 * now rather than a 500 at conversion.
 *
 * Completeness is `draftReadiness`. Publishing is `validateForPublish`. The
 * three are separate on purpose.
 *
 * PURE. No Prisma, no Next, no clock.
 */

export type DraftPatch = {
  title?: string | null
  startsAt?: Date | null
  endsAt?: Date | null
  timezone?: string | null
  timezoneSource?: 'AUTO' | 'MANUAL' | null
  venueName?: string | null
  venueAddress?: string | null
  description?: string | null
  capacity?: number | null
  additionalInfo?: string | null
  coverImageUrl?: string | null
  coverImageWidth?: number | null
  coverImageHeight?: number | null
  coverSource?: 'FLYER' | 'PHOTO' | null
  titleFont?: 'SERIF' | 'CLEAN' | 'CONDENSED' | null
  pageTheme?: 'NAVY_GOLD' | 'DAALI_BLUE' | 'BLACK_WHITE' | 'CUSTOM' | null
  pageCustomColor?: string | null
  /** R2 (scope 4.1): "Choose your own" Background, Box and Text. */
  pageBackgroundColor?: string | null
  pageBoxColor?: string | null
  pageTextColor?: string | null
}

/**
 * EXPORTED so the event side cannot drift (M1a slice B, 12.52 ruling 3). The
 * same five presentation fields became editable on `daali_events` after
 * conversion; `eventPresentation.ts` validates them against THESE arrays rather
 * than a second copy of the allowed values.
 */
export const TIMEZONE_SOURCES = ['AUTO', 'MANUAL']
const COVER_SOURCES = ['FLYER', 'PHOTO']
export const TITLE_FONTS = ['SERIF', 'CLEAN', 'CONDENSED']
export const PAGE_THEMES = ['NAVY_GOLD', 'DAALI_BLUE', 'BLACK_WHITE', 'CUSTOM']
export const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/

function validTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/**
 * Validate the draft AS IT WOULD BE after the patch - merged, not the patch
 * alone. An end time is only wrong relative to a start time, and the start time
 * may have been saved ten minutes ago.
 */
export function validateDraftPatch(merged: DraftPatch): FieldError[] {
  const e: FieldError[] = []
  const add = (field: string, message: string) => e.push({ field, message })

  // TEXT. Every accepted text field is bounded - see draftLimits.ts for which
  // bounds are product rules and which are safety limits (12.43, ruling 2).
  const text: [keyof DraftPatch, number][] = [
    ['title', TITLE_MAX],
    ['venueName', VENUE_NAME_MAX],
    ['venueAddress', VENUE_ADDRESS_MAX],
    ['description', DESCRIPTION_MAX],
    ['additionalInfo', ADDITIONAL_INFO_MAX],
    ['timezone', TIMEZONE_MAX],
    ['coverImageUrl', COVER_URL_MAX],
  ]
  for (const [field, max] of text) {
    const value = merged[field]
    if (value === null || value === undefined) continue
    if (typeof value !== 'string') {
      add(String(field), 'This field must be text.')
    } else if (value.trim().length > max) {
      add(String(field), `This field is too long (at most ${max} characters).`)
    }
  }

  // DATES. A valid date, and inside the range the product can mean - an event
  // in 1900 or 2300 is a typo or a probe, and either way it is not storable
  // sense.
  for (const field of ['startsAt', 'endsAt'] as const) {
    const value = merged[field]
    if (!value) continue
    if (Number.isNaN(value.getTime())) {
      add(field, field === 'startsAt' ? 'Start time is not a valid date.' : 'End time is not a valid date.')
    } else if (value.getTime() < DATE_MIN || value.getTime() > DATE_MAX) {
      add(field, 'That date is outside the range Daali supports.')
    }
  }
  if (
    merged.startsAt && merged.endsAt &&
    !Number.isNaN(merged.startsAt.getTime()) && !Number.isNaN(merged.endsAt.getTime()) &&
    merged.endsAt <= merged.startsAt
  ) {
    add('endsAt', 'End time must be after the start time.')
  }
  if (typeof merged.timezone === 'string' && merged.timezone !== '' &&
      merged.timezone.length <= TIMEZONE_MAX && !validTimezone(merged.timezone)) {
    add('timezone', 'Not a recognized time zone.')
  }
  if (merged.capacity !== undefined && merged.capacity !== null) {
    if (!Number.isInteger(merged.capacity) || merged.capacity < CAPACITY_MIN) {
      add('capacity', `Capacity must be a whole number of at least ${CAPACITY_MIN}.`)
    } else if (merged.capacity > CAPACITY_MAX) {
      add('capacity', `Capacity must be at most ${CAPACITY_MAX}.`)
    }
  }

  // The enums, so an unknown value is a field error and not a Prisma crash.
  if (merged.timezoneSource && !TIMEZONE_SOURCES.includes(merged.timezoneSource)) {
    add('timezoneSource', 'Unknown time zone source.')
  }
  if (merged.coverSource && !COVER_SOURCES.includes(merged.coverSource)) {
    add('coverSource', 'Unknown cover source.')
  }
  if (merged.titleFont && !TITLE_FONTS.includes(merged.titleFont)) {
    add('titleFont', 'Unknown title font.')
  }
  if (merged.pageTheme && !PAGE_THEMES.includes(merged.pageTheme)) {
    add('pageTheme', 'Unknown page theme.')
  }

  // MIRRORS THE TWO CHECKS. Reported as field errors here so the editor can
  // show them, and still enforced by the database if anything bypasses this.
  const w = merged.coverImageWidth
  const h = merged.coverImageHeight
  if ((w === null || w === undefined) !== (h === null || h === undefined)) {
    add('coverImageWidth', 'A cover needs both a width and a height.')
  }
  if (w !== null && w !== undefined && (!Number.isInteger(w) || w < 1)) {
    add('coverImageWidth', 'Cover width must be a whole number of pixels.')
  }
  if (h !== null && h !== undefined && (!Number.isInteger(h) || h < 1)) {
    add('coverImageHeight', 'Cover height must be a whole number of pixels.')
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

/**
 * THE THREE R2 COLOURS (scope 4.1, 6.2): each empty or "#rrggbb", and set only
 * with "Choose your own" - the database's `..._page_own_colors` CHECKs, caught
 * here first so the host sees a field and not a raw error. Shared with
 * `validateEventPresentation`, so the two paths cannot disagree.
 */
export const OWN_COLOR_FIELDS = ['pageBackgroundColor', 'pageBoxColor', 'pageTextColor'] as const

export function validateOwnColors(merged: {
  pageTheme?: string | null
  pageBackgroundColor?: string | null
  pageBoxColor?: string | null
  pageTextColor?: string | null
}): FieldError[] {
  const e: FieldError[] = []
  for (const field of OWN_COLOR_FIELDS) {
    const v = merged[field]
    if (v === null || v === undefined) continue
    if (typeof v !== 'string' || !HEX_COLOR.test(v)) e.push({ field, message: 'Use a six-digit hex colour, like #1D4ED8.' })
    else if (merged.pageTheme !== 'CUSTOM') e.push({ field, message: 'A custom colour needs the custom page theme.' })
  }
  return e
}
