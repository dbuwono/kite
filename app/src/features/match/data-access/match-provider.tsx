import { canClaim, canReply, type Call, type Match } from '@kite/sdk'
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react'

import { useAccount } from '@/features/account/account-provider'
import { api, Refused } from '@/features/chain/api'
import { personOf } from '@/features/people/people'
import { useToast } from '@/ui/ui-toast'

import { advance, canWrite, chatWith, hiddenShare, RULE, YOU, type Book, type Chat } from '../util/match-book'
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
  /** `sent` runs once the goodbye is on the chain. */
  goodbye: (personId: string, text: string, sent: () => void) => void
  /** Test money, while the app runs on a test network. */
  deposit: () => void
  /** Sends money to another account. Resolves to what went wrong, or null once it is on the chain. */
  withdraw: (to: string, amount: bigint) => Promise<string | null>
}

const MatchContext = createContext<Store | null>(null)

const plain = ({ state, turn, deadline, repliesA, repliesB }: Match): Match => ({
  state,
  turn,
  deadline,
  repliesA,
  repliesB,
})

export function MatchProvider({ children }: { children: ReactNode }) {
  const { address, sign } = useAccount()
  const toast = useToast()
  const [blind, setBlind] = useState(false)
  const [now, setNow] = useState(seconds)
  // The provider is keyed by account, so this reads the right person's chats once.
  const [saved] = useState(() => (address ? readMatches(address) : null))
  const [book, setBook] = useState<Book>(() => ({ ...empty, chats: saved?.chats ?? [], history: saved?.history ?? [] }))
  // Written before the stake goes in, so a join whose answer was lost is found again and not paid for twice.
  const [pending, setPending] = useState(saved?.pending ?? null)
  const [joining, setJoining] = useState(false)
  // Replies on their way to the chain, so a second message in the same turn stays only a message.
  const replying = useRef(new Set<string>())
  const latest = useRef(book)
  const sending = useRef(false)
  useEffect(() => {
    latest.current = book
  })

  const refreshAccount = async (who: string) => {
    let account = await api.account(who)
    // A payout the backend failed to send on is asked for again here.
    if (BigInt(account.owed) > 0n && (await api.withdraw(who).catch(() => null))) account = await api.account(who)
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
    setBook((b) => advance(b, chat.personId, match, personOf(chat.personId)?.lines ?? []))
    return match
  }

  const refresh = async (who: string) => {
    setNow(seconds())
    if (pending && !joining) await settle(who, pending, false).catch(() => null)
    // One match that cannot be read must not stop the others or the balance.
    await Promise.allSettled(latest.current.chats.filter((c) => c.match.state === 'open').map(sync))
    await refreshAccount(who)
  }

  /** Finishes a match the house opened for this person: joins it if asked to, and adds its chat once the stake is in. */
  const settle = async (who: string, { personId, id }: { personId: string; id: number }, join: boolean) => {
    let found = await api.match(id)
    if (found.b === who && found.state === 'waiting' && join) {
      await act({ method: 'join', who, id })
      found = await api.match(id)
    }
    if (found.b === who && found.state === 'waiting') return
    setPending(null)
    if (found.b !== who || found.state !== 'open') return
    const match = plain(found)
    setNow(seconds())
    setBook((b) =>
      chatWith(b, personId)
        ? b
        : {
            ...b,
            chats: [{ personId, id, match, messages: [] }, ...b.chats],
            history: [{ kind: 'held', amount: -RULE.stake, personId }, ...b.history],
          },
    )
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
    if (address) writeMatches(address, { chats: book.chats, history: book.history, pending })
  }, [address, book.chats, book.history, pending])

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
        let mine = pending
        if (!mine) {
          const id = (await api.houseOpen(address)).result
          if (id === null) throw new Error('the match could not be opened')
          mine = { personId, id }
          setPending(mine)
        }
        await settle(address, mine, true)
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
        await act({ method: 'reply', who: address, id, turn: chat.match.repliesB }).catch((e) => {
          // Left in place it would read as answered while the clock is still running on you.
          setBook((b) => ({
            ...b,
            chats: b.chats.map((c) => {
              const at =
                c.personId === personId ? c.messages.findLastIndex((m) => m.from === YOU && m.text === words) : -1
              return at < 0 ? c : { ...c, messages: c.messages.filter((_, i) => i !== at) }
            }),
          }))
          throw e
        })
        // The sample person answers within a few ledgers.
        for (let tries = 0; tries < 12; tries++) {
          const match = await sync({ ...chat, id })
          if (!match || match.state !== 'open' || match.turn === YOU) break
          await wait(2500)
        }
      }).finally(() => replying.current.delete(personId))
    },
    goodbye: (personId, text, sent) => {
      const chat = chatWith(book, personId)
      if (!address || !chat || chat.id === undefined) return
      const id = chat.id
      run(async () => {
        await act({ method: 'goodbye', who: address, id })
        sent()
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
    withdraw: async (to, amount) => {
      // Two transfers approved one after the other are both valid, so only one runs at a time.
      if (!address || sending.current) return 'A withdrawal is already on its way'
      sending.current = true
      try {
        const call = { method: 'send', who: address, to, amount: amount.toString() } as const
        const { entry, payload, validUntil } = await api.prepare(call)
        const signature = await sign(payload)
        try {
          await api.submit({ ...call, entry, validUntil, signature })
        } catch (e) {
          if (e instanceof Refused) throw e
          // The backend may still send it, so this is not a no.
          return 'We could not confirm it. Check your balance before you send again.'
        }
        setBook((b) => ({ ...b, history: [{ kind: 'withdrawal', amount: -amount }, ...b.history] }))
        return null
      } catch (e) {
        return e instanceof Error ? e.message : String(e)
      } finally {
        sending.current = false
        refreshAccount(address).catch(() => null)
      }
    },
  }

  return <MatchContext value={store}>{children}</MatchContext>
}

export function useMatches() {
  const store = use(MatchContext)
  if (!store) throw new Error('useMatches needs a MatchProvider above it')
  return store
}
