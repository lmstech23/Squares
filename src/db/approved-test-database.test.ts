import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// The guard lives in the file every bootstrap imports, and is exported so
// these are TESTS rather than a command somebody has to remember to run.
import {
  APPROVED_TEST_DATABASES,
  DEV_DATABASE_LOCATION,
  NO_DATABASE,
  appDatabaseLocations,
  databaseLocation,
  requireApprovedTestDatabase,
  resolveTestDatabaseUrl,
  verdict,
} from '../../scripts/approved-test-database.mjs'
import { TEST_URL } from '../../scripts/test-db.mjs'
import { DEV_URL } from '../../scripts/dev-db.mjs'

/**
 * `verdict` returns a discriminated union, and `assert.equal` does not narrow
 * it. One local shape, so each assertion reads as the claim it makes rather
 * than as a type argument.
 */
type Verdict = { ok: boolean; reason: string; location?: string; url?: string }
const check = (url: unknown, envText = ''): Verdict =>
  verdict(url, { envText }) as unknown as Verdict
const where = (url: unknown): string => databaseLocation(url) ?? ''

/**
 * EVERY AUTOMATED TEST COMMAND REFUSES TO RUN UNLESS ITS TARGET DATABASE IS AN
 * APPROVED TEST DATABASE - §12.101 B.
 *
 * WHAT WENT WRONG. On 7 December the eleven integration suites were run by
 * hand without DATABASE_URL exported. Their bootstrap set no connection
 * string, so the application's Prisma singleton read `.env` on import and the
 * suites wrote 904 rows - 313 drafts, 63 events, 75 sections, 4 vanity paths,
 * 329 command rows, 120 quota rows - into `daali_dev`, the database
 * Daaliyah's local application uses. Nothing refused, because nothing had
 * been asked to decide.
 *
 * WHY AN ALLOWLIST. A blocklist must name every database that needs
 * protecting, so one nobody thought of is permitted by default - and
 * `daali_dev` was exactly the one nobody thought of. One location is approved
 * here; everything else is refused without having to be predicted.
 */

test('THE APPROVED LIST IS THE DISPOSABLE CONTAINER, AND NOTHING ELSE', () => {
  // Two spellings of one loopback host, because the npm scripts write
  // `localhost` and CI writes `127.0.0.1`. Same server, same container.
  assert.deepEqual(APPROVED_TEST_DATABASES, [
    'localhost:55432/daali_test',
    '127.0.0.1:55432/daali_test',
  ])

  // And the list is the SAME database `test-db.mjs` creates and destroys. If
  // that container ever moves, this fails rather than silently approving a
  // database that no longer exists.
  assert.ok(APPROVED_TEST_DATABASES.includes(where(TEST_URL)))
})

test('THE APPLICATION’S DATABASE IS REFUSED, BY THREE INDEPENDENT ROUTES', () => {
  // 1. Named outright. The literal in the guard and the one in `dev-db.mjs`
  //    must agree, or the refusal would name a database nobody uses.
  assert.equal(DEV_DATABASE_LOCATION, where(DEV_URL))
  const named = check(DEV_URL)
  assert.equal(named.ok, false)
  assert.match(named.reason, /the database the application itself uses/)

  // 2. Because `.env` points there - which catches a SECOND dev database, or
  //    a renamed one, that no literal in this repository knows about.
  const elsewhere = 'postgresql://postgres:x@localhost:55999/some_other_dev'
  const viaEnv = verdict(elsewhere, {
    envText: `DATABASE_URL=${elsewhere}\nDIRECT_URL=${elsewhere}\n`,
  })
  assert.equal(viaEnv.ok, false)
  assert.match(viaEnv.reason, /where \.env points the application/)

  // 3. And finally because it is not on the approved list at all. This is the
  //    one that cannot be forgotten: it refuses by default.
  const unknown = check(elsewhere)
  assert.equal(unknown.ok, false)
  assert.match(unknown.reason, /not an approved test database/)
})

test('THE REAL .env IN THIS CHECKOUT IS REFUSED', (t) => {
  // The proof against the actual incident, not a constructed string: whatever
  // `.env` names right now, a test run cannot be pointed at it.
  let envText = ''
  for (const file of ['.env', '.env.local']) {
    try {
      envText += readFileSync(file, 'utf8') + '\n'
    } catch {
      /* absent */
    }
  }

  const locations = appDatabaseLocations(envText)
  if (locations.length === 0) {
    // The skip IS the signal, as with the concurrency suite: in CI there is no
    // `.env`, so this particular proof did not run there.
    t.skip('no .env in this checkout — the local half of the proof did not run')
    return
  }

  for (const location of locations) {
    const result = check(`postgresql://postgres:x@${location}`, envText)
    assert.equal(result.ok, false, `${location} must not be an approved target`)
    // Never approved, whatever the reason - and the reason must name it, so a
    // refusal gets read rather than worked around.
    assert.ok(result.reason.includes(location) || /not an approved/.test(result.reason))
  }

  // And the live `.env` must not be naming the disposable container either -
  // that is the §12.91 failure from the other direction, and it would make
  // every test run refuse. Stated here so the reason would be obvious.
  for (const location of locations) {
    assert.ok(
      !APPROVED_TEST_DATABASES.includes(location),
      `.env points the application at ${location}, which is the test database`,
    )
  }
})

test('HOSTED INFRASTRUCTURE IS REFUSED EVEN IF THE ALLOWLIST IS WIDENED', () => {
  // Redundant while the allowlist holds, and that is the point: these survive
  // a hand that widens the list without reading why it is short.
  for (const url of [
    'postgresql://postgres:x@db.iujjlgfrwavfhqatpqdy.supabase.co:5432/postgres',
    'postgresql://postgres:x@aws-0-us-east-1.pooler.supabase.com:6543/postgres',
    'postgresql://u:x@ep-cool-name.us-east-2.aws.neon.tech/main',
    'postgresql://u:x@prod.abcdef.us-east-1.rds.amazonaws.com:5432/daali',
  ]) {
    const result = check(url)
    assert.equal(result.ok, false, `${url} must be refused`)
    assert.match(result.reason, /hosted infrastructure/)
  }
})

test('A MISSING SETTING IS NOT A FALLBACK TO ANYTHING REACHABLE', () => {
  // §12.101 B names this case exactly: "including when DATABASE_URL is
  // missing and .env is present".
  const envText = `DATABASE_URL=${DEV_URL}\nDIRECT_URL=${DEV_URL}\n`
  const resolved = resolveTestDatabaseUrl({}, { envText })
  assert.equal(resolved, NO_DATABASE)

  // Not merely "not the dev database": unreachable on purpose. Port 1 on the
  // loopback interface is nobody's database by accident.
  const parsed = new URL(NO_DATABASE)
  assert.equal(parsed.port, '1')
  assert.equal(parsed.hostname, '127.0.0.1')
  assert.notEqual(where(NO_DATABASE), where(DEV_URL))

  // An ambient DATABASE_URL is not consulted at all. This is the incident:
  // the value was there, and the bootstrap took it.
  assert.equal(
    resolveTestDatabaseUrl({ DATABASE_URL: DEV_URL }, { envText }),
    NO_DATABASE,
  )
})

test('AN OFFERED-BUT-WRONG DATABASE STOPS THE RUN RATHER THAN BEING TIDIED AWAY', () => {
  // The distinction the two outcomes turn on. "None offered" is an ordinary
  // unit run; "the wrong one offered" is the mistake, and it must throw -
  // downgrading it to the unreachable address would hide a typo that was one
  // character away from writing to her data.
  assert.throws(
    () => resolveTestDatabaseUrl({ TEST_DATABASE_URL: DEV_URL }, { envText: '' }),
    /REFUSED/,
  )
  assert.throws(
    () => requireApprovedTestDatabase(undefined, { envText: '' }),
    /no connection string was offered at all/,
  )
  // And the message says which database and what to do, because a refusal
  // nobody can act on gets commented out.
  try {
    requireApprovedTestDatabase(DEV_URL, { command: 'the thing', envText: '' })
    assert.fail('should have refused')
  } catch (e) {
    const message = (e as Error).message
    assert.match(message, /the thing/)
    assert.match(message, /localhost:55433\/daali_dev/)
    assert.match(message, /npm run test:db:up/)
  }
})

test('the approved container itself is still accepted — the guard is not a wall', () => {
  // A guard that refuses everything would be removed within a day.
  const result = check(TEST_URL)
  assert.equal(result.ok, true)
  assert.equal(result.location, 'localhost:55432/daali_test')
  assert.equal(resolveTestDatabaseUrl({ TEST_DATABASE_URL: TEST_URL }, { envText: '' }), TEST_URL)
})

test('a password is not identity: the same database is the same target', () => {
  // Two strings differing only in credentials address one database, so a
  // changed password cannot smuggle a refused target past the check.
  assert.equal(
    where('postgresql://postgres:one@localhost:55433/daali_dev'),
    where('postgresql://other:two@localhost:55433/daali_dev'),
  )
  assert.equal(check('postgresql://anyone:anything@localhost:55433/daali_dev').ok, false)
})

test('a string that is not a postgres URL is refused, not guessed at', () => {
  for (const bad of ['', '   ', 'not a url', 'mysql://root@localhost/daali_test', 'file:./x.db']) {
    assert.equal(check(bad).ok, false, `${bad} must be refused`)
  }
})

/**
 * THE COVERAGE GUARANTEE.
 *
 * The three tests above prove the GUARD refuses. This one proves every test
 * command actually consults it - derived from `package.json` rather than from
 * a list kept by hand, so a command added next month without a bootstrap
 * fails here instead of discovering `.env` at three in the morning.
 */

/** Bootstraps that call the guard. Asserted below, not assumed. */
const BOOTSTRAPS = [
  'scripts/test-alias-only.mjs',
  'scripts/test-env-first.mjs',
  'scripts/test-approved-db.mjs',
]

/**
 * Test commands that reach no database through a bootstrap, each with the
 * guarantee that covers it instead. A NAMED exception with a reason, never a
 * silent pass - the same shape `verify-containment.mts` uses for a table that
 * is deliberately client-readable.
 */
const GUARDED_ELSEWHERE: Record<string, string> = {
  'test:db:up':
    'acts on the container, not a connection string; `appSharesTestDatabase` in ' +
    'test-db.mjs refuses if .env points the application at it (§12.91 item 3)',
  'test:db:down': 'same guard as test:db:up',
}

test('EVERY TEST COMMAND IN package.json CONSULTS THE GUARD', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: Record<string, string>
  }

  const commands = Object.keys(pkg.scripts).filter(
    (name) => name === 'test' || name.startsWith('test:'),
  )
  // If this ever reads zero, the filter is broken and the guarantee is empty.
  assert.ok(commands.length >= 25, `expected the full test surface, saw ${commands.length}`)

  const uncovered: string[] = []
  for (const name of commands) {
    if (name in GUARDED_ELSEWHERE) continue
    const body = pkg.scripts[name]
    if (!BOOTSTRAPS.some((b) => body.includes(b.replace('scripts/', 'scripts/')))) {
      uncovered.push(name)
    }
  }
  assert.deepEqual(
    uncovered,
    [],
    `these test commands do not go through a verifying bootstrap: ${uncovered.join(', ')}`,
  )
})

test('EACH BOOTSTRAP ACTUALLY IMPORTS THE GUARD', () => {
  // Read the SOURCE rather than importing it: importing a bootstrap would run
  // it, and what is being proved is what the file says, not what it does here.
  for (const bootstrap of BOOTSTRAPS) {
    const source = readFileSync(bootstrap, 'utf8')
    assert.match(
      source,
      /from "\.\/approved-test-database\.mjs"/,
      `${bootstrap} must get its connection string from the guard`,
    )
    assert.match(
      source,
      /resolveTestDatabaseUrl|requireApprovedTestDatabase/,
      `${bootstrap} must call the guard, not merely import it`,
    )
    // And none of them may fall back to the ambient value the incident used.
    assert.doesNotMatch(
      source,
      /process\.env\.TEST_DATABASE_URL\s*\?\?/,
      `${bootstrap} must not fall back past the guard`,
    )
  }
})

test('the four suites that build their own client are the ones bootstrapped for it', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: Record<string, string>
  }
  const own = Object.entries(pkg.scripts)
    .filter(([, body]) => body.includes('scripts/test-approved-db.mjs'))
    .map(([name]) => name)
    .sort()

  assert.deepEqual(own, [
    'test:integration',
    'test:integration:contribution-checks',
    'test:integration:locks',
    'test:integration:settlement',
  ])

  // And each of those suites really does construct its own client - the reason
  // they need a bootstrap of their own rather than `test-env-first.mjs`.
  for (const file of [
    'src/lib/confirm-square.integration.test.ts',
    'src/lib/board-lock.integration.test.ts',
    'src/lib/settlement-tender.integration.test.ts',
    'src/lib/contribution-checks.integration.test.ts',
  ]) {
    assert.match(readFileSync(file, 'utf8'), /new PrismaClient\(\{\s*datasources/)
  }
})
