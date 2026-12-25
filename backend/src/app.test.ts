import { expect, test } from 'bun:test'

import { createApp } from './app'
import { loadEnv } from './env'

test('the backend starts on the example values alone and reports no contract', async () => {
  const app = createApp(loadEnv({}))
  expect((await app.request('/health')).status).toBe(200)
  expect(await (await app.request('/config')).json()).toEqual({
    network: 'testnet',
    contractId: null,
    tokenId: null,
    stake: '20000000',
    windowSeconds: 172800,
    goal: 10,
  })
})

test('a bad value stops the boot with the name of the variable', () => {
  expect(() => loadEnv({ GOAL: '0' })).toThrow('GOAL')
  expect(() => loadEnv({ STELLAR_NETWORK: 'devnet' })).toThrow('STELLAR_NETWORK')
})
