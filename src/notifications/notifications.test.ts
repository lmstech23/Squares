import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { renderRsvpConfirmation } from './templates/rsvpConfirmation.ts'
import { dedupeKeyFor } from './enqueue.ts'

const data = {
  personName: 'Daaliyah Coleman',
  eventTitle: 'Spring Field Day',
  when: 'Saturday, April 11, 2027 · 9:00 AM ET',
  venue: 'Lincoln Elementary',
  partySize: 3,
  manageUrl: 'https://daali.app/e/spring-field-day/rsvp/abc123',
  eventUrl: 'https://daali.app/e/spring-field-day',
  calendarUrl: 'https://daali.app/e/spring-field-day/calendar.ics',
  cutoff: 'Saturday, April 11, 2027 at 9:00 AM ET',
}

describe('RSVP confirmation template (Board 6, §12.50)', () => {
  it('uses the approved wording, word for word', () => {
    const { subject, text, html } = renderRsvpConfirmation(data)
    assert.equal(subject, "You're on the list for Spring Field Day")
    for (const line of [
      "You're on the list!",
      'See you there, Daaliyah.',
      'Spring Field Day',
      'Saturday, April 11, 2027 · 9:00 AM ET',
      'Lincoln Elementary',
      'RSVP × 3 · Free',
      'You can change or cancel until Saturday, April 11, 2027 at 9:00 AM ET.',
      "You're getting this email because you RSVP'd to Spring Field Day on Daali.",
    ]) assert.ok(text.includes(line), line)
    for (const label of ['View event page', 'Add to calendar', 'Change or cancel RSVP']) {
      assert.ok(html.includes(label), label)
    }
    assert.ok(html.includes(data.manageUrl) && html.includes(data.eventUrl) && html.includes(data.calendarUrl))
  })

  it('greets without a name when none was given', () => {
    assert.ok(renderRsvpConfirmation({ ...data, personName: ' ' }).text.includes('See you there.'))
  })

  it('omits the place when there is none', () => {
    const { text } = renderRsvpConfirmation({ ...data, venue: null })
    assert.ok(!text.includes('Lincoln Elementary'))
  })

  it('escapes HTML so a title cannot inject markup', () => {
    const { html } = renderRsvpConfirmation({ ...data, eventTitle: '<script>alert(1)</script>' })
    assert.ok(!html.includes('<script>'))
    assert.ok(html.includes('&lt;script&gt;'))
  })
})

describe('dedupe key', () => {
  it('names the registration, not the person — a receipt belongs to a purchase', () => {
    assert.equal(dedupeKeyFor('RSVP_CONFIRMED', 'reg_1'), 'registration:reg_1')
    assert.notEqual(dedupeKeyFor('RSVP_CONFIRMED', 'reg_2'), dedupeKeyFor('RSVP_CONFIRMED', 'reg_1'))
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
