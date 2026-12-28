import assert from 'node:assert/strict'
import { test } from 'node:test'

import { plainWords, Refused, saidNo, turnWords } from './words.ts'

test("a person never reads the backend's own words", () => {
  assert.equal(
    plainWords(new Error('the contract refused: HostError: Error(Contract, #7)')),
    'Something went wrong on our side. Please try again.',
  )
  assert.equal(
    turnWords(new Error('the contract refused: HostError: Error(Contract, #4)')),
    'Time ran out on this chat.',
  )
  // The token says #10 when an account is short, so outside a turn it must not read as an answered one.
  const short = new Error('the contract refused: HostError: Error(Contract, #10)')
  assert.equal(turnWords(short), 'This turn is already answered.')
  assert.equal(plainWords(short), 'Something went wrong on our side. Please try again.')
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
