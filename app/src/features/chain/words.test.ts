import assert from 'node:assert/strict'
import { test } from 'node:test'

import { plainWords, Refused, saidNo } from './words.ts'

test("a person never reads the backend's own words", () => {
  assert.equal(
    plainWords(new Error('the contract refused: HostError: Error(Contract, #7)')),
    'Something went wrong on our side. Please try again.',
  )
  assert.equal(
    plainWords(new Error('the contract refused: HostError: Error(Contract, #4)')),
    'Time ran out on this chat.',
  )
  assert.equal(
    plainWords(new Refused('this account cannot cover a stake yet')),
    'You do not have enough money for that.',
  )
  assert.equal(
    plainWords(new Error('Kite could not be reached, check your connection')),
    'No connection. Check your internet and try again.',
  )
})

test('only a refusal is a no', () => {
  assert.equal(saidNo(new Refused('no')), true)
  assert.equal(saidNo(new Error('timed out')), false)
})
