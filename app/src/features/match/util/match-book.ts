import { canReply, canSayGoodbye, formatUsdc, payout, reply, type Match, type Rule, type Side } from '@kite/sdk'

// Until the app reads /config from the backend, the rule is the one the contract is deployed with.
export const RULE: Rule = { stake: 20_000_000n, window: 48 * 3600, goal: 10 }

/** The other person opened the match, so the clock starts on you. */
export const YOU: Side = 'b'

export type Message = { from: Side; text: string }

/** `id` is the match number on the chain. Sample chats have none. */
export type Chat = { personId: string; id?: number; match: Match; messages: Message[] }

/** One time your money moved. `keptGoing`, `goodbye` and `wentQuiet` are the ways a stake comes back. */
export type Entry =
  | { kind: 'deposit' | 'withdrawal'; amount: bigint }
  | { kind: 'held' | 'keptGoing' | 'goodbye' | 'wentQuiet'; amount: bigint; personId: string }

/** Everything the screens show: your money, your chats and your record. */
export type Book = {
  balance: bigint
  chats: Chat[]
  /** Newest first. Money that left your balance is below zero. */
  history: Entry[]
  record: { goodbyes: number; keptGoing: number; vanished: number }
}

export const usdc = (amount: bigint) => formatUsdc(amount).replace(/\.00$/, '')

export const hoursLeft = (match: Match, now: number) => Math.max(0, Math.ceil((match.deadline - now) / 3600))

export const repliesToGo = (match: Match, rule: Rule) =>
  Math.max(0, rule.goal - match.repliesA) + Math.max(0, rule.goal - match.repliesB)

export const chatWith = (book: Book, personId: string) => book.chats.find((chat) => chat.personId === personId)

export const openChats = (book: Book) => book.chats.filter((chat) => chat.match.state === 'open')

export const held = (book: Book, rule: Rule) => rule.stake * BigInt(openChats(book).length)

/** How much of a photo is still hidden in blind mode: all of it before the first reply, none after the last. */
export const hiddenShare = (match: Match | undefined, rule: Rule) =>
  match ? repliesToGo(match, rule) / (rule.goal * 2) : 1

const withChat = (book: Book, next: Chat): Book => ({
  ...book,
  chats: book.chats.map((chat) => (chat.personId === next.personId ? next : chat)),
})

export const canJoin = (book: Book, personId: string, rule: Rule) =>
  book.balance >= rule.stake && !chatWith(book, personId)

/** You put in your stake. */
export const join = (book: Book, personId: string, now: number, rule: Rule): Book => {
  if (!canJoin(book, personId, rule)) return book
  const match: Match = { state: 'open', turn: YOU, deadline: now + rule.window, repliesA: 0, repliesB: 0 }
  return {
    ...book,
    balance: book.balance - rule.stake,
    chats: [{ personId, match, messages: [] }, ...book.chats],
    history: [{ kind: 'held', amount: -rule.stake, personId }, ...book.history],
  }
}

/** You can both write whenever the chat is open. Only the reply the clock waits for counts, see `send`. */
export const canWrite = (match: Match, now: number) => match.state === 'open' && now <= match.deadline

/** The first message of a turn is the reply: it counts and hands over the clock. Any other message is only a message. */
export const send = (book: Book, personId: string, side: Side, text: string, now: number, rule: Rule): Book => {
  const chat = chatWith(book, personId)
  const words = text.trim()
  if (!chat || !words || !canWrite(chat.match, now)) return book
  const match = canReply(chat.match, side, now) ? reply(chat.match, side, now, rule) : chat.match
  const next = withChat(book, { ...chat, match, messages: [...chat.messages, { from: side, text: words }] })
  if (match.state !== 'returned') return next
  const amount = payout(match, rule)[YOU]
  return {
    ...next,
    balance: next.balance + amount,
    history: [{ kind: 'keptGoing', amount, personId }, ...next.history],
    record: { ...next.record, keptGoing: next.record.keptGoing + 1 },
  }
}

export const sayGoodbye = (book: Book, personId: string, text: string, now: number, rule: Rule): Book => {
  const chat = chatWith(book, personId)
  if (!chat || !canSayGoodbye(chat.match, YOU, now)) return book
  const match: Match = { ...chat.match, state: 'ended' }
  const next = withChat(book, { ...chat, match, messages: [...chat.messages, { from: YOU, text }] })
  const amount = payout(match, rule)[YOU]
  return {
    ...next,
    balance: next.balance + amount,
    history: [{ kind: 'goodbye', amount, personId }, ...next.history],
    record: { ...next.record, goodbyes: next.record.goodbyes + 1 },
  }
}

/** What a closed match did to your money, or null while it is open or when you lost your stake. */
export const outcome = (match: Match, personId: string, rule: Rule): Entry | null => {
  const amount = payout(match, rule)[YOU]
  if (match.state === 'returned') return { kind: 'keptGoing', amount, personId }
  if (match.state === 'ended') return { kind: 'goodbye', amount, personId }
  return match.state === 'forfeited' && amount > 0n ? { kind: 'wentQuiet', amount, personId } : null
}

/** Puts what the chain says about one match into the book, with the answers and money that follow from it. */
export const advance = (book: Book, personId: string, next: Match, lines: string[]): Book => {
  const chat = chatWith(book, personId)
  if (!chat) return book
  const before = chat.match
  // Reads can arrive out of order; an older one must not replay answers or money.
  if (before.state !== 'open' || next.repliesA + next.repliesB < before.repliesA + before.repliesB) return book
  // Each reply the sample person made on the chain shows as their next line.
  const said = Array.from({ length: next.repliesA - before.repliesA }, (_, i) => lines[before.repliesA + i] ?? '👋')
  const messages = [...chat.messages, ...said.map((text) => ({ from: 'a' as const, text }))]
  const closed = next.state !== 'open' ? outcome(next, personId, RULE) : null
  return {
    ...book,
    chats: book.chats.map((c) => (c.personId === personId ? { ...c, match: next, messages } : c)),
    history: closed ? [closed, ...book.history] : book.history,
  }
}
