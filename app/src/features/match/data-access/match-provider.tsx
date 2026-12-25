import { canClaim, canReply, type Call, type Match } from '@kite/sdk'
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react'

import { useAccount } from '@/features/account/account-provider'
import { api } from '@/features/chain/api'
import { personOf } from '@/features/people/people'
import { useToast } from '@/ui/ui-toast'

import { canWrite, chatWith, hiddenShare, outcome, RULE, YOU, type Book, type Chat } from '../util/match-book'
import { readMatches, writeMatches } from './match-store'

const seconds = () => Math.floor(Date.now() / 1000)
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const SYNC_MS = 15_000

const empty: Book = { balance: 0n, chats: [], history: [], record: { goodbyes: 0, keptGoing: 0, vanished: 0 } }

type Store = {
  /** Photos of other people start blurred and clear with every reply. */
  blind: boolean
  setBlind: (blind: boolean) => void
  /** How blurred this person's photo is now, 0 to 1. */
  blurOf: (personId: string) => number
  book: Book
  now: number
  /** True while a stake is on its way in. */
  joining: boolean
  joinMatch: (personId: string) => void
  say: (personId: string, text: string) => void
  goodbye: (personId: string, text: string) => void
  /** Test money, while the app runs on a test network. */
  deposit: () => void
}

const MatchContext = createContext<Store | null>(null)

const plain = ({ state, turn, deadline, repliesA, repliesB }: Match): Match => ({
  state,
  turn,
  deadline,
  repliesA,
  repliesB,
})

/** Puts what the chain says about one match into the book, with the answers and money that follow from it. */
const withMatch = (book: Book, personId: string, next: Match): Book => {
  const chat = chatWith(book, personId)
  if (!chat) return book
  const before = chat.match
  // Each reply the sample person made on the chain shows as their next line.
  const lines = personOf(personId)?.lines.slice(before.repliesA, next.repliesA) ?? []
  const messages = [...chat.messages, ...lines.map((text) => ({ from: 'a' as const, text }))]
  const closed = before.state === 'open' && next.state !== 'open' ? outcome(next, personId, RULE) : null
  return {
    ...book,
    chats: book.chats.map((c) => (c.personId === personId ? { ...c, match: next, messages } : c)),
    history: closed ? [closed, ...book.history] : book.history,
  }
}

export function MatchProvider({ children }: { children: ReactNode }) {
  const { address, sign } = useAccount()
  const toast = useToast()
  const [blind, setBlind] = useState(false)
  const [now, setNow] = useState(seconds)
  // The provider is keyed by account, so this reads the right person's chats once.
  const [book, setBook] = useState(() => (address ? { ...empty, ...readMatches(address) } : empty))
  const [joining, setJoining] = useState(false)
  // Replies on their way to the chain, so a second message in the same turn stays only a message.
  const replying = useRef(new Set<string>())
  const latest = useRef(book)
  useEffect(() => {
    latest.current = book
  })

  const refreshAccount = async (who: string) => {
    const account = await api.account(who)
    setBook((b) => ({ ...b, balance: BigInt(account.balance), record: account.record }))
  }

  const sync = async (chat: Chat) => {
    if (chat.id === undefined) return null
    let match = plain(await api.match(chat.id))
    if (canClaim(match, seconds())) {
      // Anyone may settle a match whose clock ran out, so the app does it as soon as it sees one.
      await api.claim(chat.id).catch(() => null)
      match = plain(await api.match(chat.id))
    } else if (match.state === 'open' && match.turn !== YOU) {
      api.nudge(chat.id).catch(() => null)
    }
    setBook((b) => withMatch(b, chat.personId, match))
    return match
  }

  const refresh = async (who: string) => {
    setNow(seconds())
    await Promise.all(latest.current.chats.filter((c) => c.match.state === 'open').map(sync))
    await refreshAccount(who)
  }

  useEffect(() => {
    if (!address) return
    const tick = () => void refresh(address).catch(() => null)
    const first = setTimeout(tick, 0)
    const timer = setInterval(tick, SYNC_MS)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address])

  useEffect(() => {
    if (address) writeMatches(address, { chats: book.chats, history: book.history })
  }, [address, book.chats, book.history])

  /** One approved call: the backend builds it, this phone signs it, the backend pays for it and sends it. */
  const act = async (call: Call) => {
    const { entry, payload, validUntil } = await api.prepare(call)
    return api.submit({ ...call, entry, validUntil, signature: await sign(payload) })
  }

  const run = (job: () => Promise<unknown>) =>
    job()
      .catch((e) => toast({ detail: e instanceof Error ? e.message : String(e), title: 'That did not go through' }))
      .finally(() => address && refreshAccount(address).catch(() => null))

  const store: Store = {
    blind,
    setBlind,
    blurOf: (personId) => (blind ? hiddenShare(chatWith(book, personId)?.match, RULE) : 0),
    book,
    now,
    joining,
    joinMatch: (personId) => {
      if (!address || joining || chatWith(book, personId)) return
      setJoining(true)
      run(async () => {
        const id = (await api.houseOpen(address)).result
        if (id === null) throw new Error('the match could not be opened')
        await act({ method: 'join', who: address, id })
        const match = plain(await api.match(id))
        setNow(seconds())
        setBook((b) => ({
          ...b,
          chats: [{ personId, id, match, messages: [] }, ...b.chats],
          history: [{ kind: 'held', amount: -RULE.stake, personId }, ...b.history],
        }))
      }).finally(() => setJoining(false))
    },
    say: (personId, text) => {
      const chat = chatWith(book, personId)
      const words = text.trim()
      const time = seconds()
      if (!address || !chat || chat.id === undefined || !words || !canWrite(chat.match, time)) return
      const id = chat.id
      setNow(time)
      setBook((b) => ({
        ...b,
        chats: b.chats.map((c) =>
          c.personId === personId ? { ...c, messages: [...c.messages, { from: YOU, text: words }] } : c,
        ),
      }))
      // Only the first message of your turn is the reply the clock waits for.
      if (!canReply(chat.match, YOU, time) || replying.current.has(personId)) return
      replying.current.add(personId)
      run(async () => {
        await act({ method: 'reply', who: address, id, turn: chat.match.repliesB })
        // The sample person answers within a few ledgers.
        for (let tries = 0; tries < 12; tries++) {
          const match = await sync({ ...chat, id })
          if (!match || match.state !== 'open' || match.turn === YOU) break
          await wait(2500)
        }
      }).finally(() => replying.current.delete(personId))
    },
    goodbye: (personId, text) => {
      const chat = chatWith(book, personId)
      if (!address || !chat || chat.id === undefined) return
      const id = chat.id
      run(async () => {
        await act({ method: 'goodbye', who: address, id })
        setBook((b) => ({
          ...b,
          chats: b.chats.map((c) =>
            c.personId === personId ? { ...c, messages: [...c.messages, { from: YOU, text }] } : c,
          ),
        }))
        await sync({ ...chat, id })
      })
    },
    deposit: () => {
      if (!address) return
      run(async () => {
        await api.faucet(address)
        setBook((b) => ({ ...b, history: [{ kind: 'deposit', amount: RULE.stake * 5n }, ...b.history] }))
        toast({ detail: 'Test money, on the test network', title: 'Money added' })
      })
    },
  }

  return <MatchContext value={store}>{children}</MatchContext>
}

export function useMatches() {
  const store = use(MatchContext)
  if (!store) throw new Error('useMatches needs a MatchProvider above it')
  return store
}
