import { Keypair } from '@stellar/stellar-sdk'
import { SQL } from 'bun'

import { createApp, withDemo } from './app'
import { createChain } from './chain'
import { demoEnv, loadEnv, type Env } from './env'
import { postgresSocial } from './social'
import { memoryStore, postgresStore } from './store'

const start = (env: Env) => {
  const scope = `${env.contractId}:${env.feePayerSecret && Keypair.fromSecret(env.feePayerSecret).publicKey()}`
  const db = env.databaseUrl ? new SQL(env.databaseUrl) : null
  const store = db ? postgresStore(db, scope) : memoryStore()
  // Test money has the sample people, so only real money brings real people together.
  const social = db && env.contractId && env.network === 'mainnet' ? postgresSocial(db, env.contractId) : null
  const chain = createChain(env, undefined, store)
  const app = createApp(env, chain, undefined, store, undefined, social)

  // A database that cannot be reached should be in the log at start, not behind the first 502.
  store.next().catch(console.error)
  // The same for a token or stake that does not match the contract.
  chain?.rule().catch(console.error)

  // Without this the house would only answer when someone happens to ask it to.
  const timer = chain && setInterval(() => chain.sweep().catch(console.error), 30_000)
  const tidy = () => Promise.all([store.tidy(), social?.tidy()]).catch(console.error)
  void tidy()
  const cleaner = setInterval(tidy, 3_600_000)

  return {
    fetch: app.fetch,
    rest: () => {
      if (timer) clearInterval(timer)
      clearInterval(cleaner)
    },
    close: async () => {
      await chain?.idle()
      await store.close()
    },
  }
}

// A mistake in the demo's keys must not take real matches down with it.
const startDemo = () => {
  try {
    const env = demoEnv()
    return env && start(env)
  } catch {
    console.error('The demo is off: DEMO_FEE_PAYER_SECRET or DEMO_HOUSE_SECRET is not a valid secret key')
    return null
  }
}

const env = loadEnv()
const real = start(env)
const demo = startDemo()
const both = demo ? [real, demo] : [real]

// A call waits for its transaction to land, and for the ones queued ahead of it.
const server = Bun.serve({ port: env.port, hostname: env.host, idleTimeout: 120, fetch: withDemo(real, demo) })
console.log(`Listening on ${server.url}${demo ? ', with the demo under /demo' : ''}`)

// A stop in the middle of a transaction would leave the person without an answer, and payouts unsent.
process.on('SIGTERM', async () => {
  for (const one of both) one.rest()
  await server.stop()
  await Promise.allSettled(both.map((one) => one.close()))
  process.exit(0)
})
