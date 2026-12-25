import type { ConfigResponse, OwedResponse } from '@kite/sdk'
import { Hono } from 'hono'

import { BadCall, createChain, isAccount, parseCall, type Chain } from './chain'
import type { Env } from './env'

export const createApp = (env: Env, chain: Chain | null = createChain(env)) => {
  const app = new Hono()

  app.get('/health', (c) => c.json({ ok: true }))

  app.get('/config', (c) =>
    c.json<ConfigResponse>({
      network: env.network,
      contractId: env.contractId,
      tokenId: env.tokenId,
      stake: env.stake.toString(),
      windowSeconds: env.windowSeconds,
      goal: env.goal,
    }),
  )

  app.get('/owed/:who', async (c) => {
    if (!chain) return c.json({ error: 'chain routes are off' }, 503)
    const who = c.req.param('who')
    if (!isAccount(who)) throw new BadCall('who must be a Stellar account')
    return c.json<OwedResponse>({ owed: await chain.owed(who) })
  })

  // ponytail: no sign-in and no rate limit, so anyone can make the fee payer spend. Add both before real money.
  app.post('/calls/:step', async (c) => {
    if (!chain) return c.json({ error: 'chain routes are off: set KITE_CONTRACT_ID and FEE_PAYER_SECRET' }, 503)
    const body = await c.req.json().catch(() => null)
    const step = c.req.param('step')
    if (step === 'prepare') return c.json(await chain.prepare(parseCall(body)))
    if (step === 'submit') {
      const { entry, validUntil, signature } = (body ?? {}) as Record<string, unknown>
      if (typeof entry !== 'string' || typeof signature !== 'string' || !Number.isSafeInteger(validUntil))
        throw new BadCall('entry, validUntil and signature are required')
      return c.json(await chain.submit(parseCall(body), entry, validUntil as number, signature))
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

  app.onError((error, c) => {
    if (error instanceof BadCall) return c.json({ error: error.message }, 400)
    console.error(error)
    return c.json({ error: 'the call could not be completed' }, 502)
  })

  return app
}
