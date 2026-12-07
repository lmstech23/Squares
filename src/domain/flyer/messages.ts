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
  /** Reworded by §12.108 item 1 ("Use these details from your new flyer?"). */
  TITLE: 'Use these details from your new flyer?',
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
 * ORDER: date, then time, then venue, then the name, then the note. Date first
 * because it is the value most likely to be wrong and the one worth checking
 * first; the note last because it is the longest.
 *
 * IT SUMMARISES EVERYTHING THAT WILL BE APPLIED (12.89 item a). It used to
 * look at four fields only - date, time, venue and title - so a reading that
 * would write Additional Info, an address or an end time said "Daali found no
 * details it can fill in from this flyer." while being about to fill one in.
 * The sentence was not merely incomplete, it was false, and it was the one
 * sentence an organizer reads before pressing Yes.
 *
 * THE FALLBACK SENTENCE NOW MEANS WHAT IT SAYS: it can only appear when every
 * part is absent. `foundLineIsEmpty` exists so a caller can assert that from
 * the plan itself rather than by matching the sentence's words.
 *
 * THE NOTE IS SHORTENED, NOT NAMED. Additional Info is free text and can be a
 * paragraph; a paragraph inside this sentence would bury the date. So the
 * first line is quoted and shortened, which keeps 12.83's rule - show the
 * value, not the name of the box.
 */

/** How much of a read note is quoted in the sentence. */
export const NOTE_SUMMARY_CHARS = 60

/** The first line of a note, shortened, in quotation marks. Empty if none. */
export function summariseNote(note: string | null | undefined): string {
  const lines = (note ?? '').split(/\r?\n/).map((l) => l.trim())
  const firstLine = lines.find(Boolean) ?? ''
  if (firstLine === '') return ''
  if (firstLine.length <= NOTE_SUMMARY_CHARS) return `“${firstLine}”`
  // Cut on a word boundary where there is one, so the quote does not end
  // mid-word for the sake of four characters.
  const cut = firstLine.slice(0, NOTE_SUMMARY_CHARS)
  const lastSpace = cut.lastIndexOf(' ')
  const kept = (lastSpace > NOTE_SUMMARY_CHARS - 15 ? cut.slice(0, lastSpace) : cut).trimEnd()
  return `“${kept}…”`
}

export type FoundParts = {
  date?: string | null
  time?: string | null
  venueName?: string | null
  venueAddress?: string | null
  title?: string | null
  note?: string | null
}

/** The bits of the sentence, in the approved order, with nothing empty. */
export function foundBits(parts: FoundParts): string[] {
  const clean = (v: string | null | undefined) => (v ?? '').trim()

  // VENUE AND ADDRESS ARE ONE BIT. Both are a statement of where, and two
  // separate bits would read as two places. The address alone is shown when
  // the flyer printed no venue name, because an address Daali is about to
  // write must still be summarised.
  const venue = [clean(parts.venueName), clean(parts.venueAddress)].filter(Boolean).join(', ')

  return [clean(parts.date), clean(parts.time), venue, clean(parts.title), clean(parts.note)]
    .filter(Boolean)
}

/** True when there is genuinely nothing to summarise. */
export function foundLineIsEmpty(parts: FoundParts): boolean {
  return foundBits(parts).length === 0
}

export function foundLine(parts: FoundParts): string {
  const bits = foundBits(parts)
  if (bits.length === 0) {
    // Nothing legible to show. Saying "We found" and then nothing would be
    // worse than saying so plainly.
    return 'Daali found no details it can fill in from this flyer.'
  }
  const body = bits.join(' · ')
  // NO SECOND FULL STOP. A quoted note usually ends in one of its own, and
  // "...None is inferred.”." is the kind of thing a reader notices instead of
  // reading. The flyer's own words are never edited to avoid it - the
  // sentence's own stop is simply left off.
  const alreadyStopped = /[.!?][”"')\]]*$/.test(body)
  return `We found ${body}${alreadyStopped ? '' : '.'}`
}

/**
 * "Upload new flyer" - the link that replaces "Scan different flyer"
 * (§12.108).
 */
export const UPLOAD_NEW_FLYER = 'Upload new flyer'

/**
 * The two-choice dialog shown when the organizer has manually added or edited
 * information (§12.108 item 2), in the wording of the reference picture
 * (§12.109), word for word. "Replace existing details" is selected first, as
 * the picture shows it.
 */
export const IMPORT_DETAILS_DIALOG = {
  HEADING: 'Import details from the new flyer?',
  LINE: 'This event already has information saved. Choose how to apply the new flyer.',
  REPLACE: 'Replace existing details',
  REPLACE_LINE: 'Overwrite current event details with information from the new flyer.',
  PRESERVE: 'Preserve custom details',
  PRESERVE_LINE: 'Add new flyer details while keeping information you entered manually.',
  CANCEL: 'Cancel',
  CONTINUE: 'Continue',
} as const
