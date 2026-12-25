import { createApp } from './app'
import { loadEnv } from './env'

const env = loadEnv()

// A call waits for its transaction to land, and for the ones queued ahead of it.
export default { port: env.port, idleTimeout: 120, fetch: createApp(env).fetch }
