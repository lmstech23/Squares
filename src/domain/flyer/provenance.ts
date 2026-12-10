/**
 * Where each field's value came from, and what a new reading may change -
 * M1a slice D1 (addendum 12.72, approved in 12.81).
 *
 * THE RULE, as 12.72 states it: "Values the organizer entered or edited are
 * kept. Values read from the old flyer are replaced by the new reading. A value
 * from the old flyer that the new one lacks is not carried forward silently."
 *
 * So three outcomes, and the third is the one that needed care: a value the old
 * flyer gave and the new one does not is CLEARED, and the organizer is told
 * which fields before anything is applied (12.79's kept message). Carrying it
 * forward would leave a venue on the page that neither flyer printed and the
 * organizer never chose.
 *
 * ORIGIN IS WRITTEN IN EXACTLY TWO PLACES, which is what keeps it from
 * drifting: `applyReading` marks what a reading filled, and `markEdited` marks
 * what the organizer touched. Nothing else writes an origin.
 *
 * EDITING AND CLEARING BOTH MAKE A FIELD THE ORGANIZER'S. Deleting a value is a
 * decision as much as typing one is - a host who deletes a venue the flyer
 * printed must not have it put back by the next reading.
 */

/** The fields a reading may fill. Nothing outside this list has an origin. */
export const READABLE_FIELDS = [
  'title',
  'startsAt',
  'endsAt',
  'venueName',
  'venueAddress',
  // §12.129 item 1, §12.136: what a flyer prints beyond the main details goes
  // to the Description. A reading never writes Additional Info any more; it
  // stays listed so a draft whose Additional Info an earlier reading wrote is
  // still treated as the flyer's on the next replacement.
  'description',
  'additionalInfo',
] as const

export type ReadableField = (typeof READABLE_FIELDS)[number]

/** Who a value came from. A field absent from the map has no recorded origin. */
export type FieldOrigin = 'FLYER' | 'ORGANIZER'

export type FieldOrigins = Partial<Record<ReadableField, FieldOrigin>>

export function isReadableField(name: string): name is ReadableField {
  return (READABLE_FIELDS as readonly string[]).includes(name)
}

/**
 * Read the column back into a map, discarding anything that is not a field and
 * origin this version knows.
 *
 * FAILS TOWARDS "NO RECORDED ORIGIN", never towards FLYER. An unrecognised
 * entry means Daali does not know who typed that value, and the safe reading of
 * "do not know" is "do not overwrite it" - which is what an absent origin
 * produces in `planReplacement` below.
 */
export function parseFieldOrigins(raw: unknown): FieldOrigins {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: FieldOrigins = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isReadableField(key)) continue
    if (value === 'FLYER' || value === 'ORGANIZER') out[key] = value
  }
  return out
}

/** The values a reading produced, in editor terms. Absent means absent. */
export type ReadingValues = Partial<Record<ReadableField, string | null>>

/**
 * A field the organizer has entered or edited is theirs from now on.
 *
 * Called for every field a draft save touches, whether it was given a value or
 * emptied. `Object.hasOwn` rather than a truth test is the whole point: an
 * empty string is a decision to clear, not an absence.
 */
export function markEdited(origins: FieldOrigins, touched: Iterable<string>): FieldOrigins {
  const out: FieldOrigins = { ...origins }
  for (const name of touched) {
    if (isReadableField(name)) out[name] = 'ORGANIZER'
  }
  return out
}

/** What a FIRST reading does: fill the blanks it can, and mark them FLYER. */
export function applyReading(
  origins: FieldOrigins,
  reading: ReadingValues,
): { values: ReadingValues; origins: FieldOrigins } {
  const values: ReadingValues = {}
  const next: FieldOrigins = { ...origins }
  for (const field of READABLE_FIELDS) {
    if (!Object.hasOwn(reading, field)) continue
    const value = reading[field]
    if (value === undefined || value === null || value === '') continue
    values[field] = value
    next[field] = 'FLYER'
  }
  return { values, origins: next }
}

export type ReplacementPlan = {
  /** Fields the new reading sets, with their new values. */
  replace: ReadingValues
  /** Fields the old flyer gave that the new one does not. Cleared, not kept. */
  clear: ReadableField[]
  /** Fields left exactly as they are because the organizer owns them. */
  keep: ReadableField[]
  /** The origins after the plan is applied. */
  origins: FieldOrigins
}

/**
 * "Scan different flyer": what the new reading would do, field by field,
 * WITHOUT doing it.
 *
 * It returns a plan rather than a result because 12.72's Yes/No interaction
 * needs to state the consequences before the organizer agrees to them, and
 * because the only honest way to show "it will be cleared" is to have computed
 * it from the same code that will then clear it.
 *
 * | the field's origin | the new reading has it | the new reading lacks it |
 * |---|---|---|
 * | ORGANIZER | **kept** | **kept** |
 * | FLYER | **replaced** | **cleared**, and named |
 * | no recorded origin, but a value is present | **kept** | **kept** |
 * | no recorded origin, and empty | **filled** | nothing |
 *
 * The third row is the conservative case described in `parseFieldOrigins`: a
 * value with no recorded origin is treated as the organizer's, because
 * overwriting something a host might have typed is the worse mistake.
 */
export function planReplacement(
  origins: FieldOrigins,
  current: ReadingValues,
  reading: ReadingValues,
): ReplacementPlan {
  const replace: ReadingValues = {}
  const clear: ReadableField[] = []
  const keep: ReadableField[] = []
  const next: FieldOrigins = { ...origins }

  for (const field of READABLE_FIELDS) {
    const origin = origins[field]
    const fresh = reading[field]
    const hasFresh = fresh !== undefined && fresh !== null && fresh !== ''
    const existing = current[field]
    const hasExisting = existing !== undefined && existing !== null && existing !== ''

    if (origin === 'ORGANIZER') {
      keep.push(field)
      continue
    }

    if (origin === 'FLYER') {
      if (hasFresh) {
        replace[field] = fresh
        next[field] = 'FLYER'
      } else {
        clear.push(field)
        delete next[field]
      }
      continue
    }

    // No recorded origin.
    if (hasExisting) {
      keep.push(field)
      continue
    }
    if (hasFresh) {
      replace[field] = fresh
      next[field] = 'FLYER'
    }
  }

  return { replace, clear, keep, origins: next }
}

/**
 * The values to write when the organizer answers Yes.
 *
 * `null` for every cleared field, so the caller patches rather than having to
 * know which fields to unset. A declined reading is not represented here at
 * all: No writes nothing, and the caller simply does not call this.
 */
export function applyPlan(plan: ReplacementPlan): ReadingValues {
  const out: ReadingValues = { ...plan.replace }
  for (const field of plan.clear) out[field] = null
  return out
}

/**
 * Which readable fields a save actually CHANGED - M1a slice D1, after §12.88.
 *
 * THE GAP THIS CLOSES. `markEdited` existed and was tested, and nothing ever
 * called it: no save path marked anything, so a value a reading had written
 * stayed FLYER for ever. §12.72 item 4 - "values the organizer entered or
 * edited are kept" - was therefore not true of a retyped field. "Scan
 * different flyer" would have replaced the organizer's own words.
 *
 * COMPARED AGAINST WHAT IS STORED, NOT AGAINST WHAT WAS SENT. The editor
 * posts the WHOLE form on every save, so "the patch mentions this field"
 * means nothing - every field is mentioned every time. Only a field whose
 * value differs from the stored one has been edited, and only that one is
 * marked.
 *
 * CLEARING COUNTS. Emptying a venue the flyer printed is a decision as much as
 * typing one, and a later reading must not put it back. A value going from
 * something to nothing is a change like any other.
 *
 * NULL, UNDEFINED AND THE EMPTY STRING ARE ONE STATE. They all mean "nothing
 * here", and the editor sends an empty string where the database holds null -
 * so treating them apart would mark every empty field as edited on the first
 * save after a reading.
 */
export function editedFields(
  stored: ReadingValues,
  incoming: ReadingValues,
): ReadableField[] {
  const blank = (v: string | null | undefined) => v === null || v === undefined || v === ''
  const changed: ReadableField[] = []
  for (const field of READABLE_FIELDS) {
    if (!Object.hasOwn(incoming, field)) continue
    const before = stored[field]
    const after = incoming[field]
    if (blank(before) && blank(after)) continue
    if (before === after) continue
    changed.push(field)
  }
  return changed
}
