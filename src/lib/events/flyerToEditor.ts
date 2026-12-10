import type { EditorFields } from './editorFields'

/**
 * Putting one merged value into the editor's fields - M1a slice D1.
 *
 * THE PROVENANCE MAP AND THE EDITOR DO NOT USE THE SAME NAMES, and this is the
 * one place that knows the difference. `startsAt` is a single column and a
 * single JSON key, but the editor shows a date and a time in two inputs, so
 * one merged value lands in two fields - and clearing it has to clear both.
 *
 * MUTATES THE OBJECT IT IS GIVEN, deliberately: the caller is building a new
 * `EditorFields` inside a `setFields` updater and applies several values in a
 * row. A version that returned a copy per field would allocate once per field
 * and read no better.
 *
 * AN UNKNOWN FIELD IS IGNORED. The plan arrives through the address bar, so the
 * safe reading of a name this function does not recognise is "do nothing" -
 * never "write it somewhere".
 */
export function applyFlyerValue(
  fields: EditorFields,
  field: string,
  value: string | null,
): void {
  switch (field) {
    case 'title':
      fields.title = value ?? ''
      return

    case 'startsAt': {
      if (value === null) {
        // CLEARING A DATE CLEARS THE TIME WITH IT. A start time with no date
        // has nothing to attach to, and leaving one behind would show the
        // organizer a time for an event with no day.
        fields.date = ''
        fields.start = ''
        return
      }
      const parsed = splitWallClock(value)
      if (!parsed) return
      fields.date = parsed.date
      fields.start = parsed.time
      return
    }

    case 'endsAt': {
      if (value === null) {
        fields.end = ''
        return
      }
      const parsed = splitWallClock(value)
      if (!parsed) return
      // THE END TIME ONLY. The editor has one date, and an end on a later day
      // is expressed by the time alone - 12.53 ruling 3 settled that 10 PM to
      // 2 AM is stored as the next calendar day, which the save path derives.
      fields.end = parsed.time
      return
    }

    case 'venueName':
      fields.venueName = value ?? ''
      return

    case 'venueAddress':
      fields.venueAddress = value ?? ''
      return

    case 'description':
      fields.description = value ?? ''
      return

    case 'additionalInfo':
      fields.additionalInfo = value ?? ''
      return

    default:
      return
  }
}

/**
 * `2026-12-12T14:00` into its date and time halves.
 *
 * WALL CLOCK, NOT AN INSTANT. The reading produces local wall clock and the
 * zone is resolved separately (12.3: the city sets it, the device zone is the
 * fallback, it is visible and editable). Parsing this with `new Date()` would
 * read it as UTC and move the time, which is the mistake `zoned-time.ts`
 * exists to prevent elsewhere - so this is a string split and nothing more.
 */
export function splitWallClock(value: string): { date: string; time: string } | null {
  const v = value.trim()
  // A time with no date (§12.130): "T19:00".
  const timeOnly = /^T(\d{2}:\d{2})$/.exec(v)
  if (timeOnly) return { date: '', time: timeOnly[1] }
  const m = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(v)
  if (!m) return null
  return { date: m[1], time: m[2] ?? '' }
}
