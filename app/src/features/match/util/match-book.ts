import { formatUsdc, other, payout, type Match, type MatchResponse, type Rule, type Side } from '@kite/sdk'

// Shown until the backend has answered with the rule of the deployed contract.
export const RULE: Rule = { stake: 20_000_000n, window: 48 * 3600, goal: 10 }

/** Everywhere in the app you are this side, whichever side the chain has you on. `seenBy` turns a match around. */
export const YOU: Side = 'b'

/** A match as `who` sees it: the other person, and whether `who` put in the first stake. Null when it is not theirs. */
export const seenBy = (who: string, m: MatchResponse): { personId: string; opened: boolean; match: Match } | null => {
  if (m.a !== who && m.b !== who) return null
  const { deadline, repliesA, repliesB, state, turn } = m
  return m.b === who
    ? { personId: m.a, opened: false, match: { state, turn, deadline, repliesA, repliesB } }
    : {
        personId: m.b,
        opened: true,
        match: { state, turn: other(turn), deadline, repliesA: repliesB, repliesB: repliesA },
      }
}

/** `pending` marks your words while their reply is on its way to the chain. */
export type Message = { from: Side; text: string; pending?: true }

/** `id` is the match number on the chain. */
export type Chat = { personId: string; id: number; match: Match; messages: Message[] }

/** One time your money moved. The kinds after `held` are the ways a stake comes back. */
export type Entry =
  | { kind: 'deposit' | 'withdrawal'; amount: bigint }
  | { kind: 'held' | 'keptGoing' | 'goodbye' | 'wentQuiet' | 'nobodyCame'; amount: bigint; personId: string }

export type Book = {
  balance: bigint
  chats: Chat[]
  /** Newest first. Money that left your balance is below zero. */
  history: Entry[]
  record: { goodbyes: number; keptGoing: number; vanished: number; chats: number }
}

/** Which sample person a match on the chain was opened for. */
export type Label = { personId: string; id: number }

export const usdc = (amount: bigint) => formatUsdc(amount).replace(/\.00$/, '')

export const repliesToGo = (match: Match, rule: Rule) =>
  Math.max(0, rule.goal - match.repliesA) + Math.max(0, rule.goal - match.repliesB)

export const chatWith = (book: Book, personId: string) => book.chats.find((chat) => chat.personId === personId)

export const openChats = (book: Book) => book.chats.filter((chat) => chat.match.state === 'open')

/** Your stake is still in it: you talk, or you wait for the other person to join. */
export const holdsStake = ({ state }: Match) => state === 'open' || state === 'waiting'

/** How much of a photo is still hidden in blind mode: all of it before the first reply, none after the last. */
export const hiddenShare = (match: Match | undefined, rule: Rule) =>
  match ? repliesToGo(match, rule) / (rule.goal * 2) : 1

export const canWrite = (match: Match, now: number) => match.state === 'open' && now <= match.deadline

/** What a closed match did to your money, or null while it is open or when you lost your stake. */
export const outcome = (match: Match, personId: string, rule: Rule): Entry | null => {
  const amount = payout(match, rule)[YOU]
  if (match.state === 'returned') return { kind: 'keptGoing', amount, personId }
  if (match.state === 'ended') return { kind: 'goodbye', amount, personId }
  // Only a match you opened yourself is ever kept while it waits.
  if (match.state === 'expired') return { kind: 'nobodyCame', amount: rule.stake, personId }
  return match.state === 'forfeited' && amount > 0n ? { kind: 'wentQuiet', amount, personId } : null
}

const same = (a: Match, b: Match) =>
  a.state === b.state &&
  a.turn === b.turn &&
  a.deadline === b.deadline &&
  a.repliesA === b.repliesA &&
  a.repliesB === b.repliesB

/**
 * Puts what the chain says about one match into the book, with the answers and money that follow from it. `lines` is what
 * a sample person answers; the words of a real one come from the backend instead, see `heard`.
 */
export const advance = (book: Book, id: number, next: Match, lines: string[] | null, rule: Rule): Book => {
  const chat = book.chats.find((c) => c.id === id)
  if (!chat) return book
  const before = chat.match
  // Reads can arrive out of order; an older one must not replay answers or money, or undo the join.
  if (!holdsStake(before) || next.state === 'waiting') return book
  if (next.repliesA + next.repliesB < before.repliesA + before.repliesB) return book
  // The same book back means nothing to draw and nothing to save.
  if (same(before, next)) return book
  // Each reply the sample person made on the chain shows as their next line.
  const said = lines
    ? Array.from({ length: next.repliesA - before.repliesA }, (_, i) => lines[before.repliesA + i] ?? '👋')
    : []
  const messages = [...chat.messages, ...said.map((text) => ({ from: 'a' as const, text }))]
  const closed = next.state !== 'open' ? outcome(next, chat.personId, rule) : null
  return {
    ...book,
    // Nobody came, so there is no chat to look back on, and the two of you can try again.
    chats:
      next.state === 'expired'
        ? book.chats.filter((c) => c.id !== id)
        : book.chats.map((c) => (c.id === id ? { ...c, match: next, messages } : c)),
    history: closed ? [closed, ...book.history] : book.history,
  }
}

/** The words of a real chat are the backend's. What you are sending right now stays below them. */
export const heard = (book: Book, id: number, messages: Message[]): Book => {
  const chat = book.chats.find((c) => c.id === id)
  if (!chat) return book
  // One of these landed when the backend has those same words once more than was settled before.
  const times = (all: Message[], text: string) =>
    all.filter((m) => m.from === YOU && !m.pending && m.text === text).length
  const landed = new Map<string, number>()
  const next = [
    ...messages,
    ...chat.messages.filter(({ pending, text }) => {
      if (!pending) return false
      const left = landed.get(text) ?? times(messages, text) - times(chat.messages, text)
      landed.set(text, left - 1)
      return left <= 0
    }),
  ]
  if (JSON.stringify(next) === JSON.stringify(chat.messages)) return book
  return { ...book, chats: book.chats.map((c) => (c.id === id ? { ...c, messages: next } : c)) }
}

/** A match with someone real that holds your stake gets its chat, which takes the place of an older one with them. */
export const adoptReal = (
  book: Book,
  staked: { id: number; match: Match; opened: boolean; personId: string }[],
  rule: Rule,
): Book =>
  staked.reduce((b, { id, match, opened, personId }) => {
    if (!holdsStake(match) || (match.state === 'waiting' && !opened) || b.chats.some((c) => c.id === id)) return b
    return {
      ...b,
      chats: [{ personId, id, match, messages: [] }, ...b.chats.filter((c) => c.personId !== personId)],
      history: [{ kind: 'held', amount: -rule.stake, personId }, ...b.history],
    }
  }, book)

/**
 * Gives every match your stake is in a chat, so the chain decides what you hold and not this phone's notes.
 * A match keeps the person it was opened for; one this phone never noted gets the next person in `spare`.
 */
export const adopt = (
  book: Book,
  staked: { id: number; match: Match }[],
  label: Label | null,
  spare: string[],
  rule: Rule,
): Book =>
  staked.reduce((b, { id, match }) => {
    // No stake of yours is in a match you have not joined, or in one that ran out before you did.
    if (match.state === 'waiting' || match.state === 'expired') return b
    if (b.chats.some((c) => c.id === id)) return b
    const named = label?.id === id && !chatWith(b, label.personId) ? label.personId : undefined
    const personId = named ?? spare.find((p) => !chatWith(b, p))
    if (!personId) return b
    // Added as open first, so a match that already closed goes through the same ending as any other.
    const fresh: Match = { ...match, state: 'open' }
    const held: Book = {
      ...b,
      chats: [{ personId, id, match: fresh, messages: [] }, ...b.chats],
      history: [{ kind: 'held', amount: -rule.stake, personId }, ...b.history],
    }
    return advance(held, id, match, [], rule)
  }, book)
