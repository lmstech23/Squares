import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eventDay, filterMyEvents, myEvents, recentEvent, type OwnedRow } from './myEvents.ts'

const NOW = new Date('2026-12-10T18:00:00Z')
const row = (over: Partial<OwnedRow>): OwnedRow => ({
  draftId: 'd1', eventId: null, title: 'Untitled', startsAt: null, timezone: 'America/New_York',
  coverImageUrl: null, status: null, publishedAt: null, displayPath: null,
  touchedAt: new Date('2026-12-01T00:00:00Z'), createdAt: new Date('2026-12-01T00:00:00Z'),
  ...over,
})

// Her own shapes: the published Bar Fest, a draft, a converted-unpublished event, a past one.
const BAR = row({
  draftId: 'dBar', eventId: 'eBar', title: 'WEST VILLAGE Winter Bar Fest', status: 'PUBLISHED',
  startsAt: new Date('2026-12-12T17:00:00Z'), publishedAt: new Date('2026-12-10T16:00:00Z'),
  displayPath: 'WEST-VILLAGE-Winter-Bar-Fest', coverImageUrl: '/f/bar', touchedAt: new Date('2026-12-10T16:00:00Z'),
})
const DRAFT = row({ draftId: 'dNew', title: 'Skyline All-White Day Party', startsAt: new Date('2026-12-19T19:00:00Z'), touchedAt: new Date('2026-12-10T17:00:00Z') })
const UNPUBLISHED = row({ draftId: 'dConv', eventId: 'eConv', title: 'NYE', status: 'DRAFT', startsAt: new Date('2027-01-01T04:00:00Z') })
const PAST = row({
  draftId: 'dPast', eventId: 'ePast', title: 'Friendsgiving Social', status: 'PUBLISHED',
  startsAt: new Date('2026-11-21T23:00:00Z'), publishedAt: new Date('2026-11-01T00:00:00Z'), displayPath: 'Friendsgiving',
  touchedAt: new Date('2026-11-02T00:00:00Z'),
})

test('rows: name, date, status and the action each one offers', () => {
  const list = myEvents([BAR, DRAFT, UNPUBLISHED, PAST], NOW)
  assert.deepEqual(list.map((e) => e.name), ['Skyline All-White Day Party', 'WEST VILLAGE Winter Bar Fest', 'NYE', 'Friendsgiving Social'])
  const bar = list[1]
  assert.deepEqual(
    { date: bar.date, dateLong: bar.dateLong, status: bar.status, action: bar.action, del: bar.deleteDraftId, flyer: bar.flyerUrl },
    {
      date: 'December 12, 2026', dateLong: 'Saturday, December 12, 2026', status: 'Published',
      action: { label: 'Manage', href: '/WEST-VILLAGE-Winter-Bar-Fest' }, del: null, flyer: '/f/bar',
    },
  )
  assert.deepEqual(list[0].action, { label: 'Continue setup', href: '/events/drafts/dNew' })
  assert.equal(list[0].deleteDraftId, 'dNew')
  assert.equal(list[2].status, 'Draft')
  assert.equal(list[2].deleteDraftId, 'dConv')
  assert.equal(list[3].status, 'Past')
})

test('filters map to the statuses that exist today', () => {
  const list = myEvents([BAR, DRAFT, UNPUBLISHED, PAST], NOW)
  const names = (f: Parameters<typeof filterMyEvents>[1]) => filterMyEvents(list, f, '').map((e) => e.name)
  assert.equal(names('ALL').length, 4)
  assert.deepEqual(names('PUBLISHED'), ['WEST VILLAGE Winter Bar Fest'])
  assert.deepEqual(names('DRAFTS'), ['Skyline All-White Day Party', 'NYE'])
  assert.deepEqual(names('PAST'), ['Friendsgiving Social'])
})

test('Past starts at the event start; a closed upcoming event reads "Closed"; a dated draft stays a draft', () => {
  const atStart = myEvents([{ ...BAR, startsAt: NOW }], NOW)[0]
  assert.equal(atStart.group, 'PAST')
  assert.equal(myEvents([{ ...BAR, status: 'CLOSED' }], NOW)[0].status, 'Closed')
  const oldDraft = myEvents([{ ...DRAFT, startsAt: new Date('2026-01-01T00:00:00Z') }], NOW)[0]
  assert.equal(oldDraft.group, 'DRAFTS')
})

test('search matches the event name, ignoring case and spaces around it', () => {
  const list = myEvents([BAR, DRAFT, PAST], NOW)
  assert.deepEqual(filterMyEvents(list, 'ALL', '  bar fest ').map((e) => e.name), ['WEST VILLAGE Winter Bar Fest'])
  assert.deepEqual(filterMyEvents(list, 'DRAFTS', 'bar'), [])
})

test('Recent event: the most recently changed, draft or published; none without events', () => {
  assert.equal(recentEvent(myEvents([BAR, DRAFT], NOW))?.name, 'Skyline All-White Day Party')
  assert.equal(recentEvent(myEvents([BAR], NOW))?.name, 'WEST VILLAGE Winter Bar Fest')
  assert.equal(recentEvent(myEvents([], NOW)), null)
})

test('no date yet; no name; no address means no action; an older event with no editor has none either', () => {
  const [e] = myEvents([row({ title: ' ', startsAt: null })], NOW)
  assert.deepEqual({ name: e.name, date: e.date, dateLong: e.dateLong }, { name: 'Untitled event', date: 'No date yet', dateLong: 'No date yet' })
  assert.equal(myEvents([{ ...BAR, displayPath: null }], NOW)[0].action, null)
  const legacy = myEvents([{ ...UNPUBLISHED, draftId: null }], NOW)[0]
  assert.deepEqual({ action: legacy.action, del: legacy.deleteDraftId }, { action: null, del: null })
})

test('the date is the day where the event happens', () => {
  assert.equal(eventDay(new Date('2026-12-12T07:00:00Z'), 'America/Los_Angeles'), '2026-12-11')
})

test('T1: a cancelled event reads "Cancelled" - never "Closed" or "Past" - and keeps its place by date', () => {
  const upcoming = myEvents([{ ...BAR, status: 'CANCELLED' }], NOW)[0]
  assert.equal(upcoming.status, 'Cancelled')
  assert.equal(upcoming.group, 'PUBLISHED')
  assert.equal(upcoming.deleteDraftId, null, 'a published event is never offered for deletion')
  const past = myEvents([{ ...BAR, status: 'CANCELLED', startsAt: new Date(NOW.getTime() - 86400000) }], NOW)[0]
  assert.equal(past.status, 'Cancelled')
  assert.equal(past.group, 'PAST')
})

// R2 (SCHEDULING-R2-SCOPE.md 2.5): the address belongs to the series, so each
// date's card manages its own date (its /e/ link) until R3 gives the series
// one card. A single event's card is unchanged.
test('R2: every date of a series: "Manage" opens its own /e/ link; a single event keeps its address', () => {
  const date = (n: number) => row({
    draftId: `dS${n}`, eventId: `eS${n}`, title: 'Sunrise Yoga', status: 'PUBLISHED',
    startsAt: new Date(`2027-01-${String(4 + n * 7).padStart(2, '0')}T23:00:00Z`), publishedAt: new Date('2026-12-10T16:00:00Z'),
    displayPath: null, dateLink: `/e/yoga-${n}`,
  })
  const list = myEvents([BAR, date(1), date(2)], NOW)
  const actions = list.filter((e) => e.name === 'Sunrise Yoga').map((e) => e.action!)
  assert.deepEqual(actions.map((a) => a.label), ['Manage', 'Manage'])
  assert.deepEqual(actions.map((a) => a.href).sort(), ['/e/yoga-1', '/e/yoga-2'])
  assert.deepEqual(list.find((e) => e.name === BAR.title)!.action, { label: 'Manage', href: '/WEST-VILLAGE-Winter-Bar-Fest' })
})
