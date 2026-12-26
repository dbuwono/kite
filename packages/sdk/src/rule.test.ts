import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  canClaim,
  canReply,
  canSayGoodbye,
  formatUsdc,
  parseUsdc,
  typedUsdc,
  payout,
  reply,
  type Match,
  type Rule,
} from './rule.ts'

const rule: Rule = { stake: 20_000_000n, window: 48 * 3600, goal: 2 }
const open = (over: Partial<Match> = {}): Match => ({
  state: 'open',
  turn: 'b',
  deadline: 1000,
  repliesA: 0,
  repliesB: 0,
  ...over,
})

test('a reply flips the turn and restarts the clock', () => {
  const next = reply(open(), 'b', 500, rule)
  assert.deepEqual(next, { state: 'open', turn: 'a', deadline: 500 + rule.window, repliesA: 0, repliesB: 1 })
})

test('only the side on the clock may reply, and only in time', () => {
  assert.equal(canReply(open(), 'a', 500), false)
  assert.equal(canReply(open(), 'b', 1001), false)
  assert.throws(() => reply(open(), 'a', 500, rule))
})

test('both stakes return once each side reached the goal', () => {
  const match = reply(open({ turn: 'a', repliesA: 1, repliesB: 2 }), 'a', 500, rule)
  assert.equal(match.state, 'returned')
  assert.deepEqual(payout(match, rule), { a: rule.stake, b: rule.stake })
})

test('silence past the deadline pays both stakes to the side left waiting', () => {
  const match = open({ turn: 'a' })
  assert.equal(canClaim(match, 1000), false)
  assert.equal(canClaim(match, 1001), true)
  assert.deepEqual(payout({ ...match, state: 'forfeited' }, rule), { a: 0n, b: rule.stake * 2n })
})

test('the side on the clock cannot say goodbye after it ran out', () => {
  assert.equal(canSayGoodbye(open(), 'b', 1001), false)
  assert.equal(canSayGoodbye(open(), 'a', 1001), true)
  assert.equal(canSayGoodbye(open(), 'b', 999), true)
})

test('USDC amounts print with two decimals', () => {
  assert.equal(formatUsdc(20_000_000n), '2.00')
  assert.equal(formatUsdc(5_000_000n), '0.50')
})

test('an amount is read the way a person types it, or not at all', () => {
  assert.equal(parseUsdc('2'), 20_000_000n)
  assert.equal(parseUsdc(' 2.5 '), 25_000_000n)
  assert.equal(parseUsdc('0.0000001'), 1n)
  for (const bad of ['', '.5', '2.', '1,5', '-1', '1e3', '0.00000001']) assert.equal(parseUsdc(bad), null)
})

test('the whole amount is typed with nothing left behind, and reads back the same', () => {
  assert.equal(typedUsdc(20_000_000n), '2.00')
  assert.equal(typedUsdc(19_999_999n), '1.9999999')
  assert.equal(typedUsdc(50_000n), '0.005')
  for (const amount of [0n, 1n, 50_000n, 19_999_999n, 123_456_789_000n])
    assert.equal(parseUsdc(typedUsdc(amount)), amount)
})
