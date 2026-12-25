import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Match } from '@kite/sdk'

import {
  advance,
  chatWith,
  held,
  hiddenShare,
  join,
  repliesToGo,
  RULE,
  sayGoodbye,
  send,
  usdc,
  type Book,
} from './match-book.ts'

const start: Book = { balance: 80_000_000n, chats: [], history: [], record: { goodbyes: 0, keptGoing: 0, vanished: 0 } }
const NOW = 1_000_000
const kinds = (book: Book) => book.history.map(({ kind }) => kind)
const moved = (book: Book) => book.history.reduce((sum, { amount }) => sum + amount, 0n)

test('joining moves one stake from the balance into the match', () => {
  const book = join(start, 'lin', NOW, RULE)
  assert.equal(usdc(book.balance), '6')
  assert.equal(usdc(held(book, RULE)), '2')
})

test('blind mode hides all of a photo at first and clears a little with every reply', () => {
  assert.equal(hiddenShare(undefined, RULE), 1)
  let book = join(start, 'lin', NOW, RULE)
  assert.equal(hiddenShare(chatWith(book, 'lin')!.match, RULE), 1)
  book = send(book, 'lin', 'b', 'Hi', NOW, RULE)
  assert.equal(hiddenShare(chatWith(book, 'lin')!.match, RULE), 0.95)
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
  assert.equal(hiddenShare(chat.match, RULE), 0)
  assert.deepEqual(kinds(book), ['keptGoing', 'held'])
  assert.equal(moved(book), book.balance - start.balance)
  assert.equal(send(book, 'lin', 'b', 'More', NOW, RULE), book)
})

test('a goodbye returns the stake once', () => {
  const book = sayGoodbye(join(start, 'lin', NOW, RULE), 'lin', 'Take care!', NOW, RULE)
  assert.equal(book.balance, start.balance)
  assert.equal(book.record.goodbyes, 1)
  assert.deepEqual(kinds(book), ['goodbye', 'held'])
  assert.equal(moved(book), book.balance - start.balance)
  assert.equal(sayGoodbye(book, 'lin', 'Again', NOW, RULE), book)
})

test('a read that arrives late does not replay an answer or pay out twice', () => {
  const at = (repliesA: number, repliesB: number, state: Match['state'] = 'open'): Match => ({
    state,
    turn: 'b',
    deadline: 0,
    repliesA,
    repliesB,
  })
  const fresh: Book = {
    balance: 0n,
    chats: [{ personId: 'p', id: 1, match: at(0, 1), messages: [] }],
    history: [],
    record: { goodbyes: 0, keptGoing: 0, vanished: 0 },
  }
  const answered = advance(fresh, 'p', at(1, 1), ['hi', 'again'])
  assert.deepEqual(answered.chats[0]!.messages, [{ from: 'a', text: 'hi' }])
  assert.equal(advance(answered, 'p', at(0, 1), ['hi', 'again']), answered)
  assert.equal(advance(answered, 'p', at(1, 1), ['hi', 'again']).chats[0]!.messages.length, 1)
  const closed = advance(answered, 'p', at(1, 1, 'ended'), ['hi', 'again'])
  assert.equal(closed.history.length, 1)
  assert.equal(advance(closed, 'p', at(1, 1, 'ended'), ['hi', 'again']), closed)
  assert.deepEqual(advance(fresh, 'p', at(2, 2), ['hi']).chats[0]!.messages.at(-1), { from: 'a', text: '👋' })
})
