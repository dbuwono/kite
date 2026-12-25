import type { ConfigResponse } from '@kite/sdk'
import { Hono } from 'hono'

import type { Env } from './env'

export const createApp = (env: Env) => {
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

  return app
}
