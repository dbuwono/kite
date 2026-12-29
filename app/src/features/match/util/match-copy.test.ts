import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Match } from '@kite/sdk'

import { closedLine, matchTerms, cardLine, repliesLeft, timeLeft, timeLeftShort } from './match-copy.ts'

const RULE = { stake: 20_000_000n, window: 48 * 3600, goal: 10 }
const match: Match = { state: 'open', turn: 'a', deadline: 7200, repliesA: 9, repliesB: 10 }

test('the match screen names the stake and the window of the rule it is given', () => {
  const terms = matchTerms(RULE, 'Lin')
  assert.match(terms, /You each put in \$2/)
  assert.match(terms, /48 hours/)
  assert.match(terms, /Lin gets yours/)
})

test('one reply and one hour are singular', () => {
  assert.equal(repliesLeft(match, RULE), '1 more reply')
  assert.equal(timeLeft(match, 3600), '1 hour left')
  assert.equal(timeLeft(match, 0), '2 hours left')
})

test('the last minute and a half counts seconds, and never below zero', () => {
  assert.equal(timeLeft(match, 7200 - 89), '89 seconds left')
  assert.equal(timeLeft(match, 7200 - 1), '1 second left')
  assert.equal(timeLeft(match, 9000), '0 seconds left')
  assert.equal(timeLeftShort(match, 7200 - 45), '45s')
})

test('a window or a wait under an hour counts minutes, never zero hours', () => {
  assert.match(matchTerms({ ...RULE, window: 40 }, 'Lin'), /Reply within 1 minute, or Lin gets yours/)
  assert.equal(timeLeft(match, 7200 - 90), '2 minutes left')
  assert.equal(timeLeftShort(match, 7200 - 90), '2m')
  assert.equal(timeLeftShort(match, 0), '2h')
  assert.equal(timeLeft(match, 7200 - 3590), '1 hour left')
  assert.match(matchTerms({ ...RULE, window: 4000 }, 'Lin'), /Reply within 1 hour, or Lin gets yours/)
})

test('a closed match says where your stake went', () => {
  assert.equal(closedLine({ ...match, state: 'forfeited', turn: 'b' }, RULE, 'Lin'), 'Your $2 went to Lin')
  assert.equal(closedLine({ ...match, state: 'forfeited', turn: 'a' }, RULE, 'Lin'), '$4 came back to you')
  assert.equal(closedLine({ ...match, state: 'returned' }, RULE, 'Lin'), '$2 came back to you')
})

test('a card counts its reply rate over every closed chat, and one vanish keeps it under 100', () => {
  const record = { chats: 0, goodbyes: 0, keptGoing: 0, vanished: 0 }
  assert.equal(cardLine(record), 'New here')
  assert.equal(cardLine({ ...record, chats: 2, goodbyes: 1, keptGoing: 1 }), 'Replies 100% of the time')
  assert.equal(cardLine({ ...record, chats: 6, vanished: 1 }), 'Replies 83% of the time')
  assert.equal(cardLine({ ...record, chats: 200, keptGoing: 199, vanished: 1 }), 'Replies 99% of the time')
  assert.equal(cardLine({ ...record, chats: 50, vanished: 21 }), 'Replies 58% of the time')
  assert.equal(cardLine({ ...record, chats: 2, vanished: 2 }), 'Replies 0% of the time')
})
