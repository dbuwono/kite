import { createApp } from './app'
import { createChain } from './chain'
import { loadEnv } from './env'

const env = loadEnv()
const chain = createChain(env)

// Without this the house would only answer when someone happens to ask it to.
if (chain) setInterval(() => chain.sweep().catch(console.error), 30_000)

// A call waits for its transaction to land, and for the ones queued ahead of it.
export default { port: env.port, idleTimeout: 120, fetch: createApp(env, chain).fetch }
