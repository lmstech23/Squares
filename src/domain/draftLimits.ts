/**
 * Every bound A2 enforces on a draft, in one place - M1a slice A2 (addendum
 * 12.43, ruling 2).
 *
 * TWO KINDS OF LIMIT, AND THE DIFFERENCE MATTERS.
 *
 * PRODUCT: approved, and reused rather than reinvented. `validateEventDraft`
 * and the slice A CHECKs already hold these, and A2 must not disagree with
 * them.
 *
 *   TITLE_MAX            140   `validateEventDraft`
 *   CAPACITY_MIN           1   `validateEventDraft`
 *   SECTION_GUESTS_MIN     1   daali_event_sections_guestCount_positive
 *   SECTION_QUANTITY_MIN   1   daali_event_sections_quantity_positive
 *   SECTION_PRICE_MIN      0   daali_event_sections_priceCents_nonnegative
 *   SECTIONS_MAX          50   A2's own, and already approved in the first round
 *
 * SAFETY: proposed by this correction, and NOT product rules. They exist because
 * an anonymous visitor can write these rows, every numeric column is a
 * PostgreSQL `integer`, and a value past its range reaches the database as a
 * raw error rather than a field the organizer can fix. They are set far above
 * anything the approved design asks for, so no approved flow can hit one:
 *
 *   VENUE_NAME_MAX        200   a venue name
 *   VENUE_ADDRESS_MAX     300   a street address
 *   DESCRIPTION_MAX     5,000   the editor's description box
 *   ADDITIONAL_INFO_MAX 5,000   the single "Add to your page" block
 *   TIMEZONE_MAX           64   the longest IANA zone name is about half this
 *   COVER_URL_MAX       2,048   not reachable in A2: no cover is accepted
 *   CAPACITY_MAX    1,000,000   a stadium is 110,000
 *   SECTION_GUESTS_MAX 10,000   a section is a booth or a table
 *   SECTION_QUANTITY_MAX 10,000
 *   SECTION_PRICE_MAX 100,000,000   one million dollars, in cents
 *   SECTION_NAME_MAX       80
 *   DETAILS_BYTES_MAX  65,536   the versioned document, serialized
 *   BODY_BYTES_MAX    131,072   one request
 *   DATE_MIN / DATE_MAX        2000-01-01 .. 2100-01-01
 *
 * Every numeric maximum is inside `integer` (2,147,483,647), which is the point:
 * the column's type is the real limit, and these keep a long way clear of it.
 */

/** PostgreSQL `integer`. Nothing A2 stores may exceed it. */
export const INT32_MAX = 2147483647

// --- product -----------------------------------------------------------------
export const TITLE_MAX = 140
export const CAPACITY_MIN = 1
export const SECTIONS_MAX = 50
export const SECTION_GUESTS_MIN = 1
export const SECTION_QUANTITY_MIN = 1
export const SECTION_PRICE_MIN = 0

// --- safety ------------------------------------------------------------------
export const VENUE_NAME_MAX = 200
export const VENUE_ADDRESS_MAX = 300
export const DESCRIPTION_MAX = 5000
export const ADDITIONAL_INFO_MAX = 5000
export const TIMEZONE_MAX = 64
export const COVER_URL_MAX = 2048
export const CAPACITY_MAX = 1000000
export const SECTION_NAME_MAX = 80
export const SECTION_GUESTS_MAX = 10000
export const SECTION_QUANTITY_MAX = 10000
export const SECTION_PRICE_MAX = 100000000
/** Informational VIP packages (§12.116 r5, §12.120): the same bounds as a section. */
export const VIP_PACKAGES_MAX = 50
export const VIP_NAME_MAX = 80
/** "VIP descriptions are limited to 1,000 characters" (§12.120). */
export const VIP_DESCRIPTION_MAX = 1000
/**
 * Ticket types (addendum 3.2; §12.127 item 1). Prices share a section's
 * bounds; "How many tickets?" is bounded like the RSVP's "How many?".
 */
export const TICKET_TYPES_MAX = 20
export const TICKET_NAME_MAX = 80
export const TICKET_QUANTITY_MAX = 1000000
export const DETAILS_BYTES_MAX = 65536
export const BODY_BYTES_MAX = 131072
export const DATE_MIN = Date.UTC(2000, 0, 1)
export const DATE_MAX = Date.UTC(2100, 0, 1)

/**
 * The cover columns. NO BROWSER MAY SET ONE DIRECTLY (12.43, ruling 1): a
 * cover arriving from a client is either a mistake or an attempt to point a
 * page at someone else's image.
 *
 * SLICE D1 IS THE TRUSTED PATH THIS WAS WAITING FOR, and it does not change
 * this guard - it is the reason the guard can stay. The upload route checks the
 * file's own bytes, stores them where only `/f/<flyerId>` can reach them, and
 * sets the cover through `attachFlyer`. Nothing goes through a draft save, so
 * the refusal below remains the correct answer and its message is now
 * literally true rather than a placeholder.
 *
 * The approved plan expected these two HTTP guards to be removed in D. They are
 * not: removing them would give a client a second way to set `coverImageUrl` -
 * to any string at all, with no file behind it - which is exactly the hole the
 * first paragraph describes.
 */
export const COVER_FIELDS = [
  'coverImageUrl',
  'coverImageWidth',
  'coverImageHeight',
  'coverSource',
] as const
