/**
 * G4 database tests for the scheduling migration (SCHEDULING-SCOPE.md §5.4 and
 * the AC1-AC5 appendix): D1-D9, X1-X4, X6, X7 and X9 (database parts), X13.
 *
 * PENDING, like the migration beside it: it runs only against a database the
 * pending migration has been applied to (the G4 rehearsal), so it sits outside
 * src/ and is named .pending, which keeps it out of the unit run, the CI
 * coverage check and the database job. It moves into src/db/ with the
 * migration when she approves that step.
 *
 * Every statement is raw SQL: today's generated Prisma client does not know
 * the new columns, and these are guarantees of the database itself. The
 * command-level halves (D6/D7 through updateEvent/cancelEvent, the "Add more
 * dates" and Restore parts of X1, X5, X6, X9, X10-X12) belong to G6 and R4.
 */
import { test, describe, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'

const url = process.env.TEST_DATABASE_URL
const id = (p: string) => `${p}_${randomUUID().replace(/-/g, '').slice(0, 20)}`
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

let db: PrismaClient
let other: PrismaClient
let watcher: PrismaClient

const exec = (c: PrismaClient | { $executeRawUnsafe: PrismaClient['$executeRawUnsafe'] }, sql: string, ...v: unknown[]) =>
  c.$executeRawUnsafe(sql, ...v)
const rows = <T = Record<string, unknown>>(sql: string, ...v: unknown[]) => db.$queryRawUnsafe<T[]>(sql, ...v)

/** The statement is refused, and the database's message names why. */
async function refused(p: Promise<unknown>, why: RegExp, label = String(why)) {
  await assert.rejects(p, (e: Error) => {
    assert.match(e.message, why, label)
    return true
  }, label)
}
// Prisma reports a unique violation by its key columns, not the index name.
const U1 = /Key \("seriesRuleId", "slotDate"\)/
const U2 = /Key \("seriesId", "slotDate", "slotStartTime"\)/
const U1orU2 = /Key \("seriesRuleId", "slotDate"\)|Key \("seriesId", "slotDate", "slotStartTime"\)/
const LIVE = /Key \("seriesRuleId", "slotDate", kind\)/

// ---- fixtures (raw SQL) ----------------------------------------------------
async function series(opts: { ending?: string | null; count?: number | null; until?: string | null; first?: string } = {}) {
  const s = id('ser')
  const ending = opts.ending === undefined ? 'AFTER_COUNT' : opts.ending
  const count = opts.count === undefined ? (ending === 'AFTER_COUNT' ? 8 : null) : opts.count
  await exec(db, `INSERT INTO daali_event_series (id, "ownerUserId", "firstDate", timezone, ending, "endingCount", "endingDate", "actorKind", "actorUserId")
                  VALUES ($1, 'owner_g4', $2::date, 'America/New_York', $3::daali_series_ending, $4, $5::date, 'HUMAN', 'owner_g4')`,
    s, opts.first ?? '2027-01-05', ending, count, opts.until ?? null)
  return s
}
async function rule(seriesId: string, o: { kind?: string; weekdays?: number[] | null; monthWeek?: string | null; anchor?: string; start?: string; end?: string | null; endsBefore?: string | null } = {}) {
  const r = id('rul')
  const kind = o.kind ?? 'WEEKLY'
  const weekdays = o.weekdays === undefined ? (kind === 'WEEKLY' || kind === 'EVERY_TWO_WEEKS' ? [2] : null) : o.weekdays
  await exec(db, `INSERT INTO daali_event_series_rules (id, "seriesId", kind, weekdays, "monthWeek", "anchorDate", "startTime", "endTime", "endsBefore")
                  VALUES ($1, $2, $3::daali_series_frequency, $4::smallint[], $5::daali_series_month_week, $6::date, $7, $8, $9::date)`,
    r, seriesId, kind, weekdays, o.monthWeek ?? null, o.anchor ?? '2027-01-05', o.start ?? '18:00', o.end === undefined ? '19:00' : o.end, o.endsBefore ?? null)
  return r
}
async function date(seriesId: string, ruleId: string, slotDate: string, slotStart = '18:00', c: PrismaClient = db) {
  const e = id('evt')
  await exec(c, `INSERT INTO daali_events (id, "organizerUserId", title, slug, "startsAt", "endsAt", timezone, "updatedAt", status, "publishedAt", "seriesId", "seriesRuleId", "slotDate", "slotStartTime")
                 VALUES ($1, 'owner_g4', 'G4 class', $1, ($2::date + $3::time) AT TIME ZONE 'America/New_York', ($2::date + $3::time + interval '1 hour') AT TIME ZONE 'America/New_York',
                         'America/New_York', now(), 'PUBLISHED', now(), $4, $5, $2::date, $3)`,
    e, slotDate, slotStart, seriesId, ruleId)
  return e
}
async function exception(seriesId: string, ruleId: string, slotDate: string, kind: 'SKIP' | 'CLOCK_CHOICE' = 'SKIP', extra: { startTime?: string; endPick?: string } = {}, c: PrismaClient = db) {
  const x = id('exc')
  await exec(c, `INSERT INTO daali_event_series_slot_exceptions (id, "seriesId", "seriesRuleId", "slotDate", kind, "startTime", "endPick", origin, "actorKind", "actorUserId")
                 VALUES ($1, $2, $3, $4::date, $5::daali_series_exception_kind, $6, $7::daali_series_clock_pick, 'AFTER_PUBLISH', 'HUMAN', 'owner_g4')`,
    x, seriesId, ruleId, slotDate, kind, extra.startTime ?? null, extra.endPick ?? null)
  return x
}
const withdraw = (x: string, c: PrismaClient = db) =>
  exec(c, `UPDATE daali_event_series_slot_exceptions SET "withdrawnAt" = now(), "withdrawnByKind" = 'HUMAN', "withdrawnByUserId" = 'owner_g4' WHERE id = $1`, x)

/** Waits until some other session is waiting on a lock (pg_stat_activity). */
async function untilSomeoneWaitsOnALock(ms = 5000) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    const r = await watcher.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock' AND pid <> pg_backend_pid()`)
    if (Number(r[0].n) > 0) return true
    await sleep(25)
  }
  return false
}

/**
 * Runs `first` inside an open transaction on one connection, starts `second`
 * on another connection while the first still holds its locks, proves the
 * second is waiting, then commits the first. Returns both outcomes.
 */
async function race(first: (tx: PrismaClient) => Promise<unknown>, second: (c: PrismaClient) => Promise<unknown>) {
  let release!: () => void
  const held = new Promise<void>((r) => { release = r })
  let firstStarted!: () => void
  const started = new Promise<void>((r) => { firstStarted = r })
  const a = db.$transaction(async (tx) => {
    await first(tx as unknown as PrismaClient)
    firstStarted()
    await held
  }, { timeout: 20000 }).then(() => 'ok', (e: Error) => e)
  // If the first fails before it holds its locks, say so instead of waiting forever.
  const early = await Promise.race([started.then(() => null), a.then((r) => (r instanceof Error ? r : null))])
  if (early) throw new Error('race: the first transaction failed before holding its locks: ' + early.message)
  const b = second(other).then(() => 'ok', (e: Error) => e)
  const waited = await untilSomeoneWaitsOnALock()
  release()
  return { first: await a, second: await b, waited }
}

describe('scheduling migration, G4 (database guarantees)', { skip: !url && 'TEST_DATABASE_URL not set' }, () => {
  before(async () => {
    db = new PrismaClient({ datasourceUrl: url })
    other = new PrismaClient({ datasourceUrl: url })
    watcher = new PrismaClient({ datasourceUrl: url })
    // The pending migration must be applied: fail loudly otherwise.
    const t = await rows<{ n: bigint }>(`SELECT count(*) AS n FROM information_schema.tables WHERE table_name = 'daali_event_series_slot_exceptions'`)
    assert.equal(Number(t[0].n), 1, 'the scheduling migration is applied')
  })
  after(async () => {
    await Promise.all([db?.$disconnect(), other?.$disconnect(), watcher?.$disconnect()])
  })

  // ---------------------------------------------------------------- D1 ----
  test('D1: every new or re-created CHECK refuses its bad row; "after N" 400 accepted, 401 refused', async () => {
    const s = await series()
    // A2 kind and fields
    await refused(rule(s, { kind: 'WEEKLY', weekdays: null }), /kind_fields/, 'D1 line 134')
    await refused(rule(s, { kind: 'DAILY', weekdays: [1] }), /kind_fields/, 'D1 line 135')
    await refused(rule(s, { kind: 'WEEKLY', weekdays: [7] }), /kind_fields/, 'D1 line 136')
    await refused(rule(s, { kind: 'WEEKLY', weekdays: [2, 2] }), /kind_fields/, 'D1 line 137')
    await refused(rule(s, { kind: 'WEEKLY', weekdays: [] }), /kind_fields/, 'D1 line 138')
    await refused(rule(s, { kind: 'WEEKLY', monthWeek: 'SECOND' }), /kind_fields/, 'D1 line 139')
    await refused(rule(s, { kind: 'MONTHLY_BY_WEEKDAY', weekdays: null }), /kind_fields/, 'D1 line 140')
    await rule(s, { kind: 'MONTHLY_BY_WEEKDAY', weekdays: null, monthWeek: 'SECOND', anchor: '2027-01-09' })
    await rule(s, { kind: 'EVERY_TWO_WEEKS', weekdays: [2, 6] })
    await rule(s, { kind: 'ONE_DATE', weekdays: null, anchor: '2027-02-19' })
    // A3 time formats, end not start
    await refused(rule(s, { start: '25:00' }), /start_time_format/, 'D1 line 145')
    await refused(rule(s, { end: '7pm' }), /end_time_format/, 'D1 line 146')
    await refused(rule(s, { start: '18:00', end: '18:00' }), /end_not_start/, 'D1 line 147')
    // A5 ends after anchor
    await refused(rule(s, { anchor: '2027-01-05', endsBefore: '2027-01-05' }), /ends_after_anchor/, 'D1 line 149')
    // S12 ending, relaxed
    await series({ ending: 'AFTER_COUNT', count: 400 })
    await refused(series({ ending: 'AFTER_COUNT', count: 401 }), /ending_valid/, 'D1 line 152')
    await refused(series({ ending: 'AFTER_COUNT', count: 1 }), /ending_valid/, 'D1 line 153')
    await series({ ending: null, count: null })
    await refused(series({ ending: null, count: 8 }), /ending_valid/, 'D1 line 155')
    // E3 all four slot fields or none
    const r = await rule(s)
    await refused(exec(db, `INSERT INTO daali_events (id, "organizerUserId", title, "startsAt", timezone, "updatedAt", "seriesId", "seriesRuleId", "slotDate")
                            VALUES ($1, 'owner_g4', 't', now(), 'UTC', now(), $2, $3, '2027-01-05')`, id('evt'), s, r), /series_pair/)
    // A17 exception kind and fields, time format, origin
    const ins = (kind: string, cols: string, vals: string) => exec(db,
      `INSERT INTO daali_event_series_slot_exceptions (id, "seriesId", "seriesRuleId", "slotDate", kind, origin, "actorKind", "actorUserId"${cols})
       VALUES ($1, $2, $3, '2027-03-02', '${kind}', 'AFTER_PUBLISH', 'HUMAN', 'owner_g4'${vals})`, id('exc'), s, r)
    await refused(ins('SKIP', ', "startTime"', ", '03:30'"), /kind_fields/, 'D1 line 164')
    await refused(ins('CLOCK_CHOICE', '', ''), /kind_fields/, 'D1 line 165')
    await refused(ins('CLOCK_CHOICE', ', "startTime", "startPick"', ", '03:30', 'EARLIER'"), /kind_fields/, 'D1 line 166')
    await refused(ins('CLOCK_CHOICE', ', "endTime"', ", '3:30'"), /time_format/, 'D1 line 167')
    await refused(exec(db, `INSERT INTO daali_event_series_slot_exceptions (id, "seriesId", "seriesRuleId", "slotDate", kind, origin, "actorKind", "actorUserId")
                            VALUES ($1, $2, $3, '2027-03-02', 'SKIP', 'LATER', 'HUMAN', 'owner_g4')`, id('exc'), s, r), /origin_valid/)
    // A18 actor present; withdrawn together; not before the row
    await refused(exec(db, `INSERT INTO daali_event_series_slot_exceptions (id, "seriesId", "seriesRuleId", "slotDate", kind, origin, "actorKind", "actorUserId")
                            VALUES ($1, $2, $3, '2027-03-02', 'SKIP', 'AFTER_PUBLISH', 'HUMAN', NULL)`, id('exc'), s, r), /actor_present/)
    const x = await exception(s, r, '2027-03-09')
    await refused(exec(db, `UPDATE daali_event_series_slot_exceptions SET "withdrawnAt" = now() WHERE id = $1`, x), /withdrawn_together/, 'D1 line 174')
    await refused(exec(db, `UPDATE daali_event_series_slot_exceptions SET "withdrawnAt" = "createdAt" - interval '1 day', "withdrawnByKind" = 'HUMAN', "withdrawnByUserId" = 'o' WHERE id = $1`, x), /withdrawn_together/, 'D1 line 175')
  })

  // ---------------------------------------------------------------- D2-D4 --
  test('D2: a date\'s rule must belong to its series, and its slot start time must be its rule\'s', async () => {
    const s1 = await series(); const s2 = await series()
    const r2 = await rule(s2)
    await refused(date(s1, r2, '2027-01-05'), /series_rule_slot_fkey/)
    const r1 = await rule(s1, { start: '18:00' })
    await refused(date(s1, r1, '2027-01-05', '18:30'), /series_rule_slot_fkey/)
    await date(s1, r1, '2027-01-05', '18:00')
  })

  test('D3: U2 - the same series, day and start time from a second rule is refused (the §12.202 example)', async () => {
    const s = await series()
    const weekly = await rule(s, { kind: 'WEEKLY', weekdays: [2], start: '18:00' })
    const oneDate = await rule(s, { kind: 'ONE_DATE', weekdays: null, anchor: '2027-01-05', start: '18:00' })
    await date(s, weekly, '2027-01-05', '18:00')
    await refused(date(s, oneDate, '2027-01-05', '18:00'), U2)
  })

  test('D4: U1 - the same rule and day twice is refused', async () => {
    const s = await series(); const r = await rule(s)
    await date(s, r, '2027-01-12')
    await refused(date(s, r, '2027-01-12'), U1orU2)
  })

  // ---------------------------------------------------------------- D5 ----
  test('D5: slot guard - each slot field refused on change, clearing refused, setting all four once from empty allowed', async () => {
    const s = await series(); const r = await rule(s); const r2 = await rule(s, { start: '18:00' })
    const s2 = await series(); const r3 = await rule(s2)
    // setting all four once, from empty (how publishSeries makes the host's own event the first date)
    const e = id('evt')
    await exec(db, `INSERT INTO daali_events (id, "organizerUserId", title, "startsAt", timezone, "updatedAt") VALUES ($1, 'owner_g4', 'draft', now(), 'America/New_York', now())`, e)
    await exec(db, `UPDATE daali_events SET "seriesId" = $2, "seriesRuleId" = $3, "slotDate" = '2027-01-19', "slotStartTime" = '18:00' WHERE id = $1`, e, s, r)
    await refused(exec(db, `UPDATE daali_events SET "seriesId" = $2 WHERE id = $1`, e, s2), /slot never changes/)
    await refused(exec(db, `UPDATE daali_events SET "seriesRuleId" = $2 WHERE id = $1`, e, r2), /slot never changes/)
    await refused(exec(db, `UPDATE daali_events SET "slotDate" = '2027-01-26'::date WHERE id = $1`, e), /slot never changes/)
    await refused(exec(db, `UPDATE daali_events SET "slotStartTime" = '19:00' WHERE id = $1`, e), /slot never changes/)
    await refused(exec(db, `UPDATE daali_events SET "seriesId" = NULL, "seriesRuleId" = NULL, "slotDate" = NULL, "slotStartTime" = NULL WHERE id = $1`, e), /slot never changes/)
    // rewriting the same values is not a change
    await exec(db, `UPDATE daali_events SET "slotDate" = '2027-01-19' WHERE id = $1`, e)
    void r3
  })

  // ---------------------------------------------------------------- D6-D9 --
  test('D6 (database part): rescheduling a date with a confirmed RSVP to another day and time keeps its id, link, registration and slot', async () => {
    const s = await series(); const r = await rule(s)
    const e = await date(s, r, '2027-01-26')
    const person = id('per'); const reg = id('reg')
    await exec(db, `INSERT INTO daali_event_people (id, "eventId", "identityKey", name, email, "updatedAt") VALUES ($1, $2, $1, 'Guest', 'guest@example.test', now())`, person, e)
    await exec(db, `INSERT INTO daali_registrations (id, "eventId", "eventPersonId", status, "actorKind") VALUES ($1, $2, $3, 'CONFIRMED', 'HUMAN')`, reg, e, person)
    const before = await rows(`SELECT id, slug, "seriesId", "seriesRuleId", "slotDate", "slotStartTime" FROM daali_events WHERE id = $1`, e)
    // what updateEvent writes: startsAt / endsAt (moved from Tue Jan 26 6 PM to Wed Jan 27 7 PM)
    await exec(db, `UPDATE daali_events SET "startsAt" = '2027-01-28 00:00', "endsAt" = '2027-01-28 01:00', "updatedAt" = now() WHERE id = $1`, e)
    const after_ = await rows(`SELECT id, slug, "seriesId", "seriesRuleId", "slotDate", "slotStartTime" FROM daali_events WHERE id = $1`, e)
    assert.deepEqual(after_, before)
    const r2 = await rows<{ status: string }>(`SELECT status::text FROM daali_registrations WHERE id = $1 AND "eventId" = $2`, reg, e)
    assert.equal(r2[0].status, 'CONFIRMED')
  })

  test('D7 (database part): cancelling keeps the slot; the same slot can never be inserted again', async () => {
    const s = await series(); const r = await rule(s)
    const e = await date(s, r, '2027-02-02')
    await exec(db, `UPDATE daali_events SET status = 'CANCELLED', "cancelledAt" = now(), "updatedAt" = now() WHERE id = $1`, e)
    const row = await rows<{ slotDate: Date }>(`SELECT "slotDate" FROM daali_events WHERE id = $1`, e)
    assert.equal(row[0].slotDate.toISOString().slice(0, 10), '2027-02-02')
    await refused(date(s, r, '2027-02-02'), U1orU2)
  })

  test('D8: rule replacement - ending a rule and adding a new one succeed and change no date; anything else on a rule is refused', async () => {
    const s = await series(); const r = await rule(s, { start: '18:00' })
    const e1 = await date(s, r, '2027-01-05'); const e2 = await date(s, r, '2027-02-09')
    const before = await rows(`SELECT id, "seriesRuleId", "slotDate", "slotStartTime", "startsAt" FROM daali_events WHERE id IN ($1, $2) ORDER BY id`, e1, e2)
    await exec(db, `UPDATE daali_event_series_rules SET "endsBefore" = '2027-03-02' WHERE id = $1`, r)
    await exec(db, `UPDATE daali_event_series_rules SET "endsBefore" = '2027-02-23' WHERE id = $1`, r) // moved earlier
    const r2 = await rule(s, { start: '19:00', end: '20:00', anchor: '2027-02-23' })
    assert.ok(r2)
    const after_ = await rows(`SELECT id, "seriesRuleId", "slotDate", "slotStartTime", "startsAt" FROM daali_events WHERE id IN ($1, $2) ORDER BY id`, e1, e2)
    assert.deepEqual(after_, before)
    await refused(exec(db, `UPDATE daali_event_series_rules SET "endsBefore" = NULL WHERE id = $1`, r), /never cleared or moved later/)
    await refused(exec(db, `UPDATE daali_event_series_rules SET "endsBefore" = '2027-03-30' WHERE id = $1`, r), /never cleared or moved later/)
    await refused(exec(db, `UPDATE daali_event_series_rules SET "startTime" = '20:00' WHERE id = $1`, r), /never edited/)
    await refused(exec(db, `UPDATE daali_event_series_rules SET weekdays = '{2,4}' WHERE id = $1`, r), /never edited/)
    await refused(exec(db, `UPDATE daali_event_series_rules SET "sortOrder" = 3 WHERE id = $1`, r), /never edited/)
  })

  test('D9: a rule that dates or exceptions refer to cannot be deleted; nor a series with rules or dates', async () => {
    const s = await series(); const r = await rule(s); await date(s, r, '2027-01-05')
    await refused(exec(db, `DELETE FROM daali_event_series_rules WHERE id = $1`, r), /series_rule_slot_fkey|foreign key/i)
    await refused(exec(db, `DELETE FROM daali_event_series WHERE id = $1`, s), /foreign key/i)
    const s2 = await series(); const r2 = await rule(s2); await exception(s2, r2, '2027-01-12')
    await refused(exec(db, `DELETE FROM daali_event_series_rules WHERE id = $1`, r2), /slot_exceptions_rule_fkey|foreign key/i)
  })

  // ---------------------------------------------------------------- X ----
  test('X1 (database part): a skipped slot is never created again', async () => {
    const s = await series(); const r = await rule(s)
    await exception(s, r, '2027-01-19', 'SKIP')
    await refused(date(s, r, '2027-01-19'), /skipped by the organizer/)
  })

  test('X2 (database part): a clock-change answer stays with its slot; it cannot be withdrawn once its date exists', async () => {
    const s = await series(); const a = await rule(s, { kind: 'WEEKLY', weekdays: [6], anchor: '2027-03-06', start: '23:00', end: '02:30' })
    const b = await rule(s, { kind: 'WEEKLY', weekdays: [6], anchor: '2027-03-06', start: '21:00', end: '22:00' })
    const ans = await exception(s, a, '2027-03-13', 'CLOCK_CHOICE', { startTime: '23:00', endPick: undefined })
    const e = await date(s, a, '2027-03-13', '23:00')
    await exec(db, `UPDATE daali_events SET "startsAt" = "startsAt" + interval '7 days', "endsAt" = "endsAt" + interval '7 days' WHERE id = $1`, e) // moved to Mar 20
    const kept = await rows<{ seriesRuleId: string; slotDate: Date }>(`SELECT "seriesRuleId", "slotDate" FROM daali_event_series_slot_exceptions WHERE id = $1`, ans)
    assert.equal(kept[0].seriesRuleId, a)
    assert.equal(kept[0].slotDate.toISOString().slice(0, 10), '2027-03-13')
    const bAns = await rows(`SELECT 1 FROM daali_event_series_slot_exceptions WHERE "seriesRuleId" = $1 AND "slotDate" = '2027-03-13'`, b)
    assert.equal(bAns.length, 0, "rule B's Mar 13 slot has no answer of its own")
    await refused(withdraw(ans), /its answer is kept/)
  })

  test('X3 (database part): skip and cancel are different things; the first date can never be skipped once it exists', async () => {
    const s = await series(); const r = await rule(s)
    const first = await date(s, r, '2027-01-05')
    await refused(exception(s, r, '2027-01-05', 'SKIP'), /cancel it instead/)
    const x = await exception(s, r, '2027-01-12', 'SKIP') // a not-yet-created slot: one exception, no date
    assert.ok(x)
    assert.equal((await rows(`SELECT 1 FROM daali_events WHERE "seriesRuleId" = $1 AND "slotDate" = '2027-01-12'`, r)).length, 0)
    const n0 = await rows<{ n: bigint }>(`SELECT count(*) n FROM daali_event_series_slot_exceptions WHERE "seriesId" = $1`, s)
    await exec(db, `UPDATE daali_events SET status = 'CANCELLED', "cancelledAt" = now() WHERE id = $1`, first)
    const n1 = await rows<{ n: bigint }>(`SELECT count(*) n FROM daali_event_series_slot_exceptions WHERE "seriesId" = $1`, s)
    assert.equal(Number(n1[0].n), Number(n0[0].n), 'cancelling writes no exception')
  })

  test('X4 (database part): a cancelled date is never regenerated', async () => {
    const s = await series(); const r = await rule(s)
    const e = await date(s, r, '2027-01-12')
    await exec(db, `UPDATE daali_events SET status = 'CANCELLED', "cancelledAt" = now() WHERE id = $1`, e)
    await refused(date(s, r, '2027-01-12'), U1orU2)
  })

  test('X6 (database part): an exclusion and an add at the same time never leave a slot both skipped and created, in both orders, with no command lock', async () => {
    // Order 1: the skip holds the rule row; the add waits, then is refused.
    {
      const s = await series(); const r = await rule(s)
      const out = await race((tx) => exception(s, r, '2027-01-19', 'SKIP', {}, tx), (c) => date(s, r, '2027-01-19', '18:00', c))
      assert.equal(out.first, 'ok'); assert.ok(out.waited, 'the add waited on the lock')
      assert.ok(out.second instanceof Error && /skipped by the organizer/.test(out.second.message), String(out.second))
    }
    // Order 2: the add holds the rule row; the skip waits, then is refused.
    {
      const s = await series(); const r = await rule(s)
      const out = await race((tx) => date(s, r, '2027-01-26', '18:00', tx), (c) => exception(s, r, '2027-01-26', 'SKIP', {}, c))
      assert.equal(out.first, 'ok'); assert.ok(out.waited, 'the skip waited on the lock')
      assert.ok(out.second instanceof Error && /cancel it instead/.test(out.second.message), String(out.second))
    }
  })

  test('X7: exception guard - never deleted; one withdrawal only; no other update; dates outside the rule refused; one live row per slot and kind', async () => {
    const s = await series(); const r = await rule(s, { anchor: '2027-01-05', endsBefore: '2027-06-01' })
    const one = await rule(s, { kind: 'ONE_DATE', weekdays: null, anchor: '2027-02-19' })
    const x = await exception(s, r, '2027-01-19')
    await refused(exec(db, `DELETE FROM daali_event_series_slot_exceptions WHERE id = $1`, x), /never deleted/)
    await refused(exec(db, `UPDATE daali_event_series_slot_exceptions SET "slotDate" = '2027-01-26' WHERE id = $1`, x), /withdrawing it, once/)
    await refused(exec(db, `UPDATE daali_event_series_slot_exceptions SET origin = 'AT_PUBLISH' WHERE id = $1`, x), /withdrawing it, once/)
    await withdraw(x)
    await refused(withdraw(x), /already withdrawn/)
    await refused(exception(s, r, '2026-12-29'), /before the rule's first day/)
    await refused(exception(s, r, '2027-06-01'), /has ended before this date/)
    await refused(exception(s, one, '2027-02-20'), /one-date rule has only its own day/)
    await exception(s, one, '2027-02-19')
    await exception(s, r, '2027-02-02')
    await refused(exception(s, r, '2027-02-02'), LIVE)
    await refused(exec(db, `INSERT INTO daali_event_series_slot_exceptions (id, "seriesId", "seriesRuleId", "slotDate", kind, origin, "actorKind", "actorUserId", "withdrawnAt", "withdrawnByKind", "withdrawnByUserId")
                            VALUES ($1, $2, $3, '2027-02-09', 'SKIP', 'AFTER_PUBLISH', 'HUMAN', 'o', now(), 'HUMAN', 'o')`, id('exc'), s, r), /a new exception is live/)
  })

  test('X9 (database part, AC1): withdrawn exceptions never block a valid operation; history keeps both rows, one effective', async () => {
    const s = await series(); const r = await rule(s, { kind: 'WEEKLY', weekdays: [6], anchor: '2027-03-06', start: '23:00', end: '02:30' })
    // replacing a clock-change answer: withdraw, then insert, despite A21
    const old = await exception(s, r, '2027-03-13', 'CLOCK_CHOICE', { startTime: '23:00' })
    await db.$transaction([
      db.$executeRawUnsafe(`UPDATE daali_event_series_slot_exceptions SET "withdrawnAt" = now(), "withdrawnByKind" = 'HUMAN', "withdrawnByUserId" = 'owner_g4' WHERE id = $1`, old),
      db.$executeRawUnsafe(`INSERT INTO daali_event_series_slot_exceptions (id, "seriesId", "seriesRuleId", "slotDate", kind, "startTime", origin, "actorKind", "actorUserId")
                            VALUES ($1, $2, $3, '2027-03-13', 'CLOCK_CHOICE', '22:30', 'AFTER_PUBLISH', 'HUMAN', 'owner_g4')`, id('exc'), s, r),
    ])
    const hist = await rows<{ startTime: string; live: boolean }>(
      `SELECT "startTime", "withdrawnAt" IS NULL AS live FROM daali_event_series_slot_exceptions WHERE "seriesRuleId" = $1 AND "slotDate" = '2027-03-13' ORDER BY "createdAt", id`, r)
    assert.equal(hist.length, 2)
    assert.deepEqual(hist.filter((h) => h.live).map((h) => h.startTime), ['22:30'])
    // the date is then created (the time it is created at is the command's, G6)
    await date(s, r, '2027-03-13', '23:00')
    // a slot whose skip was withdrawn accepts its date
    const sk = await exception(s, r, '2027-03-20', 'SKIP')
    await refused(date(s, r, '2027-03-20', '23:00'), /skipped by the organizer/)
    await withdraw(sk)
    await date(s, r, '2027-03-20', '23:00')
  })

  // ---------------------------------------------------------------- X13 --
  test('X13 (a): two withdrawals of one exception at once - exactly one succeeds', async () => {
    const s = await series(); const r = await rule(s); const x = await exception(s, r, '2027-01-19')
    const out = await race((tx) => withdraw(x, tx), (c) => withdraw(x, c))
    assert.equal(out.first, 'ok'); assert.ok(out.waited)
    assert.ok(out.second instanceof Error && /already withdrawn/.test(out.second.message), String(out.second))
  })

  test('X13 (b): two live skips of one slot at once - exactly one succeeds (A21)', async () => {
    const s = await series(); const r = await rule(s)
    const out = await race((tx) => exception(s, r, '2027-01-26', 'SKIP', {}, tx), (c) => exception(s, r, '2027-01-26', 'SKIP', {}, c))
    assert.equal(out.first, 'ok'); assert.ok(out.waited)
    assert.ok(out.second instanceof Error && LIVE.test(out.second.message), String(out.second))
    const live = await rows(`SELECT 1 FROM daali_event_series_slot_exceptions WHERE "seriesRuleId" = $1 AND "slotDate" = '2027-01-26' AND "withdrawnAt" IS NULL`, r)
    assert.equal(live.length, 1)
  })

  test('X13 (c): two concurrent ends of one rule - the one that would move it later is refused whatever the order', async () => {
    const end = async (r: string) => (await rows<{ e: Date }>(`SELECT "endsBefore" AS e FROM daali_event_series_rules WHERE id = $1`, r))[0].e.toISOString().slice(0, 10)
    const setEnd = (r: string, d: string) => (c: PrismaClient) => exec(c, `UPDATE daali_event_series_rules SET "endsBefore" = '${d}'::date WHERE id = $1`, r)
    // Order 1: the earlier move holds the row; the later one waits, then is refused.
    {
      const s = await series(); const r = await rule(s, { endsBefore: '2027-06-01' })
      const out = await race(setEnd(r, '2027-05-01'), setEnd(r, '2027-07-01'))
      assert.equal(out.first, 'ok'); assert.ok(out.waited)
      assert.ok(out.second instanceof Error && /never cleared or moved later/.test(out.second.message), String(out.second))
      assert.equal(await end(r), '2027-05-01')
    }
    // Order 2: the later move goes first and is refused at once (it never holds the row); the earlier one then succeeds.
    {
      const s = await series(); const r = await rule(s, { endsBefore: '2027-06-01' })
      await refused(setEnd(r, '2027-07-01')(db), /never cleared or moved later/)
      await setEnd(r, '2027-05-01')(other)
      assert.equal(await end(r), '2027-05-01')
    }
    // The real race: both are earlier than the original 06-01; the second is later than the first's NEW value.
    // It waits for the first, then is judged against the committed 05-01 and refused.
    {
      const s = await series(); const r = await rule(s, { endsBefore: '2027-06-01' })
      const out = await race(setEnd(r, '2027-05-01'), setEnd(r, '2027-05-15'))
      assert.equal(out.first, 'ok'); assert.ok(out.waited)
      assert.ok(out.second instanceof Error && /never cleared or moved later/.test(out.second.message), String(out.second))
      assert.equal(await end(r), '2027-05-01')
    }
  })

  test('X13 (d): narrowness - an ordinary edit to a date does not wait on its rule\'s lock', async () => {
    const s = await series(); const r = await rule(s); const e = await date(s, r, '2027-01-05')
    let release!: () => void
    const held = new Promise<void>((res) => { release = res })
    let locked!: () => void
    const isLocked = new Promise<void>((res) => { locked = res })
    const holder = db.$transaction(async (tx) => {
      await tx.$queryRawUnsafe(`SELECT 1 FROM daali_event_series_rules WHERE id = $1 FOR UPDATE`, r)
      locked(); await held
    }, { timeout: 20000 })
    const early = await Promise.race([isLocked.then(() => null), holder.then(() => null, (e: Error) => e)])
    if (early) throw new Error('the lock holder failed: ' + early.message)
    const t0 = Date.now()
    await other.$transaction([
      other.$executeRawUnsafe(`SET LOCAL lock_timeout = '1500ms'`),
      other.$executeRawUnsafe(`UPDATE daali_events SET title = 'Renamed', capacity = 40, "updatedAt" = now() WHERE id = $1`, e),
    ])
    const took = Date.now() - t0
    release(); await holder
    assert.ok(took < 1500, `the edit completed in ${took} ms without waiting`)
  })

  test('the app role (service_role) can write through the CHECK helper and the triggers; clients cannot reach the tables', async () => {
    const s = await series()
    await db.$transaction([
      db.$executeRawUnsafe(`SET LOCAL ROLE service_role`),
      db.$executeRawUnsafe(`INSERT INTO daali_event_series_rules (id, "seriesId", kind, weekdays, "anchorDate", "startTime") VALUES ($1, $2, 'WEEKLY', '{2,4}', '2027-01-05', '18:00')`, id('rul'), s),
    ])
    await refused(db.$transaction([
      db.$executeRawUnsafe(`SET LOCAL ROLE anon`),
      db.$executeRawUnsafe(`SELECT 1 FROM daali_event_series_rules LIMIT 1`),
    ]), /permission denied/)
  })
})
