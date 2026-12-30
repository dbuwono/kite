import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Match, MatchResponse } from '@kite/sdk'

import { adopt, adoptReal, advance, chatWith, heard, hiddenShare, RULE, seenBy, type Book } from './match-book.ts'
import { pack, unpack } from './saved.ts'

const at = (repliesA: number, repliesB: number, state: Match['state'] = 'open'): Match => ({
  state,
  turn: 'b',
  deadline: 0,
  repliesA,
  repliesB,
})
const empty: Book = {
  balance: 0n,
  chats: [],
  history: [],
  record: { chats: 0, goodbyes: 0, keptGoing: 0, vanished: 0 },
}
const kinds = (book: Book) => book.history.map(({ kind }) => kind)

test('blind mode hides all of a photo at first and clears a little with every reply', () => {
  assert.equal(hiddenShare(undefined, RULE), 1)
  assert.equal(hiddenShare(at(0, 0), RULE), 1)
  assert.equal(hiddenShare(at(0, 1), RULE), 0.95)
  assert.equal(hiddenShare(at(RULE.goal, RULE.goal), RULE), 0)
})

test('a read that arrives late does not replay an answer or pay out twice', () => {
  const fresh: Book = { ...empty, chats: [{ personId: 'p', id: 1, match: at(0, 1), messages: [] }] }
  const answered = advance(fresh, 1, at(1, 1), ['hi', 'again'], RULE)
  assert.deepEqual(answered.chats[0]!.messages, [{ from: 'a', text: 'hi' }])
  assert.equal(advance(answered, 1, at(0, 1), ['hi', 'again'], RULE), answered)
  const closed = advance(answered, 1, at(1, 1, 'ended'), ['hi', 'again'], RULE)
  assert.deepEqual(kinds(closed), ['goodbye'])
  assert.equal(advance(closed, 1, at(1, 1, 'ended'), ['hi', 'again'], RULE), closed)
  assert.deepEqual(advance(fresh, 1, at(2, 2), ['hi'], RULE).chats[0]!.messages.at(-1), { from: 'a', text: '👋' })
})

test('a read that changes nothing hands back the very same book', () => {
  const book: Book = { ...empty, chats: [{ personId: 'p', id: 1, match: at(1, 1), messages: [] }] }
  assert.equal(advance(book, 1, at(1, 1), [], RULE), book)
  assert.equal(advance(book, 9, at(5, 5), [], RULE), book)
})

test('what a closed match pays follows the rule it was handed, not the default', () => {
  const book: Book = { ...empty, chats: [{ personId: 'p', id: 1, match: at(1, 1), messages: [] }] }
  const closed = advance(book, 1, at(1, 1, 'ended'), [], { ...RULE, stake: 50_000_000n })
  assert.equal(closed.history[0]!.amount, 50_000_000n)
})

test('a match on the chain gets one chat, under the person it was opened for', () => {
  const staked = [{ id: 4, match: at(0, 0) }]
  const book = adopt(empty, staked, { personId: 'lin', id: 4 }, ['maya', 'lin'], RULE)
  assert.equal(chatWith(book, 'lin')!.id, 4)
  assert.deepEqual(book.history, [{ kind: 'held', amount: -RULE.stake, personId: 'lin' }])
  assert.equal(adopt(book, staked, { personId: 'lin', id: 4 }, ['maya', 'lin'], RULE), book)
})

test('a match this phone has no note of still gets a chat, with the next free person', () => {
  const known: Book = { ...empty, chats: [{ personId: 'maya', id: 1, match: at(0, 0), messages: [] }] }
  const book = adopt(known, [{ id: 7, match: at(2, 2) }], { personId: 'lin', id: 99 }, ['maya', 'sam'], RULE)
  assert.equal(chatWith(book, 'sam')!.id, 7)
  assert.deepEqual(chatWith(book, 'sam')!.match, at(2, 2))
  assert.equal(adopt(known, [{ id: 7, match: at(0, 0) }], null, ['maya'], RULE), known)
})

test('a match that closed before this phone saw it shows what happened to the stake', () => {
  const lost = adopt(empty, [{ id: 3, match: at(0, 0, 'forfeited') }], { personId: 'lin', id: 3 }, [], RULE)
  assert.equal(chatWith(lost, 'lin')!.match.state, 'forfeited')
  assert.deepEqual(kinds(lost), ['held'])
  const back = adopt(empty, [{ id: 3, match: at(0, 0, 'ended') }], { personId: 'lin', id: 3 }, [], RULE)
  assert.deepEqual(kinds(back), ['goodbye', 'held'])
})

test('saved notes come back as they were, amounts included', () => {
  const notes = {
    contract: 'C1',
    balance: 80_000_000n,
    chats: [{ personId: 'p', id: 1, match: at(1, 1), messages: [{ from: 'b' as const, text: '12n' }] }],
    history: [{ kind: 'held' as const, amount: -20_000_000n, personId: 'p' }],
    label: { personId: 'p', id: 1 },
    record: { keptGoing: 3, goodbyes: 2, vanished: 1, chats: 6 },
  }
  assert.deepEqual(unpack(pack(notes)), notes)
  assert.deepEqual(unpack('not json'), { chats: [], history: [] })
  assert.deepEqual(unpack(JSON.stringify({ chats: [{ personId: 'old' }], history: [] })).chats, [])
})

test('a match nobody has joined yet never becomes a chat, and an open chat never goes back to waiting', () => {
  for (const state of ['waiting', 'expired'] as const)
    assert.equal(adopt(empty, [{ id: 5, match: at(0, 0, state) }], { personId: 'lin', id: 5 }, ['lin'], RULE), empty)
  const book: Book = { ...empty, chats: [{ personId: 'p', id: 1, match: at(0, 0), messages: [] }] }
  assert.equal(advance(book, 1, at(0, 0, 'waiting'), [], RULE), book)
})

test('a person who already has a chat does not get a second one from a note', () => {
  const known: Book = { ...empty, chats: [{ personId: 'lin', id: 1, match: at(0, 0, 'ended'), messages: [] }] }
  const book = adopt(known, [{ id: 2, match: at(0, 0) }], { personId: 'lin', id: 2 }, ['lin', 'theo'], RULE)
  assert.equal(chatWith(book, 'theo')!.id, 2)
  assert.equal(book.chats.filter((c) => c.personId === 'lin').length, 1)
})

test('notes written before amounts had their own shape are still read', () => {
  const old = JSON.stringify({ chats: [], history: [{ kind: 'held', amount: '-20000000n', personId: 'p' }] })
  assert.equal(unpack(old).history[0]!.amount, -20_000_000n)
})

const onChain = (more: Partial<MatchResponse>): MatchResponse => ({
  id: 7,
  a: 'me',
  b: 'ana',
  state: 'open',
  turn: 'b',
  deadline: 5,
  repliesA: 2,
  repliesB: 3,
  ...more,
})

test('a match reads the same from either side, and a stranger sees none', () => {
  assert.deepEqual(seenBy('me', onChain({})), {
    personId: 'ana',
    opened: true,
    match: { state: 'open', turn: 'a', deadline: 5, repliesA: 3, repliesB: 2 },
  })
  assert.deepEqual(seenBy('ana', onChain({}))!.match, {
    state: 'open',
    turn: 'b',
    deadline: 5,
    repliesA: 2,
    repliesB: 3,
  })
  assert.equal(seenBy('eve', onChain({})), null)
})

test('the first stake shows as a chat that waits, and comes back when nobody joins', () => {
  const mine = { id: 7, ...seenBy('me', onChain({ state: 'waiting', repliesA: 0, repliesB: 0 }))! }
  const theirs = { id: 8, ...seenBy('me', onChain({ a: 'bo', b: 'me', state: 'waiting' }))! }
  const book = adoptReal(empty, [mine, theirs], RULE)
  // Theirs holds no money of yours yet.
  assert.deepEqual(
    book.chats.map((c) => c.personId),
    ['ana'],
  )
  assert.equal(adoptReal(book, [mine], RULE), book)
  const gone = advance(book, 7, { ...mine.match, state: 'expired' }, null, RULE)
  assert.deepEqual([gone.chats.length, kinds(gone)], [0, ['nobodyCame', 'held']])
  assert.equal(
    gone.history.reduce((sum, { amount }) => sum + amount, 0n),
    0n,
  )
})

test('real words come from the backend, and what is on its way stays until it is there', () => {
  const pending = { from: 'b', text: 'hey', pending: true } as const
  const book: Book = { ...empty, chats: [{ personId: 'ana', id: 7, match: at(1, 0), messages: [pending] }] }
  const hello = { from: 'a', text: 'hello' } as const
  const waiting = heard(book, 7, [hello])
  assert.deepEqual(waiting.chats[0]!.messages, [hello, pending])
  assert.equal(heard(waiting, 7, [hello]), waiting)
  const landed = heard(waiting, 7, [hello, { from: 'b', text: 'hey' }])
  assert.deepEqual(landed.chats[0]!.messages, [hello, { from: 'b', text: 'hey' }])
  assert.deepEqual(unpack(pack(waiting)).chats[0]!.messages, [hello])
  // A real person's reply never shows as the wave of a sample person.
  assert.deepEqual(advance(waiting, 7, at(2, 0), null, RULE).chats[0]!.messages, [hello, pending])
})

test('saying the same thing twice in a row keeps the second one until it is there', () => {
  const [ok, again] = [{ from: 'b', text: 'ok' } as const, { from: 'b', text: 'ok', pending: true } as const]
  const book: Book = { ...empty, chats: [{ personId: 'ana', id: 7, match: at(1, 1), messages: [ok, again] }] }
  assert.deepEqual(heard(book, 7, [ok]).chats[0]!.messages, [ok, again])
  assert.deepEqual(heard(book, 7, [ok, ok]).chats[0]!.messages, [ok, ok])
})

test('words that never arrived stay when later ones do', () => {
  const [one, two] = [{ from: 'b', text: 'one', pending: true } as const, { from: 'b', text: 'two' } as const]
  const messages = [one, { ...two, pending: true } as const]
  const book: Book = { ...empty, chats: [{ personId: 'ana', id: 7, match: at(1, 1), messages }] }
  assert.deepEqual(heard(book, 7, [two]).chats[0]!.messages, [two, one])
})
