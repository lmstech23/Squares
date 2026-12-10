import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_FIELDS, draftPatchBody, eventPatchBody, fieldsFrom, type LoadedEvent } from './editorFields.ts'
import { directionsUrl, guestPageView } from './guestPage.ts'
import { hasUnsavedEdits } from './leaveEditor.ts'
import { loadedFromDraft, loadedFromEvent } from './loadDraft.ts'
import {
  DRAFT_DETAILS_VERSION, directionsOffFrom, validateDraftDetails, withDirectionsOff, withTicketsStep,
} from '@/domain/draftDetails'

// §12.150 item 2 (from §12.148): "Get directions" is optional. It shows only
// when the host has entered an address, and the host can switch it off for the
// event beside the address. No address, no link.

const view = (f: typeof EMPTY_FIELDS) => guestPageView(f, { cover: null, additionalOn: false })

test('her Bar Fest page: "Multiple Venues" and no address has no "Get directions"', () => {
  assert.equal(view({ ...EMPTY_FIELDS, venueName: 'Multiple Venues', venueAddress: '' }).directionsUrl, null)
  assert.equal(directionsUrl('Multiple Venues', null), null)
})

test('with an address, the link shows; switched off, it does not', () => {
  const f = { ...EMPTY_FIELDS, venueName: 'Drawbar', venueAddress: '123 Main St, Atlanta' }
  assert.equal(
    view(f).directionsUrl,
    'https://www.google.com/maps/search/?api=1&query=Drawbar%2C%20123%20Main%20St%2C%20Atlanta',
  )
  assert.equal(view({ ...f, directionsOn: false }).directionsUrl, null)
  // An address with no venue name still links.
  assert.match(directionsUrl(null, 'Atlanta') ?? '', /query=Atlanta$/)
})

test('the switch is kept in the details document, as `directionsOff: true` only', () => {
  const on = { ...EMPTY_FIELDS, venueAddress: 'Atlanta' }
  const off = { ...on, directionsOn: false }
  assert.equal((draftPatchBody(on).details as Record<string, unknown>).directionsOff, undefined)
  const body = draftPatchBody(off)
  assert.equal((body.details as Record<string, unknown>).directionsOff, true)
  const checked = validateDraftDetails(DRAFT_DETAILS_VERSION, body.details)
  assert.ok(checked.ok)
  assert.equal(checked.ok && checked.details?.directionsOff, true)
  // Anything other than `true` is refused, as for the other flags.
  assert.equal(validateDraftDetails(DRAFT_DETAILS_VERSION, { sections: [], directionsOff: 'yes' }).ok, false)
})

test('it loads back, for a draft and for a converted event', () => {
  const details = { sections: [], directionsOff: true }
  assert.equal(directionsOffFrom(details), true)
  assert.equal(directionsOffFrom(null), false)
  const draftRow = {
    title: 'X', startsAt: null, endsAt: null, timezone: null, timezoneSource: null, venueName: null,
    venueAddress: 'Atlanta', description: null, additionalInfo: null, capacity: null, titleFont: null,
    pageTheme: null, pageCustomColor: null, details,
  }
  assert.equal(fieldsFrom(loadedFromDraft(draftRow)).directionsOn, false)
  assert.equal(fieldsFrom(loadedFromDraft({ ...draftRow, details: null })).directionsOn, true)
  const eventRow = {
    title: 'X', startsAt: new Date('2027-01-01T20:00:00Z'), endsAt: null, timezone: 'America/New_York',
    timezoneSource: 'AUTO' as const, venueName: null, venueAddress: 'Atlanta', description: null,
    additionalInfo: null, capacity: null, titleFont: 'CLEAN' as const, pageTheme: 'DAALI_BLUE' as const,
    pageCustomColor: null,
  }
  assert.equal(fieldsFrom(loadedFromEvent(eventRow, [], [], details) as LoadedEvent).directionsOn, false)
  assert.equal(fieldsFrom(loadedFromEvent(eventRow, [], [], null) as LoadedEvent).directionsOn, true)
})

test('on an event, only a change to the switch is sent, and it counts as unsaved', () => {
  const saved = { ...EMPTY_FIELDS, venueAddress: 'Atlanta' }
  assert.equal('directionsOff' in eventPatchBody(saved, saved), false)
  assert.deepEqual(eventPatchBody({ ...saved, directionsOn: false }, saved), { directionsOff: true })
  assert.equal(hasUnsavedEdits({ ...saved, directionsOn: false }, saved), true)
})

test('setting the switch keeps the rest of the document, including the Tickets step', () => {
  const withTickets = withTicketsStep({ sections: [] }, { on: true, free: true })
  const off = withDirectionsOff(withTickets, true)
  assert.deepEqual(off, { sections: [], ticketsOn: true, ticketsFree: true, directionsOff: true })
  assert.deepEqual(withDirectionsOff(off, false), { sections: [], ticketsOn: true, ticketsFree: true })
  assert.equal(withDirectionsOff(null, false), null)
})
