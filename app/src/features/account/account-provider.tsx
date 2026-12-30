import { PrivyProvider, usePrivy } from '@privy-io/expo'
import { useCreateWallet, useSignRawHash } from '@privy-io/expo/extended-chains'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'

import { Refused, signCallsWith, type Api } from '@/features/chain/api'
import { plainWords } from '@/features/chain/words'
import { dropReminders } from '@/features/match/data-access/use-reminders'
import { realApi, useWorld, type World } from '@/features/world/world-provider'

import { demoWallet } from './util/demo-wallet'

type Store = {
  /** False while the saved session is still being read. */
  ready: boolean
  signedIn: boolean
  /** Your Stellar account, once it can hold USDC. Null before that. */
  address: string | null
  /** Every account this person has here, one for each world. */
  accounts: string[]
  /** Why the account could not be made ready, in words that can be shown. */
  problem: string | null
  /** Signs 32 bytes, given and returned as hex. */
  sign: (payload: string) => Promise<string>
  logout: () => Promise<void>
  /** Deletes the account for good and signs out, or throws with the reason it may not go yet. */
  remove: () => Promise<void>
  retry: () => void
}

const AccountContext = createContext<Store | null>(null)

type Linked = { type?: string; chain_type?: string; address?: string }

const stellarOf = (user: { linked_accounts?: unknown[] } | null) =>
  ((user?.linked_accounts ?? []) as Linked[]).find((a) => a.type === 'wallet' && a.chain_type === 'stellar')?.address

const setUp = async (api: Api, who: string, sign: (who: string, payload: string) => Promise<string>) => {
  // Another call can get in between the two steps, and then the backend asks for both again.
  for (let tries = 0; tries < 3; tries++) {
    const setup = await api.setupPrepare(who)
    if (setup.ready) return who
    const sent = api.setupSubmit({ who, tx: setup.tx, tag: setup.tag, signature: await sign(who, setup.payload) })
    if (
      await sent
        .then(() => true)
        .catch((e) => (e instanceof Refused && e.message.includes('out of date') ? false : Promise.reject(e)))
    )
      return who
  }
  throw new Error('your account could not be set up, try again')
}

// Only in a development build: no sign-in, and the backend's stand-in account signs. Lets a script drive the app.
const STAND_IN = __DEV__ && process.env.EXPO_PUBLIC_TEST_ACCOUNT === '1'

function StandIn({ children }: { children: ReactNode }) {
  const { api, choose, world } = useWorld()
  const [found, setMade] = useState<{ world?: World | null; address?: string; problem?: string }>({})
  const made = found.world === world ? found : {}
  const [attempt, setAttempt] = useState(0)
  const demo = world === 'demo' ? demoWallet('stand-in') : null
  const sign = async (payload: string) => (demo ? demo.sign(payload) : (await api.testSign(payload)).signature)
  useEffect(() => {
    if (!world) return
    const find = async () => demo?.address ?? (await api.testAccount()).address
    find()
      .then((address) => setUp(api, address, (_, payload) => sign(payload)))
      .then(
        (address) => setMade({ world, address }),
        (e) => setMade({ world, problem: plainWords(e) }),
      )
    // Only another world, or asking again, starts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, attempt, world])
  const store: Store = {
    ready: true,
    signedIn: true,
    address: made.address ?? null,
    accounts: [demoWallet('stand-in').address, made.address ?? []].flat(),
    problem: made.problem ?? null,
    sign,
    logout: async () => {
      await dropReminders()
      choose(null)
    },
    remove: async () => void (made.address && (await api.deleteAccount(made.address))),
    retry: () => {
      setMade({})
      setAttempt((n) => n + 1)
    },
  }
  return <AccountContext value={store}>{children}</AccountContext>
}

function Account({ children }: { children: ReactNode }) {
  const { getAccessToken, isReady, logout, user } = usePrivy()
  const { createWallet } = useCreateWallet()
  const { signRawHash } = useSignRawHash()
  const { api, choose, world } = useWorld()
  // Kept with the person and the world it belongs to, so nothing of the last one shows after a change.
  const [made, setMade] = useState<{ userId: string; world: World; address?: string; problem?: string } | null>(null)
  const userId = user?.id
  const [attempt, setAttempt] = useState(0)
  const mine = made && made.userId === userId && made.world === world ? made : null
  const address = mine?.address ?? null
  const problem = mine?.problem ?? null

  const wallet = async () => stellarOf(user) ?? (await createWallet({ chainType: 'stellar' })).wallet.address
  const signReal = async (who: string, payload: string) =>
    (await signRawHash({ address: who, chainType: 'stellar', hash: `0x${payload}` })).signature.slice(2)

  useEffect(() => {
    if (!user || !world) return
    const userId = user.id
    let live = true
    signCallsWith(getAccessToken)
    const demo = demoWallet(userId)
    const prepare = async () =>
      world === 'demo'
        ? setUp(api, demo.address, async (_, payload) => demo.sign(payload))
        : setUp(api, await wallet(), signReal)
    prepare().then(
      (who) => live && setMade({ userId, world, address: who }),
      (e) => live && setMade({ userId, world, problem: plainWords(e) }),
    )
    return () => {
      live = false
    }
    // Only a different person or world, or asking again, starts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, attempt, world])

  const leave = async () => {
    await dropReminders()
    await logout()
    choose(null)
  }

  const store: Store = {
    ready: isReady,
    signedIn: !!user,
    address,
    accounts: userId ? [demoWallet(userId).address, stellarOf(user) ?? []].flat() : [],
    problem,
    sign: async (payload) => {
      if (!address || !userId) throw new Error('not signed in')
      return world === 'demo' ? demoWallet(userId).sign(payload) : signReal(address, payload)
    },
    logout: leave,
    remove: async () => {
      if (!userId) throw new Error('not signed in')
      // Someone who only tried the demo has no wallet yet, and the backend deletes nobody without one.
      await realApi.deleteAccount(await wallet())
      await leave()
    },
    retry: () => {
      setMade(null)
      setAttempt((n) => n + 1)
    },
  }
  return <AccountContext value={store}>{children}</AccountContext>
}

export function AccountProvider({ children }: { children: ReactNode }) {
  return (
    <PrivyProvider
      appId={process.env.EXPO_PUBLIC_PRIVY_APP_ID ?? ''}
      clientId={process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID ?? ''}
    >
      {/* The sign-in screen uses Privy's hooks either way, so the provider stays. */}
      {STAND_IN ? <StandIn>{children}</StandIn> : <Account>{children}</Account>}
    </PrivyProvider>
  )
}

export function useAccount() {
  const store = use(AccountContext)
  if (!store) throw new Error('useAccount needs an AccountProvider above it')
  return store
}
