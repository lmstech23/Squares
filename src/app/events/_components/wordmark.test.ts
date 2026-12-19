import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/**
 * The approved Daali wordmark (§12.73, built in §12.75, brought onto this
 * branch by §12.209): the custom "D", "aal", then a DOTLESS i with a slash
 * drawn over it. The component is TSX, which the unit runner does not render,
 * so these tests read its source - enough to stop the ordinary dotted "aali"
 * coming back, which is exactly what happened on this branch.
 */
const source = readFileSync(fileURLToPath(new URL('./chrome.tsx', import.meta.url)), 'utf8')
const start = source.indexOf('export function DaaliMark(')
const body = source.slice(start, source.indexOf('\n}', start))

test('the wordmark is one component, still announced as "Daali"', () => {
  assert.ok(start > 0, 'DaaliMark is defined in chrome.tsx')
  assert.match(body, /aria-label="Daali"/)
})

test('the "i" is the dotless i, never the ordinary dotted "aali"', () => {
  assert.ok(!body.includes('>aali<'), 'the plain "aali" text is gone')
  assert.match(body, /<span aria-hidden="true">aal<\/span>/)
  assert.ok(body.includes('ı'), 'the dotless i (U+0131) is drawn')
  assert.ok(!/>\s*i\s*</.test(body), 'no dotted i on its own')
})

test('the slash has the approved proportions (daali-wordmark-slash-i-SOURCE.html, "Approved (12.73)")', () => {
  for (const v of ["width: '0.115em'", "height: '0.2em'", "bottom: '0.655em'", "transform: 'translateX(-30%) skewX(-36deg)'", "background: 'currentColor'"]) {
    assert.ok(body.includes(v), v)
  }
})
