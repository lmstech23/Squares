import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEVELOPMENT_DAILY_CEILING_MICROS,
  EXEMPT_USER_ID_ENV,
  LIMIT_ANON_PER_DAY,
  LIMIT_IP_PER_DAY,
  LIMIT_ORGANIZER_PER_DAY,
  decide,
  isScanExempt,
  scanExemptUserId,
  utcWindowDay,
} from './quota'
import {
  UPLOAD_MESSAGES, LIMIT_MESSAGES, LIMIT_BOLD_LEAD, REPLACE_FLYER,
  limitLineParts, preservedTimeLine,
} from './messages'
import { UNLABELLED_TIME_PREFIX } from './messages'

/** Reading allowances and the ceiling - M1a slice D1 (12.7, 12.75, 12.78). */

test('the approved limits are the approved numbers', () => {
  assert.equal(LIMIT_ANON_PER_DAY, 3)
  assert.equal(LIMIT_ORGANIZER_PER_DAY, 20)
  assert.equal(LIMIT_IP_PER_DAY, 30)
  assert.equal(DEVELOPMENT_DAILY_CEILING_MICROS, 5_000_000, '$5, as 12.72 approved')
})

const ok = {
  spentMicros: 0,
  estimateMicros: 20_000,
  subject: { kind: 'ANON_SESSION' as const, count: 1 },
  ip: { count: 1 },
  exempt: false,
}

test('a reading within every limit is allowed', () => {
  assert.deepEqual(decide(ok), { allowed: true })
})

test('a visitor who is not signed in gets three a day', () => {
  assert.equal(decide({ ...ok, subject: { kind: 'ANON_SESSION', count: 3 } }).allowed, true)
  const fourth = decide({ ...ok, subject: { kind: 'ANON_SESSION', count: 4 } })
  assert.equal(fourth.allowed, false)
  assert.deepEqual(fourth.allowed === false && fourth.refusal, {
    kind: 'DAILY_SCANS',
    subject: 'ANON_SESSION',
  })
})

test('an organizer gets twenty a day', () => {
  assert.equal(decide({ ...ok, subject: { kind: 'ORGANIZER', count: 20 } }).allowed, true)
  assert.equal(decide({ ...ok, subject: { kind: 'ORGANIZER', count: 21 } }).allowed, false)
})

test('a network gets thirty a day', () => {
  assert.equal(decide({ ...ok, ip: { count: 30 } }).allowed, true)
  const over = decide({ ...ok, subject: { kind: 'ORGANIZER', count: 1 }, ip: { count: 31 } })
  assert.equal(over.allowed, false)
  assert.equal(over.allowed === false && over.refusal.kind === 'DAILY_SCANS' && over.refusal.subject, 'IP')
})

// --- the ceiling is first, and cannot be exempted ---------------------------

test('the ceiling is checked BEFORE the counts', () => {
  // Both would refuse. The ceiling must be the answer, because it is Daali's
  // own failure and 12.7 says Daali's failures do not consume an allowance.
  const d = decide({
    ...ok,
    spentMicros: DEVELOPMENT_DAILY_CEILING_MICROS,
    subject: { kind: 'ANON_SESSION', count: 99 },
    ip: { count: 99 },
  })
  assert.equal(d.allowed, false)
  assert.equal(d.allowed === false && d.refusal.kind, 'SPEND_CEILING')
})

test('THE EXEMPTION CANNOT REACH THE CEILING', () => {
  // 12.75: "The $5 daily spending ceiling must still apply." The exception is
  // about counting readings, not about paying for them.
  const d = decide({
    ...ok,
    exempt: true,
    spentMicros: DEVELOPMENT_DAILY_CEILING_MICROS - 1,
    estimateMicros: 2,
  })
  assert.equal(d.allowed, false)
  assert.equal(d.allowed === false && d.refusal.kind, 'SPEND_CEILING')
})

test('the exemption removes the counts and only the counts', () => {
  const d = decide({
    ...ok,
    exempt: true,
    subject: { kind: 'ORGANIZER', count: 500 },
    ip: { count: 500 },
  })
  assert.deepEqual(d, { allowed: true })
})

test('the reserved estimate is what is tested, not the spend so far', () => {
  // Reserving before the call is what stops two simultaneous uploads both
  // slipping under the line.
  const justUnder = decide({ ...ok, spentMicros: 4_980_000, estimateMicros: 20_000 })
  assert.equal(justUnder.allowed, true)
  const justOver = decide({ ...ok, spentMicros: 4_980_000, estimateMicros: 20_001 })
  assert.equal(justOver.allowed, false)
})

// --- keeping the exception out of production --------------------------------

test('the exception is keyed on an account id, not an email', () => {
  assert.match(EXEMPT_USER_ID_ENV, /USER_ID$/)
  assert.ok(!/EMAIL/.test(EXEMPT_USER_ID_ENV))
})

test('an id is read in development', () => {
  const env = { NODE_ENV: 'development', [EXEMPT_USER_ID_ENV]: 'abc-123' }
  assert.equal(scanExemptUserId(env), 'abc-123')
  assert.equal(isScanExempt('abc-123', env), true)
  assert.equal(isScanExempt('someone-else', env), false)
})

test('IN PRODUCTION THE EXCEPTION DOES NOT EXIST, whatever the setting says', () => {
  // Layer 1 of the four safeguards, and the only one inside the code path.
  const env = { NODE_ENV: 'production', [EXEMPT_USER_ID_ENV]: 'abc-123' }
  assert.equal(scanExemptUserId(env), null)
  assert.equal(isScanExempt('abc-123', env), false)
})

test('an absent, empty or blank setting is not an exemption', () => {
  assert.equal(scanExemptUserId({ NODE_ENV: 'development' }), null)
  assert.equal(scanExemptUserId({ NODE_ENV: 'development', [EXEMPT_USER_ID_ENV]: '' }), null)
  assert.equal(scanExemptUserId({ NODE_ENV: 'development', [EXEMPT_USER_ID_ENV]: '   ' }), null)
})

test('a signed-out visitor is never exempt', () => {
  const env = { NODE_ENV: 'development', [EXEMPT_USER_ID_ENV]: 'abc-123' }
  assert.equal(isScanExempt(null, env), false)
})

test('the window is a UTC day', () => {
  assert.equal(utcWindowDay(new Date('2026-12-05T23:59:59Z')), '2026-12-05')
  assert.equal(utcWindowDay(new Date('2026-12-06T00:00:01Z')), '2026-12-06')
})

// --- the approved wording ---------------------------------------------------

test('the five upload messages are word for word as 12.78 approved them', () => {
  assert.equal(UPLOAD_MESSAGES.HINT, 'JPG, PNG or WebP · up to 10 MB')
  assert.equal(
    UPLOAD_MESSAGES.WRONG_TYPE,
    "That file isn't a JPG, PNG or WebP. Choose one of those, up to 10 MB.",
  )
  assert.equal(UPLOAD_MESSAGES.TOO_LARGE, 'That file is over 10 MB. Choose a smaller image.')
  assert.equal(UPLOAD_MESSAGES.UNREADABLE, "Daali couldn't open that file. Try another image.")
  assert.equal(UPLOAD_MESSAGES.ANIMATED, 'That image is animated. Choose a still image.')
})

test('the two limit lines are word for word as 12.73 ruled them', () => {
  assert.equal(
    LIMIT_MESSAGES.DAILY_SCANS,
    'Daily scan limit reached—your flyer is saved. Fill in the event details below to keep going.',
  )
  assert.equal(
    LIMIT_MESSAGES.SPEND_CEILING,
    "Daali can't read flyers at this time. Your flyer is saved—fill in the info below to keep going.",
  )
})

test('the replacement confirmation is the kept design’s wording', () => {
  // Reworded by §12.108 item 1.
  assert.equal(REPLACE_FLYER.TITLE, 'Use these details from your new flyer?')
  assert.equal(
    REPLACE_FLYER.cleared(['Venue', 'Address']),
    'Not on this flyer: Venue, Address. It will be cleared. What you typed stays.',
  )
})

test('the removed messages do not exist anywhere in the slice', () => {
  // 12.79 removed both outright. An absent message cannot be shown by
  // accident, and this asserts the absence rather than trusting it.
  const exported = Object.values({ ...UPLOAD_MESSAGES, ...LIMIT_MESSAGES }).join(' ')
  assert.ok(!/No year/i.test(exported))
  assert.ok(!/Which date/i.test(exported))
})

test('the show-time line is the approved sentence', () => {
  assert.equal(preservedTimeLine('Show', '9:00 PM'), 'Show starts at 9:00 PM.')
  assert.equal(preservedTimeLine('show', '9:00 PM'), 'Show starts at 9:00 PM.')
  assert.equal(preservedTimeLine('Music', '10:00 PM'), 'Music starts at 10:00 PM.')
})

test('the unlabelled form is the sentence 12.82 approved, and adds no label', () => {
  assert.equal(UNLABELLED_TIME_PREFIX, 'Also advertised:')
  assert.equal(preservedTimeLine(null, '6:30 PM'), 'Also advertised: 6:30 PM.')
  // The word "Show" is never invented for a time the flyer did not label
  // (12.81, and answer sheet rule 5).
  assert.ok(!/show/i.test(preservedTimeLine(null, '6:30 PM')))
  // Nothing in the slice is still waiting on approval.
  assert.ok(!/PENDING_APPROVAL/.test(UNLABELLED_TIME_PREFIX))
})

// --- how much of each limit line is bold (§12.85) ---------------------------

test('each bold lead is genuinely a prefix of its own message', () => {
  // The guard against the two drifting apart: a reworded message would leave
  // a lead that no longer matches it, and this says so.
  for (const kind of ['DAILY_SCANS', 'SPEND_CEILING'] as const) {
    assert.ok(
      LIMIT_MESSAGES[kind].startsWith(LIMIT_BOLD_LEAD[kind]),
      `${kind}: the bold lead is not a prefix of the message`,
    )
  }
})

test('THE BOLD BOUNDARY IS NOT THE SAME IN BOTH LINES', () => {
  // 12.85: the scan-limit board bolds up to the em dash; the cannot-read
  // board bolds only the first SENTENCE, and its em dash falls later, inside
  // the part that stays regular. Splitting both on the dash bolded two
  // sentences on the spending line, which is the fault 12.85 names.
  const scans = limitLineParts('DAILY_SCANS')
  assert.equal(scans.bold, 'Daily scan limit reached')
  assert.equal(scans.rest, '—your flyer is saved. Fill in the event details below to keep going.')

  const ceiling = limitLineParts('SPEND_CEILING')
  assert.equal(ceiling.bold, "Daali can't read flyers at this time.")
  assert.equal(ceiling.rest, ' Your flyer is saved—fill in the info below to keep going.')
})

test('the spending line bolds ONE sentence, not two', () => {
  const { bold } = limitLineParts('SPEND_CEILING')
  assert.equal(bold.match(/\./g)?.length, 1, 'exactly one full stop inside the bold half')
  assert.ok(!bold.includes('Your flyer is saved'), 'the second sentence is not bold')
})

test('the two halves rejoin into exactly the approved line', () => {
  for (const kind of ['DAILY_SCANS', 'SPEND_CEILING'] as const) {
    const { bold, rest } = limitLineParts(kind)
    assert.equal(bold + rest, LIMIT_MESSAGES[kind])
  }
})
