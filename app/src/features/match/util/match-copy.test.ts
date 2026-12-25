import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Match } from '@kite/sdk'

import { matchTerms, repliesLine, timeLeft } from './match-copy.ts'

const RULE = { stake: 20_000_000n, window: 48 * 3600, goal: 10 }
const match: Match = { state: 'open', turn: 'a', deadline: 7200, repliesA: 9, repliesB: 10 }

test('the match screen names the stake and the window of the rule it is given', () => {
  const terms = matchTerms(RULE, 'Lin')
  assert.match(terms, /You both put in \$2/)
  assert.match(terms, /48 hours/)
  assert.match(terms, /Lin gets yours/)
})

test('one reply and one hour are singular', () => {
  assert.equal(repliesLine(match, RULE), '1 more reply and you both get 2 USDC back')
  assert.equal(timeLeft(match, 3600), '1 hour left')
  assert.equal(timeLeft(match, 0), '2 hours left')
})
