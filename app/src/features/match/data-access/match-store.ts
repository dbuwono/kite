import { File, Paths } from 'expo-file-system'

import type { Chat, Entry } from '../util/match-book'

/** `pending` is a match the stake may already be in, before its chat exists. */
type Saved = { chats: Chat[]; history: Entry[]; pending?: { personId: string; id: number } | null }

// One file per account, so signing in as someone else never shows the last person's chats.
const saved = (address: string) => new File(Paths.document, `matches-${address}.json`)

// Amounts are whole numbers too large for JSON, so they travel as text.
const AMOUNT = /^-?\d+n$/

/** The messages and the history live on this phone only. The chain holds the matches themselves. */
export const readMatches = (address: string): Saved => {
  const file = saved(address)
  if (!file.exists) return { chats: [], history: [] }
  try {
    return JSON.parse(file.textSync(), (_, value) =>
      typeof value === 'string' && AMOUNT.test(value) ? BigInt(value.slice(0, -1)) : value,
    ) as Saved
  } catch {
    return { chats: [], history: [] }
  }
}

export const writeMatches = (address: string, data: Saved) =>
  saved(address).writeSync(JSON.stringify(data, (_, value) => (typeof value === 'bigint' ? `${value}n` : value)))
