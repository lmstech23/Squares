// The assertion ledger (SCHEDULING-SCOPE.md §5.5). For each of R1's four
// scheduling test files, compares every test at a base commit with the working
// tree and classifies it:
//   UNCHANGED  body identical, whitespace aside
//   SHAPE      listed by the scope as input or fixture shape only (§5.2)
//   BEHAVIOUR  listed by the scope as a behaviour change, with its decision (§5.3)
//   UNLISTED   changed but not in the scope's lists       -> exit 1
//   REMOVED    gone, and not a declared rename            -> exit 1
// Each SHAPE and BEHAVIOUR test is printed before and after, with its assert
// count, and each file's set-up and data outside test bodies is diffed (a
// behaviour can change in a data list a loop reads).
//
// usage: node scripts/scheduling-assertion-ledger.mjs [baseCommit=085a8e1] [--full]
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const BASE = process.argv.find((a, i) => i >= 2 && !a.startsWith('--')) ?? '085a8e1'
const FULL = process.argv.includes('--full')
const FILES = [
  'src/domain/seriesDates.test.ts',
  'src/domain/draftDetails-repeat.test.ts',
  'src/lib/events/repeatState.test.ts',
  'src/db/series-r1.integration.test.ts',
]

/** Renamed tests: old name -> new name (the old names carried R1's numbers). */
const RENAMES = {
  '"after N dates": 13 is refused, and so is 1': '"after N dates": 61 is refused, and so is 1',
  '"ends on a date": a far end date stops at 12 and says so': '"ends on a date": a far end date stops at the upcoming limit (60) and says so',
  '"ends on a date", capped at 12: an unticked date lets the next one in, marked': '"ends on a date", capped at the upcoming limit (60): an unticked date lets the next one in, marked',
  'THE 12-DATE LIMIT, "after N dates": 12 publishes 12; 13 is refused by the command, and by the database itself':
    'THE UPCOMING LIMIT, "after N dates": 60 publishes 60; 61 is refused by the command; 401 by the stored choice and by the database itself (decision 9)',
  'THE 12-DATE LIMIT, "ends on a date": a far end date publishes exactly 12, enforced by the publish command':
    'THE UPCOMING LIMIT, "ends on a date": a far end date publishes exactly 60, enforced by the publish command (decision 9)',
}

/** The scope's lists (§5.2, §5.3), by the test's name at the base commit. */
const SHAPE = new Set([
  'publishing a weekly series of 6: one series, 6 published dates, each its own event and link; the first holds the address; the series is stamped',
  'ALL OR NOTHING: a failure on the 4th date leaves no series, no new date, no address, and the event unpublished',
  'duplicates: the same request again, a later request, and two at once all leave ONE series; the database refuses a date twice',
  'daylight saving: an unanswered clock-change date is refused at publish with the reason; once answered it publishes at the chosen time',
  'unticked dates: N counts the dates actually created; the unticked date is not created and is remembered',
  'each date\'s own link: /e/<slug> finds that date; the first date\'s address finds the first; other dates have no address yet',
  'THE PUBLISH ROUTE: a single event goes to publishEvent exactly as before (no series); a repeating one goes to publishSeries',
  'AUTHORIZATION, events.publishSeries: AI refused (for the owner, with no organizer, as a guest), a stranger and the signed-out refused, nothing written; the owner succeeds',
  'AUTHORIZATION, events.setRepeat: AI refused, a stranger told the draft is gone, nothing written; the owner and the draft\'s own browser token succeed; refused once published',
  'nothing is saved while there is no date or start time',
  'round trip from what is stored',
  'the original date cannot be unticked; another toggles',
  'a clock-change answer is recorded and cleared',
])
const BEHAVIOUR = new Map([
  ['"after N dates": 13 is refused, and so is 1', 'decision 9'],
  ['"ends on a date": a far end date stops at 12 and says so', 'decision 9'],
  ['"ends on a date", capped at 12: an unticked date lets the next one in, marked', 'decision 9'],
  ['refused: ${label}', 'decision 9 (its data: "13 dates" -> "401 dates")'],
  ['an unfinished ending is not saved, so a half-typed box never fails the save; the preview still shows the error', 'decision 9'],
  ['"Does not repeat" is the default and saves as nothing', 'decision 12 (G7)'],
  ['the first date and times come from the event\'s own fields', 'decision 12 (G7)'],
  ['THE 12-DATE LIMIT, "after N dates": 12 publishes 12; 13 is refused by the command, and by the database itself', 'decision 9'],
  ['THE 12-DATE LIMIT, "ends on a date": a far end date publishes exactly 12, enforced by the publish command', 'decision 9'],
])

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
    out.push({ name: m[2].replace(/\\'/g, "'"), raw: body, body: body.replace(/\s+/g, ' ').trim(), asserts: (body.match(/assert(?:\.\w+)?\s*\(/g) ?? []).length, start: open, end: i + 1 })
  }
  return out
}
/** The file without its test bodies: set-up, helpers and data. */
function setup(source) {
  let s = source
  for (const t of tests(source).reverse()) s = s.slice(0, t.start) + '{…}' + s.slice(t.end)
  return s.replace(/\r/g, '').split('\n').map((l) => l.trimEnd())
}
const read = (file, rev) => rev ? execFileSync('git', ['show', `${rev}:${file}`], { encoding: 'utf8' }) : (existsSync(file) ? readFileSync(file, 'utf8') : '')

let bad = 0
const rows = []
const details = []
for (const file of FILES) {
  const beforeSrc = read(file, BASE), afterSrc = read(file, null)
  const before = tests(beforeSrc), after = tests(afterSrc)
  const a = new Map(after.map((t) => [t.name, t]))
  const matched = new Set()
  for (const t of before) {
    const newName = RENAMES[t.name] ?? t.name
    const now = a.get(newName)
    let status
    if (!now) status = 'REMOVED'
    else if (now.body === t.body) status = 'UNCHANGED'
    else if (SHAPE.has(t.name)) status = 'SHAPE'
    else if (BEHAVIOUR.has(t.name)) status = 'BEHAVIOUR'
    else status = 'UNLISTED'
    if (now) matched.add(newName)
    if (status === 'REMOVED' || status === 'UNLISTED') bad++
    rows.push({ file, name: t.name, renamed: newName !== t.name ? newName : null, status, before: t.asserts, after: now?.asserts ?? 0, why: BEHAVIOUR.get(t.name) ?? '' })
    if (status === 'SHAPE' || status === 'BEHAVIOUR' || status === 'UNLISTED') details.push({ file, name: t.name, status, before: t.raw, after: now?.raw ?? '' })
  }
  for (const t of after) if (!matched.has(t.name)) rows.push({ file, name: t.name, renamed: null, status: 'NEW', before: 0, after: t.asserts, why: '' })
  const sb = setup(beforeSrc), sa = setup(afterSrc)
  const gone = sb.filter((l) => !sa.includes(l)), added = sa.filter((l) => !sb.includes(l))
  if (gone.length || added.length) details.push({ file, name: '(set-up and data outside test bodies)', status: 'SETUP', before: gone.join('\n'), after: added.join('\n') })
}

const count = (s) => rows.filter((r) => r.status === s).length
console.log(`Assertion ledger: R1's scheduling tests, ${BASE} -> working tree`)
console.log('(source-level test() calls; the 78 counted tests include two loops: 5 "validates exactly as before" and 14 "refused:" cases)\n')
for (const r of rows) {
  console.log(`${r.status.padEnd(9)} ${String(r.before).padStart(2)} -> ${String(r.after).padStart(2)} asserts  ${r.file.split('/').pop()}  ${r.name}${r.why ? `  [${r.why}]` : ''}`)
  if (r.renamed) console.log(`${' '.repeat(29)}renamed to: ${r.renamed}`)
}
console.log(`\nUNCHANGED ${count('UNCHANGED')} · SHAPE ${count('SHAPE')} · BEHAVIOUR ${count('BEHAVIOUR')} · UNLISTED ${count('UNLISTED')} · REMOVED ${count('REMOVED')} · NEW ${count('NEW')}`)
if (FULL) {
  for (const d of details) {
    console.log(`\n==================== ${d.status}: ${d.file.split('/').pop()} :: ${d.name}\n--- before (${BASE})\n${d.before}\n--- after (working tree)\n${d.after}`)
  }
}
process.exit(bad ? 1 : 0)
