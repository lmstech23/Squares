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
 * PENDING APPROVAL - 12.81, "Not decided here".
 *
 * When a flyer prints a doors time beside an advertised time it gives NO label
 * for, doors is still the start and the other time is still preserved - but the
 * word "Show" must not be invented (12.81, answer sheet rule 5). So the line
 * needs a form that adds no label at all.
 *
 * PROPOSED: "Event starts at 6:30 PM." is wrong - it contradicts the start time
 * Daali just set from the doors time. "Also advertised:" is accurate and adds
 * nothing, which is what the ruling asks for.
 *
 * This constant is deliberately conspicuous. It must not ship unapproved, and
 * `messages.test.ts` asserts the marker is still in the name so that a search
 * for PENDING_APPROVAL finds it.
 */
export const UNLABELLED_TIME_PREFIX = 'PENDING_APPROVAL_12_81: Also advertised:'
