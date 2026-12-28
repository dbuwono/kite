import { Keypair } from '@stellar/stellar-sdk'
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
  const app = createApp(loadEnv({ KITE_CONTRACT_ID: 'CAQT3H5OYLLAFR76RERSFT45NT7XCQGQVKPZWMBK3IXCKS3JZNREYI4A' }))
  expect((await app.request('/calls/prepare', { method: 'POST', body: '{}' })).status).toBe(503)
})

test('only the approved match calls, with well-formed accounts and match numbers, get through', () => {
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

test('the stand-in account signs on testnet and refuses to exist anywhere else', async () => {
  const stand = Keypair.random()
  const app = createApp(loadEnv({ TEST_ACCOUNT_SECRET: stand.secret() }), null)
  const payload = 'ab'.repeat(32)
  const res = await app.request('/test/sign', { method: 'POST', body: JSON.stringify({ payload }) })
  const { signature } = (await res.json()) as { signature: string }
  expect(stand.verify(Buffer.from(payload, 'hex'), Buffer.from(signature, 'hex'))).toBe(true)
  const real = loadEnv({
    STELLAR_NETWORK: 'mainnet',
    STELLAR_RPC_URL: 'https://rpc.example',
    TEST_ACCOUNT_SECRET: stand.secret(),
  })
  expect(() => createApp(real, null)).toThrow('testnet only')
  expect((await createApp(loadEnv({}), null).request('/test/account')).status).toBe(404)
})

test('on mainnet a web page cannot call in, from this computer or under another name', async () => {
  const app = createApp(loadEnv({ STELLAR_NETWORK: 'mainnet', STELLAR_RPC_URL: 'https://rpc.example' }), null)
  const ask = (headers: Record<string, string>) => app.request('http://localhost/health', { headers })
  expect((await ask({ host: 'localhost:8787' })).status).toBe(200)
  expect((await ask({ host: 'localhost:8787', origin: 'https://evil.example' })).status).toBe(403)
  expect((await ask({ host: 'evil.example' })).status).toBe(403)
})
