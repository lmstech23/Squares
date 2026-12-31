import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { liveScreen, type LiveScreenEvent } from './liveScreen'

/** §12.260: after Publish the host copies a link that opens the guest page - for a repeating event, the series page. */

const base: LiveScreenEvent = { status: 'PUBLISHED', organizerUserId: 'host', slug: 'paint-sip-night-y2fj9', displayPath: null, seriesAddress: null, seriesId: null }

describe('"Your event is live!" (liveScreen)', () => {
  test('a repeating event: the series address, the series page; no guest list button, no "more dates" line', () => {
    assert.deepEqual(liveScreen({ ...base, seriesId: 's1', seriesAddress: 'Paint-and-Sip' }, 'host'), { address: 'Paint-and-Sip', guestsHref: null, showMoreDates: false })
  })
  test('a one-time event: unchanged', () => {
    assert.deepEqual(liveScreen({ ...base, displayPath: 'Rooftop' }, 'host'), { address: 'Rooftop', guestsHref: '/e/paint-sip-night-y2fj9/guests', showMoreDates: true })
  })
  test('not found: anyone else, signed out, a draft, no address', () => {
    const ok = { ...base, displayPath: 'Rooftop' }
    assert.equal(liveScreen(ok, 'someone-else'), null)
    assert.equal(liveScreen(ok, null), null)
    assert.equal(liveScreen({ ...ok, status: 'DRAFT' }, 'host'), null)
    assert.equal(liveScreen(base, 'host'), null)
    assert.equal(liveScreen({ ...base, seriesId: 's1' }, 'host'), null)
    assert.equal(liveScreen(null, 'host'), null)
  })
  test('read from its source: the page decides with liveScreen and draws the address it gives', () => {
    const src = readFileSync(new URL('../../app/events/live/[eventId]/page.tsx', import.meta.url), 'utf8')
    assert.ok(src.includes('liveScreen(ev,'))
    assert.ok(!src.includes('!ev.displayPath'), 'the old rule that answered not found for a repeating event is gone')
    assert.ok(src.includes('<CopyLink path={`/${screen.address}`} />') && src.includes('href={`/${screen.address}`}'))
    assert.ok(src.includes('{screen.guestsHref ? ('))
  })
  test('the guest list\'s "‹ Back" on a repeating date goes to the series page, not the Events home', () => {
    const src = readFileSync(new URL('../../app/e/[slug]/guests/page.tsx', import.meta.url), 'utf8')
    assert.ok(src.includes('ev?.seriesAddress ? `/${ev.seriesAddress}`'))
  })
})

describe('the browser tab names the event (§12.260)', () => {
  test('eventTabTitle', async () => {
    const { eventTabTitle } = await import('./tabTitle')
    assert.equal(eventTabTitle({ title: 'Paint & Sip Night', status: 'PUBLISHED' }), 'Paint & Sip Night · Daali')
    assert.equal(eventTabTitle({ title: 'Paint & Sip Night', status: 'DRAFT' }), 'Daali')
    assert.equal(eventTabTitle(null), 'Daali')
  })
  test('read from their sources: a date\'s page (/e/<link>) and the address page (event or series) both name the event', () => {
    const e = readFileSync(new URL('../../app/e/[slug]/page.tsx', import.meta.url), 'utf8')
    assert.ok(e.includes('export async function generateMetadata') && e.includes('title: eventTabTitle(ev)'))
    const v = readFileSync(new URL('../../app/[vanity]/page.tsx', import.meta.url), 'utf8')
    assert.ok(v.includes('found.row.daaliEventSeriesId') && v.includes('title: `${ev.title} · Daali`'))
  })
})
