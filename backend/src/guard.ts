import type { Context, Next } from 'hono'
import { createRemoteJWKSet, jwtVerify } from 'jose'

import { isAccount } from './chain'
import type { Store } from './store'

/** Says who is behind a sign-in token, or throws. */
export type Verify = (token: string) => Promise<string>

export const privy = (appId: string): Verify => {
  const keys = createRemoteJWKSet(new URL(`https://auth.privy.io/api/v1/apps/${appId}/jwks.json`))
  return async (token) => {
    const { payload } = await jwtVerify(token, keys, { algorithms: ['ES256'], audience: appId, issuer: 'privy.io' })
    if (!payload.sub) throw new Error('the token names nobody')
    return payload.sub
  }
}

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

// The app looks at each open chat every few seconds.
const ASKS_PER_MINUTE = 240
const SENDS_PER_MINUTE = 20
/** A full match is ten replies, so this is many chats and still little of the fee payer's XLM. */
const SENDS_PER_DAY = 150
const MATCHES_PER_DAY = 20

/** The routes that make the backend send a transaction because someone asked. */
const SENDS = ['/calls/submit', '/calls/claim', '/calls/withdraw', '/house/open', '/house/faucet', '/setup/submit']

// ponytail: by the minute, so memory will do for one process. The daily ones are in the store.
const counter = () => {
  let seen = new Map<string, { count: number; until: number }>()
  return (key: string, most: number, span: number) => {
    const now = Date.now()
    if (seen.size > 10_000) seen = new Map([...seen].filter(([, v]) => v.until > now))
    const at = seen.get(key)
    const count = at && at.until > now ? at.count + 1 : 1
    if (count > most) return false
    seen.set(key, { count, until: at && at.until > now ? at.until : now + span })
    return true
  }
}

// What jose says when the token is at fault. Anything else, such as Privy being away, is not the person's doing.
const badToken = (e: unknown) =>
  /^ERR_(JWT|JWS|JOSE_ALG|JWKS_NO_MATCHING)/.test(String((e as { code?: unknown })?.code))

/** Lets only signed-in people past, and none of them often enough to empty the accounts that pay. */
export const guard = (verify: Verify, store: Store) => {
  const within = counter()
  const lines = new Map<string, Promise<void>>()

  return async (c: Context, next: Next) => {
    const path = c.req.path
    // The app asks for these before anyone is signed in, and neither spends anything.
    if (path === '/health' || path === '/config') return next()
    const token = c.req.header('authorization')?.replace(/^Bearer /, '')
    if (!token) return c.json({ error: 'sign in first' }, 401)
    let me: string
    try {
      me = await verify(token)
    } catch (e) {
      if (badToken(e)) return c.json({ error: 'sign in first' }, 401)
      console.error(e)
      return c.json({ error: 'the sign-in could not be checked' }, 503)
    }
    if (!within(`ask ${me}`, ASKS_PER_MINUTE, MINUTE)) return c.json({ error: 'too many requests' }, 429)
    if (c.req.method !== 'POST') return next()

    // Otherwise one person could have the house stake against the public address of everyone who holds USDC.
    const { who } = ((await c.req.json().catch(() => null)) ?? {}) as { who?: unknown }
    // Only where the backend's own money moves: elsewhere the account signs, and a new wallet must still reach its stakes.
    if (isAccount(who) && /^\/(house|setup)\//.test(path)) {
      // ponytail: the first account a person comes with is theirs for a day. Ask Privy for the wallet when that is not
      // enough.
      if ((await store.accountOf(me, who, DAY)) !== who) return c.json({ error: 'that is not your account' }, 403)
    }
    if (!SENDS.includes(path)) return next()
    if (!within(`send ${me}`, SENDS_PER_MINUTE, MINUTE)) return c.json({ error: 'too many requests' }, 429)
    const day =
      // The app asks for these two by itself, again and again while a payout keeps failing.
      (path === '/calls/claim' ||
        path === '/calls/withdraw' ||
        (await store.within(`sends ${me}`, SENDS_PER_DAY, DAY))) &&
      (path !== '/house/open' || (await store.within(`match ${me}`, MATCHES_PER_DAY, DAY)))
    if (!day) return c.json({ error: 'that is all for today' }, 429)

    // One at a time each, so nobody can fill the queue everyone shares.
    const before = lines.get(me)
    let done = () => {}
    const mine = new Promise<void>((resolve) => (done = resolve))
    lines.set(me, mine)
    try {
      await before
      await next()
    } finally {
      done()
      if (lines.get(me) === mine) lines.delete(me)
    }
  }
}
