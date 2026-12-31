import type { ConfigResponse, OwedResponse } from '@kite/sdk'
import { Keypair } from '@stellar/stellar-sdk'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { Hono } from 'hono'

import { BadCall, isAccount, parseCall } from './calls'
import { createChain, type Chain } from './chain'
import type { Env } from './env'
import { DAY, guard, privy, privyPeople, type People, type Verify } from './guard'
import { mayJoin, oneMatchEach, socialRoutes } from './social-routes'
import type { Social } from './social'
import { memoryStore, type Store } from './store'

type Serves = { fetch: (req: Request) => Response | Promise<Response> }

/** Bun lets 256 calls out at once for both sides, and one request here makes several. */
export const DEMO_AT_ONCE = 20

/** The demo under /demo, whole and apart: each side keeps its own sign-in check, limits and accounts. */
export const withDemo = (real: Serves, demo: Serves | null) => {
  if (!demo) return (req: Request) => real.fetch(req)
  let open = 0
  return async (req: Request) => {
    // Without a usable Host header the address is not a whole one. The real side does not mind.
    const url = URL.parse(req.url)
    if (!url?.pathname.startsWith('/demo/')) return real.fetch(req)
    // Read before a place is taken: through a copied request Bun never says that the sender has gone.
    const body = req.method === 'POST' ? await req.arrayBuffer().catch(() => null) : undefined
    if (body === null) return Response.json({ error: 'the request did not arrive whole' }, { status: 400 })
    // While testnet hangs these pile up, and past Bun's limit the real side would wait behind them.
    if (open >= DEMO_AT_ONCE) return Response.json({ error: 'the demo is busy, try again soon' }, { status: 503 })
    url.pathname = url.pathname.slice('/demo'.length)
    open++
    try {
      return await demo.fetch(new Request(url, { method: req.method, headers: req.headers, body }))
    } finally {
      open--
    }
  }
}

export const createApp = (
  env: Env,
  chain: Chain | null = createChain(env),
  verify: Verify | null = env.privyAppId ? privy(env.privyAppId) : null,
  store: Store = memoryStore(),
  people: People | null = env.privyAppId && env.privyAppSecret ? privyPeople(env.privyAppId, env.privyAppSecret) : null,
  /** Real people. Needs the chain and the sign-in service: without them nobody can say whose card it is. */
  social: Social | null = null,
) => {
  const app = new Hono<{ Variables: { me: string } }>()
  if (env.network === 'mainnet') {
    // Listening on this computer only still lets a web page open in its browser call in. The app sends no Origin.
    app.use(async (c, next) => {
      const local = /^(localhost|127\.0\.0\.1|10\.0\.2\.2|\[::1\])(:\d+)?$/.test(c.req.header('host') ?? '')
      if (c.req.header('origin') || (!verify && !local)) return c.json({ error: 'not from here' }, 403)
      await next()
    })
  } else {
    // The app is not a browser page with cookies, so any origin may read. Nothing here trusts the caller.
    app.use(cors())
  }

  // A photo in base64 and little else.
  app.use(bodyLimit({ maxSize: 1_500_000, onError: (c) => c.json({ error: 'that is too large' }, 413) }))
  if (verify) app.use(guard(verify, store))

  app.get('/health', (c) => c.json({ ok: true }))

  // Signs for anyone who asks, which is the point: a script can then play a person. So it may never hold real money.
  if (env.testAccountSecret) {
    if (env.network !== 'testnet') throw new Error('TEST_ACCOUNT_SECRET is for testnet only')
    if (env.testAccountSecret === env.feePayerSecret || env.testAccountSecret === env.houseSecret)
      throw new Error('TEST_ACCOUNT_SECRET must be a key of its own')
    const stand = Keypair.fromSecret(env.testAccountSecret)
    app.get('/test/account', (c) => c.json({ address: stand.publicKey() }))
    app.post('/test/sign', async (c) => {
      const { payload } = (await c.req.json()) as { payload?: unknown }
      if (typeof payload !== 'string' || !/^[0-9a-f]{64}$/.test(payload))
        throw new BadCall('payload must be 32 bytes of hex')
      return c.json({ signature: Buffer.from(stand.sign(Buffer.from(payload, 'hex'))).toString('hex') })
    })
  }

  // With a contract to ask, the rule comes from it. The environment is only the answer while there is none.
  app.get('/config', async (c) => {
    const rule = await chain?.rule()
    return c.json<ConfigResponse>({
      network: env.network,
      contractId: env.contractId,
      tokenId: rule?.token ?? env.tokenId,
      stake: (rule?.stake ?? env.stake).toString(),
      windowSeconds: Number(rule?.window ?? env.windowSeconds),
      goal: rule?.goal ?? env.goal,
    })
  })

  const count = (raw: unknown) => {
    const id = typeof raw === 'string' ? Number(raw) : raw
    if (!Number.isSafeInteger(id) || (id as number) < 0) throw new BadCall('id must be a match number')
    return id as number
  }
  const person = (raw: unknown) => {
    if (!isAccount(raw)) throw new BadCall('who must be a Stellar account')
    return raw
  }
  const off = { error: 'chain routes are off' }

  const meeting = social && chain && verify && people ? social : null
  if (meeting) app.route('/', socialRoutes(meeting, chain!, people!, store))
  const once = meeting && oneMatchEach(meeting, chain!, store)

  app.get('/accounts/:who', async (c) =>
    chain ? c.json(await chain.account(person(c.req.param('who')))) : c.json(off, 503),
  )
  app.get('/accounts/:who/matches', async (c) =>
    chain ? c.json(await chain.matchesOf(person(c.req.param('who')))) : c.json(off, 503),
  )
  app.get('/matches/:id', async (c) => (chain ? c.json(await chain.match(count(c.req.param('id')))) : c.json(off, 503)))

  // The house only risks what it was given to hold.
  app.post('/house/:step', async (c) => {
    if (!chain) return c.json(off, 503)
    const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>
    const step = c.req.param('step')
    if (step === 'open') return c.json(await chain.houseOpen(person(body.who)))
    if (step === 'faucet') return c.json(await chain.faucet(person(body.who)))
    if (step === 'nudge') return c.json(await chain.nudge(count(body.id)))
    return c.notFound()
  })

  app.get('/owed/:who', async (c) => {
    if (!chain) return c.json({ error: 'chain routes are off' }, 503)
    const who = c.req.param('who')
    if (!isAccount(who)) throw new BadCall('who must be a Stellar account')
    return c.json<OwedResponse>({ owed: await chain.owed(who) })
  })

  app.post('/calls/:step', async (c) => {
    if (!chain) return c.json({ error: 'chain routes are off: set KITE_CONTRACT_ID and FEE_PAYER_SECRET' }, 503)
    const body = await c.req.json().catch(() => null)
    const step = c.req.param('step')
    if (step === 'prepare') return c.json(await chain.prepare(parseCall(body)))
    if (step === 'submit') {
      const { entry, validUntil, signature } = (body ?? {}) as Record<string, unknown>
      if (typeof entry !== 'string' || typeof signature !== 'string' || !Number.isSafeInteger(validUntil))
        throw new BadCall('entry, validUntil and signature are required')
      const call = parseCall(body)
      const send = () => chain.submit(call, entry, validUntil as number, signature)
      if (meeting && call.method === 'join') await mayJoin(meeting, chain, call.who, call.id)
      const sent = await (once && call.method === 'open' ? once(c.get('me'), call.who, call.other, send) : send())
      // The goodbye itself is done, so words that could not be marked must not turn it into a failure.
      if (meeting && call.method === 'goodbye') await meeting.saidGoodbye(call.id, call.who).catch(console.error)
      return c.json(sent)
    }
    if (step === 'claim') {
      const id = (body as { id?: unknown } | null)?.id
      if (!Number.isSafeInteger(id) || (id as number) < 0) throw new BadCall('id must be a match number')
      return c.json(await chain.claim(id as number))
    }
    if (step === 'withdraw') {
      const who = (body as { who?: unknown } | null)?.who
      if (!isAccount(who)) throw new BadCall('who must be a Stellar account')
      return c.json(await chain.withdraw(who))
    }
    return c.notFound()
  })

  app.post('/setup/:step', async (c) => {
    if (!chain) return c.json({ error: 'chain routes are off' }, 503)
    const { who, tx, tag, signature } = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>
    if (!isAccount(who)) throw new BadCall('who must be a Stellar account')
    const step = c.req.param('step')
    if (step === 'prepare') return c.json(await chain.prepareSetup(who))
    if (step !== 'submit') return c.notFound()
    if (typeof tx !== 'string' || typeof tag !== 'string' || typeof signature !== 'string')
      throw new BadCall('tx, tag and signature are required')
    return c.json(await chain.submitSetup(who, tx, tag, signature))
  })

  app.post('/account/delete', async (c) => {
    if (!chain || !verify || !people) return c.json({ error: 'deleting an account is off' }, 503)
    const me = c.get('me')
    const who = person(((await c.req.json().catch(() => null)) as { who?: unknown } | null)?.who)
    const accounts = await people.accountsOf(me)
    // Gone already means an earlier try got that far, so only our own part is left.
    if (accounts) {
      // Also stops here if Privy ever names wallets differently, instead of finding none and deleting one with money.
      if (!accounts.includes(who)) throw new BadCall('that is not your account')
      for (const account of accounts) await chain.mustBeEmpty(account)
      // First what others can see: should the rest fail, the person can ask again.
      await social?.forget(me)
      await people.remove(me)
    } else await social?.forget(me)
    await store.forget(me, DAY)
    return c.json({ deleted: true })
  })

  app.onError((error, c) => {
    if (error instanceof BadCall) {
      // From the URL, so quoted: a line break in it must not write a log line of its own.
      const step = JSON.stringify(c.req.param('step') ?? '')
      console.warn(`${c.req.method} ${c.req.routePath} ${step} refused: ${error.message.split('\n')[0]}`)
      return c.json({ error: error.message }, 400)
    }
    console.error(error)
    return c.json({ error: 'the call could not be completed' }, 502)
  })

  return app
}
