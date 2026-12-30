import {
  Account,
  Address,
  Keypair,
  nativeToScVal,
  Networks,
  type Operation,
  Transaction,
  TransactionBuilder,
  xdr,
} from '@stellar/stellar-sdk'
import { expect, test } from 'bun:test'

import { createApp } from './app'
import { BadCall, invocation, mustBeApprovedBy, mustBeExactly } from './calls'
import { createChain, houseMove } from './chain'
import { loadEnv } from './env'

const KITE = 'CAQT3H5OYLLAFR76RERSFT45NT7XCQGQVKPZWMBK3IXCKS3JZNREYI4A'
const payer = Keypair.random()
const [person, stranger] = [Keypair.random().publicKey(), Keypair.random().publicKey()]

const joining = (credentials: xdr.SorobanCredentials) =>
  new xdr.SorobanAuthorizationEntry({
    credentials,
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        new xdr.InvokeContractArgs({
          contractAddress: new Address(KITE).toScAddress(),
          functionName: 'join',
          args: [],
        }),
      ),
      subInvocations: [],
    }),
  }).toXDR('base64')

const signedBy = (who: string) =>
  xdr.SorobanCredentials.sorobanCredentialsAddress(
    new xdr.SorobanAddressCredentials({
      address: new Address(who).toScAddress(),
      nonce: 1n,
      signatureExpirationLedger: 0,
      signature: xdr.ScVal.scvVoid(),
    }),
  )

const submit = async (entry: string) => {
  const touched: string[] = []
  const network = new Proxy({}, { get: (_, name) => () => (touched.push(String(name)), Promise.reject(new Error())) })
  const env = loadEnv({ KITE_CONTRACT_ID: KITE, FEE_PAYER_SECRET: payer.secret() })
  const app = createApp(env, createChain(env, network as never))
  const body = { method: 'join', who: person, id: 0, entry, validUntil: 100, signature: '00'.repeat(64) }
  const res = await app.request('/calls/submit', { method: 'POST', body: JSON.stringify(body) })
  return { status: res.status, error: ((await res.json()) as { error: string }).error, touched }
}

test('an approval that asks for the source account is refused before anything reaches the network', async () => {
  const out = await submit(joining(xdr.SorobanCredentials.sorobanCredentialsSourceAccount()))
  expect(out).toEqual({ status: 400, error: 'the approval is not from the person making the call', touched: [] })
})

test('an approval from someone other than the caller is refused', async () => {
  const out = await submit(joining(signedBy(stranger)))
  expect(out).toEqual({ status: 400, error: 'the approval is not from the person making the call', touched: [] })
})

test('a signature that does not verify is refused before anything reaches the network', async () => {
  const out = await submit(joining(signedBy(person)))
  expect(out).toEqual({ status: 400, error: 'the signature does not match the approval', touched: [] })
})

test('the same rule holds for the approval the backend hands out', () => {
  const read = (entry: string) => xdr.SorobanAuthorizationEntry.fromXDR(entry, 'base64')
  expect(() => mustBeApprovedBy(read(joining(signedBy(person))), person)).not.toThrow()
  expect(() => mustBeApprovedBy(read(joining(signedBy(stranger))), person)).toThrow(BadCall)
})

const USDC = 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA'
const ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'
const key = Keypair.random()
const me = key.publicKey()

const network = (has: { account: boolean; trustline: boolean }) => {
  const state = { sequence: '5', sent: [] as Transaction[] }
  const server = {
    getLedgerEntries: async (...keys: xdr.LedgerKey[]) => ({
      entries: keys.filter((_, i) => (i === 0 ? has.account : has.trustline)).map((k) => ({ key: k })),
    }),
    getAccount: async (id: string) => new Account(id, state.sequence),
    sendTransaction: async (tx: Transaction) => (state.sent.push(tx), { status: 'PENDING' }),
    getTransaction: async () => ({ status: 'SUCCESS' }),
  }
  const env = loadEnv({
    KITE_CONTRACT_ID: KITE,
    FEE_PAYER_SECRET: payer.secret(),
    USDC_CONTRACT_ID: USDC,
    USDC_ISSUER: ISSUER,
    NEW_PEOPLE_PER_DAY: '1',
  })
  const app = createApp(env, createChain(env, server as never))
  const post = async (step: string, body: unknown) => {
    const res = await app.request(`/setup/${step}`, { method: 'POST', body: JSON.stringify(body) })
    return { status: res.status, body: (await res.json()) as Record<string, string> }
  }
  return { state, post }
}
const nothing = { account: false, trustline: false }
const read = (tx: string) => TransactionBuilder.fromXDR(tx, Networks.TESTNET) as Transaction
const sign = (payload: string) => Buffer.from(key.sign(Buffer.from(payload, 'hex'))).toString('hex')
const notOurs = { status: 400, body: { error: 'this is not a setup the backend prepared for this account' } }

test('a prepared setup lends both reserves, gives no XLM and carries no signature', async () => {
  const { body } = await network(nothing).post('prepare', { who: me })
  const tx = read(body.tx!)
  expect(tx.signatures).toHaveLength(0)
  expect(tx.source).toBe(payer.publicKey())
  expect(tx.operations).toMatchObject([
    { type: 'beginSponsoringFutureReserves', sponsoredId: me },
    { type: 'createAccount', destination: me, startingBalance: '0.0000000' },
    { type: 'changeTrust', source: me, line: { code: 'USDC', issuer: ISSUER } },
    { type: 'endSponsoringFutureReserves', source: me },
  ])
})

test('an existing account only gets the trustline, and a ready one gets nothing', async () => {
  const { body } = await network({ account: true, trustline: false }).post('prepare', { who: me })
  expect(read(body.tx!).operations.map((op) => op.type)).toEqual([
    'beginSponsoringFutureReserves',
    'changeTrust',
    'endSponsoringFutureReserves',
  ])
  const ready = await network({ account: true, trustline: true }).post('prepare', { who: me })
  expect(ready.body).toEqual({ ready: true } as never)
})

test('a signed setup is sent once, signed by the person and the backend', async () => {
  const { state, post } = network(nothing)
  const { tx, tag, payload } = (await post('prepare', { who: me })).body
  const out = await post('submit', { who: me, tx, tag, signature: sign(payload!) })
  expect(out.status).toBe(200)
  expect(state.sent).toHaveLength(1)
  const hash = Buffer.from(state.sent[0]!.hash())
  const signers = state.sent[0]!.signatures.map((s) => [key, payer].find((k) => k.verify(hash, s.signature)))
  expect(signers).toEqual([key, payer])
})

test('a setup the backend did not prepare, or prepared for someone else, is refused and nothing is sent', async () => {
  const { state, post } = network(nothing)
  const { tx, tag, payload } = (await post('prepare', { who: me })).body
  const signature = sign(payload!)
  const flipped = (tag![0] === '0' ? '1' : '0') + tag!.slice(1)
  expect(await post('submit', { who: me, tx, tag: flipped, signature })).toEqual(notOurs)
  expect(await post('submit', { who: stranger, tx, tag, signature })).toEqual(notOurs)
  const signed = read(tx!)
  signed.sign(payer)
  expect(await post('submit', { who: me, tx: signed.toXDR(), tag, signature })).toEqual(notOurs)
  const bad = await post('submit', { who: me, tx, tag, signature: '00'.repeat(64) })
  expect(bad.body.error).toBe('the signature does not match the setup')
  expect(state.sent).toHaveLength(0)
})

test('a setup overtaken by another call is refused and nothing is sent', async () => {
  const { state, post } = network(nothing)
  const { tx, tag, payload } = (await post('prepare', { who: me })).body
  state.sequence = '6'
  const out = await post('submit', { who: me, tx, tag, signature: sign(payload!) })
  expect(out).toEqual({ status: 400, body: { error: 'the setup is out of date: prepare it again' } })
  expect(state.sent).toHaveLength(0)
})

test('the fee payer cannot be set up', async () => {
  expect((await network(nothing).post('prepare', { who: payer.publicKey() })).status).toBe(400)
})

test('an issuer that is not the one behind the token stops the backend from starting', () => {
  const base = { KITE_CONTRACT_ID: KITE, FEE_PAYER_SECRET: payer.secret() }
  expect(() => createChain(loadEnv({ ...base, USDC_CONTRACT_ID: USDC, USDC_ISSUER: stranger }))).toThrow('USDC_ISSUER')
  expect(() => createChain(loadEnv({ ...base, USDC_ISSUER: ISSUER }))).toThrow('USDC_ISSUER')
})

test('the house may not be the fee payer', () => {
  const env = loadEnv({ KITE_CONTRACT_ID: KITE, FEE_PAYER_SECRET: payer.secret(), HOUSE_SECRET: payer.secret() })
  expect(() => createChain(env)).toThrow('HOUSE_SECRET')
})

test('without a house the sample people and test money are refused before anything reaches the network', async () => {
  const touched: string[] = []
  const none = new Proxy({}, { get: (_, name) => () => (touched.push(String(name)), Promise.reject(new Error())) })
  const env = loadEnv({ KITE_CONTRACT_ID: KITE, FEE_PAYER_SECRET: payer.secret() })
  const app = createApp(env, createChain(env, none as never))
  for (const step of ['open', 'faucet']) {
    const res = await app.request(`/house/${step}`, { method: 'POST', body: JSON.stringify({ who: person }) })
    expect(res.status).toBe(400)
  }
  expect(touched).toEqual([])
})

test('the house hands out no money on mainnet', async () => {
  const env = loadEnv({
    STELLAR_NETWORK: 'mainnet',
    STELLAR_RPC_URL: 'https://rpc.example',
    KITE_CONTRACT_ID: KITE,
    FEE_PAYER_SECRET: payer.secret(),
    HOUSE_SECRET: Keypair.random().secret(),
  })
  await expect(createChain(env)!.faucet(person)).rejects.toThrow('no test money on mainnet')
})

test('the house signs only the exact call it asked for', () => {
  const amount = xdr.ScVal.scvU32(5)
  const to = (who: string) => new Address(who).toScVal()
  const asked = invocation(USDC, 'transfer', [to(person), amount])
  const entry = (root: xdr.SorobanAuthorizedInvocation) =>
    new xdr.SorobanAuthorizationEntry({ credentials: signedBy(person), rootInvocation: root })
  expect(() => mustBeExactly(entry(asked), asked)).not.toThrow()
  const others = [
    invocation(USDC, 'transfer', [to(stranger), amount]),
    invocation(USDC, 'transfer', [to(person), xdr.ScVal.scvU32(500)]),
    invocation(USDC, 'approve', [to(person), amount]),
    invocation(KITE, 'transfer', [to(person), amount]),
    invocation(USDC, 'transfer', [to(person), amount], [invocation(USDC, 'transfer', [to(stranger), amount])]),
  ]
  for (const other of others) expect(() => mustBeExactly(entry(other), asked)).toThrow(BadCall)
})

test('the house answers on its turn, settles what ran out, and leaves the rest alone', () => {
  const m = { a: person, state: 'open', turn: 'a' as const, deadline: 100 }
  expect(houseMove(m, person, 100)).toBe('reply')
  expect(houseMove({ ...m, turn: 'b' }, person, 100)).toBe(null)
  expect(houseMove({ ...m, turn: 'b' }, person, 101)).toBe('claim')
  expect(houseMove({ ...m, state: 'waiting' }, person, 50)).toBe(null)
  expect(houseMove({ ...m, state: 'waiting' }, person, 101)).toBe('claim')
  expect(houseMove({ ...m, state: 'ended' }, person, 101)).toBe(null)
  expect(houseMove(m, stranger, 100)).toBe(null)
})

test('an account answer carries the record the contract keeps, closed chats included', async () => {
  const env = loadEnv({ KITE_CONTRACT_ID: KITE, FEE_PAYER_SECRET: payer.secret(), USDC_CONTRACT_ID: USDC })
  const u32: ['symbol', 'u32'] = ['symbol', 'u32']
  const answers: Record<string, xdr.ScVal> = {
    config: nativeToScVal({ token: new Address(USDC), stake: env.stake, window: 172800n, goal: 10 }),
    record: nativeToScVal(
      { chats: 6, goodbyes: 2, kept_going: 3, vanished: 1 },
      { type: { chats: u32, goodbyes: u32, kept_going: u32, vanished: u32 } },
    ),
    balance: nativeToScVal(50_000_000n, { type: 'i128' }),
    owed: nativeToScVal(0n, { type: 'i128' }),
  }
  const server = {
    simulateTransaction: async (tx: Transaction) => {
      const call = (tx.operations[0] as Operation.InvokeHostFunction).func.value as xdr.InvokeContractArgs
      return { transactionData: {}, result: { retval: answers[call.functionName.toString()] } }
    },
  }
  const res = await createApp(env, createChain(env, server as never)).request(`/accounts/${me}`)
  expect(await res.json()).toEqual({
    balance: '50000000',
    owed: '0',
    ready: null,
    record: { keptGoing: 3, goodbyes: 2, vanished: 1, chats: 6 },
  })
})

test('only accounts that were really made count against the day', async () => {
  const { post, state } = network(nothing)
  for (let i = 0; i < 3; i++) expect((await post('submit', {})).status).toBe(400)
  const setup = async () => {
    const { body } = await post('prepare', { who: me })
    return post('submit', { who: me, tx: body.tx, tag: body.tag, signature: sign(body.payload!) })
  }
  expect((await setup()).status).toBe(200)
  expect((await setup()).body.error).toBe('no more new accounts today')
  expect(state.sent).toHaveLength(1)
})
