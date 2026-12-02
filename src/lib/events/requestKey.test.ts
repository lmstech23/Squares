import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { newRequestKey, createRequestKeyHolder } from './requestKey.ts'
import { requestKeyIsStrong } from '@/domain/draftToken'

// M1a slice B (12.52, ruling 9). The key is the draft's recovery credential, so
// two properties matter and both are asserted against the SERVER'S OWN
// strength test rather than a restatement of it: a generated key is accepted,
// and the same key is re-sent for every retry of one attempt.

describe('newRequestKey', () => {
  test('is strong by the server’s own rule', () => {
    for (let i = 0; i < 50; i++) {
      const key = newRequestKey()
      assert.ok(requestKeyIsStrong(key), `refused by the server: ${key}`)
    }
  })

  test('never repeats', () => {
    const keys = new Set(Array.from({ length: 200 }, () => newRequestKey()))
    assert.equal(keys.size, 200)
  })
})

describe('the holder', () => {
  test('mints once and returns the same key until retired - this is the retry', () => {
    const holder = createRequestKeyHolder()
    const first = holder.current()
    assert.equal(holder.current(), first)
    assert.equal(holder.current(), first)
  })

  test('holds nothing until it is asked', () => {
    let minted = 0
    const holder = createRequestKeyHolder(() => {
      minted += 1
      return `00000000-0000-4000-8000-00000000000${minted}`
    })
    assert.equal(holder.held(), false)
    assert.equal(minted, 0)
    holder.current()
    assert.equal(holder.held(), true)
    assert.equal(minted, 1)
  })

  test('retiring it starts a new attempt with a new key', () => {
    const holder = createRequestKeyHolder()
    const first = holder.current()
    holder.retire()
    assert.equal(holder.held(), false)
    const second = holder.current()
    assert.notEqual(second, first)
    assert.ok(requestKeyIsStrong(second))
  })

  test('each attempt is independent of every other', () => {
    const a = createRequestKeyHolder()
    const b = createRequestKeyHolder()
    assert.notEqual(a.current(), b.current())
  })
})
