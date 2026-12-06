/**
 * Every word Daali says during a flyer upload - M1a slice D1.
 *
 * APPROVED WORDING, WORD FOR WORD. Each line below is quoted from the addendum
 * section named beside it. These are not drafts and they are not to be
 * improved in passing: a change here is a change to an approved design, and
 * needs a ruling.
 *
 * WHY THEY ARE ALL IN ONE FILE. So the set can be read at a glance against the
 * addendum, and so an unapproved sentence cannot be introduced quietly next to
 * the code that shows it.
 *
 * ONE LINE IS STILL PENDING - `UNLABELLED_TIME_PREFIX`. It is marked, and the
 * marker is how it is found. 12.81: "Not decided here. The exact Additional
 * Info wording for an unlabelled advertised time."
 */

/** The five upload messages settled by 12.78. */
export const UPLOAD_MESSAGES = {
  /** Under the upload button. Replaces "JPG or PNG · up to 10 MB". */
  HINT: 'JPG, PNG or WebP · up to 10 MB',
  /** Not one of the accepted formats, by content. */
  WRONG_TYPE: "That file isn't a JPG, PNG or WebP. Choose one of those, up to 10 MB.",
  /** Over 10 MB. */
  TOO_LARGE: 'That file is over 10 MB. Choose a smaller image.',
  /** The right format, but it will not open. */
  UNREADABLE: "Daali couldn't open that file. Try another image.",
  /** A WebP that animates. */
  ANIMATED: 'That image is animated. Choose a still image.',
} as const

/** The two limit lines, ruled in 12.73 and laid out in 12.74. */
export const LIMIT_MESSAGES = {
  /** The organizer's own daily reading allowance is used up (12.7). */
  DAILY_SCANS: 'Daily scan limit reached—your flyer is saved. Fill in the event details below to keep going.',
  /** Daali's daily spending ceiling is reached (the approved plan, 7). */
  SPEND_CEILING: "Daali can't read flyers at this time. Your flyer is saved—fill in the info below to keep going.",
} as const

/**
 * HOW MUCH OF EACH LIMIT LINE IS BOLD - the approved boards, corrected by
 * 12.85.
 *
 * THE BOUNDARY IS NOT THE SAME IN BOTH, which is why it is written down
 * rather than derived. `scan-limit-*.png` bolds up to the em dash; but
 * `cannot-read-*.png` bolds only the first SENTENCE - "Daali can't read
 * flyers at this time." - and its em dash comes later, in the middle of the
 * part that stays regular. Splitting both on the dash bolded two sentences on
 * the spending line, which is the fault 12.85 names.
 *
 * Each lead is a PREFIX of its message, and a test asserts that, so a reworded
 * message cannot leave a lead that no longer matches it.
 */
export const LIMIT_BOLD_LEAD = {
  DAILY_SCANS: 'Daily scan limit reached',
  SPEND_CEILING: "Daali can't read flyers at this time.",
} as const

/** The bold half and the regular remainder of a limit line. */
export function limitLineParts(kind: 'DAILY_SCANS' | 'SPEND_CEILING'): {
  bold: string
  rest: string
} {
  const message = LIMIT_MESSAGES[kind]
  const bold = LIMIT_BOLD_LEAD[kind]
  // Falls back to the whole line rather than guessing, if the two ever drift.
  if (!message.startsWith(bold)) return { bold: message, rest: '' }
  return { bold, rest: message.slice(bold.length) }
}

/**
 * The replacement-flyer confirmation - KEPT as drawn (12.79), to
 * `replace-flyer-desktop-1440.png` and `replace-flyer-phone-390.png`.
 *
 * Only the box above the step title is the design. 12.79 removed the other two
 * messages outright: a date with no year and a flyer with more than one date
 * both leave the date field empty and SAY NOTHING. There is deliberately no
 * constant for either - an absent message cannot be shown by accident if it
 * does not exist.
 */
export const REPLACE_FLYER = {
  TITLE: 'Use these details from your flyer?',
  YES: 'Yes',
  NO: 'No',
  /**
   * Shown only when a value the OLD flyer gave is absent from the new one.
   * `[fields]` is replaced with the field names, as 12.79 records it.
   */
  cleared: (fields: string[]) =>
    `Not on this flyer: ${fields.join(', ')}. It will be cleared. What you typed stays.`,
} as const

/**
 * A doors time became the start time, so the other advertised time is preserved
 * in Additional Info (12.75 item 3, 12.78, 12.81).
 *
 * APPROVED: "Show starts at 9:00 PM." (12.78), on its own line, keeping the
 * flyer's own label when it is not "show".
 */
export function preservedTimeLine(label: string | null, time: string): string {
  if (label === null) return `${UNLABELLED_TIME_PREFIX} ${time}.`
  const word = label.trim()
  const capitalised = word.charAt(0).toUpperCase() + word.slice(1)
  return `${capitalised} starts at ${time}.`
}

/**
 * An advertised time the flyer gives NO label for - APPROVED in 12.82.
 *
 * When a flyer prints a doors time beside an unlabelled advertised time, doors
 * is still the start (12.81) and the other time is still preserved - but the
 * word "Show" must not be invented (12.81, answer sheet rule 5). So the line
 * adds no label at all:
 *
 *     Also advertised: 6:30 PM.
 *
 * "Event starts at 6:30 PM." was rejected on the way to this: it would
 * contradict the start time Daali has just set from the doors time. A time the
 * flyer DOES label keeps the flyer's own word instead - "Show starts at
 * 9:00 PM." (12.78).
 */
export const UNLABELLED_TIME_PREFIX = 'Also advertised:'

/**
 * The line that states what the reading found - M1a slice D1, to the approved
 * design (12.79, corrected by 12.83).
 *
 * THE APPROVED FORM IS THE VALUES, NOT THE FIELD NAMES:
 *
 *     We found Sat, Jan 16, 2027 · 8 PM · The Velvet Room.
 *
 * The build said "Found on this flyer: Event name, Additional info.", which
 * names the boxes rather than what is going into them - 12.83 corrected it.
 * Telling an organizer that a venue was found is not the same as showing them
 * WHICH venue, and the second is what lets them answer Yes or No knowingly.
 *
 * ORDER: date, then time, then venue, then the name. Date first because it is
 * the value most likely to be wrong and the one worth checking first.
 */
export function foundLine(parts: {
  date?: string | null
  time?: string | null
  venueName?: string | null
  title?: string | null
}): string {
  const bits = [parts.date, parts.time, parts.venueName, parts.title]
    .map((b) => (b ?? '').trim())
    .filter(Boolean)
  if (bits.length === 0) {
    // Nothing legible to show. Saying "We found" and then nothing would be
    // worse than saying so plainly.
    return 'Daali found no details it can fill in from this flyer.'
  }
  return `We found ${bits.join(' · ')}.`
}
