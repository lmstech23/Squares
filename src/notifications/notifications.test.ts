import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { renderEventEmail, type EventEmailData } from './templates/eventEmail.ts'
import { dedupeKeyFor } from './enqueue.ts'
import { retryDelayMinutes, MAX_ATTEMPTS } from './deliver.ts'

// T1 (§12.155, §12.157, §12.165): ONE template for six emails, on the approved
// v2 frame. Wording is draft; these tests pin the frame's rules, not the words.

const base: EventEmailData = {
  kind: 'RSVP_CONFIRMED',
  personName: 'Jordan Williams',
  eventTitle: 'Ugly Sweater Party',
  hostName: 'The Smith Family',
  flyerUrl: 'https://daali.app/f/abc123',
  dayLine: 'Saturday, December 19, 2026',
  timeLine: '7:00 PM – 11:00 PM ET',
  venueName: 'The Loft at Castleberry Hill',
  venueAddress: '310 Peters St SW, Atlanta, GA',
  directionsUrl: 'https://www.google.com/maps/search/?api=1&query=The%20Loft',
  partySize: 2,
  eventUrl: 'https://daali.app/e/ugly-sweater',
  calendarUrl: 'https://daali.app/e/ugly-sweater/calendar.ics',
  manage: { url: 'https://daali.app/e/ugly-sweater/rsvp/tok', cutoff: 'Saturday, December 19, 2026 at 7:00 PM ET' },
}
const KINDS = ['RSVP_CONFIRMED', 'RSVP_UPDATED', 'RSVP_CANCELLED', 'RSVP_REMOVED', 'EVENT_CANCELLED', 'EVENT_CHANGED'] as const
const changed = [{ label: 'Date and time', was: 'Saturday · 7:00 PM', now: 'Saturday · 8:00 PM' }]
const render = (over: Partial<EventEmailData>) => renderEventEmail({ ...base, ...over })

describe('one branded template for the six emails (T1)', () => {
  it('every email: Daali, the real flyer, the event details, "Powered by Daali", and no "You\'re getting this email" line', () => {
    for (const kind of KINDS) {
      const { html, text } = render({ kind, changed, previousPartySize: 3 })
      assert.ok(html.includes('>Daali<'), kind)
      assert.ok(html.includes('<img src="https://daali.app/f/abc123"'), `${kind}: the event's own flyer`)
      for (const s of ['Ugly Sweater Party', 'Hosted by', 'The Smith Family', 'Saturday, December 19, 2026', '7:00 PM – 11:00 PM ET', 'The Loft at Castleberry Hill']) {
        assert.ok(html.includes(s), `${kind}: ${s}`)
      }
      assert.ok(html.includes('Powered by <strong'), kind)
      assert.ok(!/getting this email/i.test(html + text), `${kind}: no "You're getting this email" line (§12.157)`)
      assert.ok(html.includes('View event page'), kind)
      assert.ok(!/width:\s*100%[^"]*"[^>]*>(View event page|Add to calendar)/.test(html), `${kind}: buttons are compact, not full width`)
    }
  })

  it('the status label and heading of each email', () => {
    const want: Record<(typeof KINDS)[number], [string, string, string]> = {
      RSVP_CONFIRMED: ['RSVP confirmed', "You're on the list!", "You're on the list for Ugly Sweater Party"],
      RSVP_UPDATED: ['RSVP updated', 'Your RSVP is updated.', 'Your RSVP for Ugly Sweater Party is updated'],
      RSVP_CANCELLED: ['RSVP cancelled', 'Your RSVP is cancelled.', 'Your RSVP for Ugly Sweater Party is cancelled'],
      RSVP_REMOVED: ['RSVP removed', 'Your RSVP was removed.', 'Your RSVP for Ugly Sweater Party was removed'],
      EVENT_CANCELLED: ['Event cancelled', 'This event is cancelled.', 'Ugly Sweater Party is cancelled'],
      EVENT_CHANGED: ['Event updated', 'The event details changed.', 'Ugly Sweater Party: the details changed'],
    }
    for (const kind of KINDS) {
      const { html, subject } = render({ kind, changed })
      const [pill, heading, subj] = want[kind]
      assert.ok(html.includes(pill), `${kind} pill`)
      assert.ok(html.includes(heading.replace(/'/g, '&#39;')), `${kind} heading`)
      assert.equal(subject, subj)
    }
  })

  it('"Change or cancel RSVP" and the cutoff appear only when the host allows guest changes (§12.158)', () => {
    for (const kind of ['RSVP_CONFIRMED', 'RSVP_UPDATED', 'EVENT_CHANGED'] as const) {
      const on = render({ kind, changed })
      assert.ok(on.html.includes('Change or cancel RSVP') && on.html.includes('You can change or cancel until'), `${kind} on`)
      const off = render({ kind, changed, manage: null })
      assert.ok(!off.html.includes('Change or cancel RSVP') && !off.html.includes('You can change or cancel until'), `${kind} off`)
      assert.ok(!off.text.includes('Change or cancel RSVP'), `${kind} off, text`)
    }
    // Never on the cancelled, removed or event-cancelled emails, even if given.
    for (const kind of ['RSVP_CANCELLED', 'RSVP_REMOVED', 'EVENT_CANCELLED'] as const) {
      assert.ok(!render({ kind }).html.includes('Change or cancel RSVP'), kind)
    }
  })

  it('"Get directions" only when the event has a link for it, and not on cancelled or removed emails', () => {
    assert.ok(render({}).html.includes('Get directions'))
    assert.ok(!render({ directionsUrl: null }).html.includes('Get directions'), 'no address, or switched off')
    for (const kind of ['RSVP_CANCELLED', 'RSVP_REMOVED', 'EVENT_CANCELLED'] as const) {
      assert.ok(!render({ kind }).html.includes('Get directions'), kind)
    }
  })

  it('"Add to calendar" for a live RSVP only', () => {
    for (const kind of ['RSVP_CONFIRMED', 'RSVP_UPDATED', 'EVENT_CHANGED'] as const) assert.ok(render({ kind, changed }).html.includes('Add to calendar'), kind)
    for (const kind of ['RSVP_CANCELLED', 'RSVP_REMOVED', 'EVENT_CANCELLED'] as const) assert.ok(!render({ kind }).html.includes('Add to calendar'), kind)
  })

  it('the update shows the new and previous count; the change email shows what changed', () => {
    const up = render({ kind: 'RSVP_UPDATED', partySize: 3, previousPartySize: 2 })
    assert.ok(up.html.includes('RSVP × 3') && up.html.includes('Was × 2'))
    assert.ok(up.text.includes("You're now down for 3, Jordan."))
    const ch = render({ kind: 'EVENT_CHANGED', changed })
    assert.ok(ch.html.includes('WHAT CHANGED') && ch.html.includes('Saturday · 8:00 PM') && ch.html.includes('line-through'))
    assert.ok(!render({ kind: 'RSVP_CONFIRMED', changed }).html.includes('WHAT CHANGED'), 'only on the change email')
  })

  it('the removal email names the host; the RSVP box says what happened', () => {
    assert.ok(render({ kind: 'RSVP_REMOVED' }).text.includes('please contact The Smith Family'))
    assert.ok(render({ kind: 'RSVP_REMOVED', hostName: null }).text.includes('please contact the host'))
    assert.ok(render({ kind: 'EVENT_CANCELLED' }).text.includes('RSVP × 2 · Cancelled'))
    assert.ok(render({ kind: 'RSVP_CONFIRMED' }).text.includes('RSVP × 2 · Free'))
  })

  it('greets without a name when none was given', () => {
    assert.ok(render({ personName: ' ' }).text.includes('See you there.'))
  })

  it('omits the place and the flyer when there are none', () => {
    const { html, text } = render({ venueName: null, venueAddress: null, directionsUrl: null, flyerUrl: null })
    assert.ok(!text.includes('The Loft') && !html.includes('<img'))
  })

  it('escapes HTML so a title cannot inject markup', () => {
    const { html } = render({ eventTitle: '<script>alert(1)</script>' })
    assert.ok(!html.includes('<script>'))
    assert.ok(html.includes('&lt;script&gt;'))
  })
})

describe('the queue: retry delays', () => {
  it('waits longer after each failed attempt, then stops at the limit', () => {
    assert.deepEqual([1, 2, 3, 4].map(retryDelayMinutes), [1, 5, 15, 60])
    assert.equal(retryDelayMinutes(9), 60)
    assert.equal(MAX_ATTEMPTS, 5)
  })
})

describe('dedupe key', () => {
  it('names the registration, not the person — a receipt belongs to a purchase', () => {
    assert.equal(dedupeKeyFor('RSVP_CONFIRMED', 'reg_1'), 'registration:reg_1')
    assert.notEqual(dedupeKeyFor('RSVP_CONFIRMED', 'reg_2'), dedupeKeyFor('RSVP_CONFIRMED', 'reg_1'))
  })

  it('T1: one cancel, removal or event-cancel per registration; one update per saved change; one change email per save', () => {
    for (const t of ['RSVP_CANCELLED', 'RSVP_REMOVED', 'EVENT_CANCELLED'] as const) assert.equal(dedupeKeyFor(t, 'reg_1'), 'registration:reg_1')
    assert.equal(dedupeKeyFor('RSVP_UPDATED', 'log_7'), 'registration-log:log_7')
    assert.equal(dedupeKeyFor('EVENT_CHANGED', 'reg_1', 'save_3'), 'registration:reg_1:change:save_3')
    assert.notEqual(dedupeKeyFor('EVENT_CHANGED', 'reg_1', 'save_4'), dedupeKeyFor('EVENT_CHANGED', 'reg_1', 'save_3'))
    assert.throws(() => dedupeKeyFor('EVENT_CHANGED', 'reg_1'))
  })
})

import { resolveAppUrl } from '../lib/appUrl.ts'

describe('APP_URL validation — a broken manage link must never ship', () => {
  it('rejects unset and empty', () => {
    assert.deepEqual(resolveAppUrl(undefined), { ok: false, error: 'APP_URL is not set' })
    assert.deepEqual(resolveAppUrl(''), { ok: false, error: 'APP_URL is not set' })
    assert.deepEqual(resolveAppUrl('   '), { ok: false, error: 'APP_URL is not set' })
  })

  it('rejects a value that is not a URL', () => {
    const r = resolveAppUrl('daali.app')          // no scheme — the common mistake
    assert.equal(r.ok, false)
    if (!r.ok) assert.match(r.error, /not a valid URL/)
  })

  it('rejects a non-http scheme', () => {
    const r = resolveAppUrl('ftp://daali.app')
    assert.equal(r.ok, false)
    if (!r.ok) assert.match(r.error, /http or https/)
  })

  it('accepts a good origin and strips the trailing slash', () => {
    assert.deepEqual(resolveAppUrl('https://daali.app/'), { ok: true, origin: 'https://daali.app' })
    assert.deepEqual(resolveAppUrl('https://daali.app'), { ok: true, origin: 'https://daali.app' })
  })

  it('keeps a port and drops a path, so concatenation is safe', () => {
    assert.deepEqual(resolveAppUrl('http://localhost:3000'), { ok: true, origin: 'http://localhost:3000' })
    assert.deepEqual(resolveAppUrl('https://daali.app/some/path'), { ok: true, origin: 'https://daali.app' })
  })
})

import { emailProvider } from './providers/index.ts'

describe('no live email on dev (T1, acceptance test B7)', () => {
  it('with no provider key, the console provider is the one used - nothing leaves the machine', () => {
    const saved = process.env.RESEND_API_KEY
    delete process.env.RESEND_API_KEY
    try {
      assert.equal(emailProvider().name, 'console')
    } finally {
      if (saved !== undefined) process.env.RESEND_API_KEY = saved
    }
  })
})
