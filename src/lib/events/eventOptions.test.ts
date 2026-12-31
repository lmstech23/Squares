import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CANCEL_EVENT, EVENT_OPTIONS, eventPageHref, topRightOptions } from '@/lib/events/eventOptions'

// §12.230, §12.231, §12.232, §12.233: "Cancel event" from "Edit event", and a
// visible "Share" button on the event page (V6CancelMenu, V6CancelConfirm,
// V7ShareHost, V7ShareGuest). PURE, plus the components' own source.

const src = (p: string) => readFileSync(new URL(`../../app/events/${p}`, import.meta.url), 'utf8')
const OPTIONS = src('_components/draft-options.tsx')
const ACTIONS = src('_components/event-actions.tsx')
const EDITOR = src('drafts/[draftId]/editor.tsx')
const GUEST = src('_components/guest-page.tsx')
const block = (text: string, from: string, to: string) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)))

describe('item 1: the pill reads "Event options" on a published or closed event', () => {
  test('published and closed events get "Event options"', () => {
    assert.equal(topRightOptions({ signedIn: true, eventStatus: 'PUBLISHED', publishedAddress: 'WEST-VILLAGE' }), 'event')
    assert.equal(topRightOptions({ signedIn: true, eventStatus: 'CLOSED', publishedAddress: 'WEST-VILLAGE' }), 'event')
    assert.equal(topRightOptions({ signedIn: true, eventStatus: 'PUBLISHED', publishedAddress: null }), 'event', 'even with no active address')
    assert.equal(EVENT_OPTIONS.BUTTON, 'Event options')
  })
  test('the editor draws EventOptions for "event" and the draft pill for "draft"', () => {
    assert.ok(EDITOR.includes("if (which === 'event' && eventId) return <EventOptions name={fields.title} onCancelEvent={() => setConfirmCancel(true)} />"))
    assert.ok(EDITOR.includes("if (which === 'draft') return <DraftOptions name={fields.title} onStartOver={() => setConfirmDelete(true)} />"))
  })
})

describe('item 2: opened, "PUBLISHED EVENT", the name, and "Cancel event" alone in danger red', () => {
  test('the label and the one item', () => {
    assert.equal(EVENT_OPTIONS.LABEL, 'PUBLISHED EVENT')
    assert.equal(EVENT_OPTIONS.CANCEL, 'Cancel event')
    const menu = block(OPTIONS, 'export function EventOptions', 'function OptionsMenu')
    assert.equal((menu.match(/role="menuitem"/g) ?? []).length, 1, 'one item')
    assert.ok(menu.includes('color: DANGER') && OPTIONS.includes("const DANGER = '#B4261A'"), 'the guest list\'s danger red')
    assert.ok(ACTIONS.includes("border: '1.5px solid #B4261A', color: '#B4261A'"), 'that red is the existing one')
  })
  test('no line of text under it (§12.231)', () => {
    const menu = block(OPTIONS, 'export function EventOptions', 'function OptionsMenu')
    assert.ok(!menu.includes('MUTED') && !menu.includes('fontSize: 13'), 'no helper line')
    assert.ok(!/_LINE/.test(menu))
  })
  test('the confirmation is the existing one, wording unchanged, and both places use the same words', () => {
    assert.deepEqual([CANCEL_EVENT.HEADING, CANCEL_EVENT.LINE, CANCEL_EVENT.CONFIRM, CANCEL_EVENT.KEEP], [
      'Cancel this event?',
      'Your event page will say the event is cancelled, and every guest who RSVP’d is emailed. This can’t be undone.',
      'Cancel event', 'Keep event',
    ])
    assert.ok(!ACTIONS.includes("'Cancel this event?'") && !ACTIONS.includes('This can’t be undone.\''), 'the guest list reads the shared words')
  })
})

describe('item 5: after cancelling, the host is taken to the event page', () => {
  test('the event page: its address, or its own link', () => {
    assert.equal(eventPageHref({ publishedAddress: 'WEST-VILLAGE-Winter-Bar-Fest', slug: 'abc' }), '/WEST-VILLAGE-Winter-Bar-Fest')
    assert.equal(eventPageHref({ publishedAddress: null, slug: 'abc123' }), '/e/abc123')
    assert.equal(eventPageHref({ publishedAddress: null, slug: null }), null)
  })
  test('the dialog calls the existing route (the cancelEvent command), and on success the editor goes there', () => {
    const dialog = block(ACTIONS, 'export function CancelEventDialog', 'data-cancel-event-dialog')
    assert.ok(dialog.includes('`/api/events/${encodeURIComponent(eventId)}/cancel`'))
    assert.ok(dialog.includes("'Idempotency-Key': crypto.randomUUID()"))
    assert.ok(dialog.includes('if (res.ok) return onCancelled()'))
    assert.ok(EDITOR.includes("onCancelled={() => window.location.assign(eventPageHref ?? '/events')}"))
  })
})

describe('item 6: a cancelled event shows no "Cancel event"; drafts keep "Draft options" exactly as before', () => {
  test('cancelled: nothing at the top right', () => {
    assert.equal(topRightOptions({ signedIn: true, eventStatus: 'CANCELLED', publishedAddress: 'WEST-VILLAGE' }), null)
  })
  test('drafts: as before (signed in, nothing published), and never for a signed-out visitor', () => {
    assert.equal(topRightOptions({ signedIn: true, eventStatus: null, publishedAddress: null }), 'draft')
    assert.equal(topRightOptions({ signedIn: true, eventStatus: 'DRAFT', publishedAddress: null }), 'draft')
    assert.equal(topRightOptions({ signedIn: false, eventStatus: null, publishedAddress: null }), null)
    assert.equal(topRightOptions({ signedIn: false, eventStatus: 'PUBLISHED', publishedAddress: 'X' }), null)
  })
  test('"Draft options" words and item are unchanged', () => {
    assert.ok(OPTIONS.includes(`export const DRAFT_OPTIONS = {
  BUTTON: 'Draft options',
  LABEL: 'EVENT DRAFT',
  UNTITLED: 'Untitled event',
  START_OVER: 'Start over',
  START_OVER_LINE: 'Discard draft & upload a new flyer',
} as const`))
    const draft = block(OPTIONS, 'export function DraftOptions', 'const DANGER')
    assert.ok(draft.includes('{DRAFT_OPTIONS.START_OVER}') && draft.includes('{DRAFT_OPTIONS.START_OVER_LINE}'))
  })
  test('"Cancel event" stays on the guest list page', () => {
    assert.ok(ACTIONS.includes("style={DANGER}>Cancel event</button>"))
    assert.ok(ACTIONS.includes("if (status === 'CANCELLED') return null"))
  })
})

describe('item 10: no icon-only Share circle; a labelled "Share" in the row, for everyone', () => {
  test('the icon-only circle at the top right is gone', () => {
    assert.ok(!GUEST.includes('aria-label="Share"'), 'no icon-only Share control')
    assert.ok(!/width: 40, height: 40, borderRadius: 999[^\n]*\n[^\n]*\n[^\n]*<ShareIcon \/>/.test(GUEST))
  })
  test('"Share": the share icon and the word, in the page\'s Button colour, after "View guest list" and "Edit event"', () => {
    const row = block(GUEST, 'data-page-actions', '</div>')
    assert.ok(row.indexOf("'View guest list'") < row.indexOf("'Edit event'") && row.indexOf("'Edit event'") < row.indexOf('{shareButton}'))
    const share = block(GUEST, 'const shareStyle', 'const facts')
    assert.ok(share.includes('background: t.primary') && share.includes('color: t.primaryInk'))
    assert.equal((share.match(/<ShareIcon \/>\s*Share/g) ?? []).length, 2, 'live and preview')
    assert.ok(share.includes('onClick={live.onShare}'), 'what it does is unchanged: the same share()')
  })
  test('guests get the same row with Share alone: the row is not conditional on the owner\'s links', () => {
    const before = GUEST.slice(GUEST.indexOf('{header}'), GUEST.indexOf('data-page-actions'))
    assert.ok(!before.includes('live?.ownerLink ||'), 'no owner-only condition around the row')
  })
})
