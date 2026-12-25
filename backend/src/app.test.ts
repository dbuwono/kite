import { expect, test } from 'bun:test'

import { createApp } from './app'
import { BadCall, parseCall } from './chain'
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
  expect(() => loadEnv({ STELLAR_NETWORK: 'mainnet' })).toThrow('STELLAR_RPC_URL')
})

test('without a fee payer the chain routes answer that they are off', async () => {
  const app = createApp(loadEnv({ KITE_CONTRACT_ID: 'CAUAKN2IWSPCS7KW5Y2P5UHTQEGMV5POW2YDCZPJYWQBFP7VAXDEZFHQ' }))
  expect((await app.request('/calls/prepare', { method: 'POST', body: '{}' })).status).toBe(503)
})

test('only the four approved calls, with well-formed accounts and match numbers, get through', () => {
  const who = 'GD7ZPJJPEEOQGPN34KBRSLE5SD24XWCILQLN5PT4KSJTLMWCPQ7Y2W2N'
  const other = 'GAQT6ZE36EBUYWGXLO7ZSULMBGTZ27OAUJRUZLUQE6FQAMG7OTIZ55IC'
  expect(parseCall({ method: 'open', who, other, extra: 1 })).toEqual({ method: 'open', who, other })
  expect(parseCall({ method: 'reply', who, id: 0, turn: 3 })).toEqual({ method: 'reply', who, id: 0, turn: 3 })
  expect(parseCall({ method: 'join', who, id: 7 })).toEqual({ method: 'join', who, id: 7 })
  expect(parseCall({ method: 'goodbye', who, id: 7 })).toEqual({ method: 'goodbye', who, id: 7 })
  for (const bad of [
    { method: 'claim', who, id: 0 },
    { method: 'open', who, other: who },
    { method: 'open', who: 'not-an-account', other },
    { method: 'join', who, id: -1 },
    { method: 'join', who, id: '1' },
    { method: 'reply', who, id: 1 },
    null,
  ])
    expect(() => parseCall(bad)).toThrow(BadCall)
})
