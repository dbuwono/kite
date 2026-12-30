import { canClaim, canReply, type Call, type Match, type Rule } from '@kite/sdk'
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'

import { useAccount } from '@/features/account/account-provider'
import { plainWords, Refused, saidNo, turnWords } from '@/features/chain/words'
import { matchable, personOf } from '@/features/people/people'
import { useWorld, type World } from '@/features/world/world-provider'
import { useToast } from '@/ui/ui-toast'

import {
  adopt,
  advance,
  canWrite,
  chatWith,
  hiddenShare,
  RULE,
  usdc,
  YOU,
  type Book,
  type Label,
} from '../util/match-book'
import { LAST_SECONDS } from '../util/match-copy'
import { reminders } from '../util/reminders'
import { readMatches, writeMatches } from './match-store'
import { useReminders } from './use-reminders'

const seconds = () => Math.floor(Date.now() / 1000)
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const SYNC_MS = 15_000

const empty: Book = {
  balance: 0n,
  chats: [],
  history: [],
  record: { chats: 0, goodbyes: 0, keptGoing: 0, vanished: 0 },
}

type Store = {
  /** Photos of other people start blurred and clear with every reply. */
  blind: boolean
  setBlind: (blind: boolean) => void
  /** How blurred this person's photo is now, 0 to 1. */
  blurOf: (personId: string) => number
  book: Book
  /** The stake, the window and the goal of the contract the app is talking to. */
  rule: Rule
  /** False until the backend has answered with that rule. Before then no amount may be shown as the stake. */
  ruleKnown: boolean
  now: number
  /** True while a stake is on its way in. */
  joining: boolean
  joinMatch: (personId: string) => void
  /** False when nothing was sent, so the screen keeps what was typed. `refused` hands the text back if the chain said no. */
  say: (personId: string, text: string, refused: (text: string) => void) => boolean
  /** The people a reply of yours is on its way to. */
  sending: string[]
  /** Resolves to what went wrong, or null once the goodbye is on the chain. */
  goodbye: (personId: string, text: string) => Promise<string | null>
  /** Test money, on a test network only. `done` runs once it has arrived. */
  addTestMoney: (done: () => void) => void
  /** True while that money is on its way. */
  adding: boolean
  /** True when the money is real, and null until the backend has said which network this is. */
  real: boolean | null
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

type Setup = { contract: string; real: boolean; rule: Rule }

export function MatchProvider({ children, world }: { children: ReactNode; world: World }) {
  const { api, hold } = useWorld()
  const { address, sign } = useAccount()
  const toast = useToast()
  const [now, setNow] = useState(seconds)
  // The provider is keyed by account and world, so this reads the right person's notes once.
  const [saved] = useState(() => (address ? readMatches(address, world) : null))
  const [book, setBook] = useState<Book>(() => ({
    ...empty,
    balance: saved?.balance ?? 0n,
    record: saved?.record ?? empty.record,
    chats: saved?.chats ?? [],
    history: saved?.history ?? [],
  }))
  const [label, setLabel] = useState<Label | null>(saved?.label ?? null)
  const [blind, setBlindState] = useState(saved?.blind ?? false)
  const [setup, setSetup] = useState<Setup | null>(null)
  const [joining, setJoining] = useState(false)
  const [adding, setAdding] = useState(false)
  const [sending, setSending] = useState<string[]>([])
  // Turns already answered, by match and reply count, so a second message in the same turn stays only a message.
  const replying = useRef(new Set<string>())
  const leaving = useRef(new Set<number>())
  const busy = useRef({ sending: false, adding: false, joining: false, offline: false })
  // Money decisions are made across awaits, where the state of the last render is already old. These are never old.
  const live = useRef({ blind, book, label, setup })

  const change = (edit: (b: Book) => Book) => {
    const next = edit(live.current.book)
    if (next === live.current.book) return
    live.current.book = next
    setBook(next)
  }

  const save = () => {
    if (!address) return
    const { blind: hide, book: b, label: l, setup: s } = live.current
    writeMatches(address, world, {
      contract: s?.contract ?? saved?.contract,
      balance: b.balance,
      blind: hide,
      chats: b.chats,
      history: b.history,
      label: l,
      record: b.record,
    })
  }

  const setBlind = (next: boolean) => {
    live.current.blind = next
    setBlindState(next)
    save()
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
    // Another call may have finished while this one waited; doing the rest twice would wipe what came after it.
    if (live.current.setup) return live.current.setup
    if (!config.contractId) throw new Error('Kite has no contract to talk to yet')
    const next = {
      contract: config.contractId,
      real: config.network === 'mainnet',
      rule: { stake: BigInt(config.stake), window: config.windowSeconds, goal: config.goal },
    }
    // Match numbers start again with every contract, so notes from another one would follow strangers' matches.
    // The stakes of this contract are found again on the chain; money that came in or went out did move.
    if (saved?.contract !== next.contract) {
      change((b) =>
        b.chats.length || b.record.chats || b.history.some((e) => 'personId' in e)
          ? { ...b, chats: [], history: b.history.filter((e) => !('personId' in e)), record: empty.record }
          : b,
      )
      if (live.current.label) note(null)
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
      b.record.chats === r.chats &&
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
    let waiting = !!named && mine.some((m) => m.id === named.id && m.state === 'waiting')
    if (named && !mine.some((m) => m.id === named.id)) {
      // Closed matches are not listed, so this one is read by number and how it ended is still shown.
      const m = await api.match(named.id)
      // The list can also be older than the match. Then the note is still the only thing that names it.
      if (m.b === who && m.state === 'waiting') waiting = true
      else if (m.b === who) staked.push({ id: m.id, match: plain(m) })
    }
    const before = live.current.book
    change((b) => adopt(b, staked, named, matchable, rule))
    // A new chat counts its time from now, not from the last pass.
    if (live.current.book !== before) setNow(seconds())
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
    // A minute is fine here and spares a redraw every pass; the last seconds of a turn have their own timer.
    setNow((n) => (seconds() - n >= 60 ? seconds() : n))
    const { rule } = await configure()
    const lost = await find(who, rule).then(
      () => null,
      (e: unknown) => e ?? new Error('the matches could not be read'),
    )
    const open = live.current.book.chats.filter((c) => c.match.state === 'open')
    // One read that fails must not stop the others or the balance.
    await Promise.allSettled([...open.map((c) => sync(who, c, rule)), refreshAccount(who)])
    if (lost) throw lost
  }

  useEffect(() => {
    const tick = setInterval(() => {
      const time = seconds()
      const closing = live.current.book.chats.some(
        ({ match }) => match.state === 'open' && Math.abs(match.deadline - time) <= LAST_SECONDS,
      )
      if (closing) setNow(time)
    }, 1000)
    return () => clearInterval(tick)
  }, [])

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
          if (!busy.current.offline)
            toast(
              saidNo(e)
                ? { detail: plainWords(e), title: 'Kite could not update' }
                : { detail: 'Kite will catch up when you are back online.', title: 'No connection' },
            )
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

  useEffect(save, [address, saved, book.balance, book.chats, book.history, book.record, label, setup, world])

  /** One approved call: the backend builds it, this phone signs it, the backend pays for it and sends it. */
  const act = async (call: Call) => {
    // Until it is submitted nothing has left the phone, so a failure up to here is a plain no.
    const ready = await api
      .prepare(call)
      .then(async (made) => ({ ...made, signature: await sign(made.payload) }))
      .catch((e) => {
        throw new Refused(e instanceof Error ? e.message : String(e))
      })
    return api.submit({ ...call, entry: ready.entry, validUntil: ready.validUntil, signature: ready.signature })
  }

  const run = (job: () => Promise<unknown>) =>
    hold(job)
      .catch((e) => toast({ detail: plainWords(e), title: 'That did not go through' }))
      .finally(() => address && refreshAccount(address).catch(() => null))

  const rule = setup?.rule ?? RULE
  useReminders(
    world === 'real' && !!address && !!setup,
    reminders(book.chats, rule, now, (id) => personOf(id)?.name ?? 'someone'),
  )

  const store: Store = {
    blind,
    setBlind,
    blurOf: (personId) => (blind ? hiddenShare(chatWith(book, personId)?.match, rule) : 0),
    book,
    rule,
    ruleKnown: setup !== null,
    real: setup?.real ?? null,
    now,
    joining,
    adding,
    sending,
    joinMatch: (personId) => {
      if (!address || busy.current.joining || chatWith(book, personId)) return
      busy.current.joining = true
      setJoining(true)
      run(async () => {
        const { rule: r } = await configure()
        // A stake that went in unseen gets its chat first, so it is never paid for twice.
        await find(address, r)
        if (chatWith(live.current.book, personId)) return
        // The house hands back an invitation it is still waiting on, whoever it was first shown as.
        const id = (await api.houseOpen(address)).result
        if (id === null) throw new Error('the match could not be opened')
        // An earlier join may have landed since the first look. The old note still names it, so look before renaming.
        await find(address, r)
        if (chatWith(live.current.book, personId)) return
        note({ personId, id })
        const found = await api.match(id)
        if (found.b !== address) throw new Error('that match is not yours')
        if (found.state === 'waiting') {
          try {
            await act({ method: 'join', who: address, id })
          } catch (e) {
            if (saidNo(e)) throw e
            // No answer is not a no: the stake may be in, and the chain says so.
            await find(address, r).catch(() => null)
            if (!chatWith(live.current.book, personId))
              toast({
                detail: 'Your chat shows up in Chats if it went through.',
                title: 'We could not confirm your match',
              })
            return
          }
        }
        // The stake is in by now. If this read fails, the regular pass finds the chat.
        await find(address, r).catch(() => null)
      }).finally(() => {
        busy.current.joining = false
        setJoining(false)
      })
    },
    say: (personId, text, refused) => {
      const chat = chatWith(book, personId)
      const said = text.trim()
      const time = seconds()
      setNow(time)
      if (!address || !chat || !said || !canWrite(chat.match, time)) return false
      change((b) => ({
        ...b,
        chats: b.chats.map((c) =>
          c.id === chat.id ? { ...c, messages: [...c.messages, { from: YOU, text: said }] } : c,
        ),
      }))
      // Only the first message of your turn is the reply the clock waits for.
      const turn = `${chat.id}:${chat.match.repliesB}`
      if (!canReply(chat.match, YOU, time) || replying.current.has(turn)) return true
      replying.current.add(turn)
      setSending((all) => [...all, personId])
      void hold(async () => {
        try {
          await act({ method: 'reply', who: address, id: chat.id, turn: chat.match.repliesB })
        } catch (e) {
          replying.current.delete(turn)
          if (!saidNo(e)) {
            // It may still land, so the message stays and the next pass says whose turn it is.
            return toast({
              detail: 'Check whose turn it is before you write again.',
              title: 'We could not confirm your reply',
            })
          }
          // Left in place it would read as answered while the clock is still running on you.
          change((b) => ({
            ...b,
            chats: b.chats.map((c) => {
              const at = c.id === chat.id ? c.messages.findLastIndex((m) => m.from === YOU && m.text === said) : -1
              return at < 0 ? c : { ...c, messages: c.messages.filter((_, i) => i !== at) }
            }),
          }))
          refused(said)
          // A no often means the chat moved on without this phone seeing it.
          configure()
            .then(({ rule: r }) => sync(address, chat, r))
            .catch(() => null)
          return toast({ detail: turnWords(e), title: 'Your reply was not sent' })
        } finally {
          setSending((all) => all.filter((id) => id !== personId))
          refreshAccount(address).catch(() => null)
        }
        // The reply is on the chain by now, so a read that fails from here on is not the reply's failure.
        try {
          const { rule: r } = await configure()
          // The sample person answers within a few ledgers.
          for (let tries = 0; tries < 12; tries++) {
            const match = await sync(address, chat, r)
            if (!match || match.state !== 'open' || match.turn === YOU) break
            await wait(2500)
          }
        } catch {
          // The regular pass picks it up.
        }
      })
      return true
    },
    goodbye: async (personId, text) => {
      const chat = chatWith(book, personId)
      if (!address || !chat) return 'This chat is no longer open.'
      // A sheet swiped away and opened again must not send a second goodbye behind the first.
      if (leaving.current.has(chat.id)) return 'Your goodbye is already on its way.'
      leaving.current.add(chat.id)
      try {
        await hold(() => act({ method: 'goodbye', who: address, id: chat.id }))
      } catch (e) {
        // Neither silence nor a no settles it: an earlier try may have landed, and the chain says so.
        const now = await api.match(chat.id).catch(() => null)
        if (now?.state !== 'ended') {
          configure()
            .then(({ rule: r }) => sync(address, chat, r))
            .catch(() => null)
          return saidNo(e) ? turnWords(e) : 'We could not confirm it. Check the chat before you try again.'
        }
      } finally {
        leaving.current.delete(chat.id)
        refreshAccount(address).catch(() => null)
      }
      change((b) => ({
        ...b,
        chats: b.chats.map((c) => (c.id === chat.id ? { ...c, messages: [...c.messages, { from: YOU, text }] } : c)),
      }))
      // The goodbye is on the chain by now; a slow read of the closed match must not hold the screen.
      hold(async () => sync(address, chat, (await configure()).rule)).catch(() => null)
      return null
    },
    addTestMoney: (done) => {
      if (!address || busy.current.adding) return
      busy.current.adding = true
      setAdding(true)
      run(async () => {
        const { rule: r } = await configure()
        await api.faucet(address)
        const amount = r.stake * 5n
        change((b) => ({ ...b, history: [{ kind: 'deposit', amount }, ...b.history] }))
        toast({ detail: 'Test money, for trying Kite', title: `$${usdc(amount)} added` })
        done()
      }).finally(() => {
        busy.current.adding = false
        setAdding(false)
      })
    },
    withdraw: async (to, amount) => {
      // Two transfers approved one after the other are both valid, so only one runs at a time.
      if (!address || busy.current.sending) return 'A withdrawal is already on its way'
      busy.current.sending = true
      const move = async () => {
        const call = { method: 'send', who: address, to, amount: amount.toString() } as const
        const { entry, payload, validUntil } = await api.prepare(call)
        const signature = await sign(payload)
        try {
          await api.submit({ ...call, entry, validUntil, signature })
        } catch (e) {
          if (saidNo(e)) throw e
          // The backend may still send it, so this is not a no.
          return 'We could not confirm it. Check your balance before you send again.'
        }
        change((b) => ({ ...b, history: [{ kind: 'withdrawal', amount: -amount }, ...b.history] }))
        return null
      }
      try {
        return await hold(move)
      } catch (e) {
        return plainWords(e)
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
