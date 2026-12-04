import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  DRAFT_ENTRY_PATHS, DRAFT_SOURCES, isDraftEntryPath, UNSUPPORTED_ENTRY_PATH,
} from './draftEntry.ts'

// §12.57. "Build it yourself" opens the MANUAL entry path. The enum has carried
// all three values since A2's migration, so this is an application decision -
// and the point of these tests is that opening one path did not open the other.

describe('the entry paths the server accepts', () => {
  test('FLYER and MANUAL are open', () => {
    assert.equal(isDraftEntryPath('FLYER'), true)
    assert.equal(isDraftEntryPath('MANUAL'), true)
    assert.deepEqual([...DRAFT_ENTRY_PATHS], ['FLYER', 'MANUAL'])
  })

  test('DESCRIBED is NOT, because it is not built', () => {
    assert.equal(isDraftEntryPath('DESCRIBED'), false)
    assert.ok(
      (DRAFT_SOURCES as readonly string[]).includes('DESCRIBED'),
      'the column still holds it - this is a product decision, not a schema one',
    )
  })

  test('nothing else is, whatever shape it arrives in', () => {
    for (const value of ['', ' ', 'flyer', 'MANUAL ', 'COPY', 'copy a past event', null, undefined, 7, {}, ['FLYER']]) {
      assert.equal(isDraftEntryPath(value), false, JSON.stringify(value))
    }
  })

  test('the refusal says what it is without naming an internal value', () => {
    assert.equal(UNSUPPORTED_ENTRY_PATH, 'That way of starting an event is not available yet.')
    assert.ok(!/FLYER|MANUAL|DESCRIBED|enum|source/i.test(UNSUPPORTED_ENTRY_PATH))
  })

  test('every open path is a value the column can hold', () => {
    for (const path of DRAFT_ENTRY_PATHS) {
      assert.ok((DRAFT_SOURCES as readonly string[]).includes(path), path)
    }
  })
})
