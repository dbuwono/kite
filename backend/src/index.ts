import { createApp } from './app'
import { createChain } from './chain'
import { loadEnv } from './env'

const env = loadEnv()
const chain = createChain(env)

// A token or stake that does not match the contract should be in the log at start, not behind the first 502.
chain?.rule().catch(console.error)

// Without this the house would only answer when someone happens to ask it to.
if (chain) setInterval(() => chain.sweep().catch(console.error), 30_000)

// A call waits for its transaction to land, and for the ones queued ahead of it.
const server = Bun.serve({ port: env.port, hostname: env.host, idleTimeout: 120, fetch: createApp(env, chain).fetch })
console.log(`Listening on ${server.url}`)

// A stop in the middle of a transaction would leave the person without an answer, and payouts unsent.
process.on('SIGTERM', async () => {
  await server.stop()
  await chain?.idle()
  process.exit(0)
})
