import { canClaim, canReply, type Call, type Match, type Rule } from '@kite/sdk'
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'

import { useAccount } from '@/features/account/account-provider'
import { api, Refused } from '@/features/chain/api'
import { personOf } from '@/features/people/people'
import { deckOrder } from '@/features/people/sample-people'
import { useToast } from '@/ui/ui-toast'

import { adopt, advance, canWrite, chatWith, hiddenShare, RULE, YOU, type Book, type Label } from '../util/match-book'
import { readMatches, writeMatches } from './match-store'

const seconds = () => Math.floor(Date.now() / 1000)
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const words = (e: unknown) => (e instanceof Error ? e.message : String(e))

const SYNC_MS = 15_000

const empty: Book = { balance: 0n, chats: [], history: [], record: { goodbyes: 0, keptGoing: 0, vanished: 0 } }

type Store = {
  /** Photos of other people start blurred and clear with every reply. */
  blind: boolean
  setBlind: (blind: boolean) => void
  /** How blurred this person's photo is now, 0 to 1. */
  blurOf: (personId: string) => number
  book: Book
  /** The stake, the window and the goal of the contract the app is talking to. */
  rule: Rule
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

type Setup = { contract: string; rule: Rule }

export function MatchProvider({ children }: { children: ReactNode }) {
  const { address, sign } = useAccount()
  const toast = useToast()
  const [blind, setBlind] = useState(false)
  const [now, setNow] = useState(seconds)
  // The provider is keyed by account, so this reads the right person's notes once.
  const [saved] = useState(() => (address ? readMatches(address) : null))
  const [book, setBook] = useState<Book>(() => ({
    ...empty,
    balance: saved?.balance ?? 0n,
    chats: saved?.chats ?? [],
    history: saved?.history ?? [],
  }))
  const [label, setLabel] = useState<Label | null>(saved?.label ?? null)
  const [setup, setSetup] = useState<Setup | null>(null)
  const [joining, setJoining] = useState(false)
  // Replies on their way to the chain, so a second message in the same turn stays only a message.
  const replying = useRef(new Set<string>())
  const busy = useRef({ sending: false, adding: false, offline: false })
  // Money decisions are made across awaits, where the state of the last render is already old. These are never old.
  const live = useRef({ book, label, setup })

  const change = (edit: (b: Book) => Book) => {
    const next = edit(live.current.book)
    if (next === live.current.book) return
    live.current.book = next
    setBook(next)
  }

  const save = () => {
    if (!address) return
    const { book: b, label: l, setup: s } = live.current
    writeMatches(address, {
      contract: s?.contract ?? saved?.contract,
      balance: b.balance,
      chats: b.chats,
      history: b.history,
      label: l,
    })
  }

  /** Written at once, before the stake goes in: it is what names the chat if the answer to the join is lost. */
  const note = (next: Label | null) => {
    live.current.label = next
    setLabel(next)
    save()
  }

  const configure = async () => {
    if (live.current.setup) return live.current.setup
    const config = await api.config()
    if (!config.contractId) throw new Error('Kite has no contract to talk to yet')
    const next = {
      contract: config.contractId,
      rule: { stake: BigInt(config.stake), window: config.windowSeconds, goal: config.goal },
    }
    // Match numbers start again with every contract, so notes from another one would follow strangers' matches.
    if (saved?.contract && saved.contract !== next.contract) {
      change((b) => ({ ...b, chats: [], history: [] }))
      note(null)
    }
    live.current.setup = next
    setSetup(next)
    return next
  }

  const refreshAccount = async (who: string) => {
    let account = await api.account(who)
    // A payout the backend failed to send on is asked for again here.
    if (BigInt(account.owed) > 0n && (await api.withdraw(who).catch(() => null))) account = await api.account(who)
    const { balance, record: r } = { balance: BigInt(account.balance), record: account.record }
    change((b) =>
      b.balance === balance &&
      b.record.goodbyes === r.goodbyes &&
      b.record.keptGoing === r.keptGoing &&
      b.record.vanished === r.vanished
        ? b
        : { ...b, balance, record: r },
    )
  }

  /** Asks the chain which matches hold a stake of this account and gives each one a chat. */
  const find = async (who: string, rule: Rule) => {
    const mine = await api.matchesOf(who)
    // Read after the answer, so a match renamed while the request was out gets its new name.
    const named = live.current.label
    const staked = mine.filter((m) => m.state === 'open').map((m) => ({ id: m.id, match: plain(m) }))
    const listed = !!named && mine.some((m) => m.id === named.id)
    if (named && !listed) {
      // Closed matches are not listed. This one is read by number, so how it ended is still shown.
      const m = await api.match(named.id)
      if (m.b === who && m.state !== 'expired') staked.push({ id: m.id, match: plain(m) })
    }
    change((b) => adopt(b, staked, named, deckOrder, rule))
    const waiting = !!named && mine.some((m) => m.id === named.id && m.state === 'waiting')
    if (named && !waiting && live.current.label?.id === named.id) note(null)
  }

  const sync = async (who: string, chat: { id: number; personId: string }, rule: Rule) => {
    let found = await api.match(chat.id)
    // A number alone does not make a match yours.
    if (found.b !== who) return null
    if (canClaim(found, seconds())) {
      // Anyone may settle a match whose clock ran out, so the app does it as soon as it sees one.
      await api.claim(chat.id).catch(() => null)
      found = await api.match(chat.id)
    } else if (found.state === 'open' && found.turn !== YOU) {
      api.nudge(chat.id).catch(() => null)
    }
    const match = plain(found)
    change((b) => advance(b, chat.id, match, personOf(chat.personId)?.lines ?? [], rule))
    return match
  }

  const refresh = async (who: string) => {
    // The screens count in hours, so a minute is fine and spares a redraw every pass.
    setNow((n) => (seconds() - n >= 60 ? seconds() : n))
    const { rule } = await configure()
    await find(who, rule)
    const open = live.current.book.chats.filter((c) => c.match.state === 'open')
    // One match that cannot be read must not stop the others or the balance.
    await Promise.allSettled([...open.map((c) => sync(who, c, rule)), refreshAccount(who)])
  }

  useEffect(() => {
    if (!address) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let running = false
    let stopped = false
    // One pass at a time, and the next is counted from the end of this one, so a slow network cannot pile them up.
    const pass = async () => {
      if (running || stopped) return
      running = true
      await refresh(address).then(
        () => (busy.current.offline = false),
        (e) => {
          if (!busy.current.offline) toast({ detail: words(e), title: 'Kite is out of reach' })
          busy.current.offline = true
        },
      )
      running = false
      if (!stopped && AppState.currentState === 'active') timer = setTimeout(pass, SYNC_MS)
    }
    const watch = AppState.addEventListener('change', (state) => {
      clearTimeout(timer)
      if (state === 'active') void pass()
    })
    void pass()
    return () => {
      stopped = true
      clearTimeout(timer)
      watch.remove()
    }
    // `refresh` reads everything that changes through `live`, so the first one stays good.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address])

  useEffect(save, [address, saved, book.balance, book.chats, book.history, label, setup])

  /** One approved call: the backend builds it, this phone signs it, the backend pays for it and sends it. */
  const act = async (call: Call) => {
    const { entry, payload, validUntil } = await api.prepare(call)
    return api.submit({ ...call, entry, validUntil, signature: await sign(payload) })
  }

  const run = (job: () => Promise<unknown>) =>
    job()
      .catch((e) => toast({ detail: words(e), title: 'That did not go through' }))
      .finally(() => address && refreshAccount(address).catch(() => null))

  const rule = setup?.rule ?? RULE

  const store: Store = {
    blind,
    setBlind,
    blurOf: (personId) => (blind ? hiddenShare(chatWith(book, personId)?.match, rule) : 0),
    book,
    rule,
    now,
    joining,
    joinMatch: (personId) => {
      if (!address || joining || chatWith(book, personId)) return
      setJoining(true)
      run(async () => {
        const { rule: r } = await configure()
        // A stake that went in unseen gets its chat first, so it is never paid for twice.
        await find(address, r)
        if (chatWith(live.current.book, personId)) return
        // The house hands back an invitation it is still waiting on, whoever it was first shown as.
        const id = (await api.houseOpen(address)).result
        if (id === null) throw new Error('the match could not be opened')
        note({ personId, id })
        const found = await api.match(id)
        if (found.b !== address) throw new Error('that match is not yours')
        if (found.state === 'waiting') await act({ method: 'join', who: address, id })
        await find(address, r)
      }).finally(() => setJoining(false))
    },
    say: (personId, text) => {
      const chat = chatWith(book, personId)
      const said = text.trim()
      const time = seconds()
      if (!address || !chat || !said || !canWrite(chat.match, time)) return
      setNow(time)
      change((b) => ({
        ...b,
        chats: b.chats.map((c) =>
          c.id === chat.id ? { ...c, messages: [...c.messages, { from: YOU, text: said }] } : c,
        ),
      }))
      // Only the first message of your turn is the reply the clock waits for.
      if (!canReply(chat.match, YOU, time) || replying.current.has(personId)) return
      replying.current.add(personId)
      run(async () => {
        await act({ method: 'reply', who: address, id: chat.id, turn: chat.match.repliesB }).catch((e) => {
          // Left in place it would read as answered while the clock is still running on you.
          change((b) => ({
            ...b,
            chats: b.chats.map((c) => {
              const at = c.id === chat.id ? c.messages.findLastIndex((m) => m.from === YOU && m.text === said) : -1
              return at < 0 ? c : { ...c, messages: c.messages.filter((_, i) => i !== at) }
            }),
          }))
          throw e
        })
        // The sample person answers within a few ledgers.
        for (let tries = 0; tries < 12; tries++) {
          const match = await sync(address, chat, rule)
          if (!match || match.state !== 'open' || match.turn === YOU) break
          await wait(2500)
        }
      }).finally(() => replying.current.delete(personId))
    },
    goodbye: (personId, text, sent) => {
      const chat = chatWith(book, personId)
      if (!address || !chat) return
      run(async () => {
        await act({ method: 'goodbye', who: address, id: chat.id })
        sent()
        change((b) => ({
          ...b,
          chats: b.chats.map((c) => (c.id === chat.id ? { ...c, messages: [...c.messages, { from: YOU, text }] } : c)),
        }))
        await sync(address, chat, rule)
      })
    },
    deposit: () => {
      if (!address || busy.current.adding) return
      busy.current.adding = true
      run(async () => {
        await api.faucet(address)
        change((b) => ({ ...b, history: [{ kind: 'deposit', amount: rule.stake * 5n }, ...b.history] }))
        toast({ detail: 'Test money, on the test network', title: 'Money added' })
      }).finally(() => (busy.current.adding = false))
    },
    withdraw: async (to, amount) => {
      // Two transfers approved one after the other are both valid, so only one runs at a time.
      if (!address || busy.current.sending) return 'A withdrawal is already on its way'
      busy.current.sending = true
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
        change((b) => ({ ...b, history: [{ kind: 'withdrawal', amount: -amount }, ...b.history] }))
        return null
      } catch (e) {
        return words(e)
      } finally {
        busy.current.sending = false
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
