import type { FieldError } from './eventValidation'
import type { DateTimeAnswers, MonthWeek, RepeatEndingKind, RepeatFrequency, RepeatRule } from './seriesDates'
import { validateDraftSchedule, type DraftSchedule } from './scheduling/schedule'
import {
  SECTIONS_MAX, SECTION_NAME_MAX, SECTION_GUESTS_MIN, SECTION_GUESTS_MAX,
  SECTION_PRICE_MIN, SECTION_PRICE_MAX, SECTION_QUANTITY_MIN, SECTION_QUANTITY_MAX,
  DETAILS_BYTES_MAX, DATE_MIN, DATE_MAX,
  VIP_PACKAGES_MAX, VIP_NAME_MAX, VIP_DESCRIPTION_MAX,
  TICKET_TYPES_MAX, TICKET_NAME_MAX, TICKET_QUANTITY_MAX,
} from './draftLimits'

/**
 * The versioned part of a draft - M1a slice A2 (addendum 12.41, ruling 6).
 *
 * WHY A VERSIONED DOCUMENT AND NOT MORE COLUMNS. Every scalar the M1a editor
 * writes has a typed column on `daali_event_drafts`, mirroring `daali_events`,
 * so conversion is a copy. Sections are the one shape that does not fit a
 * column: they are a LIST, and they become rows. Later editor steps will add
 * to this document rather than to the table, so slices B and C need no
 * migration of their own.
 *
 * VALIDATED ON EVERY SAVE, AND STRICTLY. An unknown key or an unsupported
 * version is REJECTED, never stored: a draft that holds data no build
 * understands is a draft that silently loses it at conversion. Nothing
 * speculative belongs here - in M1a the document carries sections and, since
 * §12.106, one more thing: `startDate`.
 *
 * `startDate` - A DATE WHOSE START TIME IS NOT KNOWN (§12.106, option A). The
 * draft stores the start as one instant, `startsAt`, and an instant needs a
 * time. When a flyer gives a complete date but no usable start time, the date
 * is kept HERE, as "YYYY-MM-DD", and `startsAt` stays null - so an unknown
 * start is never stored as midnight, and an explicit midnight (a `startsAt`
 * at 00:00 with no `startDate`) stays distinguishable from it. It is
 * meaningful only while `startsAt` is null; once a start time exists, the
 * date is in `startsAt` and this key is dropped.
 *
 * `startTime`, `endTime` - TIMES WHOSE DATE IS NOT KNOWN (§12.130), "HH:mm".
 * The mirror of `startDate`: a flyer that prints a time but no usable date
 * keeps the time here while `startsAt` (or `endsAt`) is null, so it survives
 * saves and reopening. Each is dropped once its instant exists.
 *
 * PURE. No Prisma, no Next, no clock.
 */

export const DRAFT_DETAILS_VERSION = 1

/**
 * Mirrors `DaaliEventSection`'s editable fields (addendum 3.3).
 *
 * BLANK IS NULL (§12.116 rulings 7 and 9; §12.120). A section may be saved
 * before it is complete, and a value nobody gave is never invented: a blank
 * guest count or price is null, not 0, and a blank "How many?" is null, not 1.
 * Completeness is checked at PUBLISHING (3.3 required-or-removed), by
 * `sectionIsComplete`.
 */
export type DraftSection = {
  name: string | null
  guestCount: number | null
  priceCents: number | null
  quantity: number | null
  sortOrder: number
}

/**
 * `sectionsOn` - THE STEP IS ON, EVEN WITH NOTHING IN IT YET (§12.118,
 * §12.119). A flyer that mentions sections or VIP switches "Sections & VIP" on
 * whether or not it gives any entry, and an organizer may add the step from
 * "Add to your page" before typing anything; either way the step must survive
 * a save. Present only as `true`.
 */
/**
 * An informational VIP package (3.3; §12.116 r5; §12.120): Name, Description
 * (shown to guests, at most 1,000 characters), Price, "How many?". Mirrors
 * `DaaliEventVipPackage`. Blank is null, as for sections.
 */
export type DraftVipPackage = {
  name: string | null
  description: string | null
  priceCents: number | null
  quantity: number | null
  sortOrder: number
}

/**
 * A ticket type (addendum 3.2; §12.127 item 1; `TicketDesign.png`): Name
 * (optional - guests see "Ticket" when it is blank), Price per ticket, an
 * "Early bird pricing" checkbox with its early price and end date, and "How
 * many tickets?". Mirrors `DaaliEventTicketType`.
 *
 * BLANK IS NULL, as for sections: nothing is invented, and "How many
 * tickets?" starts blank (§12.127 small detail 1). Completeness is checked
 * where it is shown (`ticketTypeIsComplete`). Configured and shown only:
 * nothing is sold in M1a.
 */
export type DraftTicketType = {
  name: string | null
  priceCents: number | null
  earlyBird: boolean
  earlyBirdPriceCents: number | null
  /** "YYYY-MM-DD", the last day of the early price. */
  earlyBirdEndsOn: string | null
  quantity: number | null
  sortOrder: number
}

/**
 * Is a ticket type complete enough to show to guests? A price; with early
 * bird on, its price and its end date too (3.2: "both required").
 */
export function ticketTypeIsComplete(
  t: Pick<DraftTicketType, 'priceCents' | 'earlyBird' | 'earlyBirdPriceCents' | 'earlyBirdEndsOn'>,
): boolean {
  if (t.priceCents === null) return false
  if (!t.earlyBird) return true
  return t.earlyBirdPriceCents !== null && t.earlyBirdEndsOn !== null
}

export type DraftDetails = {
  sections: DraftSection[]
  startDate?: string
  /** "HH:mm" kept while `startsAt` is null (§12.130). */
  startTime?: string
  /** "HH:mm" kept while `endsAt` is null (§12.130). */
  endTime?: string
  sectionsOn?: true
  /** Present only when there is at least one. */
  vipPackages?: DraftVipPackage[]
  /**
   * TICKETS IS ON (§12.124 T2). Daali does not assume an event is free, paid
   * or requires registration, so the Tickets step is no longer always there:
   * it is on when the flyer explicitly mentions tickets, free admission or
   * RSVP, when the host adds it from "Add to your page", or when the host
   * answers "Is this a free event?". Present only as `true`.
   *
   * Kept here, and for a converted event on its draft row, because neither
   * table has a column for it and no migration is authorized (§12.124).
   */
  ticketsOn?: true
  /**
   * "This is a free event" is ticked - the free-event RSVP configuration.
   * Present only as `true`, and only with `ticketsOn`.
   */
  ticketsFree?: true
  /**
   * Ticket types (3.2; §12.127). Present only when there is at least one.
   * For a converted event, kept on its draft row until the ticket-type table
   * exists, and read from the table once it does.
   */
  ticketTypes?: DraftTicketType[]
  /**
   * "GET DIRECTIONS" SWITCHED OFF FOR THIS EVENT (§12.150 item 2, from
   * §12.148). Some events have several venues, so the link is optional. Present
   * only as `true`; absent, the link shows whenever there is an address. Kept
   * here, and for a converted event on its draft row, like the Tickets step:
   * no column and no migration.
   */
  directionsOff?: true
  /**
   * "ADDITIONAL INFO" CHOSEN WITH NO TEXT YET (§12.263, §12.264 item C): the
   * step stays selected, as Sections & VIP does. Present only as `true`; text
   * in Additional Info already means it is chosen.
   */
  additionalOn?: true
  /**
   * "GUESTS CAN CHANGE OR CANCEL THEIR RSVP" SWITCHED OFF (§12.158, §12.159;
   * T1). Present only as `true`; absent, guests may change or cancel until the
   * cutoff, which is today's behaviour. Mirrored into the typed column
   * daali_ticket_settings."guestChangesAllowed" in the same transaction
   * (`syncTicketSetting`), and read from there first.
   */
  guestChangesOff?: true
  /**
   * "DOES THIS EVENT REPEAT?" (R1; §12.153-§12.155, §12.187). The host's choice
   * before publishing, kept here with no migration until publish, as the
   * approved plan says (§12.154: "Before publishing, the repeat choice is kept
   * in the draft with no migration"). Written ONLY by events.setRepeat, never
   * by the editor's ordinary save. Absent: the event does not repeat - every
   * event before R1, and the default.
   */
  repeat?: DraftRepeat
  /**
   * THE SCHEDULING STEP'S CHOICE (SCHEDULING-SCOPE.md, SCHEDULING-INTERFACE.md):
   * several rules, unticked dates and clock-change answers by slot. Checked
   * strictly (scheduling/schedule.ts). A draft holds a `repeat` or a
   * `schedule`, never both; R1's `repeat` stays valid (ruling 20).
   */
  schedule?: DraftSchedule
}

/**
 * The stored repeat choice. The first date and the times are the host's own
 * wall-clock values as typed, so a series is never derived from an instant
 * that a clock change has already moved; the publish command checks them
 * against the event before creating anything.
 */
export type DraftRepeat = {
  frequency: RepeatFrequency
  /** Present exactly when frequency is MONTHLY_BY_WEEKDAY. */
  monthWeek?: MonthWeek
  firstDate: string
  startTime: string
  endTime?: string
  /** Absent until the host chooses (no ending is pre-selected, R1-SCOPE 2.1). */
  ending?: RepeatEndingKind
  /** With AFTER_COUNT: at least 2, the original included; at most 400, the database's technical
   *  backstop (scope §4.4). The product limit (60 upcoming) is the planner's and the command's. */
  count?: number
  /** With ON_DATE: the last day a date may start on. */
  until?: string
  /** The dates the host unticked. */
  skipped: string[]
  /** The host's answers on clock-change nights, by date. */
  times?: DateTimeAnswers
}

const FREQUENCIES: readonly RepeatFrequency[] = ['DAILY', 'WEEKLY', 'EVERY_TWO_WEEKS', 'MONTHLY_BY_WEEKDAY', 'MONTHLY_BY_DATE']
const MONTH_WEEKS: readonly MonthWeek[] = ['FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'LAST']
const REPEAT_KEYS = ['frequency', 'monthWeek', 'firstDate', 'startTime', 'endTime', 'ending', 'count', 'until', 'skipped', 'times']
/** Mirrors the series table's CHECK (cardinality <= 200). */
export const REPEAT_SKIPPED_MAX = 200
const REPEAT_TIMES_MAX = 60

/** Strictly read `repeat`, adding every problem to `errors`. Null when absent or invalid. */
function readRepeat(raw: unknown, errors: FieldError[]): DraftRepeat | null {
  if (raw === undefined || raw === null) return null
  const at = 'details.repeat'
  const bad = (field: string, message: string) => errors.push({ field: `${at}${field}`, message })
  if (!isObject(raw)) {
    bad('', 'The repeat choice is not recognised.')
    return null
  }
  const before = errors.length
  for (const key of Object.keys(raw)) if (!REPEAT_KEYS.includes(key)) bad(`.${key}`, 'Unknown field in the repeat choice.')
  const frequency = raw.frequency as RepeatFrequency
  if (!FREQUENCIES.includes(frequency)) bad('.frequency', 'Choose how this event repeats.')
  const monthWeek = raw.monthWeek
  if (frequency === 'MONTHLY_BY_WEEKDAY') {
    if (!MONTH_WEEKS.includes(monthWeek as MonthWeek)) bad('.monthWeek', 'Choose which week of the month.')
  } else if (!blank(monthWeek)) bad('.monthWeek', 'Only a monthly-by-weekday repeat has a week of the month.')
  if (!isCalendarDate(raw.firstDate)) bad('.firstDate', 'Choose the date first.')
  if (!isClockTime(raw.startTime)) bad('.startTime', 'Choose a start time first.')
  if (!blank(raw.endTime) && !isClockTime(raw.endTime)) bad('.endTime', 'Enter a valid time.')
  const ending = raw.ending
  if (!blank(ending) && ending !== 'AFTER_COUNT' && ending !== 'ON_DATE') bad('.ending', 'Choose how this event ends.')
  if (ending === 'AFTER_COUNT') {
    if (!isInt(raw.count) || raw.count < 2 || raw.count > 400) bad('.count', 'Choose how many dates, including this one.')
  } else if (!blank(raw.count)) bad('.count', 'A number of dates goes with "After".')
  if (ending === 'ON_DATE') {
    if (!isCalendarDate(raw.until)) bad('.until', 'Choose the last day.')
  } else if (!blank(raw.until)) bad('.until', 'A last day goes with "On".')
  const skipped = raw.skipped === undefined ? [] : raw.skipped
  if (!Array.isArray(skipped) || skipped.length > REPEAT_SKIPPED_MAX || !skipped.every(isCalendarDate)
    || new Set(skipped).size !== skipped.length) {
    bad('.skipped', 'The unticked dates are not recognised.')
  } else if (skipped.includes(raw.firstDate as string)) {
    bad('.skipped', 'The first date can\u2019t be unticked. Change the date instead.')
  }
  let times: DateTimeAnswers | undefined
  if (!blank(raw.times)) {
    const t = raw.times
    if (!isObject(t) || Object.keys(t).length > REPEAT_TIMES_MAX) {
      bad('.times', 'The clock-change answers are not recognised.')
    } else {
      times = {}
      for (const [day, v] of Object.entries(t)) {
        const okAnswer = (a: unknown) => a === undefined || (isObject(a)
          && Object.keys(a).every((k) => k === 'time' || k === 'which')
          && ((isClockTime(a.time) && a.which === undefined) || (a.time === undefined && (a.which === 'EARLIER' || a.which === 'LATER'))))
        if (!isCalendarDate(day) || !isObject(v) || !Object.keys(v).every((k) => k === 'start' || k === 'end')
          || !okAnswer(v.start) || !okAnswer(v.end)) {
          bad('.times', 'The clock-change answers are not recognised.')
          break
        }
        times[day] = v as DateTimeAnswers[string]
      }
    }
  }
  if (errors.length > before) return null
  const out: DraftRepeat = {
    frequency,
    firstDate: raw.firstDate as string,
    startTime: raw.startTime as string,
    skipped: [...(skipped as string[])].sort(),
  }
  if (frequency === 'MONTHLY_BY_WEEKDAY') out.monthWeek = monthWeek as MonthWeek
  if (isClockTime(raw.endTime)) out.endTime = raw.endTime
  if (ending === 'AFTER_COUNT' || ending === 'ON_DATE') out.ending = ending
  if (ending === 'AFTER_COUNT') out.count = raw.count as number
  if (ending === 'ON_DATE') out.until = raw.until as string
  if (times && Object.keys(times).length) out.times = times
  return out
}

/** The stored repeat choice, or null. Read the same way on every path. */
export function repeatFrom(details: unknown): DraftRepeat | null {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  return checked !== null && checked.ok && checked.details?.repeat ? checked.details.repeat : null
}

/** The scheduling step's stored schedule (G7), or null. Read the same way on every path. */
export function scheduleFrom(details: unknown): DraftSchedule | null {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  return checked !== null && checked.ok && checked.details?.schedule ? checked.details.schedule : null
}

/**
 * The details document with the repeat choice set (or removed), everything
 * else kept exactly. Null when the result would be an empty document and there
 * was none before.
 */
export function withRepeat(details: unknown, repeat: DraftRepeat | null): DraftDetails | null {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  const existing = checked !== null && checked.ok ? checked.details : null
  if (!existing && !repeat) return null
  const next: DraftDetails = existing ? { ...existing } : { sections: [] }
  delete next.repeat
  if (repeat) next.repeat = repeat
  return next
}

/**
 * The details document with the scheduling step's `schedule` set (or removed),
 * R1's `repeat` always removed (a draft holds one or the other), everything
 * else kept exactly. Null when the result would be an empty document and there
 * was none before.
 */
export function withSchedule(details: unknown, schedule: DraftSchedule | null): DraftDetails | null {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  const existing = checked !== null && checked.ok ? checked.details : null
  if (!existing && !schedule) return null
  const next: DraftDetails = existing ? { ...existing } : { sections: [] }
  delete next.repeat
  delete next.schedule
  if (schedule) next.schedule = schedule
  return next
}

/** The stored choice as the rule planSeries works out, in the event's time zone. */
export function ruleFromRepeat(r: DraftRepeat, timezone: string): RepeatRule {
  return {
    frequency: r.frequency,
    monthWeek: r.monthWeek ?? null,
    firstDate: r.firstDate,
    startTime: r.startTime,
    endTime: r.endTime ?? null,
    timezone,
    ending: r.ending ?? null,
    count: r.count ?? null,
    until: r.until ?? null,
    skipped: r.skipped,
    times: r.times ?? {},
  }
}

/**
 * Is a VIP package complete enough to show to guests and to satisfy
 * "required or removed" (3.3)? Name and price; "How many?" is optional
 * (§12.120); the description is optional.
 */
export function vipPackageIsComplete(v: Pick<DraftVipPackage, 'name' | 'priceCents'>): boolean {
  return v.name !== null && v.name.trim() !== '' && v.priceCents !== null
}

/**
 * Is a section complete enough to show to guests and to satisfy "required or
 * removed" (3.3)? Number of guests and price; "How many?" is optional
 * (§12.120). The name is never shown to guests and is optional.
 */
export function sectionIsComplete(s: Pick<DraftSection, 'guestCount' | 'priceCents'>): boolean {
  return s.guestCount !== null && s.priceCents !== null
}

/**
 * Is this "YYYY-MM-DD" a real calendar day inside the range every draft date
 * is held to (DATE_MIN .. DATE_MAX)? "2027-02-30" is not.
 */
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return false
  const at = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  if (Number.isNaN(at) || at < DATE_MIN || at > DATE_MAX) return false
  return new Date(at).toISOString().slice(0, 10) === value
}

export type DraftDetailsCheck =
  | { ok: true; details: DraftDetails | null }
  | { ok: false; errors: FieldError[] }


const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)

/** Not given: absent or null. */
const blank = (v: unknown): boolean => v === undefined || v === null

/** The keys a details document may carry. Anything else is refused. */
const KNOWN_KEYS = ['sections', 'startDate', 'startTime', 'endTime', 'sectionsOn', 'vipPackages', 'ticketsOn', 'ticketsFree', 'ticketTypes', 'directionsOff', 'guestChangesOff', 'repeat', 'schedule', 'additionalOn']

/**
 * Check a details document against its version.
 *
 * `null` and `undefined` are both "no document", which is what a draft that has
 * not reached the Sections step has. An empty `sections` array is different: it
 * means the organizer removed every section, and it is kept.
 */
export function validateDraftDetails(version: number, value: unknown): DraftDetailsCheck {
  const errors: FieldError[] = []

  if (!isInt(version) || version < 1) {
    return { ok: false, errors: [{ field: 'detailsVersion', message: 'Unsupported draft version.' }] }
  }
  if (version !== DRAFT_DETAILS_VERSION) {
    return {
      ok: false,
      errors: [{ field: 'detailsVersion', message: `This build understands draft version ${DRAFT_DETAILS_VERSION}, not ${version}.` }],
    }
  }

  if (value === null || value === undefined) return { ok: true, details: null }

  if (!isObject(value)) {
    return { ok: false, errors: [{ field: 'details', message: 'Draft details must be an object.' }] }
  }

  // STRICT. An unknown key is a rejection, not something to ignore: ignoring it
  // means accepting a save and dropping part of it.
  for (const key of Object.keys(value)) {
    if (!KNOWN_KEYS.includes(key)) errors.push({ field: `details.${key}`, message: 'Unknown field in draft details.' })
  }
  for (const flag of ['sectionsOn', 'ticketsOn', 'ticketsFree', 'directionsOff', 'guestChangesOff', 'additionalOn'] as const) {
    if (value[flag] !== undefined && value[flag] !== null && value[flag] !== true) {
      errors.push({ field: `details.${flag}`, message: 'Unknown field in draft details.' })
    }
  }

  const startDate = value.startDate
  if (startDate !== undefined && startDate !== null && !isCalendarDate(startDate)) {
    errors.push({ field: 'details.startDate', message: 'Start time is not a valid date.' })
  }
  for (const key of ['startTime', 'endTime'] as const) {
    const v = value[key]
    if (v !== undefined && v !== null && !isClockTime(v)) {
      errors.push({ field: `details.${key}`, message: 'Enter a valid time.' })
    }
  }

  const raw = value.sections
  const sections: DraftSection[] = []

  if (raw !== undefined && raw !== null) {
    if (!Array.isArray(raw)) {
      errors.push({ field: 'details.sections', message: 'Sections must be a list.' })
    } else if (raw.length > SECTIONS_MAX) {
      errors.push({ field: 'details.sections', message: `At most ${SECTIONS_MAX} sections.` })
    } else {
      raw.forEach((item, i) => {
        const at = `details.sections[${i}]`
        if (!isObject(item)) {
          errors.push({ field: at, message: 'Each section must be an object.' })
          return
        }
        for (const key of Object.keys(item)) {
          if (!['name', 'guestCount', 'priceCents', 'quantity', 'sortOrder'].includes(key)) {
            errors.push({ field: `${at}.${key}`, message: 'Unknown field in a section.' })
          }
        }
        const name = item.name
        if (name !== undefined && name !== null && typeof name !== 'string') {
          errors.push({ field: `${at}.name`, message: 'Section name must be text.' })
        } else if (typeof name === 'string' && name.length > SECTION_NAME_MAX) {
          errors.push({ field: `${at}.name`, message: 'Section name is too long.' })
        }
        // BOUNDED ABOVE AS WELL AS BELOW (12.43, ruling 2). Each of these is a
        // PostgreSQL `integer` on daali_event_sections; a value past its range
        // would reach the database as a raw error at conversion rather than as
        // a field the organizer can fix.
        // BLANK IS ALLOWED; A VALUE THAT IS PRESENT IS STILL CHECKED.
        if (!blank(item.guestCount) && (!isInt(item.guestCount) || item.guestCount < SECTION_GUESTS_MIN)) {
          errors.push({ field: `${at}.guestCount`, message: `Number of guests must be a whole number of at least ${SECTION_GUESTS_MIN}.` })
        } else if (isInt(item.guestCount) && item.guestCount > SECTION_GUESTS_MAX) {
          errors.push({ field: `${at}.guestCount`, message: `Number of guests must be at most ${SECTION_GUESTS_MAX}.` })
        }
        if (!blank(item.priceCents) && (!isInt(item.priceCents) || item.priceCents < SECTION_PRICE_MIN)) {
          errors.push({ field: `${at}.priceCents`, message: 'Price must be a whole number of cents.' })
        } else if (isInt(item.priceCents) && item.priceCents > SECTION_PRICE_MAX) {
          errors.push({ field: `${at}.priceCents`, message: 'That price is higher than Daali supports.' })
        }
        if (!blank(item.quantity) && (!isInt(item.quantity) || item.quantity < SECTION_QUANTITY_MIN)) {
          errors.push({ field: `${at}.quantity`, message: `How many must be a whole number of at least ${SECTION_QUANTITY_MIN}.` })
        } else if (isInt(item.quantity) && item.quantity > SECTION_QUANTITY_MAX) {
          errors.push({ field: `${at}.quantity`, message: `How many must be at most ${SECTION_QUANTITY_MAX}.` })
        }
        if (item.sortOrder !== undefined && (!isInt(item.sortOrder) || item.sortOrder < 0)) {
          errors.push({ field: `${at}.sortOrder`, message: 'Sort order must be a whole number.' })
        }
        sections.push({
          name: typeof name === 'string' ? (name.trim() || null) : null,
          guestCount: isInt(item.guestCount) ? item.guestCount : null,
          priceCents: isInt(item.priceCents) ? item.priceCents : null,
          quantity: isInt(item.quantity) ? item.quantity : null,
          sortOrder: isInt(item.sortOrder) ? item.sortOrder : i,
        })
      })
    }
  }

  if (errors.length) return { ok: false, errors }

  // THE DOCUMENT'S OWN SIZE. Every field above is bounded, but a bounded field
  // repeated enough times is still a large row, and this column is written by
  // an unauthenticated caller.
  const vipPackages = readVipPackages(value.vipPackages, errors)
  const ticketTypes = readTicketTypes(value.ticketTypes, errors)
  const repeat = readRepeat(value.repeat, errors)
  let schedule: DraftSchedule | null = null
  if (value.schedule !== undefined) {
    const s = validateDraftSchedule(value.schedule)
    if (s.ok) schedule = s.schedule
    else errors.push(...s.errors)
    if (value.repeat !== undefined) errors.push({ field: 'details.schedule', message: 'A draft holds a repeat or a schedule, not both.' })
  }
  if (errors.length) return { ok: false, errors }

  const out: DraftDetails = isCalendarDate(startDate) ? { sections, startDate } : { sections }
  if (isClockTime(value.startTime)) out.startTime = value.startTime
  if (isClockTime(value.endTime)) out.endTime = value.endTime
  if (value.sectionsOn === true) out.sectionsOn = true
  if (value.ticketsOn === true) out.ticketsOn = true
  // Free only means something while Tickets is on.
  if (value.ticketsOn === true && value.ticketsFree === true) out.ticketsFree = true
  if (vipPackages.length) out.vipPackages = vipPackages
  if (ticketTypes.length) out.ticketTypes = ticketTypes
  if (value.directionsOff === true) out.directionsOff = true
  if (value.guestChangesOff === true) out.guestChangesOff = true
  if (value.additionalOn === true) out.additionalOn = true
  if (repeat) out.repeat = repeat
  if (schedule) out.schedule = schedule
  const bytes = Buffer.byteLength(JSON.stringify(out), 'utf8')
  if (bytes > DETAILS_BYTES_MAX) {
    return {
      ok: false,
      errors: [{ field: 'details', message: `These details are too large (at most ${DETAILS_BYTES_MAX} bytes).` }],
    }
  }

  return { ok: true, details: out }
}

/**
 * The date kept without a start time (§12.106), or null. Read the same way on
 * every path - the editor page, the draft GET, a reading's merge - so a
 * malformed value is never half-honoured.
 */
export function startDateFrom(details: unknown): string | null {
  if (!isObject(details)) return null
  return isCalendarDate(details.startDate) ? details.startDate : null
}

/** The times kept without a date (§12.130), each "HH:mm" or null. */
export function keptTimesFrom(details: unknown): { startTime: string | null; endTime: string | null } {
  if (!isObject(details)) return { startTime: null, endTime: null }
  return {
    startTime: isClockTime(details.startTime) ? details.startTime : null,
    endTime: isClockTime(details.endTime) ? details.endTime : null,
  }
}

/** "HH:mm" on a 24-hour clock. */
export function isClockTime(v: unknown): v is string {
  return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
}

/** What conversion writes as section rows, in the order the editor set. */
export function sectionsFrom(details: unknown): DraftSection[] {
  if (!isObject(details)) return []
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, details)
  if (!checked.ok || !checked.details) return []
  return [...checked.details.sections].sort((a, b) => a.sortOrder - b.sortOrder)
}

/** Is "Sections & VIP" switched on in this document, entries or not? */
export function sectionsStepOn(details: unknown): boolean {
  if (!isObject(details)) return false
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, details)
  if (!checked.ok || !checked.details) return false
  return (
    checked.details.sectionsOn === true ||
    checked.details.sections.length > 0 ||
    (checked.details.vipPackages?.length ?? 0) > 0
  )
}

/**
 * Is the Tickets step on, and is "This is a free event" ticked (§12.124 T2)?
 *
 * From the document's own flags, and - for a draft or event saved before T2,
 * when Tickets was always a step and always free - from a capacity: a host who
 * set "How many?" on the old free RSVP step configured free tickets. With no
 * flag and no capacity, nothing is assumed: Tickets is off.
 */
export function ticketsStepFrom(details: unknown, capacity: number | null): { on: boolean; free: boolean } {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  const d = checked && checked.ok ? checked.details : null
  if (d?.ticketsOn === true) return { on: true, free: d.ticketsFree === true }
  const legacy = capacity !== null && capacity !== undefined
  return { on: legacy, free: legacy }
}

/**
 * The details document with the Tickets flags set to `tickets`, everything
 * else kept. Null when the result would be an empty document and there was
 * none before.
 */
export function withTicketsStep(details: unknown, tickets: { on: boolean; free: boolean }): DraftDetails | null {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  const existing: DraftDetails | null = checked && checked.ok ? checked.details : null
  const next: DraftDetails = existing ? { ...existing } : { sections: [] }
  delete next.ticketsOn
  delete next.ticketsFree
  if (tickets.on) next.ticketsOn = true
  if (tickets.on && tickets.free) next.ticketsFree = true
  if (!existing && !tickets.on) return null
  return next
}

/** "Get directions" switched off for this event (§12.150 item 2). */
export function directionsOffFrom(details: unknown): boolean {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  return checked !== null && checked.ok && checked.details?.directionsOff === true
}

/**
 * The details document with the directions switch set, everything else kept.
 * Null when the result would be an empty document and there was none before.
 */
/**
 * "Sections & VIP" chosen, even with nothing in it yet, as the flag alone
 * (Jan 1: a task a host added shows every time they edit). For an event's
 * own draft row: sections there may be a pre-conversion copy, so only the
 * flag is read back.
 */
export function sectionsFlagOn(details: unknown): boolean {
  if (!isObject(details)) return false
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, details)
  return checked.ok && checked.details?.sectionsOn === true
}

/** The details document with the Sections & VIP flag set or removed, everything else kept. */
export function withSectionsOn(details: unknown, on: boolean): DraftDetails | null {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  const existing: DraftDetails | null = checked && checked.ok ? checked.details : null
  const next: DraftDetails = existing ? { ...existing } : { sections: [] }
  delete next.sectionsOn
  if (on) next.sectionsOn = true
  if (!existing && !on) return null
  return next
}

/** "Additional Info" chosen with no text yet (§12.264 item C). */
export function additionalFlagOn(details: unknown): boolean {
  if (!isObject(details)) return false
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, details)
  return checked.ok && checked.details?.additionalOn === true
}

/** The details document with the Additional Info flag set or removed, everything else kept. */
export function withAdditionalOn(details: unknown, on: boolean): DraftDetails | null {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  const existing: DraftDetails | null = checked && checked.ok ? checked.details : null
  const next: DraftDetails = existing ? { ...existing } : { sections: [] }
  delete next.additionalOn
  if (on) next.additionalOn = true
  if (!existing && !on) return null
  return next
}

export function withDirectionsOff(details: unknown, off: boolean): DraftDetails | null {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  const existing: DraftDetails | null = checked && checked.ok ? checked.details : null
  const next: DraftDetails = existing ? { ...existing } : { sections: [] }
  delete next.directionsOff
  if (off) next.directionsOff = true
  if (!existing && !off) return null
  return next
}

/** Guests may NOT change or cancel their RSVP (§12.158): the document's own flag. */
export function guestChangesOffFrom(details: unknown): boolean {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  return checked !== null && checked.ok && checked.details?.guestChangesOff === true
}

/** The document with the guest-changes switch set, everything else kept. */
export function withGuestChangesOff(details: unknown, off: boolean): DraftDetails | null {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  const existing: DraftDetails | null = checked && checked.ok ? checked.details : null
  const next: DraftDetails = existing ? { ...existing } : { sections: [] }
  delete next.guestChangesOff
  if (off) next.guestChangesOff = true
  if (!existing && !off) return null
  return next
}

/** The ticket types in this document, in the order the editor set. */
export function ticketTypesFrom(details: unknown): DraftTicketType[] {
  if (!isObject(details)) return []
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, details)
  if (!checked.ok || !checked.details) return []
  return [...(checked.details.ticketTypes ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)
}

/**
 * The details document with its ticket types set to `types`, everything else
 * kept. Null when the result would be an empty document and there was none.
 */
export function withTicketTypes(details: unknown, types: DraftTicketType[]): DraftDetails | null {
  const checked = isObject(details) ? validateDraftDetails(DRAFT_DETAILS_VERSION, details) : null
  const existing: DraftDetails | null = checked && checked.ok ? checked.details : null
  const next: DraftDetails = existing ? { ...existing } : { sections: [] }
  delete next.ticketTypes
  if (types.length) next.ticketTypes = types
  if (!existing && !types.length) return null
  return next
}

/**
 * The ticket-type list, checked. BLANK IS ALLOWED AND KEPT; a value that is
 * given is bounded as the database's CHECKs bound it.
 */
function readTicketTypes(raw: unknown, errors: FieldError[]): DraftTicketType[] {
  const out: DraftTicketType[] = []
  if (raw === undefined || raw === null) return out
  if (!Array.isArray(raw)) {
    errors.push({ field: 'details.ticketTypes', message: 'Ticket types must be a list.' })
    return out
  }
  if (raw.length > TICKET_TYPES_MAX) {
    errors.push({ field: 'details.ticketTypes', message: `At most ${TICKET_TYPES_MAX} ticket types.` })
    return out
  }
  const KEYS = ['name', 'priceCents', 'earlyBird', 'earlyBirdPriceCents', 'earlyBirdEndsOn', 'quantity', 'sortOrder']
  raw.forEach((item, i) => {
    const at = `details.ticketTypes[${i}]`
    if (!isObject(item)) {
      errors.push({ field: at, message: 'Each ticket type must be an object.' })
      return
    }
    for (const key of Object.keys(item)) {
      if (!KEYS.includes(key)) errors.push({ field: `${at}.${key}`, message: 'Unknown field in a ticket type.' })
    }
    let name: string | null = null
    if (!blank(item.name)) {
      if (typeof item.name !== 'string') {
        errors.push({ field: `${at}.name`, message: 'Ticket name must be text.' })
      } else {
        name = item.name.trim() || null
        if (name && name.length > TICKET_NAME_MAX) {
          errors.push({ field: `${at}.name`, message: `Ticket name is too long (at most ${TICKET_NAME_MAX} characters).` })
        }
      }
    }
    const price = (v: unknown, field: string, label: string) => {
      if (!blank(v) && (!isInt(v) || v < SECTION_PRICE_MIN)) {
        errors.push({ field: `${at}.${field}`, message: `${label} must be a whole number of cents.` })
      } else if (isInt(v) && v > SECTION_PRICE_MAX) {
        errors.push({ field: `${at}.${field}`, message: 'That price is higher than Daali supports.' })
      }
    }
    price(item.priceCents, 'priceCents', 'Price')
    price(item.earlyBirdPriceCents, 'earlyBirdPriceCents', 'Early bird price')
    if (!blank(item.earlyBird) && typeof item.earlyBird !== 'boolean') {
      errors.push({ field: `${at}.earlyBird`, message: 'Early bird pricing must be on or off.' })
    }
    if (!blank(item.earlyBirdEndsOn) && !isCalendarDate(item.earlyBirdEndsOn)) {
      errors.push({ field: `${at}.earlyBirdEndsOn`, message: 'Early bird end is not a valid date.' })
    }
    if (!blank(item.quantity) && (!isInt(item.quantity) || item.quantity < 1)) {
      errors.push({ field: `${at}.quantity`, message: 'How many tickets must be a whole number of at least 1.' })
    } else if (isInt(item.quantity) && item.quantity > TICKET_QUANTITY_MAX) {
      errors.push({ field: `${at}.quantity`, message: `How many tickets must be at most ${TICKET_QUANTITY_MAX}.` })
    }
    if (item.sortOrder !== undefined && (!isInt(item.sortOrder) || item.sortOrder < 0)) {
      errors.push({ field: `${at}.sortOrder`, message: 'Sort order must be a whole number.' })
    }
    const earlyBird = item.earlyBird === true
    out.push({
      name,
      priceCents: isInt(item.priceCents) ? item.priceCents : null,
      earlyBird,
      // The early price and date mean something only while the box is ticked.
      earlyBirdPriceCents: earlyBird && isInt(item.earlyBirdPriceCents) ? item.earlyBirdPriceCents : null,
      earlyBirdEndsOn: earlyBird && isCalendarDate(item.earlyBirdEndsOn) ? item.earlyBirdEndsOn : null,
      quantity: isInt(item.quantity) ? item.quantity : null,
      sortOrder: isInt(item.sortOrder) ? item.sortOrder : i,
    })
  })
  return out
}

/** What conversion writes as VIP package rows, in the order the editor set. */
export function vipPackagesFrom(details: unknown): DraftVipPackage[] {
  if (!isObject(details)) return []
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, details)
  if (!checked.ok || !checked.details) return []
  return [...(checked.details.vipPackages ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)
}

/**
 * The VIP package list, checked. BLANK IS ALLOWED AND KEPT (§12.116 r7, r9);
 * a value that is given is bounded as the database's CHECKs bound it.
 */
function readVipPackages(raw: unknown, errors: FieldError[]): DraftVipPackage[] {
  const out: DraftVipPackage[] = []
  if (raw === undefined || raw === null) return out
  if (!Array.isArray(raw)) {
    errors.push({ field: 'details.vipPackages', message: 'VIP packages must be a list.' })
    return out
  }
  if (raw.length > VIP_PACKAGES_MAX) {
    errors.push({ field: 'details.vipPackages', message: `At most ${VIP_PACKAGES_MAX} VIP packages.` })
    return out
  }
  raw.forEach((item, i) => {
    const at = `details.vipPackages[${i}]`
    if (!isObject(item)) {
      errors.push({ field: at, message: 'Each VIP package must be an object.' })
      return
    }
    for (const key of Object.keys(item)) {
      if (!['name', 'description', 'priceCents', 'quantity', 'sortOrder'].includes(key)) {
        errors.push({ field: `${at}.${key}`, message: 'Unknown field in a VIP package.' })
      }
    }
    const text = (v: unknown, field: string, max: number, label: string): string | null => {
      if (blank(v)) return null
      if (typeof v !== 'string') {
        errors.push({ field: `${at}.${field}`, message: `${label} must be text.` })
        return null
      }
      const t = v.trim()
      if (t.length > max) errors.push({ field: `${at}.${field}`, message: `${label} is too long (at most ${max} characters).` })
      return t || null
    }
    const name = text(item.name, 'name', VIP_NAME_MAX, 'VIP package name')
    const description = text(item.description, 'description', VIP_DESCRIPTION_MAX, 'Description')
    if (!blank(item.priceCents) && (!isInt(item.priceCents) || item.priceCents < SECTION_PRICE_MIN)) {
      errors.push({ field: `${at}.priceCents`, message: 'Price must be a whole number of cents.' })
    } else if (isInt(item.priceCents) && item.priceCents > SECTION_PRICE_MAX) {
      errors.push({ field: `${at}.priceCents`, message: 'That price is higher than Daali supports.' })
    }
    if (!blank(item.quantity) && (!isInt(item.quantity) || item.quantity < SECTION_QUANTITY_MIN)) {
      errors.push({ field: `${at}.quantity`, message: `How many must be a whole number of at least ${SECTION_QUANTITY_MIN}.` })
    } else if (isInt(item.quantity) && item.quantity > SECTION_QUANTITY_MAX) {
      errors.push({ field: `${at}.quantity`, message: `How many must be at most ${SECTION_QUANTITY_MAX}.` })
    }
    if (item.sortOrder !== undefined && (!isInt(item.sortOrder) || item.sortOrder < 0)) {
      errors.push({ field: `${at}.sortOrder`, message: 'Sort order must be a whole number.' })
    }
    out.push({
      name,
      description,
      priceCents: isInt(item.priceCents) ? item.priceCents : null,
      quantity: isInt(item.quantity) ? item.quantity : null,
      sortOrder: isInt(item.sortOrder) ? item.sortOrder : i,
    })
  })
  return out
}
