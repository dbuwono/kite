import type { Book, Chat, Entry, Label } from './match-book.ts'

/** What this phone keeps. The chain holds the matches themselves; only the words and the history are ours alone. */
export type Saved = {
  /** The contract the notes belong to. Match numbers start again with every contract. */
  contract?: string
  /** The last balance read, so a start with no connection does not show zero. */
  balance?: bigint
  blind?: boolean
  chats: Chat[]
  history: Entry[]
  label?: Label | null
  /** The last record read, so a start with no connection does not show a clean one. */
  record?: Book['record']
}

// Amounts are whole numbers too large for JSON, so they travel as `{ n: "123" }`.
const big = (value: unknown): value is { n: string } =>
  !!value && typeof value === 'object' && Object.keys(value).join() === 'n'

export const pack = (data: Saved) =>
  JSON.stringify(data, (_, value) => (typeof value === 'bigint' ? { n: value.toString() } : value))

/** Anything unreadable counts as no notes: the stakes are found again on the chain. */
export const unpack = (text: string): Saved => {
  try {
    const data = JSON.parse(text, (key, value) =>
      big(value)
        ? BigInt(value.n)
        : // How amounts were written before; a message could be mistaken for one, so only amounts are read this way.
          key === 'amount' && typeof value === 'string' && /^-?\d+n$/.test(value)
          ? BigInt(value.slice(0, -1))
          : value,
    ) as Saved
    // Chats from before matches lived on the chain have no number and cannot be followed.
    // Words still on their way when the app stopped are asked for again, so what shows is what was really said.
    const chats = data.chats
      .filter((c) => typeof c.id === 'number' && !!c.match)
      .map((c) => ({ ...c, messages: c.messages.filter((m) => !m.pending) }))
    return { ...data, chats, history: data.history ?? [] }
  } catch {
    return { chats: [], history: [] }
  }
}
