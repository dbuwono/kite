import { formatUsdc, payout, type Match, type Rule, type Side } from '@kite/sdk'

// Shown until the backend has answered with the rule of the deployed contract.
export const RULE: Rule = { stake: 20_000_000n, window: 48 * 3600, goal: 10 }

/** The other person opened the match, so the clock starts on you. */
export const YOU: Side = 'b'

export type Message = { from: Side; text: string }

/** `id` is the match number on the chain. */
export type Chat = { personId: string; id: number; match: Match; messages: Message[] }

/** One time your money moved. `keptGoing`, `goodbye` and `wentQuiet` are the ways a stake comes back. */
export type Entry =
  | { kind: 'deposit' | 'withdrawal'; amount: bigint }
  | { kind: 'held' | 'keptGoing' | 'goodbye' | 'wentQuiet'; amount: bigint; personId: string }

export type Book = {
  balance: bigint
  chats: Chat[]
  /** Newest first. Money that left your balance is below zero. */
  history: Entry[]
  record: { goodbyes: number; keptGoing: number; vanished: number }
}

/** Which sample person a match on the chain was opened for. */
export type Label = { personId: string; id: number }

export const usdc = (amount: bigint) => formatUsdc(amount).replace(/\.00$/, '')

export const hoursLeft = (match: Match, now: number) => Math.max(0, Math.ceil((match.deadline - now) / 3600))

export const repliesToGo = (match: Match, rule: Rule) =>
  Math.max(0, rule.goal - match.repliesA) + Math.max(0, rule.goal - match.repliesB)

export const chatWith = (book: Book, personId: string) => book.chats.find((chat) => chat.personId === personId)

export const openChats = (book: Book) => book.chats.filter((chat) => chat.match.state === 'open')

/** How much of a photo is still hidden in blind mode: all of it before the first reply, none after the last. */
export const hiddenShare = (match: Match | undefined, rule: Rule) =>
  match ? repliesToGo(match, rule) / (rule.goal * 2) : 1

export const canWrite = (match: Match, now: number) => match.state === 'open' && now <= match.deadline

/** What a closed match did to your money, or null while it is open or when you lost your stake. */
export const outcome = (match: Match, personId: string, rule: Rule): Entry | null => {
  const amount = payout(match, rule)[YOU]
  if (match.state === 'returned') return { kind: 'keptGoing', amount, personId }
  if (match.state === 'ended') return { kind: 'goodbye', amount, personId }
  return match.state === 'forfeited' && amount > 0n ? { kind: 'wentQuiet', amount, personId } : null
}

const same = (a: Match, b: Match) =>
  a.state === b.state &&
  a.turn === b.turn &&
  a.deadline === b.deadline &&
  a.repliesA === b.repliesA &&
  a.repliesB === b.repliesB

/** Puts what the chain says about one match into the book, with the answers and money that follow from it. */
export const advance = (book: Book, id: number, next: Match, lines: string[], rule: Rule): Book => {
  const chat = book.chats.find((c) => c.id === id)
  if (!chat) return book
  const before = chat.match
  // Reads can arrive out of order; an older one must not replay answers or money, or undo the join.
  if (before.state !== 'open' || next.state === 'waiting') return book
  if (next.repliesA + next.repliesB < before.repliesA + before.repliesB) return book
  // The same book back means nothing to draw and nothing to save.
  if (same(before, next)) return book
  // Each reply the sample person made on the chain shows as their next line.
  const said = Array.from({ length: next.repliesA - before.repliesA }, (_, i) => lines[before.repliesA + i] ?? '👋')
  const messages = [...chat.messages, ...said.map((text) => ({ from: 'a' as const, text }))]
  const closed = next.state !== 'open' ? outcome(next, chat.personId, rule) : null
  return {
    ...book,
    chats: book.chats.map((c) => (c.id === id ? { ...c, match: next, messages } : c)),
    history: closed ? [closed, ...book.history] : book.history,
  }
}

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
