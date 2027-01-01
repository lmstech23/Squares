import { parseZoned, formatZoned } from '@/lib/zoned-time'
import { DRAFT_DETAILS_VERSION, isClockTime, type DraftSection, type DraftTicketType, type DraftVipPackage } from '@/domain/draftDetails'

/**
 * The editor's form state, and the request bodies built from it - M1a slice B.
 *
 * WHY A MODULE AND NOT COMPONENT CODE. This repository has no UI test harness,
 * and 12.52 ruling 10 does not authorize adding one. So every decision the
 * editor makes lives here, where `node --test` can reach it, and the component
 * is left holding markup and event handlers. That is the same reason
 * `saveOutcome.ts` and `startNewEvent.ts` exist.
 *
 * FIELDS ARE STRINGS, because that is what an input gives you and because a
 * draft is a person typing: "2026-12-1" has to survive being half-typed. The
 * conversion to the engine's types happens once, here, on the way out.
 *
 * WALL CLOCK TO UTC GOES THROUGH `parseZoned` (CLAUDE.md: never
 * `new Date(localString)`). The organizer types a date and two times; the event
 * stores instants. On Vercel the server's zone is UTC, so a 2 PM Atlanta start
 * parsed naively is stored as 9 AM and every guest reads the wrong time.
 */

export type TitleFont = 'SERIF' | 'CLEAN' | 'CONDENSED'
export type PageTheme = 'NAVY_GOLD' | 'DAALI_BLUE' | 'BLACK_WHITE' | 'CUSTOM'

/** One row of the Sections step, as typed. Prices are dollars here, cents on the wire. */
export type EditorSection = {
  name: string
  guests: string
  price: string
  quantity: string
}

/** One informational VIP package as typed (3.3; §12.120). */
export type EditorVipPackage = {
  name: string
  description: string
  price: string
  quantity: string
}

/**
 * One ticket type as typed (3.2; `TicketDesign.png`; §12.127 item 1). Prices
 * are dollars here, cents on the wire. "How many tickets?" starts blank.
 */
export type EditorTicketType = {
  name: string
  price: string
  earlyBird: boolean
  earlyBirdPrice: string
  /** YYYY-MM-DD */
  earlyBirdEndsOn: string
  quantity: string
}

export const NEW_TICKET_ROW: EditorTicketType = {
  name: '', price: '', earlyBird: false, earlyBirdPrice: '', earlyBirdEndsOn: '', quantity: '',
}

export type EditorFields = {
  title: string
  /** YYYY-MM-DD */
  date: string
  /** HH:mm, wall clock in `timezone` */
  start: string
  /** HH:mm, wall clock in `timezone`. Empty means no end time. */
  end: string
  timezone: string
  timezoneSource: 'AUTO' | 'MANUAL'
  venueName: string
  venueAddress: string
  description: string
  additionalInfo: string
  /** Empty means uncapped. */
  capacity: string
  titleFont: TitleFont
  pageTheme: PageTheme
  /** #RRGGBB, only meaningful when pageTheme is CUSTOM. "Button" in R2. */
  pageCustomColor: string
  /**
   * "Choose your own" Background, Box and Text (R2, scope 4.1): #RRGGBB, or
   * empty (or absent) for today's value. Only meaningful when pageTheme is
   * CUSTOM. Optional so a form built before R2 is still a whole form.
   */
  pageBackgroundColor?: string
  pageBoxColor?: string
  pageTextColor?: string
  /** Has the organizer added the Sections & VIP step at all (3.3: nothing is pre-added)? */
  sectionsOn: boolean
  /** "Additional Info" chosen with no text yet (§12.264 item C). Text already means chosen. */
  additionalOn?: boolean
  sections: EditorSection[]
  /** Informational VIP packages, under the same "Sections & VIP" step. */
  vipPackages: EditorVipPackage[]
  /**
   * The Tickets step is on (§12.124 T2). Not assumed: on only when the flyer
   * mentioned tickets, free admission or RSVP, the host added it, or the host
   * answered "Is this a free event?".
   */
  ticketsOn: boolean
  /** "This is a free event" is ticked: the free-event RSVP configuration. */
  ticketsFree: boolean
  /**
   * The ticket types under the checkbox (3.2; §12.127). Hidden, not
   * discarded, while "This is a free event" is ticked.
   */
  ticketTypes: EditorTicketType[]
  /**
   * The host's own Light / Dark choice (§12.134), or null while the host has
   * not chosen - the page then follows the flyer. Saved on its own route
   * (`/api/events/drafts/<id>/page-look`), never by Daali.
   */
  pageLook: 'LIGHT' | 'DARK' | null
  /**
   * "Get directions" is shown on the guest page (§12.150 item 2). On unless
   * the host switches it off beside the address; with no address there is no
   * link either way.
   */
  directionsOn: boolean
  /**
   * "Guests can change or cancel their RSVP" (§12.158, §12.159; T1), on the
   * Tickets step. On by default - today's behaviour; the host can switch it off.
   */
  guestChangesAllowed: boolean
}

export const EMPTY_FIELDS: EditorFields = {
  title: '', date: '', start: '', end: '',
  timezone: '', timezoneSource: 'AUTO',
  venueName: '', venueAddress: '', description: '', additionalInfo: '',
  capacity: '',
  titleFont: 'CLEAN', pageTheme: 'DAALI_BLUE', pageCustomColor: '#1D4ED8',
  pageBackgroundColor: '', pageBoxColor: '', pageTextColor: '',
  sectionsOn: false, sections: [], vipPackages: [],
  ticketsOn: false, ticketsFree: false, ticketTypes: [],
  pageLook: null,
  directionsOn: true,
  guestChangesAllowed: true,
}

/** What both the draft GET and the event read hand back, in the shape this module needs. */
export type LoadedEvent = {
  title: string | null
  startsAt: string | null
  endsAt: string | null
  timezone: string | null
  timezoneSource: 'AUTO' | 'MANUAL' | null
  venueName: string | null
  venueAddress: string | null
  description: string | null
  additionalInfo: string | null
  capacity: number | null
  titleFont: TitleFont | null
  pageTheme: PageTheme | null
  pageCustomColor: string | null
  /** R2 (scope 4.1). Absent on rows read before R2: today's values. */
  pageBackgroundColor?: string | null
  pageBoxColor?: string | null
  pageTextColor?: string | null
  sections: DraftSection[] | null
  /**
   * "Sections & VIP" is switched on even with no entries yet (§12.118,
   * §12.119): a flyer that mentions sections, or the organizer's own choice.
   */
  sectionsOn?: boolean
  /** Informational VIP packages (§12.116 r5, §12.120). */
  vipPackages?: DraftVipPackage[] | null
  /**
   * A draft's date with no known start time (§12.106) - `details.startDate`.
   * Only drafts carry one; an event always has a start.
   */
  startDate?: string | null
  /** Times kept with no date (§12.130) - `details.startTime` / `endTime`. Drafts only. */
  startTime?: string | null
  endTime?: string | null
  /** The Tickets step (§12.124 T2), as `ticketsStepFrom` reads it. */
  ticketsOn?: boolean
  ticketsFree?: boolean
  /** Ticket types (3.2; §12.127). */
  ticketTypes?: DraftTicketType[] | null
  /** The host's Light / Dark choice (§12.134); absent or null is automatic. */
  pageLook?: 'LIGHT' | 'DARK' | null
  /** "Get directions" switched off for the event (§12.150 item 2). */
  directionsOff?: boolean
  /** Guests may not change or cancel their RSVP (§12.158; T1). */
  guestChangesOff?: boolean
  /** "Additional Info" chosen with no text yet (§12.264 item C). */
  additionalOn?: boolean
}

const str = (v: string | null | undefined) => v ?? ''

/**
 * "YYYY-MM-DD" and "HH:mm" in the event's zone, ready for a `type="date"` and a
 * `type="time"` input. `formatZoned` already handles the h23 midnight case that
 * otherwise blanks a time field.
 */
function zonedParts(iso: string | null, tz: string): { date: string; time: string } {
  if (!iso || !tz) return { date: '', time: '' }
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { date: '', time: '' }
  return formatZoned(d, tz) ?? { date: '', time: '' }
}

/**
 * Load a draft or a converted event into form state.
 *
 * The date and times are rendered IN THE EVENT'S ZONE, never the viewer's: an
 * organizer in Los Angeles editing an Atlanta event must see 2 PM, which is the
 * number they typed and the number on the flyer.
 */
export function fieldsFrom(loaded: LoadedEvent): EditorFields {
  const tz = str(loaded.timezone)
  const from = zonedParts(loaded.startsAt, tz)
  const to = zonedParts(loaded.endsAt, tz)
  // A DATE WITH NO START TIME (§12.106): the date shows, Starts stays blank.
  const keptDate = !loaded.startsAt && loaded.startDate ? loaded.startDate : ''
  return {
    title: str(loaded.title),
    date: from.date || keptDate,
    // TIMES WITH NO DATE (§12.130): Starts and Ends show, Date stays blank.
    start: from.time || (!loaded.startsAt && loaded.startTime ? loaded.startTime : ''),
    end: to.time || (!loaded.endsAt && loaded.endTime ? loaded.endTime : ''),
    timezone: tz,
    timezoneSource: loaded.timezoneSource ?? 'AUTO',
    venueName: str(loaded.venueName),
    venueAddress: str(loaded.venueAddress),
    description: str(loaded.description),
    additionalInfo: str(loaded.additionalInfo),
    capacity: loaded.capacity === null || loaded.capacity === undefined ? '' : String(loaded.capacity),
    titleFont: loaded.titleFont ?? 'CLEAN',
    pageTheme: loaded.pageTheme ?? 'DAALI_BLUE',
    pageCustomColor: loaded.pageCustomColor ?? '#1D4ED8',
    pageBackgroundColor: str(loaded.pageBackgroundColor),
    pageBoxColor: str(loaded.pageBoxColor),
    pageTextColor: str(loaded.pageTextColor),
    sectionsOn:
      loaded.sectionsOn === true ||
      (Array.isArray(loaded.sections) && loaded.sections.length > 0) ||
      (Array.isArray(loaded.vipPackages) && loaded.vipPackages.length > 0),
    // BLANK STAYS BLANK (§12.116 r9): a value nobody gave shows as an empty box.
    sections: (loaded.sections ?? []).map((s) => ({
      name: s.name ?? '',
      guests: s.guestCount === null ? '' : String(s.guestCount),
      price: s.priceCents === null ? '' : dollarsFrom(s.priceCents),
      quantity: s.quantity === null ? '' : String(s.quantity),
    })),
    vipPackages: (loaded.vipPackages ?? []).map((v) => ({
      name: v.name ?? '',
      description: v.description ?? '',
      price: v.priceCents === null ? '' : dollarsFrom(v.priceCents),
      quantity: v.quantity === null ? '' : String(v.quantity),
    })),
    ticketsOn: loaded.ticketsOn === true,
    ticketsFree: loaded.ticketsOn === true && loaded.ticketsFree === true,
    ticketTypes: ticketRowsFor(
      loaded.ticketsOn === true && loaded.ticketsFree !== true,
      (loaded.ticketTypes ?? []).map((t) => ({
        name: t.name ?? '',
        price: t.priceCents === null ? '' : dollarsFrom(t.priceCents),
        earlyBird: t.earlyBird,
        earlyBirdPrice: t.earlyBirdPriceCents === null ? '' : dollarsFrom(t.earlyBirdPriceCents),
        earlyBirdEndsOn: t.earlyBirdEndsOn ?? '',
        quantity: t.quantity === null ? '' : String(t.quantity),
      })),
    ),
    pageLook: loaded.pageLook ?? null,
    directionsOn: loaded.directionsOff !== true,
    guestChangesAllowed: loaded.guestChangesOff !== true,
    // Chosen: text in it, or the flag kept for a choice with no text yet.
    additionalOn: loaded.additionalOn === true || str(loaded.additionalInfo).trim() !== '',
  }
}

/**
 * The rows the Tickets step shows. With Tickets on and not free there is
 * always at least one ticket type to fill in, as the approved design draws
 * it; a blank row is never saved (`ticketTypesFromFields`).
 */
export function ticketRowsFor(showSetup: boolean, rows: EditorTicketType[]): EditorTicketType[] {
  return showSetup && rows.length === 0 ? [{ ...NEW_TICKET_ROW }] : rows
}

/** Has anything been typed into this ticket type? */
export function ticketRowHasEntries(t: EditorTicketType): boolean {
  return (
    t.name.trim() !== '' || t.price.trim() !== '' || t.earlyBird ||
    t.earlyBirdPrice.trim() !== '' || t.earlyBirdEndsOn.trim() !== '' || t.quantity.trim() !== ''
  )
}

/**
 * The ticket types as the save sends them: only while Tickets is on, and
 * without rows nothing was typed into. Blank values are null, never invented.
 */
export function ticketTypesFromFields(f: Pick<EditorFields, 'ticketsOn' | 'ticketTypes'>): DraftTicketType[] {
  if (!f.ticketsOn) return []
  return f.ticketTypes.filter(ticketRowHasEntries).map((t, i) => ({
    name: t.name.trim() || null,
    priceCents: centsOrNull(t.price),
    earlyBird: t.earlyBird,
    earlyBirdPriceCents: t.earlyBird ? centsOrNull(t.earlyBirdPrice) : null,
    earlyBirdEndsOn: t.earlyBird && /^\d{4}-\d{2}-\d{2}$/.test(t.earlyBirdEndsOn.trim()) ? t.earlyBirdEndsOn.trim() : null,
    quantity: wholeOrNull(t.quantity),
    sortOrder: i,
  }))
}

/** "How many tickets?" by the approved stepper: blank, then 25s. */
export function stepTickets(current: string, direction: 1 | -1): string {
  return stepCapacity(current, direction)
}

/**
 * A saved date that came up blank because the event had NO ZONE to show it in
 * (§12.105 item 2), shown now that one is known.
 *
 * The page is rendered on the server, which cannot know the organizer's device
 * zone, so a draft holding `startsAt` and no zone arrives with Date, Starts and
 * Ends empty. When the editor applies the device zone (§12.3), it calls this
 * with the stored instants and the boxes fill. Only EMPTY boxes are filled:
 * nothing the organizer has typed since the page loaded is replaced.
 */
export function withStoredTimes(
  f: EditorFields,
  stored: { startsAt: string | null; endsAt: string | null },
  tz: string,
): EditorFields {
  if (!tz || f.date || f.start || f.end) return f
  const from = zonedParts(stored.startsAt, tz)
  const to = zonedParts(stored.endsAt, tz)
  return { ...f, date: from.date, start: from.time, end: to.time }
}

/**
 * The date to keep WITHOUT a start time (§12.106), or null.
 *
 * A date is kept on its own whenever the start instant cannot be formed - no
 * start time typed yet, or no zone yet - so a save never throws away a valid
 * date because another field is incomplete. It is null as soon as `startsAt`
 * can be formed, because the date then lives in `startsAt`.
 */
export function startDateToKeep(f: EditorFields): string | null {
  if (startsAtFrom(f)) return null
  const d = f.date.trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null
}

/**
 * The start time to keep WITHOUT a date (§12.130), or null. The mirror of
 * `startDateToKeep`: kept whenever the start instant cannot be formed, so a
 * save never throws away a printed or typed time because the date is blank.
 */
export function startTimeToKeep(f: EditorFields): string | null {
  if (startsAtFrom(f)) return null
  const t = f.start.trim()
  return isClockTime(t) ? t : null
}

/** The end time to keep without a date (§12.130), or null. */
export function endTimeToKeep(f: EditorFields): string | null {
  if (endsAtFrom(f)) return null
  const t = f.end.trim()
  return isClockTime(t) ? t : null
}

/** The UTC instant for the typed date and start time, or null while either is missing. */
export function startsAtFrom(f: EditorFields): Date | null {
  if (!f.date || !f.start || !f.timezone) return null
  // Spring-forward gaps shift forward and ambiguous fall-back times resolve to
  // the earlier instant - the reading an organizer means by "the party starts
  // at 1:30".
  return parseZoned(`${f.date}T${f.start}`, f.timezone, 'earlier')
}

/** Minutes since midnight for "HH:mm", or null while it is not a time yet. */
function minutesInto(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

/**
 * The calendar day after "YYYY-MM-DD".
 *
 * CALENDAR ARITHMETIC, NOT 24 HOURS. `Date.UTC` is used only as a calendar - it
 * never touches the event's zone, and that is the point: "the next day" is a
 * date, and resolving that date's wall time back to an instant is `parseZoned`'s
 * job, which is where daylight saving is handled. Adding 86,400,000 ms to the
 * START INSTANT instead would land at 1 AM or 3 AM across a DST boundary.
 */
export function nextCalendarDate(ymd: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim())
  if (!m) return null
  const at = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  if (Number.isNaN(at)) return null
  return new Date(at + 86_400_000).toISOString().slice(0, 10)
}

/**
 * Does the typed end time fall on the day after the start (12.53, ruling 3)?
 *
 * Only when it is STRICTLY EARLIER than the start. Equal times are deliberately
 * not overnight: reading 10 PM to 10 PM as a 24-hour event is a decision the
 * organizer did not make, so it stays on the one day, the end instant does not
 * follow the start, and the engine answers with the field error it already has.
 */
export function isOvernight(f: EditorFields): boolean {
  const start = minutesInto(f.start)
  const end = minutesInto(f.end)
  if (start === null || end === null) return false
  return end < start
}

/**
 * The UTC instant for the end time, or null when there is none.
 *
 * AN END EARLIER THAN THE START IS THE NEXT DAY (12.53, ruling 3). The approved
 * first step has one Date field with a Starts and an Ends time (3.1), and 10 PM
 * to 2 AM is an ordinary party, not a mistake - so the day is worked out here,
 * behind the scenes, with no extra control, badge or confirmation on the screen.
 *
 * The wall time is resolved in the EVENT'S zone on that date, so a DST
 * transition between the two is accounted for: an event that crosses the
 * fall-back runs an hour longer in real time, which is what the two wall times
 * mean.
 */
export function endsAtFrom(f: EditorFields): Date | null {
  if (!f.date || !f.end || !f.timezone) return null
  const date = isOvernight(f) ? nextCalendarDate(f.date) : f.date
  if (!date) return null
  return parseZoned(`${date}T${f.end}`, f.timezone, 'earlier')
}

const num = (v: string): number => {
  const n = Number(v.trim())
  return Number.isFinite(n) ? n : 0
}

/** Dollars as typed to whole cents. "12.50" is 1250, "300" is 30000. */
export const centsFrom = (v: string): number => Math.round(num(v) * 100)

/** Cents back to the dollars a price box shows: 1250 is "12.50", 30000 is "300". */
export const dollarsFrom = (cents: number): string => (cents / 100).toFixed(2).replace(/\.00$/, '')

/**
 * A typed whole number, or NULL when the box is empty (§12.116 r9). Never 0
 * and never 1 for a blank: a value nobody gave is not invented. A box holding
 * something that is not a number is passed on as NaN, so the server refuses
 * it at its field rather than this quietly blanking it.
 */
export function wholeOrNull(v: string): number | null {
  const t = v.trim()
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? Math.trunc(n) : Number.NaN
}

/** A typed price in whole cents, or NULL when the box is empty. */
export function centsOrNull(v: string): number | null {
  const t = v.trim()
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? Math.round(n * 100) : Number.NaN
}

/** The mockup's RSVP stepper: 25 at a time, between 25 and 500. */
export const CAPACITY_STEP = 25
export const CAPACITY_MIN = 25
export const CAPACITY_MAX = 500

/**
 * One press of − or + on "How many?" (§12.56, ruling 2).
 *
 * THE FIELD STAYS TYPEABLE and the buttons are the quick way, which is why
 * this works on the string the input holds rather than on a number kept beside
 * it - two sources for one value is how they end up disagreeing.
 *
 * AN EMPTY FIELD MEANS UNCAPPED, and + starts it at 25 while − leaves it
 * alone: there is no number to take 25 from, and inventing one would put a cap
 * on an event that did not have one.
 */
export function stepCapacity(current: string, direction: 1 | -1): string {
  const typed = current.trim()
  if (typed === '') return direction === 1 ? String(CAPACITY_STEP) : ''
  const n = Number(typed)
  if (!Number.isFinite(n)) return direction === 1 ? String(CAPACITY_STEP) : ''
  const next = Math.trunc(n) + direction * CAPACITY_STEP
  return String(Math.max(CAPACITY_MIN, Math.min(CAPACITY_MAX, next)))
}

/**
 * Has the organizer typed anything into the Sections step?
 *
 * The question "Remove this step" has to ask before it answers (12.53, ruling
 * 5): a step holding entered information is work, and removing it without
 * asking is the silent discard ruling 5 forbids. An empty step is not work, and
 * confirming its removal would be the unnecessary confirmation ruling 7
 * forbids - so the same function decides both.
 */
export function sectionsHaveEntries(rows: readonly EditorSection[]): boolean {
  // A new row starts entirely blank, "How many?" included (§12.120), so any
  // typed value is an entry.
  return rows.some(
    (s) =>
      s.name.trim() !== '' ||
      s.guests.trim() !== '' ||
      s.price.trim() !== '' ||
      s.quantity.trim() !== '',
  )
}

/** A new section row, as "+ Add section" creates it: nothing pre-filled (§12.120). */
export const NEW_SECTION_ROW: EditorSection = { name: '', guests: '', price: '', quantity: '' }

/** A new VIP package row, as "+ Add VIP package" creates it: nothing pre-filled. */
export const NEW_VIP_ROW: EditorVipPackage = { name: '', description: '', price: '', quantity: '' }

/** Has the organizer typed anything into a VIP package row? */
export function vipPackagesHaveEntries(rows: readonly EditorVipPackage[]): boolean {
  return rows.some(
    (v) => v.name.trim() !== '' || v.description.trim() !== '' || v.price.trim() !== '' || v.quantity.trim() !== '',
  )
}

/** Does the "Sections & VIP" step hold anything the organizer typed? */
export function stepHasEntries(f: Pick<EditorFields, 'sections' | 'vipPackages'>): boolean {
  return sectionsHaveEntries(f.sections) || vipPackagesHaveEntries(f.vipPackages)
}

/** The VIP packages as the server stores them. Blank stays null (§12.116 r9). */
export function vipPackagesFromFields(f: EditorFields): DraftVipPackage[] {
  if (!f.sectionsOn) return []
  return f.vipPackages.map((v, i) => ({
    name: v.name.trim() || null,
    description: v.description.trim() || null,
    priceCents: centsOrNull(v.price),
    quantity: wholeOrNull(v.quantity),
    sortOrder: i,
  }))
}

export function sectionsFromFields(f: EditorFields): DraftSection[] {
  if (!f.sectionsOn) return []
  return f.sections.map((s, i) => ({
    name: s.name.trim() || null,
    guestCount: wholeOrNull(s.guests),
    priceCents: centsOrNull(s.price),
    quantity: wholeOrNull(s.quantity),
    sortOrder: i,
  }))
}

/** The scalar half of a save, shared by the draft body and the event body. */
function scalars(f: EditorFields): Record<string, unknown> {
  const startsAt = startsAtFrom(f)
  const endsAt = endsAtFrom(f)
  return {
    title: f.title,
    startsAt: startsAt ? startsAt.toISOString() : null,
    endsAt: endsAt ? endsAt.toISOString() : null,
    timezone: f.timezone || null,
    timezoneSource: f.timezoneSource,
    venueName: f.venueName.trim() === '' ? null : f.venueName,
    venueAddress: f.venueAddress.trim() === '' ? null : f.venueAddress,
    description: f.description.trim() === '' ? null : f.description,
    additionalInfo: f.additionalInfo.trim() === '' ? null : f.additionalInfo,
    // "How many?" belongs to the free-event RSVP configuration (§12.124 T2);
    // with Tickets off or not free there is no RSVP to cap.
    capacity: !f.ticketsOn || !f.ticketsFree || f.capacity.trim() === '' ? null : Math.trunc(num(f.capacity)),
    titleFont: f.titleFont,
    pageTheme: f.pageTheme,
    pageCustomColor: f.pageTheme === 'CUSTOM' ? f.pageCustomColor : null,
    ...ownColorFields(f),
  }
}

/**
 * The three R2 colours as a save carries them: only with "Choose your own",
 * and an empty one as null (today's value).
 */
export function ownColorFields(f: Pick<EditorFields, 'pageTheme' | 'pageBackgroundColor' | 'pageBoxColor' | 'pageTextColor'>) {
  const keep = (v: string | undefined) => (f.pageTheme === 'CUSTOM' && v && v.trim() !== '' ? v : null)
  return {
    pageBackgroundColor: keep(f.pageBackgroundColor),
    pageBoxColor: keep(f.pageBoxColor),
    pageTextColor: keep(f.pageTextColor),
  }
}

/** The page style a series shares (R2, scope 5.5): font, colours and look. */
export function pageStyleOf(f: EditorFields) {
  return {
    titleFont: f.titleFont,
    pageTheme: f.pageTheme,
    pageCustomColor: f.pageTheme === 'CUSTOM' ? f.pageCustomColor : null,
    ...ownColorFields(f),
    pageLook: f.pageLook,
  }
}

/**
 * PATCH /api/events/drafts/<id>.
 *
 * NO COVER FIELDS, EVER. A2 refuses them with 422 by design (12.43, ruling 1):
 * the upload slice owns the trusted ingestion path and writes them
 * server-side. A test asserts no cover key can appear here.
 */
export function draftPatchBody(f: EditorFields): Record<string, unknown> {
  const startDate = startDateToKeep(f)
  const startTime = startTimeToKeep(f)
  const endTime = endTimeToKeep(f)
  return {
    ...scalars(f),
    // THE DATE SURVIVES WITHOUT A START TIME (§12.106). `startsAt` is null
    // until a start time exists; the date rides here meanwhile.
    details: {
      sections: sectionsFromFields(f),
      ...(f.sectionsOn && f.vipPackages.length ? { vipPackages: vipPackagesFromFields(f) } : {}),
      ...(startDate ? { startDate } : {}),
      // THE TIMES SURVIVE WITHOUT A DATE (§12.130).
      ...(startTime ? { startTime } : {}),
      ...(endTime ? { endTime } : {}),
      // THE STEP SURVIVES A SAVE WITH NOTHING IN IT (§12.118, §12.119).
      ...(f.sectionsOn ? { sectionsOn: true } : {}),
      ...(f.ticketsOn ? { ticketsOn: true } : {}),
      ...(f.ticketsOn && f.ticketsFree ? { ticketsFree: true } : {}),
      ...(ticketTypesFromFields(f).length ? { ticketTypes: ticketTypesFromFields(f) } : {}),
      // "GET DIRECTIONS" SWITCHED OFF (§12.150 item 2).
      ...(!f.directionsOn ? { directionsOff: true } : {}),
      // "GUESTS CAN CHANGE OR CANCEL THEIR RSVP" SWITCHED OFF (§12.158; T1).
      ...(!f.guestChangesAllowed ? { guestChangesOff: true } : {}),
      // "ADDITIONAL INFO" CHOSEN WITH NO TEXT YET (§12.264 item C).
      ...(f.additionalOn && f.additionalInfo.trim() === '' ? { additionalOn: true } : {}),
    },
    detailsVersion: DRAFT_DETAILS_VERSION,
  }
}

/**
 * PATCH /api/events/<id>. The same scalars; sections are rows once the event
 * exists, so they go to their own route (12.52, ruling 3).
 *
 * ONLY WHAT CHANGED (12.53, ruling 1). `saved` is the form state as the event
 * currently holds it, and a field equal to it is left out of the body entirely.
 *
 * This is not a size optimisation. `updateEvent` refuses a patch by the KEYS it
 * carries, not by the values - `immutableReason` is asked about every key -
 * so a body that restates a locked field is refused even when it restates it
 * exactly. Sending the whole form meant that once one guest had RSVPed, the
 * time zone froze (correctly) and froze the Page Style and Additional Info with
 * it (not correctly): an organizer fixing a parking note was told the time zone
 * cannot change. Omitting unchanged fields fixes that WITHOUT weakening the
 * rule - a real time zone change still arrives as a key, and is still refused.
 *
 * Called without `saved` it sends the whole shape, which is what the conversion
 * replay needs.
 */
export function eventPatchBody(
  f: EditorFields,
  saved?: EditorFields | null,
): Record<string, unknown> {
  // THE TICKETS STEP (§12.124 T2) travels with the scalars: an event has no
  // column for it, so the save keeps it on the event's draft row.
  // "Get directions" off (§12.150 item 2) travels the same way.
  const next: Record<string, unknown> = {
    ...scalars(f), tickets: ticketsOf(f), directionsOff: !f.directionsOn, guestChangesAllowed: f.guestChangesAllowed,
    additionalOn: f.additionalOn === true && f.additionalInfo.trim() === '',
  }
  if (!saved) return next
  const before: Record<string, unknown> = {
    ...scalars(saved), tickets: ticketsOf(saved), directionsOff: !saved.directionsOn, guestChangesAllowed: saved.guestChangesAllowed,
    additionalOn: saved.additionalOn === true && saved.additionalInfo.trim() === '',
  }
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(next)) {
    const same = key === 'tickets' ? JSON.stringify(value) === JSON.stringify(before[key]) : Object.is(value, before[key])
    if (!same) out[key] = value
  }
  return out
}

/** The Tickets step as the event save sends it. */
export function ticketsOf(f: Pick<EditorFields, 'ticketsOn' | 'ticketsFree'>): { on: boolean; free: boolean } {
  return { on: f.ticketsOn, free: f.ticketsOn && f.ticketsFree }
}

/** PUT /api/events/<id>/sections: the whole step, sections and VIP packages together. */
export function sectionsBody(f: EditorFields): Record<string, unknown> {
  return { sections: sectionsFromFields(f), vipPackages: vipPackagesFromFields(f), ticketTypes: ticketTypesFromFields(f) }
}

/**
 * The form after an answer to "Overwrite existing details?" (§12.125).
 *
 *   REPLACE (Yes)  the clean slate, as stored: `server` is the draft as the
 *                  answer left it, and unsaved typing is discarded with the
 *                  rest of the existing details.
 *   KEEP (No)      only the flyer picture changed, so the form is left exactly
 *                  as it is on screen - unsaved typing included, still theirs
 *                  to save.
 *
 * Page style always stays as it is on screen.
 */
export function fieldsAfterReplacement(
  choice: 'REPLACE' | 'KEEP',
  server: EditorFields,
  fields: EditorFields,
  saved: EditorFields,
): { fields: EditorFields; saved: EditorFields } {
  if (choice === 'KEEP') return { fields, saved }
  const style = (f: EditorFields) => ({
    titleFont: f.titleFont, pageTheme: f.pageTheme, pageCustomColor: f.pageCustomColor,
    pageBackgroundColor: f.pageBackgroundColor, pageBoxColor: f.pageBoxColor, pageTextColor: f.pageTextColor,
  })
  return { fields: { ...server, ...style(fields) }, saved: { ...server, ...style(saved) } }
}
