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
// The routes are open to anyone who can reach them, and on mainnet that would spend real money.
const hostname = process.env.HOST || (env.network === 'mainnet' ? '127.0.0.1' : '0.0.0.0')

export default { port: env.port, hostname, idleTimeout: 120, fetch: createApp(env, chain).fetch }
