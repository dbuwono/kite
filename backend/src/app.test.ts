import { Keypair } from '@stellar/stellar-sdk'
import { expect, test } from 'bun:test'

import { createApp, DEMO_AT_ONCE, withDemo } from './app'
import { BadCall, parseCall } from './calls'
import type { Chain } from './chain'
import { demoEnv, loadEnv } from './env'
import { memoryStore, type Store } from './store'
import { privy, privyPeople } from './guard'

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
  const open = { ...mainnet, HOST: '0.0.0.0', PRIVY_APP_ID: 'app' }
  expect(() => loadEnv(open)).toThrow('DATABASE_URL')
  expect(loadEnv({ ...open, DATABASE_URL: 'postgres://db' }).host).toBe('0.0.0.0')
})

const signedIn = (store?: Store) => {
  const verify = async (token: string) => {
    if (token === 'away') throw new Error('fetch failed')
    if (!token.startsWith('good')) throw Object.assign(new Error('bad'), { code: 'ERR_JWS_INVALID' })
    return token
  }
  const app = createApp(loadEnv({}), null, verify, store)
  return async (path: string, token?: string, body: unknown = {}) =>
    (
      await app.request(path, {
        method: 'POST',
        headers: token ? { authorization: `Bearer ${token}` } : {},
        body: JSON.stringify(body),
      })
    ).status
}
// 503 below: past the guard, and the chain is off here.
const [A, B] = [
  'GD7ZPJJPEEOQGPN34KBRSLE5SD24XWCILQLN5PT4KSJTLMWCPQ7Y2W2N',
  'GAQT6ZE36EBUYWGXLO7ZSULMBGTZ27OAUJRUZLUQE6FQAMG7OTIZ55IC',
]

test('with a sign-in, strangers get the public answers only', async () => {
  const app = createApp(loadEnv({}), null, async () => 'me')
  expect((await app.request('/health')).status).toBe(200)
  expect((await app.request('/config')).status).toBe(200)
  expect((await app.request(`/accounts/${A}`)).status).toBe(401)
  const ask = signedIn()
  for (const path of ['/house/open', '/calls/prepare', '/setup/submit']) {
    expect(await ask(path)).toBe(401)
    expect(await ask(path, 'forged')).toBe(401)
    // Privy being away is not the person's fault, and signing in again would not help.
    expect(await ask(path, 'away')).toBe(503)
  }
})

test('only what sends a transaction counts against the send limit, and each person has their own', async () => {
  const ask = signedIn()
  for (let i = 0; i < 40; i++) expect(await ask('/house/nudge', 'good a')).toBe(503)
  for (let i = 0; i < 20; i++) expect(await ask('/calls/submit', 'good a')).toBe(503)
  expect(await ask('/calls/submit', 'good a')).toBe(429)
  expect(await ask('/calls/submit', 'good b')).toBe(503)
})

test('the daily limits are kept in the store, and never stop what gets a stake back', async () => {
  const store = memoryStore()
  const day = 86_400_000
  for (let i = 0; i < 20; i++) await store.within('match good a', 20, day)
  for (let i = 0; i < 150; i++) await store.within('sends good b', 150, day)
  const ask = signedIn(store)
  expect(await ask('/house/open', 'good a')).toBe(429)
  expect(await ask('/calls/submit', 'good a')).toBe(503)
  expect(await ask('/calls/submit', 'good b')).toBe(429)
  expect(await ask('/calls/claim', 'good b')).toBe(503)
  expect(await ask('/calls/withdraw', 'good b')).toBe(503)
})

test('a person has one account, so nobody can ask in the name of strangers', async () => {
  const ask = signedIn()
  expect(await ask('/house/open', 'good a', { who: A })).toBe(503)
  expect(await ask('/house/open', 'good a', { who: B })).toBe(403)
  expect(await ask('/setup/submit', 'good a', { who: B })).toBe(403)
  // Their own signature covers these, and with a new wallet they must still reach what they staked.
  expect(await ask('/calls/prepare', 'good a', { who: B })).toBe(503)
  expect(await ask('/house/open', 'good b', { who: B })).toBe(503)
})

test('only a token Privy signed for this app counts', async () => {
  const { exportJWK, generateKeyPair, SignJWT } = await import('jose')
  const { privateKey, publicKey } = await generateKeyPair('ES256')
  const other = await generateKeyPair('ES256')
  const real = globalThis.fetch
  globalThis.fetch = (async () =>
    Response.json({ keys: [{ ...(await exportJWK(publicKey)), alg: 'ES256', kid: 'k' }] })) as unknown as typeof fetch
  try {
    const make = (key: CryptoKey, aud: string, exp = '1h', iss = 'privy.io') =>
      new SignJWT({})
        .setProtectedHeader({ alg: 'ES256', kid: 'k' })
        .setSubject('did:privy:me')
        .setIssuer(iss)
        .setAudience(aud)
        .setIssuedAt()
        .setExpirationTime(exp)
        .sign(key)
    const verify = privy('app')
    expect(await verify(await make(privateKey, 'app'))).toBe('did:privy:me')
    await expect(verify(await make(privateKey, 'another'))).rejects.toThrow()
    await expect(verify(await make(other.privateKey, 'app'))).rejects.toThrow()
    await expect(verify(await make(privateKey, 'app', '-1h'))).rejects.toThrow()
    await expect(verify(await make(privateKey, 'app', '1h', 'elsewhere'))).rejects.toThrow()
  } finally {
    globalThis.fetch = real
  }
})

test('a hosted mainnet backend never lets the sample people go quiet', () => {
  const mainnet = {
    STELLAR_NETWORK: 'mainnet',
    STELLAR_RPC_URL: 'https://rpc.example',
    PRIVY_APP_ID: 'app',
    DATABASE_URL: 'postgres://db',
  }
  expect(() => loadEnv({ ...mainnet, HOST: '0.0.0.0', HOUSE_REPLIES: '1' })).toThrow('HOUSE_REPLIES')
  expect(loadEnv({ ...mainnet, HOST: '0.0.0.0', HOUSE_REPLIES: '' }).houseReplies).toBe(Infinity)
  expect(loadEnv({ ...mainnet, HOUSE_REPLIES: '2' }).houseReplies).toBe(2)
  for (const wrong of ['0', '-1', 'abc']) expect(() => loadEnv({ HOUSE_REPLIES: wrong })).toThrow('HOUSE_REPLIES')
})

test('an account is deleted only for its owner, only when empty, and can be asked for twice', async () => {
  let accounts: string[] | null = [A]
  let empty = false
  const asked: string[] = []
  const removed: string[] = []
  const chain = {
    mustBeEmpty: async (who: string) => {
      asked.push(who)
      if (!empty) throw new BadCall('this account still holds money')
    },
  } as unknown as Chain
  const people = { accountsOf: async () => accounts, remove: async (me: string) => void removed.push(me) }
  const ask = async (who: string, using: typeof people | null = people) => {
    const app = createApp(loadEnv({}), chain, async () => 'did:me', memoryStore(), using)
    const init = { method: 'POST', headers: { authorization: 'Bearer x' }, body: JSON.stringify({ who }) }
    return (await app.request('/account/delete', init)).status
  }
  expect(await ask(A, null)).toBe(503)
  expect(await ask(A)).toBe(400)
  empty = true
  expect(await ask(B)).toBe(400)
  accounts = []
  expect(await ask(A)).toBe(400)
  expect(removed).toEqual([])
  accounts = [A, B]
  asked.length = 0
  expect(await ask(A)).toBe(200)
  expect(asked).toEqual([A, B])
  expect(removed).toEqual(['did:me'])
  accounts = null
  expect(await ask(A)).toBe(200)
  expect(removed).toEqual(['did:me'])
})

test('Privy is asked about one person, and an outage is never read as nobody', async () => {
  const real = globalThis.fetch
  let answer = Response.json({
    linked_accounts: [
      { type: 'wallet', chain_type: 'stellar', address: A },
      { type: 'wallet', chain_type: 'ethereum', address: '0x1' },
      { type: 'email', address: 'me@example.com' },
    ],
  })
  const urls: string[] = []
  globalThis.fetch = (async (url: string, { method }: RequestInit) => (
    urls.push(`${method} ${url}`),
    answer
  )) as unknown as typeof fetch
  try {
    const people = privyPeople('app', 'secret')
    expect(await people.accountsOf('did:privy:me/../you')).toEqual([A])
    expect(urls).toEqual(['GET https://api.privy.io/v1/users/did%3Aprivy%3Ame%2F..%2Fyou'])
    answer = new Response(null, { status: 204 })
    await people.remove('me')
    expect(urls[1]).toBe('DELETE https://api.privy.io/v1/users/me')
    answer = new Response(null, { status: 404 })
    expect(await people.accountsOf('me')).toBe(null)
    answer = new Response(null, { status: 500 })
    await expect(people.accountsOf('me')).rejects.toThrow('500')
    await expect(people.remove('me')).rejects.toThrow('500')
  } finally {
    globalThis.fetch = real
  }
})

test('a deletion waits for what the same person still has running', async () => {
  let land = () => {}
  const order: string[] = []
  const chain = {
    houseOpen: () =>
      new Promise((resolve) => (land = () => (order.push('landed'), resolve({ hash: null, result: 0 })))),
    mustBeEmpty: async () => void order.push('checked'),
  } as unknown as Chain
  const people = { accountsOf: async () => [A], remove: async () => {} }
  const app = createApp(loadEnv({}), chain, async () => 'did:me', memoryStore(), people)
  const init = { method: 'POST', headers: { authorization: 'Bearer x' }, body: JSON.stringify({ who: A }) }
  const opening = app.request('/house/open', init)
  await Bun.sleep(10)
  const deleting = app.request('/account/delete', init)
  await Bun.sleep(10)
  land()
  expect((await opening).status).toBe(200)
  expect((await deleting).status).toBe(200)
  expect(order).toEqual(['landed', 'checked'])
  // Their sign-in still works for a while, but no longer for the money of the house.
  expect((await app.request('/house/open', init)).status).toBe(403)
})

test('the demo takes over nothing of the real one but its sign-in and database', () => {
  const real = {
    STELLAR_NETWORK: 'mainnet',
    KITE_CONTRACT_ID: 'real contract',
    FEE_PAYER_SECRET: 'real payer',
    HOUSE_SECRET: 'real house',
    PRIVY_APP_SECRET: 'real privy',
    TEST_ACCOUNT_SECRET: 'real stand-in',
    PRIVY_APP_ID: 'app',
    DATABASE_URL: 'postgres://db',
  }
  expect(demoEnv(real)).toBeNull()
  const [p, h] = [Keypair.random().secret(), Keypair.random().secret()]
  const keyed = (payer: string, house: string, more = {}) =>
    demoEnv({ ...real, DEMO_FEE_PAYER_SECRET: payer, DEMO_HOUSE_SECRET: house, ...more })
  expect(() => keyed(p, '')).toThrow('both')
  expect(() => keyed(p, p)).toThrow('differ')
  expect(() => keyed(p, 'wrong')).toThrow()
  expect(() => keyed(p, h, { HOUSE_SECRET: h })).toThrow('of its own')
  const demo = keyed(p, h)!
  expect(demo).toMatchObject({ network: 'testnet', feePayerSecret: p, houseSecret: h, windowSeconds: 600, goal: 3 })
  expect(demo).toMatchObject({ privyAppId: 'app', privyAppSecret: null, testAccountSecret: null })
  expect(JSON.stringify(demo, (_, v) => (typeof v === 'bigint' ? `${v}` : v))).not.toContain('real')
})

test('only what is under /demo reaches the demo, with its body and behind its own sign-in', async () => {
  const signedIn = async (token: string) => token
  const real = createApp(loadEnv({ GOAL: '10' }), null, signedIn)
  const demo = createApp(loadEnv({ GOAL: '3' }), null, signedIn)
  const both = withDemo(real, demo)
  const ask = (path: string, init?: RequestInit) => both(new Request(`http://kite${path}`, init))
  const goal = async (path: string) => ((await (await ask(path)).json()) as { goal: number }).goal
  expect(await goal('/config')).toBe(10)
  expect(await goal('/demo/config')).toBe(3)
  expect((await ask('/demo/calls/prepare', { method: 'POST', body: '{}' })).status).toBe(401)
  const headers = { authorization: 'Bearer me' }
  // 503 is the route itself, so the path was understood on the other side of the sign-in.
  expect((await ask('/demo/calls/prepare', { method: 'POST', body: '{}', headers })).status).toBe(503)
  expect((await ask('/demoted/config', { headers })).status).toBe(404)
  expect((await withDemo(real, null)(new Request('http://kite/demo/config', { headers }))).status).toBe(404)
})

test('a demo that hangs turns people away and leaves the real side alone', async () => {
  let free = () => {}
  const hang = new Promise<void>((resolve) => (free = resolve))
  const real = { fetch: () => new Response('real') }
  const both = withDemo(real, { fetch: () => hang.then(() => new Response('demo')) })
  const ask = (path: string) => both(new Request(`http://kite${path}`))
  const waiting = Array.from({ length: DEMO_AT_ONCE }, () => ask('/demo/config'))
  expect((await ask('/demo/config')).status).toBe(503)
  expect(await (await ask('/config')).text()).toBe('real')
  free()
  for (const answer of await Promise.all(waiting)) expect(await answer.text()).toBe('demo')
  expect((await ask('/demo/config')).status).toBe(200)
  // What Bun hands over when a health check sends no Host.
  expect(await (await both({ url: '/health' } as Request)).text()).toBe('real')
})

test('someone who leaves halfway through a request gives their place in the demo back', async () => {
  const demo = createApp(loadEnv({}), null)
  const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: withDemo(demo, demo) })
  const half = 'POST /demo/calls/prepare HTTP/1.1\r\nHost: kite\r\nTransfer-Encoding: chunked\r\n\r\n1\r\n{\r\n'
  for (let i = 0; i < DEMO_AT_ONCE; i++) {
    const socket = await Bun.connect({ hostname: '127.0.0.1', port: server.port!, socket: { data() {} } })
    socket.write(half)
    socket.flush()
    await Bun.sleep(5)
    socket.terminate()
  }
  await Bun.sleep(100)
  expect((await fetch(new URL('/demo/config', server.url))).status).toBe(200)
  await server.stop(true)
})
