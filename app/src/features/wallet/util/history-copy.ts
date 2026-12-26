import { formatUsdc } from '@kite/sdk'

import type { Entry } from '@/features/match/util/match-book'

/** What happened, in a few words. `open` is whether the chat still holds the money. */
export const entryTitle = (entry: Entry, name: string, open: boolean) => {
  switch (entry.kind) {
    case 'deposit':
      return 'Deposit'
    case 'withdrawal':
      return 'Withdrawal'
    case 'held':
      return open ? `Match with ${name}, held` : `Match with ${name}`
    case 'keptGoing':
      return `Kept going with ${name}`
    case 'goodbye':
      return `Goodbye to ${name}`
    case 'wentQuiet':
      return `${name} went quiet`
  }
}

export const signed = (amount: bigint) => (amount < 0n ? `−$${formatUsdc(-amount)}` : `+$${formatUsdc(amount)}`)
