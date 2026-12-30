import { Keypair } from '@stellar/stellar-sdk'
import { SQL } from 'bun'

import { createApp } from './app'
import { createChain } from './chain'
import { loadEnv } from './env'
import { postgresSocial } from './social'
import { memoryStore, postgresStore } from './store'

const env = loadEnv()
const scope = `${env.contractId}:${env.feePayerSecret && Keypair.fromSecret(env.feePayerSecret).publicKey()}`
const db = env.databaseUrl ? new SQL(env.databaseUrl) : null
const store = db ? postgresStore(db, scope) : memoryStore()
// Test money has the sample people, so only real money brings real people together.
const social = db && env.contractId && env.network === 'mainnet' ? postgresSocial(db, env.contractId) : null
// A database that cannot be reached should be in the log at start, not behind the first 502.
store.next().catch(console.error)
const chain = createChain(env, undefined, store)

// A token or stake that does not match the contract should be in the log at start, not behind the first 502.
chain?.rule().catch(console.error)

// Without this the house would only answer when someone happens to ask it to.
const timer = chain && setInterval(() => chain.sweep().catch(console.error), 30_000)
const tidy = () => Promise.all([store.tidy(), social?.tidy()]).catch(console.error)
void tidy()
const cleaner = setInterval(tidy, 3_600_000)

// A call waits for its transaction to land, and for the ones queued ahead of it.
const server = Bun.serve({
  port: env.port,
  hostname: env.host,
  idleTimeout: 120,
  fetch: createApp(env, chain, undefined, store, undefined, social).fetch,
})
console.log(`Listening on ${server.url}`)

// A stop in the middle of a transaction would leave the person without an answer, and payouts unsent.
process.on('SIGTERM', async () => {
  if (timer) clearInterval(timer)
  clearInterval(cleaner)
  await server.stop()
  await chain?.idle()
  await store.close()
  process.exit(0)
})
