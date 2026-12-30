import { PrivyProvider, usePrivy } from '@privy-io/expo'
import { useCreateWallet, useSignRawHash } from '@privy-io/expo/extended-chains'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'

import { api, Refused, signCallsWith } from '@/features/chain/api'
import { plainWords } from '@/features/chain/words'

type Store = {
  /** False while the saved session is still being read. */
  ready: boolean
  signedIn: boolean
  /** Your Stellar account, once it can hold USDC. Null before that. */
  address: string | null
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

const setUp = async (who: string, sign: (who: string, payload: string) => Promise<string>) => {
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
  const [made, setMade] = useState<{ address?: string; problem?: string }>({})
  const [attempt, setAttempt] = useState(0)
  const sign = async (payload: string) => (await api.testSign(payload)).signature
  useEffect(() => {
    api
      .testAccount()
      .then(({ address }) => setUp(address, (_, payload) => sign(payload)))
      .then(
        (address) => setMade({ address }),
        (e) => setMade({ problem: plainWords(e) }),
      )
  }, [attempt])
  const store: Store = {
    ready: true,
    signedIn: true,
    address: made.address ?? null,
    problem: made.problem ?? null,
    sign,
    logout: async () => undefined,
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
  // Kept with the person it belongs to, so nothing of the last person shows after a change of account.
  const [made, setMade] = useState<{ userId: string; address?: string; problem?: string } | null>(null)
  const userId = user?.id
  const [attempt, setAttempt] = useState(0)
  const mine = made && made.userId === userId ? made : null
  const address = mine?.address ?? null
  const problem = mine?.problem ?? null

  useEffect(() => {
    if (!user) return
    const userId = user.id
    let live = true
    signCallsWith(getAccessToken)
    const sign = async (who: string, payload: string) =>
      (await signRawHash({ address: who, chainType: 'stellar', hash: `0x${payload}` })).signature.slice(2)
    const prepare = async () =>
      setUp(stellarOf(user) ?? (await createWallet({ chainType: 'stellar' })).wallet.address, sign)
    prepare().then(
      (who) => live && setMade({ userId, address: who }),
      (e) => live && setMade({ userId, problem: plainWords(e) }),
    )
    return () => {
      live = false
    }
    // Only a different person, or asking again, starts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, attempt])

  const store: Store = {
    ready: isReady,
    signedIn: !!user,
    address,
    problem,
    sign: async (payload) => {
      if (!address) throw new Error('not signed in')
      const { signature } = await signRawHash({ address, chainType: 'stellar', hash: `0x${payload}` })
      return signature.slice(2)
    },
    logout: async () => void (await logout()),
    remove: async () => {
      if (!address) throw new Error('not signed in')
      await api.deleteAccount(address)
      await logout()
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
