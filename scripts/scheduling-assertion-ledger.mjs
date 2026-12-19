// The assertion ledger (SCHEDULING-SCOPE.md §5.5). For each of R1's four
// scheduling test files, lists every test and its `assert` calls at a base
// commit and in the working tree, and classifies each test: UNCHANGED (body
// identical, whitespace aside), CHANGED, NEW or REMOVED. Any CHANGED or
// REMOVED test must be one the scope lists (13 shape-only, 9 behaviour) and is
// shown before and after; anything else stops the build.
//
// usage: node scripts/scheduling-assertion-ledger.mjs [baseCommit=085a8e1]
// Reads files only. Exits 1 when a test changed or was removed.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const BASE = process.argv[2] ?? '085a8e1'
const FILES = [
  'src/domain/seriesDates.test.ts',
  'src/domain/draftDetails-repeat.test.ts',
  'src/lib/events/repeatState.test.ts',
  'src/db/series-r1.integration.test.ts',
]

/** Each `test(name, ...)` call: its name as written and its body, brace-matched. */
function tests(source) {
  const out = []
  const re = /\btest\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g
  let m
  while ((m = re.exec(source))) {
    const open = source.indexOf('{', re.lastIndex)
    let depth = 0, i = open
    for (; i < source.length; i++) {
      const c = source[i]
      if (c === '{') depth++
      else if (c === '}' && --depth === 0) break
    }
    const body = source.slice(open, i + 1)
    const asserts = (body.match(/assert(?:\.\w+)?\s*\(/g) ?? []).length
    out.push({ name: m[2], body: body.replace(/\s+/g, ' ').trim(), asserts })
  }
  return out
}

const read = (file, rev) => rev
  ? execFileSync('git', ['show', `${rev}:${file}`], { encoding: 'utf8' })
  : (existsSync(file) ? readFileSync(file, 'utf8') : '')

let changed = 0
const rows = []
for (const file of FILES) {
  const before = tests(read(file, BASE)), after = tests(read(file, null))
  const b = new Map(before.map((t) => [t.name, t])), a = new Map(after.map((t) => [t.name, t]))
  for (const t of before) {
    const now = a.get(t.name)
    const status = !now ? 'REMOVED' : now.body === t.body ? 'UNCHANGED' : 'CHANGED'
    if (status !== 'UNCHANGED') changed++
    rows.push({ file, name: t.name, status, before: t.asserts, after: now?.asserts ?? 0 })
  }
  for (const t of after) if (!b.has(t.name)) rows.push({ file, name: t.name, status: 'NEW', before: 0, after: t.asserts })
}

const count = (s) => rows.filter((r) => r.status === s).length
console.log(`Assertion ledger: R1's scheduling tests, ${BASE} -> working tree`)
console.log(`(source-level test() calls; R1's 78 counted tests include two loops: 5 "validates exactly as before" and 14 "refused:" cases)\n`)
for (const r of rows) console.log(`${r.status.padEnd(9)} ${String(r.before).padStart(2)} -> ${String(r.after).padStart(2)} asserts  ${r.file.split('/').pop()}  ${r.name}`)
console.log(`\nUNCHANGED ${count('UNCHANGED')} · CHANGED ${count('CHANGED')} · REMOVED ${count('REMOVED')} · NEW ${count('NEW')}`)
process.exit(changed ? 1 : 0)
