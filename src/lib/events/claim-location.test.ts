import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'fs'
import { join, relative, sep } from 'path'

/**
 * WHERE THE AUTOMATIC CLAIM MAY RUN - M1a slice A2 (addendum 12.42 ruling 5,
 * 12.43 ruling 4).
 *
 * The ruling is architectural, so the test is too: claiming a draft happens on
 * the EVENTS PATH and nowhere else. A shared sign-in callback or the middleware
 * reaching into Events would make every Board and Game Day sign-in depend on
 * this slice, and that dependency is exactly what rule E2 exists to prevent.
 *
 * A grep in a test is what keeps this true six months from now, when someone
 * adds "just one call" to the callback in good faith.
 */

const ROOT = join(import.meta.dirname, '..', '..', '..')
const SRC = join(ROOT, 'src')

/** The shared sign-in surface. None of it may mention the draft session. */
const SHARED = [
  'src/app/auth/callback/route.ts',
  'src/middleware.ts',
  'src/lib/supabase/middleware.ts',
  'src/lib/supabase/server.ts',
  'src/lib/post-auth-destination.ts',
  'src/lib/complete-sign-in.ts',
  'src/lib/next-path.ts',
  'src/lib/finalize-organizer.ts',
  'src/lib/organizer-state.ts',
  'src/lib/auth.ts',
  'src/lib/currentOrganizer.ts',
]

const FORBIDDEN = ['claimDraftForSession', 'claimDraft', 'draftSession', 'daali_draft', 'DRAFT_COOKIE']

function allFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) allFiles(full, out)
    else if (/\.(ts|tsx|mjs)$/.test(entry)) out.push(full)
  }
  return out
}

describe('the automatic claim is confined to the Events path', () => {
  test('no shared sign-in file mentions the draft session at all', () => {
    for (const rel of SHARED) {
      const text = readFileSync(join(ROOT, rel), 'utf8')
      for (const needle of FORBIDDEN) {
        assert.ok(
          !text.includes(needle),
          `${rel} mentions ${needle}: the claim must stay on the Events path`,
        )
      }
    }
  })

  test('only Events draft routes call claimDraftForSession', () => {
    const callers = allFiles(SRC)
      .filter((f) => !f.endsWith('claim-location.test.ts'))
      .filter((f) => /claimDraftForSession\s*\(/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(ROOT, f).split(sep).join('/'))
      .sort()

    assert.deepEqual(callers, [
      'src/app/api/events/drafts/[draftId]/route.ts',
      'src/lib/events/claimDraftForSession.ts',
    ], 'claimDraftForSession is CALLED from somewhere new: ' + callers.join(', '))
  })

  test('the claim command itself is called only by the hook and its own tests', () => {
    const callers = allFiles(SRC)
      .filter((f) => /\bclaimDraft\(/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(ROOT, f).split(sep).join('/'))
      .sort()

    for (const caller of callers) {
      assert.ok(
        caller.startsWith('src/lib/events/') ||
          caller.startsWith('src/commands/events/') ||
          caller.startsWith('src/db/') ||
          caller.endsWith('.test.ts'),
        `${caller} calls claimDraft and is not on the Events path`,
      )
    }
  })
})
