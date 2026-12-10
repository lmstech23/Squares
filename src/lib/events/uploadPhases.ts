/**
 * The upload control's phases - M1a slice D1, and the H-019 fix (§12.108).
 */

export type Phase = 'idle' | 'uploading' | 'reading' | 'read' | 'refused'

/**
 * How long the ticked reading list is held before the editor opens.
 *
 * Long enough to read three short rows, short enough not to feel like a
 * contrived delay. The board exists so the organizer sees what was pulled
 * out; a screen that flashed past would be the same as not having it.
 */
export const READ_DWELL_MS = 1100

/** The phases that show the full-screen uploading and reading overlay. */
export function overlayShown(phase: Phase): boolean {
  return phase === 'uploading' || phase === 'reading' || phase === 'read'
}

/**
 * What happens once a reading has come back - and where H-019 was.
 *
 * THE OVERLAY USED TO STAY UP FOR EVER on "Upload new flyer". The phase was
 * set to 'read', the result was handed over after the dwell, and the phase was
 * never cleared. A first upload did not notice, because the page navigates to
 * the editor and the overlay goes with it; a replacement stays on the editor,
 * so the overlay sat on top of it and hid the confirmation (§12.108, H-019).
 *
 * `stays` is true when the caller remains on the page after the result - a
 * replacement. The overlay is then CLEARED when the result is handed over, so
 * the confirmation is reachable. A caller that navigates away keeps the
 * overlay until the next page replaces it, so the page it is leaving does not
 * flash up in between.
 *
 * Pure apart from the three callbacks, so it can be proved without a browser.
 */
export function afterReading(opts: {
  found: number
  stays: boolean
  deliver: () => void
  setPhase: (phase: Phase) => void
  schedule: (fn: () => void, ms: number) => void
}): void {
  const handOver = () => {
    if (opts.stays) opts.setPhase('idle')
    opts.deliver()
  }
  // NOTHING TO SHOW, NOTHING TO HOLD: straight on.
  if (opts.found === 0) {
    handOver()
    return
  }
  // THE DETAILS, BRIEFLY, then the result.
  opts.setPhase('read')
  opts.schedule(handOver, READ_DWELL_MS)
}


/**
 * THE READING SCREEN'S WORDS - §12.136 (H-001), replacing the empty white box.
 *
 * While the flyer is being read the space says what Daali is doing, one line
 * after another. THE LINES ARE NOT PROGRESS. Daali cannot measure how far a
 * reading has got, so a line appearing claims only that Daali is at work on
 * it - never that a step is finished. No tick, no percentage, no "done".
 */
export const READING_HEADING = 'Reading your flyer...'
export const READING_SUPPORT = 'Daali is turning your flyer into an event page.'
export const READING_LINES = [
  'Finding your event details.',
  'Checking admission and ticket options.',
  'Preparing your event draft.',
] as const

/** How long each line stands before the next one joins it. */
export const READING_LINE_EVERY_MS = 2600

/**
 * How many of the lines are showing after `elapsedMs` of reading. The first is
 * there from the start, so the space is never empty; the last stays until the
 * reading returns, however long that takes.
 */
export function readingLinesShown(elapsedMs: number): number {
  if (!(elapsedMs > 0)) return 1
  return Math.min(READING_LINES.length, 1 + Math.floor(elapsedMs / READING_LINE_EVERY_MS))
}
