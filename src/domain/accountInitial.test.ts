import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { accountInitial } from './accountInitial.ts'

describe('the letter in the account circle (§12.66)', () => {
  test('the first letter of the local part, in capitals', () => {
    assert.equal(accountInitial('daaliyah@example.com'), 'D')
    assert.equal(accountInitial('ADA@example.com'), 'A')
  })

  test('the domain is never used', () => {
    assert.equal(accountInitial('@example.com'), null)
  })

  test('leading punctuation is skipped, not shown', () => {
    assert.equal(accountInitial('.daaliyah@example.com'), 'D')
    assert.equal(accountInitial('_d@example.com'), 'D')
    assert.equal(accountInitial('+tag@example.com'), 'T')
  })

  test('a digit counts, because an address may begin with one', () => {
    assert.equal(accountInitial('7bridges@example.com'), '7')
  })

  test('a non-Latin initial survives', () => {
    assert.equal(accountInitial('ярослав@example.com'), 'Я')
  })

  test('an address with no @ is still an address', () => {
    assert.equal(accountInitial('daaliyah'), 'D')
  })

  test('no email, no letter - an organizer who signed in by phone', () => {
    assert.equal(accountInitial(null), null)
    assert.equal(accountInitial(undefined), null)
    assert.equal(accountInitial(''), null)
    assert.equal(accountInitial('   '), null)
  })
})
