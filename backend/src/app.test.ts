import { Keypair } from '@stellar/stellar-sdk'
import { expect, test } from 'bun:test'

import { createApp } from './app'
import { BadCall, parseCall } from './chain'
import { loadEnv } from './env'
import { privy } from './guard'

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

test('a mainnet backend does not open up without a sign-in', () => {
  const mainnet = { STELLAR_NETWORK: 'mainnet', STELLAR_RPC_URL: 'https://rpc.example' }
  expect(loadEnv(mainnet).host).toBe('127.0.0.1')
  expect(() => loadEnv({ ...mainnet, HOST: '0.0.0.0' })).toThrow('PRIVY_APP_ID')
  expect(loadEnv({ ...mainnet, HOST: '0.0.0.0', PRIVY_APP_ID: 'app' }).host).toBe('0.0.0.0')
})

test('with a sign-in, strangers get the public answers only and nobody can ask without end', async () => {
  const env = loadEnv({ NEW_PEOPLE_PER_DAY: '2' })
  const verify = async (token: string) => (token.startsWith('good') ? token : Promise.reject(new Error('bad')))
  const app = createApp(env, null, verify)
  const ask = async (path: string, token?: string, method = 'POST') =>
    (await app.request(path, { method, headers: token ? { authorization: `Bearer ${token}` } : {} })).status
  expect(await ask('/health', undefined, 'GET')).toBe(200)
  expect(await ask('/config', undefined, 'GET')).toBe(200)
  for (const path of ['/house/open', '/calls/prepare', '/setup/submit']) {
    expect(await ask(path)).toBe(401)
    expect(await ask(path, 'forged')).toBe(401)
  }
  // 503: past the guard, and the chain is off here.
  expect(await ask('/setup/submit', 'good a')).toBe(503)
  expect(await ask('/setup/submit', 'good b')).toBe(503)
  expect(await ask('/setup/submit', 'good c')).toBe(429)
  for (let i = 0; i < 20; i++) expect(await ask('/calls/prepare', 'good d')).toBe(503)
  expect(await ask('/calls/prepare', 'good d')).toBe(429)
  expect(await ask('/calls/prepare', 'good e')).toBe(503)
})

test('only a token Privy signed for this app counts', async () => {
  const { exportJWK, generateKeyPair, SignJWT } = await import('jose')
  const { privateKey, publicKey } = await generateKeyPair('ES256')
  const other = await generateKeyPair('ES256')
  const real = globalThis.fetch
  globalThis.fetch = (async () =>
    Response.json({ keys: [{ ...(await exportJWK(publicKey)), alg: 'ES256', kid: 'k' }] })) as unknown as typeof fetch
  try {
    const make = (key: CryptoKey, aud: string, exp = '1h') =>
      new SignJWT({})
        .setProtectedHeader({ alg: 'ES256', kid: 'k' })
        .setSubject('did:privy:me')
        .setIssuer('privy.io')
        .setAudience(aud)
        .setIssuedAt()
        .setExpirationTime(exp)
        .sign(key)
    const verify = privy('app')
    expect(await verify(await make(privateKey, 'app'))).toBe('did:privy:me')
    expect(verify(await make(privateKey, 'another'))).rejects.toThrow()
    expect(verify(await make(other.privateKey, 'app'))).rejects.toThrow()
    expect(verify(await make(privateKey, 'app', '-1h'))).rejects.toThrow()
  } finally {
    globalThis.fetch = real
  }
})
