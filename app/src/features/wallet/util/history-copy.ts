import { formatUsdc } from '@kite/sdk'

import type { Entry } from '@/features/match/util/match-book'

export const entryTitle = (entry: Entry, name: string) => {
  switch (entry.kind) {
    case 'deposit':
      return 'Deposit'
    case 'withdrawal':
      return 'Withdrawal'
    case 'held':
      return `Matched with ${name}`
    case 'keptGoing':
      return `Kept going with ${name}`
    case 'goodbye':
      return `Goodbye to ${name}`
    case 'wentQuiet':
      return `${name} went quiet`
    case 'nobodyCame':
      return `${name} did not join`
  }
}

/** `chat`: whether the chat of a match still holds the money, or lost it. */
export const entryDetail = (entry: Entry, name: string, chat?: 'open' | 'lost') => {
  switch (entry.kind) {
    case 'deposit':
      return 'Added to your balance'
    case 'withdrawal':
      return 'Sent to the address you gave'
    case 'held':
      return chat === 'open' ? 'Held while you chat' : chat === 'lost' ? 'Lost: you went quiet' : 'Put in at the match'
    case 'keptGoing':
    case 'goodbye':
    case 'nobodyCame':
      return 'Your stake, returned'
    case 'wentQuiet':
      return `Yours back, plus ${name}'s`
  }
}

export const signed = (amount: bigint) => (amount < 0n ? `−$${formatUsdc(-amount)}` : `+$${formatUsdc(amount)}`)

export const explorerPage = (address: string, real: boolean) =>
  `https://stellar.expert/explorer/${real ? 'public' : 'testnet'}/account/${address}`
