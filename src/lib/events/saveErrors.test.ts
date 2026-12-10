import { test } from 'node:test'
import assert from 'node:assert/strict'
import { errorDestination, stepShowing, unplacedErrors } from './saveErrors.ts'

const TOO_LONG = { field: 'venueName', message: 'This field is too long (at most 200 characters).' }
const RAIL = ['details', 'tickets', 'publish'] as const

test('the defect of 2026-12-10: a venue refusal pressed from Tickets goes to Verify Details, where it is shown', () => {
  assert.equal(stepShowing('venueName'), 'details')
  assert.equal(errorDestination([TOO_LONG], [...RAIL], 'tickets'), 'details')
  assert.deepEqual(unplacedErrors([TOO_LONG], 'details'), [])
})

test('pressed from Publish, the same refusal also goes to the field', () => {
  assert.equal(errorDestination([TOO_LONG], [...RAIL], 'publish'), 'details')
})

test('stays put when the step on screen already shows one of the errors', () => {
  const errs = [TOO_LONG, { field: 'details.ticketTypes[0].priceCents', message: 'Price must be a whole number of cents.' }]
  assert.equal(errorDestination(errs, [...RAIL], 'tickets'), 'tickets')
  assert.deepEqual(unplacedErrors(errs, 'tickets'), ['Venue name: This field is too long (at most 200 characters).'])
})

test('a refusal with no field spot anywhere is never silent: it is listed in plain words', () => {
  const errs = [{ field: 'details', message: 'Draft details must be an object.' }]
  assert.equal(errorDestination(errs, [...RAIL], 'tickets'), 'tickets')
  assert.deepEqual(unplacedErrors(errs, 'tickets'), ['Draft details must be an object.'])
})

test('a step that is not in the rail is never the destination; its error is listed instead', () => {
  const errs = [{ field: 'additionalInfo', message: 'This field is too long (at most 4000 characters).' }]
  assert.equal(errorDestination(errs, [...RAIL], 'tickets'), 'tickets')
  assert.deepEqual(unplacedErrors(errs, 'tickets'), ['Additional Info: This field is too long (at most 4000 characters).'])
})

test('page-style refusals are on screen at every step', () => {
  assert.deepEqual(unplacedErrors([{ field: 'pageLook', message: 'Choose Light or Dark.' }], 'tickets'), [])
})
