import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  cameBack,
  chatWith,
  held,
  join,
  matchesLeft,
  repliesToGo,
  RULE,
  sayGoodbye,
  send,
  usdc,
  type Book,
} from './match-book.ts'

const start: Book = { balance: 80_000_000n, chats: [], record: { goodbyes: 0, keptGoing: 0, vanished: 0 } }
const NOW = 1_000_000

test('joining moves one stake from the balance into the match', () => {
  const book = join(start, 'lin', NOW, RULE)
  assert.equal(usdc(book.balance), '6')
  assert.equal(usdc(held(book, RULE)), '2')
})

test('the balance pays for whole matches only', () => {
  assert.equal(matchesLeft(start, RULE), 4)
  assert.equal(matchesLeft({ ...start, balance: 39_999_999n }, RULE), 1)
})

test('what came back counts your own stakes and both stakes from a chat that went quiet', () => {
  const record = { goodbyes: 1, keptGoing: 2, vanished: 0 }
  const joined = join({ ...start, record }, 'lin', NOW, RULE)
  assert.equal(usdc(cameBack(joined, RULE)), '6')
  const quiet = (turn: 'a' | 'b'): Book => ({
    ...joined,
    chats: joined.chats.map((chat) => ({ ...chat, match: { ...chat.match, state: 'forfeited', turn } })),
  })
  assert.equal(usdc(cameBack(quiet('a'), RULE)), '10')
  assert.equal(usdc(cameBack(quiet('b'), RULE)), '6')
})

test('joining twice, or without enough money, changes nothing', () => {
  const book = join(start, 'lin', NOW, RULE)
  assert.equal(join(book, 'lin', NOW, RULE), book)
  const poor = { ...start, balance: 10_000_000n }
  assert.equal(join(poor, 'lin', NOW, RULE), poor)
})

test('more messages in one turn are sent but only the first one counts', () => {
  const first = send(join(start, 'lin', NOW, RULE), 'lin', 'b', 'Hi', NOW, RULE)
  let book = first
  for (let i = 0; i < RULE.goal * 2; i++) book = send(book, 'lin', 'b', 'And', NOW + 60, RULE)
  const chat = chatWith(book, 'lin')!
  assert.equal(chat.messages.length, 1 + RULE.goal * 2)
  // Same count, same turn and same clock as after the first message.
  assert.deepEqual(chat.match, chatWith(first, 'lin')!.match)
  assert.equal(book.balance, first.balance)
})

test('a message that is blank or too late is not sent', () => {
  const book = join(start, 'lin', NOW, RULE)
  assert.equal(send(book, 'lin', 'b', '   ', NOW, RULE), book)
  assert.equal(send(book, 'lin', 'b', 'Hi', NOW + RULE.window + 1, RULE), book)
})

test('ten replies each return the stake once and count as kept going', () => {
  let book = join(start, 'lin', NOW, RULE)
  for (let i = 0; i < RULE.goal; i++) {
    book = send(book, 'lin', 'b', 'Hi', NOW, RULE)
    book = send(book, 'lin', 'a', 'Hello', NOW, RULE)
  }
  const chat = chatWith(book, 'lin')!
  assert.equal(chat.match.state, 'returned')
  assert.equal(repliesToGo(chat.match, RULE), 0)
  assert.equal(book.balance, start.balance)
  assert.equal(book.record.keptGoing, 1)
  assert.equal(send(book, 'lin', 'b', 'More', NOW, RULE), book)
})

test('a goodbye returns the stake once', () => {
  const book = sayGoodbye(join(start, 'lin', NOW, RULE), 'lin', 'Take care!', NOW, RULE)
  assert.equal(book.balance, start.balance)
  assert.equal(book.record.goodbyes, 1)
  assert.equal(sayGoodbye(book, 'lin', 'Again', NOW, RULE), book)
})
