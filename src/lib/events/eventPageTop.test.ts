import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ALL_DATES, EVENTS_HOME, MY_EVENTS } from '@/lib/events/eventOptions'
import { livePageProps } from '@/lib/events/livePageProps'
import type { PublicEvent } from '@/lib/events/publicEvent'

// §12.241, §12.242, §12.244 (V8HomeHost): the Daali wordmark at the top left of
// the event page for everyone, and "‹ My events" at the start of the row for
// the signed-in owner only. The owner check is PURE (livePageProps); the page
// is TSX, which the unit runner does not render, so the rest reads its source.

const src = (p: string) => readFileSync(new URL(`../../app/events/${p}`, import.meta.url), 'utf8')
const GUEST = src('_components/guest-page.tsx')
const LIVE = src('_components/live-guest-page.tsx')
const block = (text: string, from: string, to: string) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)))

const HOST = '7af2ee61-0000-4000-8000-000000000001'
const event = (over: Partial<PublicEvent> = {}): PublicEvent =>
  ({
    id: 'ev-1',
    slug: 'abc123',
    status: 'PUBLISHED',
    organizerUserId: HOST,
    draftId: 'draft-1',
    title: 'Winter Bar Fest',
    whenLine: 'Saturday, December 12, 2026',
    whereLine: 'West Village',
    cutoff: '',
    rsvp: 'OPEN',
    seatsLeft: null,
    guestChangesAllowed: true,
    startsAt: new Date('2026-12-12T17:00:00Z'),
    endsAt: new Date('2026-12-13T01:00:00Z'),
    displayPath: null,
    ...over,
  }) as PublicEvent
const opts = (ownerUserId: string | null) => ({ origin: 'http://localhost', ownerUserId })

describe('item 1: the Daali wordmark at the top left, above the row, for everyone, to the Events home page', () => {
  const mark = block(GUEST, 'const wordmark', '// SHARE')
  test('it is the existing DaaliMark, not a redrawn one', () => {
    assert.equal((mark.match(/<DaaliMark size=\{24\} inverse=\{dark\} \/>/g) ?? []).length, 2, 'live and preview')
    assert.ok(!mark.includes('<svg') && !mark.includes('ı'), 'nothing redrawn here')
  })
  test('readable on both looks: inverse (white) on Dark, ink on Light', () => {
    assert.ok(GUEST.includes("const dark = t.look === 'DARK'"))
    assert.ok(mark.includes('inverse={dark}'))
  })
  test('it links to the Daali Events home page on the live page, and is drawn only in a preview', () => {
    assert.equal(EVENTS_HOME, '/events')
    assert.ok(mark.includes('<a data-page-wordmark href={EVENTS_HOME}'))
    assert.ok(/const wordmark = live \? \(/.test(mark), 'linked only when live')
    assert.ok(mark.includes('<span data-page-wordmark'), 'the preview draws the same mark, inert')
  })
  test('it is not conditional on the owner', () => {
    assert.ok(!mark.includes('myEventsLink') && !mark.includes('ownerLink') && !mark.includes('editLink'))
  })
  test('above the button row: first in the details column on desktop, first on the page on a phone', () => {
    const details = block(GUEST, 'const details = (', '{view.title ?')
    assert.ok(details.indexOf('{desktop ? wordmark : null}') >= 0)
    assert.ok(details.indexOf('{desktop ? wordmark : null}') < details.indexOf('data-page-actions'))
    assert.ok(/\{wordmark\}\s*\{flyer\}\s*\{details\}/.test(GUEST), 'phone: above the flyer and the row')
  })
  test('"Powered by Daali" at the foot stays', () => {
    assert.ok(GUEST.includes('Powered by <DaaliMark size={14} inverse={dark} />'))
  })
})

describe('item 4: "‹ My events" for the signed-in owner, first in the row, same style, to the Events home page', () => {
  test('the owner gets it, with the guest list and Edit event', () => {
    const p = livePageProps(event(), opts(HOST))
    assert.equal(p.myEventsLink, EVENTS_HOME)
    assert.equal(p.ownerLink, '/e/abc123/guests')
    assert.equal(p.editLink, '/events/drafts/draft-1')
  })
  test('the owner keeps it on a cancelled event (nothing left to edit, but a way home)', () => {
    const p = livePageProps(event({ status: 'CANCELLED' }), opts(HOST))
    assert.equal(p.myEventsLink, EVENTS_HOME)
    assert.equal(p.editLink, null)
  })
  test('the label, and its place: before "View guest list", "Edit event" and "Share", in the one shared style', () => {
    assert.equal(MY_EVENTS, '‹ My events')
    const row = block(GUEST, 'data-page-actions', '</div>')
    const at = row.indexOf('{ href: live?.myEventsLink, label: MY_EVENTS }')
    assert.ok(at > 0)
    assert.ok(at < row.indexOf("'View guest list'") && row.indexOf("'View guest list'") < row.indexOf("'Edit event'"))
    assert.ok(row.indexOf("'Edit event'") < row.indexOf('{shareButton}'))
    assert.equal((row.match(/<a\b/g) ?? []).length, 1, 'all three owner links are drawn by the same <a>, so the style is the same')
  })
  test('the live page passes it through', () => {
    assert.ok(LIVE.includes('myEventsLink: event.myEventsLink,'))
  })
})

describe('item 5: guests see the wordmark and "Share" only', () => {
  for (const [who, id] of [['a signed-in stranger', '11111111-2222-4333-8444-555555555555'], ['a signed-out guest', null]] as const) {
    test(`${who}: no "My events", "View guest list" or "Edit event"`, () => {
      const p = livePageProps(event(), opts(id))
      assert.equal(p.myEventsLink, null)
      assert.equal(p.ownerLink, null)
      assert.equal(p.editLink, null)
    })
  }
  test('each owner link is drawn only when its href is set; Share and the wordmark are always drawn', () => {
    const row = block(GUEST, 'data-page-actions', '</div>')
    assert.ok(row.includes('l.href ? ('), 'an owner link with no href draws nothing')
    assert.ok(row.includes('{shareButton}'))
    const before = GUEST.slice(GUEST.indexOf('const details = ('), GUEST.indexOf('data-page-actions'))
    assert.ok(!before.includes('myEventsLink &&') && !before.includes('ownerLink &&'), 'the wordmark and row are not inside an owner condition')
  })
})

// R2-5 (§12.250, §12.252; SCHEDULING-R2-SCOPE.md part 3): "‹ All dates" on a
// date of a series, for everyone, back to the series page. Nothing else on the
// date's page changes, and a single event's row is exactly as above.
describe('R2: "‹ All dates" on a date of a series', () => {
  test('a date of a series gets it, to the series address, owner or guest', () => {
    assert.equal(ALL_DATES, '‹ All dates')
    for (const who of [HOST, null, '11111111-2222-4333-8444-555555555555']) {
      const p = livePageProps(event({ seriesAddress: 'Sunrise-Yoga', seriesId: 'ser-1' }), opts(who))
      assert.equal(p.allDatesLink, '/Sunrise-Yoga')
    }
  })
  test('a single event never gets it, and its other links are as §12.244 built them', () => {
    for (const who of [HOST, null]) {
      const single = livePageProps(event({ seriesAddress: null, seriesId: null }), opts(who))
      assert.equal(single.allDatesLink, null)
      const before = livePageProps(event(), opts(who))
      assert.equal(single.myEventsLink, before.myEventsLink)
      assert.equal(single.ownerLink, before.ownerLink)
      assert.equal(single.editLink, before.editLink)
      assert.equal(single.sharePath, before.sharePath)
    }
  })
  test('its place: after "‹ My events", before "View guest list", in the same shared style', () => {
    const row = block(GUEST, 'data-page-actions', '</div>')
    const mine = row.indexOf('{ href: live?.myEventsLink, label: MY_EVENTS }')
    const all = row.indexOf('{ href: live?.allDatesLink, label: ALL_DATES }')
    assert.ok(mine > 0 && all > mine && all < row.indexOf("'View guest list'"))
    assert.equal((row.match(/<a\b/g) ?? []).length, 1, 'drawn by the same <a> as the owner links')
  })
  test('the live page passes it through; a preview of a date draws it, not linked', () => {
    assert.ok(LIVE.includes('allDatesLink: event.allDatesLink ?? null,'))
    const row = block(GUEST, 'data-page-actions', '</div>')
    assert.ok(row.includes('!live && seriesDate && l.label === ALL_DATES ? ('))
    assert.ok(row.includes('data-all-dates'))
  })
  test('a date shares its own /e/ link (the address is the series\')', () => {
    const p = livePageProps(event({ seriesAddress: 'Sunrise-Yoga', seriesId: 'ser-1', displayPath: null }), opts(null))
    assert.equal(p.sharePath, '/e/abc123')
  })
})
