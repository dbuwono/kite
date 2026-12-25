import { createContext, use, useEffect, useState, type ReactNode } from 'react'

import { personOf } from '@/features/people/people'

import { chatWith, hiddenShare, join, RULE, sayGoodbye, send, YOU, type Book } from '../util/match-book'

const seconds = () => Math.floor(Date.now() / 1000)

const ANSWER_DELAY_MS = 1400

// Sample money and chats, held in memory. Nothing here is on the chain yet.
const sampleBook = (now: number): Book => ({
  balance: 80_000_000n,
  chats: [
    {
      personId: 'maya',
      match: { state: 'open', turn: 'a', deadline: now + 44 * 3600, repliesA: 3, repliesB: 4 },
      messages: [
        { from: 'a', text: 'I teach ceramics. Badly, on Mondays.' },
        { from: 'b', text: 'Tell me about the mug' },
      ],
    },
    {
      personId: 'sam',
      match: { state: 'forfeited', turn: 'a', deadline: now - 3600, repliesA: 2, repliesB: 3 },
      messages: [{ from: 'b', text: 'Still up for Thursday?' }],
    },
  ],
  history: [
    { kind: 'held', amount: -20_000_000n, personId: 'maya' },
    { kind: 'wentQuiet', amount: 40_000_000n, personId: 'sam' },
    { kind: 'held', amount: -20_000_000n, personId: 'sam' },
    { kind: 'deposit', amount: 80_000_000n },
  ],
  record: { goodbyes: 3, keptGoing: 12, vanished: 0 },
})

type Store = {
  /** Photos of other people start blurred and clear with every reply. */
  blind: boolean
  setBlind: (blind: boolean) => void
  /** How blurred this person's photo is now, 0 to 1. */
  blurOf: (personId: string) => number
  book: Book
  now: number
  joinMatch: (personId: string) => void
  say: (personId: string, text: string) => void
  goodbye: (personId: string, text: string) => void
}

const MatchContext = createContext<Store | null>(null)

export function MatchProvider({ children }: { children: ReactNode }) {
  const [blind, setBlind] = useState(false)
  const [now, setNow] = useState(seconds)
  const [book, setBook] = useState(() => sampleBook(seconds()))

  useEffect(() => {
    const timer = setInterval(() => setNow(seconds()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const answer = (personId: string) => {
    setNow(seconds())
    setBook((current) => {
      const match = chatWith(current, personId)?.match
      // One answer per turn, however many messages you sent.
      if (match?.turn !== 'a') return current
      const line = personOf(personId)?.lines[match.repliesA]
      return line ? send(current, personId, 'a', line, seconds(), RULE) : current
    })
  }

  const store: Store = {
    blind,
    setBlind,
    blurOf: (personId) => (blind ? hiddenShare(chatWith(book, personId)?.match, RULE) : 0),
    book,
    now,
    joinMatch: (personId) => {
      setNow(seconds())
      setBook((current) => join(current, personId, seconds(), RULE))
    },
    say: (personId, text) => {
      setNow(seconds())
      setBook((current) => send(current, personId, YOU, text, seconds(), RULE))
      setTimeout(() => answer(personId), ANSWER_DELAY_MS)
    },
    goodbye: (personId, text) => setBook((current) => sayGoodbye(current, personId, text, seconds(), RULE)),
  }

  return <MatchContext value={store}>{children}</MatchContext>
}

export function useMatches() {
  const store = use(MatchContext)
  if (!store) throw new Error('useMatches needs a MatchProvider above it')
  return store
}
