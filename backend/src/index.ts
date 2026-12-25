import { createApp } from './app'
import { loadEnv } from './env'

const env = loadEnv()

export default { port: env.port, fetch: createApp(env).fetch }
