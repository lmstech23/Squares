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
export const DETAILS_BYTES_MAX = 65536
export const BODY_BYTES_MAX = 131072
export const DATE_MIN = Date.UTC(2000, 0, 1)
export const DATE_MAX = Date.UTC(2100, 0, 1)

/**
 * The cover columns. A2 ACCEPTS NONE OF THEM FROM A BROWSER (12.43, ruling 1):
 * there is no upload in this slice, so any cover arriving from a client is
 * either a mistake or an attempt to point a page at someone else's image. The
 * columns stay in the schema for the upload slice, which will own the trusted
 * ingestion and persistence path.
 */
export const COVER_FIELDS = [
  'coverImageUrl',
  'coverImageWidth',
  'coverImageHeight',
  'coverSource',
] as const
