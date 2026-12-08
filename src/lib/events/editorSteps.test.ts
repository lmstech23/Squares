import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { editorSteps, firstStepLabel, firstStepHeading } from './editorSteps.ts'
import { EMPTY_FIELDS, type EditorFields } from './editorFields.ts'

// M1a slice B. Which steps M1a renders, and what the rail says about each.

const fields = (over: Partial<EditorFields> = {}): EditorFields => ({ ...EMPTY_FIELDS, ...over })
const ids = (f: EditorFields, s: { hasCover: boolean; additionalOn: boolean }) =>
  editorSteps(f, s).map((x) => x.id)

describe('the first step’s name follows the cover, not the source', () => {
  test('a flyer attached: Verify Details', () => {
    assert.equal(firstStepLabel(true), 'Verify Details')
    assert.equal(firstStepHeading(true), 'Review your event page.')
  })

  test('no flyer: Event details - 1.1 and 12.52 ruling 8', () => {
    assert.equal(firstStepLabel(false), 'Event details')
    assert.equal(firstStepHeading(false), 'Event details')
  })
})

describe('which steps exist', () => {
  test('a fresh draft has the first step and nothing else - Tickets is not assumed (§12.124 T2)', () => {
    assert.deepEqual(ids(fields(), { hasCover: false, additionalOn: false }), ['details'])
  })

  test('Tickets appears only once it is on - by the flyer, by hand or by the answer (§12.124 T2)', () => {
    assert.deepEqual(ids(fields({ ticketsOn: true }), { hasCover: false, additionalOn: false }), ['details', 'tickets'])
    assert.deepEqual(
      ids(fields({ ticketsOn: true, ticketsFree: true }), { hasCover: false, additionalOn: false }),
      ['details', 'tickets'],
    )
  })

  test('there is no Publish step - that is slice C’s', () => {
    const everything = ids(
      fields({ ticketsOn: true, sectionsOn: true, sections: [{ name: 'A', guests: '8', price: '300', quantity: '1' }] }),
      { hasCover: true, additionalOn: true },
    )
    assert.ok(!everything.includes('publish' as never))
    assert.deepEqual(everything, ['details', 'tickets', 'sections', 'additional'])
  })

  test('Sections appears only once the organizer adds it - 3.3', () => {
    assert.ok(!ids(fields({ sectionsOn: false }), { hasCover: false, additionalOn: false }).includes('sections'))
    assert.ok(ids(fields({ sectionsOn: true }), { hasCover: false, additionalOn: false }).includes('sections'))
  })

  test('Additional Info appears only once it is added - 3.4 as limited by D-8', () => {
    assert.ok(!ids(fields(), { hasCover: false, additionalOn: false }).includes('additional'))
    assert.ok(ids(fields(), { hasCover: false, additionalOn: true }).includes('additional'))
  })
})

describe('the help lines', () => {
  const help = (f: EditorFields, id: string) =>
    editorSteps(f, { hasCover: false, additionalOn: true }).find((s) => s.id === id)?.help

  test('Tickets, free, shows the RSVP cap once there is one', () => {
    const free = { ticketsOn: true, ticketsFree: true }
    assert.equal(help(fields({ ...free, capacity: '' }), 'tickets'), 'RSVP')
    assert.equal(help(fields({ ...free, capacity: '120' }), 'tickets'), 'RSVP · 120 spots')
  })

  test('Tickets, not free, says nothing - M1a has no paid ticket types', () => {
    assert.equal(help(fields({ ticketsOn: true, ticketsFree: false }), 'tickets'), '')
  })

  test('Sections summarises the complete rows only', () => {
    const f = fields({
      sectionsOn: true,
      sections: [
        { name: 'Cabana', guests: '8', price: '300', quantity: '1' },
        { name: 'Half-typed', guests: '', price: '', quantity: '1' },
      ],
    })
    assert.equal(help(f, 'sections'), '8 guests · $300')
  })

  test('Sections says nothing while no row is complete', () => {
    const f = fields({ sectionsOn: true, sections: [{ name: '', guests: '', price: '', quantity: '1' }] })
    assert.equal(help(f, 'sections'), '')
  })

  test('a price with cents is shown with cents', () => {
    const f = fields({ sectionsOn: true, sections: [{ name: 'A', guests: '4', price: '12.50', quantity: '1' }] })
    assert.equal(help(f, 'sections'), '4 guests · $12.50')
  })

  test('Additional Info says whether anything is written', () => {
    assert.equal(help(fields({ additionalInfo: '' }), 'additional'), 'Nothing written yet')
    assert.equal(help(fields({ additionalInfo: 'All-white attire.' }), 'additional'), 'Added by you')
  })
})
