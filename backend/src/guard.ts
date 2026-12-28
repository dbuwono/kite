import type { Context, Next } from 'hono'
import { createRemoteJWKSet, jwtVerify } from 'jose'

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

// A chat needs two calls a reply, and the app looks at each open chat every few seconds.
const ASKS_PER_MINUTE = 240
const SENDS_PER_MINUTE = 20
const MATCHES_PER_DAY = 20
const ACCOUNTS_PER_PERSON = 3

// ponytail: counted in memory, so a restart forgets and it only works for one process. Use a store for more.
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

/** Lets only signed-in people past, and none of them often enough to empty the accounts that pay. */
export const guard = (verify: Verify, newPeoplePerDay: number) => {
  const within = counter()
  return async (c: Context, next: Next) => {
    // The app asks for these before anyone is signed in, and neither spends anything.
    if (c.req.path === '/health' || c.req.path === '/config') return next()
    const token = c.req.header('authorization')?.replace(/^Bearer /, '')
    const who = token ? await verify(token).catch(() => null) : null
    if (!who) return c.json({ error: 'sign in first' }, 401)
    const slow = () => c.json({ error: 'too many requests' }, 429)
    if (!within(`ask ${who}`, ASKS_PER_MINUTE, MINUTE)) return slow()
    if (c.req.method === 'POST' && !within(`send ${who}`, SENDS_PER_MINUTE, MINUTE)) return slow()
    if (c.req.path === '/house/open' && !within(`match ${who}`, MATCHES_PER_DAY, DAY)) return slow()
    // Each new account locks some of the fee payer's XLM for good.
    if (c.req.path === '/setup/submit') {
      if (!within(`account ${who}`, ACCOUNTS_PER_PERSON, DAY)) return slow()
      if (!within('accounts', newPeoplePerDay, DAY)) return slow()
    }
    return next()
  }
}
