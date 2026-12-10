import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  READING_HEADING,
  READING_LINES,
  READING_LINE_EVERY_MS,
  READING_SUPPORT,
  readingLinesShown,
} from './uploadPhases.ts'

// §12.136 (H-001): the reading screen says what Daali is doing; no empty box.

describe('the reading screen (§12.136)', () => {
  test('her wording, exactly', () => {
    assert.equal(READING_HEADING, 'Reading your flyer...')
    assert.equal(READING_SUPPORT, 'Daali is turning your flyer into an event page.')
    assert.deepEqual([...READING_LINES], [
      'Finding your event details.',
      'Checking admission and ticket options.',
      'Preparing your event draft.',
    ])
  })

  test('a line is showing from the very start, so the space is never empty', () => {
    assert.equal(readingLinesShown(0), 1)
    assert.equal(readingLinesShown(-5), 1)
    assert.equal(readingLinesShown(Number.NaN), 1)
  })

  test('the lines join one after another and the last one stays', () => {
    assert.equal(readingLinesShown(READING_LINE_EVERY_MS - 1), 1)
    assert.equal(readingLinesShown(READING_LINE_EVERY_MS), 2)
    assert.equal(readingLinesShown(2 * READING_LINE_EVERY_MS), 3)
    assert.equal(readingLinesShown(60_000), 3)
  })

  test('no line claims a step is finished', () => {
    for (const line of READING_LINES) {
      assert.doesNotMatch(line, /\b(done|finished|complete|found|ready)\b|✓|%/i)
    }
  })
})
