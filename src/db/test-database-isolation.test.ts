import { test } from 'node:test'
import assert from 'node:assert/strict'
// The guard lives in the script it protects, and is exported so this can be a
// test rather than a command somebody has to remember to run.
import {
  appSharesTestDatabase,
  databaseLocation,
  TEST_URL,
} from '../../scripts/test-db.mjs'
import { DEV_URL, NAME as DEV_CONTAINER, PORT as DEV_PORT } from '../../scripts/dev-db.mjs'

/**
 * The regression must not be able to erase Daaliyah's hand-made drafts -
 * §12.91 item 3.
 *
 * WHAT WENT WRONG. `npm run test:db:up` DELETES its container before
 * rebuilding it, and her local application was pointed at the same database.
 * So every regression run wiped the drafts she had made by hand, and the loss
 * looked like nothing at all - the app still worked, it was just empty.
 *
 * TWO CONTAINERS, AND A CHECK THAT THEY STAY TWO. The suite keeps
 * `daali-test-db` (55432, `daali_test`); the application has `daali-dev-db`
 * (55433, `daali_dev`), which no test command creates, resets or destroys.
 * `appSharesTestDatabase` is what refuses if `.env` ever points the
 * application back at the disposable one.
 */

test('THE TWO DATABASES ARE DIFFERENT IN EVERY RESPECT', () => {
  // Not merely a different database name on one server: a different
  // container, so `docker rm -f daali-test-db` cannot reach the other.
  assert.notEqual(databaseLocation(TEST_URL), databaseLocation(DEV_URL))
  assert.notEqual(new URL(TEST_URL).port, new URL(DEV_URL).port)
  assert.notEqual(new URL(TEST_URL).pathname, new URL(DEV_URL).pathname)
  assert.equal(DEV_CONTAINER, 'daali-dev-db')
  assert.equal(DEV_PORT, 55433)
})

test('NO TEST COMMAND ACTS ON THE APPLICATION’S DATABASE', async () => {
  // The structural half of the guarantee: `test-db.mjs` is the only thing
  // that deletes a container, and no line of its CODE names the other one.
  // Comments may mention it - they are how the next person learns why there
  // are two - so they are stripped before looking.
  const { readFile } = await import('node:fs/promises')
  const raw = await readFile('scripts/test-db.mjs', 'utf8')
  const code = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('//'))
    .join(' ')

  for (const theirs of [DEV_CONTAINER, String(DEV_PORT), 'daali_dev']) {
    assert.ok(!code.includes(theirs), `the test script's code must not name ${theirs}`)
  }
  // And every container it does act on is the one it declares.
  for (const call of code.match(/docker"?,?\s*\[[^\]]*\]/g) ?? []) {
    if (!/rm|run/.test(call)) continue
    assert.ok(call.includes('NAME'), `a docker call names a container literally: ${call}`)
  }
})

test('THE TEST DATABASE REFUSES TO RUN IF THE APP LIVES IN IT', () => {
  const sharing = `DATABASE_URL=${TEST_URL}\nDIRECT_URL=${TEST_URL}\n`
  assert.equal(appSharesTestDatabase(sharing), true)

  const separate = `DATABASE_URL=${DEV_URL}\nDIRECT_URL=${DEV_URL}\n`
  assert.equal(appSharesTestDatabase(separate), false)
})

test('it compares where the database IS, not how the string is written', () => {
  // A different password, a query string or a quoted value is the same
  // database; the check must not be fooled by any of them.
  for (const written of [
    `DATABASE_URL="postgresql://postgres:daali@localhost:55432/daali_test"`,
    `DATABASE_URL=postgresql://someone:else@localhost:55432/daali_test?schema=public`,
    `DATABASE_URL = postgresql://postgres:daali@localhost:55432/daali_test`,
  ]) {
    assert.equal(appSharesTestDatabase(written), true, written)
  }
  // And a database that merely starts the same is not the same.
  assert.equal(
    appSharesTestDatabase('DATABASE_URL=postgresql://postgres:daali@localhost:55432/daali_test2'),
    false,
  )
})

test('an absent or unreadable setting is not treated as sharing', () => {
  // Failing closed here would mean refusing to run the tests at all, which is
  // the wrong direction: the destructive act is what needs the guard, and the
  // app not being configured is not that act.
  assert.equal(appSharesTestDatabase(''), false)
  assert.equal(appSharesTestDatabase('NEXT_PUBLIC_URL=http://localhost:3010'), false)
  assert.equal(appSharesTestDatabase('DATABASE_URL=not-a-url'), false)
})

test('databaseLocation ignores credentials, which are not identity', () => {
  assert.equal(databaseLocation('postgresql://a:b@localhost:55432/daali_test'), 'localhost:55432/daali_test')
  assert.equal(databaseLocation('postgresql://c:d@localhost:55432/daali_test'), 'localhost:55432/daali_test')
  assert.equal(databaseLocation('nonsense'), null)
})

/**
 * THE SECOND HALF OF THE SAME GUARANTEE - and it was missing until 7 December.
 *
 * `appSharesTestDatabase` above stops the DESTRUCTIVE command: it refuses to
 * delete and rebuild the test container while `.env` points the app at it.
 * That is one direction. The other direction had nothing at all: a test run
 * that simply never set a connection string, and so reached whatever `.env`
 * held - which is her working database, `daali_dev`.
 *
 * It is not hypothetical. On 7 December four local runs of the eleven
 * integration suites went in without `DATABASE_URL` exported and wrote 904
 * rows - 313 drafts, 63 events, 75 sections, 4 vanity paths, 329 command rows
 * and 120 quota rows - into `daali_dev`, beside the two drafts she had made
 * by hand, in 102 seconds. They were removed
 * from a dump taken first, and her two drafts and the spending ledger were
 * untouched - but nothing had stopped it, and in CI nothing would have: CI is
 * safe only because every suite's step sets `DATABASE_URL` itself.
 *
 * So `test-alias-only.mjs` now decides the connection string rather than
 * inheriting one, and these tests hold it to that. They read the bootstrap's
 * source rather than importing it, because importing it would set the
 * variables in THIS process.
 */
test('THE TEST BOOTSTRAP NEVER INHERITS A CONNECTION STRING', async () => {
  const { readFile } = await import('node:fs/promises')
  const source = await readFile(new URL('../../scripts/test-alias-only.mjs', import.meta.url), 'utf8')

  // It assigns both, and assigns them from a decision rather than from the
  // ambient value.
  assert.match(source, /process\.env\.DATABASE_URL\s*=/)
  assert.match(source, /process\.env\.DIRECT_URL\s*=/)

  // §12.101 B MOVED THE DECISION, AND THIS FOLLOWS IT. The unreachable literal
  // used to sit in this file; it now lives in `approved-test-database.mjs`,
  // which every test command consults, so the assertion is made where the
  // value is defined. Checking the literal here again would have passed while
  // the bootstrap ignored it.
  assert.match(source, /resolveTestDatabaseUrl/)
  const guard = await readFile(
    new URL('../../scripts/approved-test-database.mjs', import.meta.url),
    'utf8',
  )
  assert.match(guard, /127\.0\.0\.1:1\//)

  // And nothing anywhere falls back past the guard to the ambient value - the
  // exact line that cost 904 rows.
  assert.doesNotMatch(source, /TEST_DATABASE_URL\s*\?\?/)
})

test('a bootstrapped test process can never be pointed at the app database', () => {
  // The two halves of the rule, stated as the comparison the bootstrap makes.
  // Whatever TEST_DATABASE_URL holds is where the tests go; nothing else is
  // reachable, and the app's own database is a different place entirely.
  assert.equal(databaseLocation(TEST_URL), 'localhost:55432/daali_test')
  assert.equal(databaseLocation(DEV_URL), `localhost:${DEV_PORT}/daali_dev`)
  assert.notEqual(databaseLocation(TEST_URL), databaseLocation(DEV_URL))
  assert.equal(DEV_CONTAINER, 'daali-dev-db')

  // The refusal target resolves to neither of them.
  const refused = databaseLocation('postgresql://nobody@127.0.0.1:1/daali-refused-by-test-bootstrap')
  assert.notEqual(refused, databaseLocation(TEST_URL))
  assert.notEqual(refused, databaseLocation(DEV_URL))
})
