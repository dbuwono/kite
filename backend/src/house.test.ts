import { SQL } from 'bun'
import {
  Account,
  Address,
  Asset,
  authorizeEntry,
  Keypair,
  nativeToScVal,
  Networks,
  scValToNative,
  SorobanDataBuilder,
  xdr,
} from '@stellar/stellar-sdk'
import { expect, test } from 'bun:test'

import { invocation, parseCall } from './calls'
import { createChain } from './chain'
import { loadEnv } from './env'
import { memoryStore, postgresStore } from './store'

const KITE = 'CAQT3H5OYLLAFR76RERSFT45NT7XCQGQVKPZWMBK3IXCKS3JZNREYI4A'
const TOKEN = 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA'
const ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'
const STAKE = 20n
const [payer, house] = [Keypair.random(), Keypair.random()]
const someone = () => Keypair.random().publicKey()

type Row = { a: string; b: string; state: string; turnA: boolean; deadline: number; repliesA: number }
type Sent = { method: string; args: unknown[] }

const addr = (who: string) => new Address(who).toScVal()
const i128 = (n: bigint) => nativeToScVal(n, { type: 'i128' })
const u64 = (n: number) => nativeToScVal(BigInt(n), { type: 'u64' })
const record = (fields: Record<string, xdr.ScVal>) =>
  xdr.ScVal.scvMap(
    Object.entries(fields).map(([key, val]) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val })),
  )

/** A network that keeps matches and balances in memory and answers the way the contract would. */
const db = process.env.TEST_DATABASE_URL ? new SQL(process.env.TEST_DATABASE_URL) : null
const testStore = () => (db ? postgresStore(db, crypto.randomUUID()) : memoryStore())

const network = (
  set: { token?: string; issuer?: boolean; minXlm?: number; houseReplies?: number } = {},
  store = testStore(),
) => {
  const world = {
    matches: [] as Row[],
    balance: new Map<string, bigint>(),
    sent: [] as Sent[],
    /** What the backend is told to expect. The contract itself always answers TOKEN. */
    token: set.token ?? TOKEN,
    /** What the network says the transaction costs, whatever it says the minimum is. */
    fee: '0',
    /** The contract each sent call went to. */
    sentTo: [] as string[],
    /** Makes the network ask the house to approve a transfer to this account instead of the real call. */
    lieTo: null as string | null,
    /** Makes the network ask this account to approve, whoever the call names. */
    askAs: null as string | null,
    /** Makes a sent transaction untraceable: taken by the network, then never found. */
    vanish: false,
    /** How one transaction, or `any`, ends instead of landing. */
    fate: new Map<string, 'FAILED' | 'unreadable'>(),
    /** Makes the network turn every transaction away. */
    refuse: false,
    /** When the network closed its last ledger, in seconds. */
    clock: 0,
    /** How many answers still come from a node that has not seen our last transaction. */
    behind: 0,
    /** How many sends still reach a node that calls the sequence number wrong. */
    badSeq: 0,
    sequences: [] as string[],
    /** Makes a sent transaction never come back, so the queue stays full. */
    stall: false,
    /** Ledger keys that exist, as base64. */
    accounts: new Set<string>(),
    /** A match number the network cannot read, for a reason other than it not existing. */
    broken: null as number | null,
    /** Matches the network has put away. The contract can still be asked about them. */
    archived: new Set<number>(),
    /** How many times the ledger was read, however many keys at once. */
    reads: 0,
    /** How many matches were asked of the contract one by one. */
    singles: 0,
    /** Runs at every such read, before it is answered. */
    onRead: null as (() => void) | null,
    /** Runs at every question about what is owed, after it is answered. */
    onOwed: null as (() => void) | null,
    /** The same for what an account holds. */
    onBalance: null as (() => void) | null,
    /** Makes the node leave out the contract itself. */
    gone: false,
    /** The stake the network asks a person to approve when they join or open. */
    asked: STAKE,
    /** Makes the token refuse to say what anyone holds. */
    mute: false,
    /** What the contract still owes everyone. */
    owed: 0n,
    /** Makes every simulation fail before anything is sent, as a network that is down would. */
    down: false,
    /** Makes a call that needs no approval come back asking for one. */
    slipIn: false,
    /** What the fee payer holds, in stroops. Three XLM of it are reserves. */
    xlm: 1_000_000_000n,
  }
  const read = (tx: { operations: { func: { value: xdr.InvokeContractArgs } }[] }) => {
    const call = (tx.operations[0]!.func as unknown as { invokeContract: xdr.InvokeContractArgs }).invokeContract
    return {
      contract: Address.fromScAddress(call.contractAddress).toString(),
      method: String(call.functionName),
      values: call.args,
      args: call.args.map((v) => scValToNative(v)) as unknown[],
    }
  }
  const row = (m: Row) =>
    record({
      a: addr(m.a),
      b: addr(m.b),
      deadline: u64(m.deadline),
      replies_a: xdr.ScVal.scvU32(m.repliesA),
      replies_b: xdr.ScVal.scvU32(0),
      state: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(m.state)]),
      turn_a: xdr.ScVal.scvBool(m.turnA),
    })
  // What the network keeps for the contract: the count beside the contract itself, and one entry a match.
  const kept = (key: xdr.LedgerKey) => {
    if (key.type !== 'contractData') return []
    if (Address.fromScAddress(key.contractData.contract).toString() !== KITE) return []
    if (key.contractData.durability !== xdr.ContractDataDurability.persistent) return []
    const asked = key.contractData.key
    const entry = (val: unknown) => [{ key, val: { type: 'contractData', contractData: { key: asked, val } } }]
    if (asked.type === 'scvLedgerKeyContractInstance') {
      if (world.gone) return []
      const storage = [{ key: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol('NextId')]), val: u64(world.matches.length) }]
      return entry({ type: 'scvContractInstance', instance: { storage } })
    }
    const [name, number] = scValToNative(asked) as [string, bigint]
    if (name !== 'Match') return []
    const id = Number(number)
    const m = world.matches[id]
    return m && id !== world.broken && !world.archived.has(id) ? entry(row(m)) : []
  }
  const run = (c: ReturnType<typeof read>, commit: boolean): xdr.ScVal => {
    const now = Math.floor(Date.now() / 1000)
    const [first, second, third] = c.args as [string, string, bigint]
    if (c.method === 'config')
      return record({ goal: xdr.ScVal.scvU32(10), stake: i128(STAKE), token: addr(TOKEN), window: u64(100) })
    if (c.method === 'balance' && world.mute) throw new Error('HostError: Error(Budget, ExceededLimit)')
    if (c.method === 'balance') {
      const held = i128(world.balance.get(first) ?? 0n)
      world.onBalance?.()
      return held
    }
    if (c.method === 'owed') {
      const due = i128(world.owed)
      world.onOwed?.()
      return due
    }
    if (c.method === 'transfer') {
      if (commit) world.balance.set(second, (world.balance.get(second) ?? 0n) + third)
      return xdr.ScVal.scvVoid()
    }
    if (c.method === 'open') {
      const row = { a: first, b: second, state: 'Waiting', turnA: false, deadline: now + 100, repliesA: 0 }
      if (commit) world.matches.push(row)
      return u64(world.matches.length - (commit ? 1 : 0))
    }
    const m = world.matches[Number(first)]
    if (!m) throw new Error('HostError: Error(Contract, #1)')
    if (Number(first) === world.broken) throw new Error('HostError: Error(Storage, MissingValue)')
    if (c.method === 'get_match') {
      world.singles++
      return row(m)
    }
    if (c.method === 'claim') {
      if (now <= m.deadline) throw new Error('ClockStillRunning')
      if (commit) m.state = m.state === 'Waiting' ? 'Expired' : 'Forfeited'
      return xdr.ScVal.scvVoid()
    }
    if (c.method === 'join') {
      if (m.state !== 'Waiting') throw new Error('HostError: Error(Contract, #9)')
      if (commit) m.state = 'Open'
      return xdr.ScVal.scvVoid()
    }
    if (c.method === 'reply') {
      if (commit) Object.assign(m, { repliesA: m.repliesA + 1, turnA: false })
      return xdr.ScVal.scvVoid()
    }
    throw new Error(`the stub has no ${c.method}`)
  }
  const asks = (who: string, root: xdr.SorobanAuthorizedInvocation) =>
    new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
        new xdr.SorobanAddressCredentials({
          address: new Address(who).toScAddress(),
          nonce: 1n,
          signatureExpirationLedger: 0,
          signature: xdr.ScVal.scvVoid(),
        }),
      ),
      rootInvocation: root,
    })
  const landed = new Map<string, xdr.ScVal>()
  const server = {
    getAccount: async (id: string) => new Account(id, '1'),
    getLatestLedger: async () => ({ sequence: 100 }),
    getAccountEntry: async () => ({
      balance: world.xlm,
      numSubEntries: 0,
      ext: { type: 'v1', v1: { ext: { type: 'v2', v2: { numSponsored: 0, numSponsoring: 4 } } } },
    }),
    getLedgerEntries: async (...keys: xdr.LedgerKey[]) => {
      if (world.down) throw new Error('timeout')
      if (keys.length > 200) throw new Error('too many keys')
      if (world.behind-- > 0) return { latestLedger: 99, entries: [] }
      world.reads++
      world.onRead?.()
      return {
        latestLedger: 100,
        entries: keys.flatMap((k) => (world.accounts.has(k.toXDR('base64')) ? [{ key: k }] : kept(k))),
      }
    },
    simulateTransaction: async (tx: never) => {
      if (world.down) throw new Error('timeout')
      if (world.behind-- > 0) return { error: 'HostError: Error(Contract, #1)', latestLedger: 99 }
      const c = read(tx)
      let retval: xdr.ScVal
      try {
        retval = run(c, false)
      } catch (e) {
        return { error: String(e), latestLedger: 100 }
      }
      const me = house.publicKey()
      // The contract takes the stake from whoever opens, and from the invited side when they join.
      const staker = c.method === 'open' ? (c.args[0] as string) : world.matches[Number(c.args[0])]?.b
      const staking = c.method === 'open' || c.method === 'join'
      const beneath = staking ? [invocation(TOKEN, 'transfer', [addr(staker!), addr(KITE), i128(world.asked)])] : []
      const honest = invocation(c.contract, c.method, c.values, beneath)
      // A transfer is approved by whoever the money leaves; everything else here is the house's.
      const from = (
        c.method === 'transfer' || c.method === 'open'
          ? c.args[0]
          : c.method === 'reply'
            ? c.args[1]
            : c.method === 'join'
              ? staker
              : me
      ) as string
      const theft = world.lieTo && invocation(TOKEN, 'transfer', [addr(from), addr(world.lieTo), i128(STAKE)])
      const signed = ['open', 'join', 'transfer', 'reply'].includes(c.method)
      const auth = signed ? [asks(world.askAs ?? from, theft || honest)] : world.slipIn ? [asks(me, honest)] : []
      // `_parsed` tells the SDK this is already the shape it hands back, not the raw wire answer.
      return {
        _parsed: true,
        events: [],
        transactionData: new SorobanDataBuilder().setResourceFee(world.fee),
        minResourceFee: '1',
        latestLedger: 100,
        result: { retval, auth },
      }
    },
    sendTransaction: async (tx: never) => {
      if (world.stall) return new Promise(() => {})
      world.sequences.push((tx as { sequence: string }).sequence)
      if (world.refuse) return { status: 'ERROR', errorResult: { result: { type: 'txInsufficientFee' } } }
      if (world.badSeq-- > 0) return { status: 'ERROR', errorResult: { result: { type: 'txBadSeq' } } }
      const c = read(tx)
      world.sent.push({ method: c.method, args: c.args })
      world.sentTo.push(c.contract)
      landed.set(Buffer.from((tx as { hash: () => Uint8Array }).hash()).toString('hex'), run(c, true))
      return { status: 'PENDING' }
    },
    getTransaction: async (hash: string) => {
      const fate = world.fate.get(hash) ?? world.fate.get('any')
      if (fate === 'unreadable') throw new Error('cannot be decoded')
      if (fate) return { status: fate, ledger: 100 }
      return world.vanish
        ? { status: 'NOT_FOUND', latestLedgerCloseTime: world.clock }
        : { status: 'SUCCESS', ledger: 100, returnValue: landed.get(hash) }
    },
  }
  const env = loadEnv({
    KITE_CONTRACT_ID: KITE,
    FEE_PAYER_SECRET: payer.secret(),
    HOUSE_SECRET: house.secret(),
    USDC_CONTRACT_ID: world.token,
    ...(set.issuer ? { USDC_ISSUER: ISSUER } : {}),
    STAKE: String(STAKE),
  })
  const start = () =>
    createChain(
      { ...env, minXlm: set.minXlm ?? 0, houseReplies: set.houseReplies ?? Infinity },
      server as never,
      store,
    )!
  /** `start` again is a restart: the same network and database, and nothing left in memory. */
  return { world, store, start, chain: start() }
}

const methods = (sent: Sent[]) => sent.map((s) => s.method)

test('the house refuses to sign when the network asks it to approve a different call', async () => {
  const { chain, world } = network()
  const who = someone()
  world.balance.set(who, STAKE)
  world.lieTo = someone()
  await expect(chain.houseOpen(who)).rejects.toThrow('something other than the call')
  await expect(chain.faucet(someone())).rejects.toThrow('something other than the call')
  expect(world.sent).toEqual([])
})

test('a call that needs no approval is not sent when the network slips one in', async () => {
  const { chain, world } = network()
  world.matches.push({ a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
  world.slipIn = true
  await expect(chain.claim(0)).rejects.toThrow('asking for an approval')
  expect(world.sent).toEqual([])
})

test('calls made at the same moment get one match and one helping of test money', async () => {
  const { chain, world } = network()
  const who = someone()
  const gifts = await Promise.allSettled([chain.faucet(who), chain.faucet(who), chain.faucet(who)])
  expect(gifts.filter((g) => g.status === 'fulfilled')).toHaveLength(1)
  expect(world.balance.get(who)).toBe(STAKE * 5n)
  const opens = await Promise.allSettled([chain.houseOpen(who), chain.houseOpen(who), chain.houseOpen(who)])
  expect(opens.filter((o) => o.status === 'fulfilled')).toHaveLength(1)
  expect(methods(world.sent)).toEqual(['transfer', 'open'])
  expect(world.sent[1]!.args).toEqual([house.publicKey(), who])
  expect(await chain.houseOpen(who)).toEqual({ hash: null, result: 0 })
  expect(methods(world.sent)).toEqual(['transfer', 'open'])
})

test('the house does not stake against an empty account, the fee payer or itself', async () => {
  const { chain, world } = network()
  await expect(chain.houseOpen(someone())).rejects.toThrow('cannot cover a stake')
  for (const who of [payer.publicKey(), house.publicKey()]) {
    await expect(chain.houseOpen(who)).rejects.toThrow('someone else')
    await expect(chain.faucet(who)).rejects.toThrow('someone else')
  }
  expect(world.sent).toEqual([])
})

test('a sweep answers where the house is on the clock, settles what ran out and leaves other matches alone', async () => {
  const { chain, world } = network()
  const me = house.publicKey()
  const soon = Math.floor(Date.now() / 1000) + 100
  world.matches.push(
    { a: me, b: someone(), state: 'Open', turnA: true, deadline: soon, repliesA: 3 },
    { a: me, b: someone(), state: 'Open', turnA: false, deadline: soon, repliesA: 0 },
    { a: me, b: someone(), state: 'Waiting', turnA: false, deadline: 1, repliesA: 0 },
    { a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 1, repliesA: 0 },
  )
  await Promise.all([chain.sweep(), chain.sweep()])
  expect(world.sent).toEqual([
    { method: 'reply', args: [0n, me, 3] },
    { method: 'claim', args: [2n] },
  ])
})

test('told to go quiet, a sample person stops answering and the stake still reaches who was left waiting', async () => {
  const { chain, world } = network({ houseReplies: 1 })
  const me = house.publicKey()
  const soon = Math.floor(Date.now() / 1000) + 100
  const m = { a: me, b: someone(), state: 'Open', turnA: true, deadline: soon, repliesA: 0 }
  world.matches.push(m)
  await chain.nudge(0)
  expect(methods(world.sent)).toEqual(['reply'])
  Object.assign(m, { turnA: true, repliesA: 1 })
  await chain.nudge(0)
  await chain.sweep()
  expect(methods(world.sent)).toEqual(['reply'])
  m.deadline = 1
  await chain.sweep()
  expect(methods(world.sent)).toEqual(['reply', 'claim'])
})

test('a person sends money out with their own approval, and only the transfer they asked for', async () => {
  const { chain, world } = network()
  const key = Keypair.random()
  const call = { method: 'send' as const, who: key.publicKey(), to: someone(), amount: '15' }
  await expect(chain.prepare(call)).rejects.toThrow('more than this account holds')
  world.balance.set(call.who, 15n)

  world.lieTo = someone()
  await expect(chain.prepare(call)).rejects.toThrow('something other than the call')
  world.lieTo = null

  const { entry, payload, validUntil } = await chain.prepare(call)
  const signature = Buffer.from(key.sign(Buffer.from(payload, 'hex'))).toString('hex')
  await chain.submit(call, entry, validUntil, signature)
  expect(world.sent).toEqual([{ method: 'transfer', args: [call.who, call.to, 15n] }])
  expect(world.sentTo).toEqual([TOKEN])
})

test('on the last of the XLM nothing new starts, and open matches can still be finished', async () => {
  const { chain, world } = network({ minXlm: 10 })
  const who = someone()
  world.balance.set(who, STAKE)
  world.matches.push({ a: house.publicKey(), b: who, state: 'Open', turnA: true, deadline: 1, repliesA: 0 })
  // Four sponsored reserves and the account's own two are 3 XLM, so 13 is just enough.
  world.xlm = 129_999_999n
  await expect(chain.houseOpen(who)).rejects.toThrow('not starting new matches')
  await expect(chain.prepare({ method: 'join', who, id: 0 })).rejects.toThrow('not starting new matches')
  await chain.claim(0)
  expect(methods(world.sent)).toEqual(['claim'])
  world.xlm = 130_000_000n
  await chain.houseOpen(who)
  expect(methods(world.sent)).toEqual(['claim', 'open'])
})

test('an approval that outlives the usual ten minutes is not paid for', async () => {
  const { chain, world } = network()
  const key = Keypair.random()
  const call = { method: 'send' as const, who: key.publicKey(), to: someone(), amount: '15' }
  world.balance.set(call.who, 15n)
  const { entry } = await chain.prepare(call)
  const long = 100_000
  let payload: Uint8Array = new Uint8Array()
  await authorizeEntry(
    xdr.SorobanAuthorizationEntry.fromXDR(entry, 'base64'),
    async (_, bytes) => ((payload = bytes), Promise.reject(new Error('captured'))),
    long,
    Networks.TESTNET,
  ).catch(() => null)
  const signature = Buffer.from(key.sign(Buffer.from(payload))).toString('hex')
  await expect(chain.submit(call, entry, long, signature)).rejects.toThrow('lasts too long')
  expect(world.sent).toEqual([])
})

test('a send needs another account and a whole amount above zero', () => {
  const who = someone()
  // Money sent to a contract, Kite included, could never come back.
  const muxed = 'MA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVAAAAAAAAAAAAAJLK'
  const wrong = [{ to: who }, { to: KITE }, { to: muxed }, { amount: '0' }, { amount: '1.5' }, { amount: 1 }]
  for (const bad of [...wrong, { amount: -1 }, { amount: '9'.repeat(20) }])
    expect(() => parseCall({ method: 'send', who, to: someone(), amount: '1', ...bad })).toThrow()
})

test('a person is only handed an approval for the call they asked for', async () => {
  const { chain, world } = network()
  const who = someone()
  world.matches.push({ a: who, b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
  const call = { method: 'reply' as const, who, id: 0, turn: 0 }
  world.lieTo = someone()
  await expect(chain.prepare(call)).rejects.toThrow('something other than the call')
  world.lieTo = null
  expect((await chain.prepare(call)).payload).toMatch(/^[0-9a-f]{64}$/)
  world.askAs = someone()
  await expect(chain.prepare(call)).rejects.toThrow('not from the person')
})

test('a token or stake other than the configured one stops every call that moves money', async () => {
  const { chain, world } = network({ token: KITE })
  await expect(chain.faucet(someone())).rejects.toThrow('not the token the contract holds')
  expect(world.sent).toEqual([])
})

test('a transaction is not signed when its fee is above the cap, whatever minimum the network quotes', async () => {
  const { chain, world } = network()
  world.matches.push({ a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
  world.fee = '4000000000'
  await expect(chain.claim(0)).rejects.toThrow('refusing a fee')
  expect(world.sent).toEqual([])
})

test('a call the contract refuses never takes a place in the queue, and a full queue turns new work away', async () => {
  const { chain, world } = network()
  world.matches.push({ a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
  const flood = await Promise.allSettled(Array.from({ length: 200 }, () => chain.claim(7)))
  expect(flood.every((f) => f.status === 'rejected' && !String(f.reason).includes('busy'))).toBe(true)
  await chain.claim(0)
  expect(methods(world.sent)).toEqual(['claim'])

  const full = network()
  full.world.stall = true
  let busy = 0
  for (let id = 0; id < 60; id++) {
    full.world.matches.push({ a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
    full.chain.claim(id).catch((e) => String(e).includes('busy') && busy++)
  }
  await new Promise((resolve) => setTimeout(resolve, 100))
  expect(busy).toBe(48)
})

test('a person finds the unclosed matches they were invited to', async () => {
  const { chain, world } = network()
  const who = someone()
  const row = { a: someone(), turnA: true, deadline: 0, repliesA: 0 }
  world.matches.push(
    { ...row, b: who, state: 'Open' },
    { ...row, b: someone(), state: 'Open' },
    { ...row, b: who, state: 'Ended' },
    { ...row, b: who, state: 'Waiting' },
  )
  expect((await chain.matchesOf(who)).map((m) => m.id)).toEqual([0, 3])
})

test('joining and opening are approved with one stake going in, and nothing else', async () => {
  const { chain, world } = network()
  const [who, other] = [someone(), someone()]
  world.matches.push({ a: house.publicKey(), b: who, state: 'Waiting', turnA: false, deadline: 1e12, repliesA: 0 })
  const join = { method: 'join' as const, who, id: 0 }
  const open = { method: 'open' as const, who, other }
  expect((await chain.prepare(join)).payload).toMatch(/^[0-9a-f]{64}$/)
  expect((await chain.prepare(open)).payload).toMatch(/^[0-9a-f]{64}$/)
  world.asked = STAKE + 1n
  await expect(chain.prepare(join)).rejects.toThrow('something other than the call')
  await expect(chain.prepare(open)).rejects.toThrow('something other than the call')
})

test('a node that is behind our last transaction is asked again, not believed', async () => {
  const { chain, world } = network()
  const who = someone()
  world.balance.set(who, STAKE)
  await chain.houseOpen(who)
  world.behind = 2
  expect((await chain.prepare({ method: 'join', who, id: 0 })).payload).toMatch(/^[0-9a-f]{64}$/)
  expect(world.behind).toBeLessThan(1)
  // An answer that stays old is our trouble, not the contract saying no.
  world.behind = 1000
  await expect(chain.prepare({ method: 'join', who, id: 0 })).rejects.toThrow('behind our last transaction')
}, 15_000)

test('a send that reaches a node behind is delivered again, and the next one takes the next number', async () => {
  const { chain, world } = network()
  const [one, two] = [someone(), someone()]
  world.balance.set(one, STAKE).set(two, STAKE)
  world.badSeq = 1
  await chain.houseOpen(one)
  await chain.houseOpen(two)
  expect(methods(world.sent)).toEqual(['open', 'open'])
  // The stub's network always says 1, so only the backend's own memory can give 3.
  expect(world.sequences).toEqual(['2', '2', '3'])
}, 15_000)

test('test money that was never sent can be asked for again', async () => {
  const { chain, world } = network()
  const who = someone()
  world.down = true
  await expect(chain.faucet(who)).rejects.toThrow('timeout')
  world.down = false
  await chain.faucet(who)
  expect(world.balance.get(who)).toBe(STAKE * 5n)
})

test('preparing an account setup takes no place in the queue', async () => {
  const { chain, world } = network({ issuer: true })
  world.stall = true
  for (let id = 0; id < 12; id++) {
    world.matches.push({ a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
    chain.claim(id).catch(() => null)
  }
  const soon = (ms: number) => new Promise<string>((resolve) => setTimeout(() => resolve('still waiting'), ms))
  await soon(100)
  await expect(chain.claim(0)).rejects.toThrow('busy')
  // It waits for the call in flight and is not turned away, however full the queue is.
  const setup = chain.prepareSetup(someone()).then(
    () => 'done',
    (e) => String(e),
  )
  expect(await Promise.race([setup, soon(100)])).toBe('still waiting')
})

test('a restart forgets neither the match a sample person opened nor who has had test money', async () => {
  const { chain, start, world } = network()
  const who = someone()
  await chain.faucet(who)
  await chain.houseOpen(who)
  const again = start()
  expect(await again.houseOpen(who)).toEqual({ hash: null, result: 0 })
  await expect(again.faucet(who)).rejects.toThrow('already has test money')
  // Someone who lost it all may have more, but only the note of it knows how often.
  for (let i = 0; i < 2; i++) {
    world.balance.set(who, 0n)
    await again.faucet(who)
  }
  world.balance.set(who, 0n)
  await expect(start().faucet(who)).rejects.toThrow('all the test money for today')
  expect(methods(world.sent)).toEqual(['transfer', 'open', 'transfer', 'transfer'])
})

test('what was in flight at a stop is settled before anything new is sent', async () => {
  const { store, start, world } = network()
  world.matches.push({ a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
  world.vanish = true
  await store.sent({ hash: crypto.randomUUID(), kind: 'faucet', who: null, sequence: '1', expires: 1e11 })
  const claim = start().claim(0)
  await new Promise((resolve) => setTimeout(resolve, 200))
  expect(world.sent).toEqual([])
  expect(await store.count('faucet')).toBe(1)
  // Its time has passed on the network's own clock, so it never landed.
  world.clock = 1e11 + 1
  await new Promise((resolve) => setTimeout(resolve, 1200))
  world.vanish = false
  await claim
  expect(methods(world.sent)).toEqual(['claim'])
  expect([await store.count('faucet'), await store.count('claim')]).toEqual([0, 1])
  expect(await store.pending()).toEqual([])
})

test('one transaction nobody can read does not stop the house, and the others are settled', async () => {
  const { store, start, world } = network()
  const row = { a: house.publicKey(), b: someone(), state: 'Open', turnA: true, deadline: 1e12, repliesA: 0 }
  world.matches.push(row)
  const note = { kind: 'old', who: null, sequence: '1', expires: 1 }
  const [stuck, failed, landed, later] = Array.from({ length: 4 }, () => crypto.randomUUID()) as [
    string,
    string,
    string,
    string,
  ]
  world.fate.set(stuck, 'unreadable').set(failed, 'FAILED')
  for (const hash of [stuck, failed, landed]) await store.sent({ ...note, hash })
  const chain = start()
  await chain.sweep()
  expect(methods(world.sent)).toEqual(['reply'])
  expect((await store.pending()).map((t) => t.hash)).toEqual([stuck])
  expect(await store.count('old')).toBe(2)
  // One whose end was unclear while running is settled by the next pass.
  await store.sent({ ...note, hash: later })
  await chain.sweep()
  expect((await store.pending()).map((t) => t.hash)).toEqual([stuck])
  expect(await store.reached()).toMatchObject({ ledger: 100 })
})

test('a node that never gets past the last ledger does not hold up new work', async () => {
  const { store, start, world } = network()
  world.matches.push({ a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
  world.vanish = true
  await store.sent({ hash: crypto.randomUUID(), kind: 'old', who: null, sequence: '1', expires: 1 })
  const claim = start().claim(0)
  await new Promise((resolve) => setTimeout(resolve, 300))
  expect(methods(world.sent)).toEqual(['claim'])
  world.vanish = false
  await claim
  expect(await store.pending()).toHaveLength(1)
})

test('a transaction that fails or is turned away is written down as failed', async () => {
  const { chain, store, world } = network()
  world.matches.push({ a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
  world.fate.set('any', 'FAILED')
  await expect(chain.claim(0)).rejects.toThrow('ended as FAILED')
  world.matches[0]!.state = 'Open'
  world.refuse = true
  await expect(chain.claim(0)).rejects.toThrow('txInsufficientFee')
  expect([await store.count('claim'), (await store.pending()).length]).toEqual([0, 0])
})

test('a payment that landed is answered even when its end cannot be written down', async () => {
  const { chain, world } = network({}, { ...memoryStore(), ended: () => Promise.reject(new Error('no database')) })
  world.matches.push({ a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
  expect((await chain.claim(0)).hash).toMatch(/^[0-9a-f]{64}$/)
})

test('after a restart a node that is behind our last transaction is still not believed', async () => {
  const { store, start, world } = network()
  const who = someone()
  world.matches.push({ a: someone(), b: who, state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
  const hash = crypto.randomUUID()
  await store.sent({ hash, kind: 'old', who: null, sequence: '1', expires: 1 })
  await store.ended(hash, 'landed', 100)
  world.behind = 1
  expect(await start().matchesOf(who)).toHaveLength(1)
})

test('a match someone else saves in the middle of a look is not missed', async () => {
  for (const between of ['next', 'unclosed'] as const) {
    const real = testStore()
    const who = someone()
    const a = someone()
    const save = () => real.save([{ id: 0, a, b: who, closed: false }])
    const next = async () => {
      const found = await real.next()
      if (between === 'next') await save()
      return found
    }
    const unclosed: typeof real.unclosed = async (side) => {
      const found = await real.unclosed(side)
      if (between === 'unclosed') await save()
      return found
    }
    const { chain, world } = network({}, { ...real, next, unclosed })
    world.matches.push({ a, b: who, state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
    expect((await chain.matchesOf(who)).map((m) => m.id)).toEqual([0])
  }
})

test('an open whose end is unknown counts for its person and toward the limit', async () => {
  const { store, start, world } = network()
  const [who, other] = [someone(), someone()]
  world.balance.set(who, STAKE).set(other, STAKE)
  const row = { a: house.publicKey(), state: 'Waiting', turnA: false, deadline: 1e12, repliesA: 0 }
  for (let i = 0; i < 19; i++) world.matches.push({ ...row, b: someone() })
  world.vanish = true
  await store.sent({ hash: crypto.randomUUID(), kind: 'house open', who, sequence: '1', expires: 1 })
  const chain = start()
  await expect(chain.houseOpen(who)).rejects.toThrow('already on the way')
  await expect(chain.houseOpen(other)).rejects.toThrow('busy')
  expect(world.sent).toEqual([])
})

test('test money runs out for the day', async () => {
  const { chain, store, world } = network()
  for (let i = 0; i < 200; i++) {
    const hash = crypto.randomUUID()
    await store.sent({ hash, kind: 'faucet', who: someone(), sequence: '1', expires: 1 })
    await store.ended(hash, 'landed', 100)
  }
  await expect(chain.faucet(someone())).rejects.toThrow('run out')
  expect(world.sent).toEqual([])
})

test('nothing is sent while it cannot be written down first', async () => {
  const store = { ...memoryStore(), sent: () => Promise.reject(new Error('no database')) }
  const { chain, world } = network({}, store)
  world.matches.push({ a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 })
  await expect(chain.claim(0)).rejects.toThrow('no database')
  expect(world.sent).toEqual([])
})

test('hundreds of matches are read together, and an archived one is still found', async () => {
  const { chain, world } = network()
  const who = someone()
  for (let i = 0; i < 450; i++)
    world.matches.push({
      a: someone(),
      b: i % 150 ? someone() : who,
      state: 'Open',
      turnA: false,
      deadline: 1e12,
      repliesA: 0,
    })
  world.archived.add(300)
  expect((await chain.matchesOf(who)).map((m) => m.id)).toEqual([0, 150, 300])
  expect(world.reads).toBe(3)
  expect(world.singles).toBe(1)
})

test('a match opened between two reads is found in the same pass', async () => {
  const { chain, world } = network()
  const who = someone()
  const row = { a: someone(), state: 'Open', turnA: false, deadline: 1e12, repliesA: 0 }
  for (let i = 0; i < 250; i++) world.matches.push({ ...row, b: someone() })
  world.onRead = () => void (world.reads === 2 && world.matches.push({ ...row, b: who }))
  expect((await chain.matchesOf(who)).map((m) => m.id)).toEqual([250])
})

test('matches are not said to be none when the node is behind or leaves the contract out', async () => {
  const { chain, world } = network()
  const who = someone()
  world.balance.set(who, STAKE)
  await chain.houseOpen(who)
  world.behind = 1
  world.reads = 0
  expect(await chain.matchesOf(who)).toHaveLength(1)
  expect(world.reads).toBe(1)
  world.gone = true
  await expect(chain.matchesOf(who)).rejects.toThrow('could not be read')
})

test('matches opened while the house goes through the others still count toward its limit of 20', async () => {
  const { chain, world } = network()
  const row = { a: house.publicKey(), state: 'Waiting', turnA: false, repliesA: 0 }
  // Seventeen that wait, and one whose settling keeps the pass busy.
  for (let i = 0; i < 18; i++) world.matches.push({ ...row, b: someone(), deadline: i ? 1e12 : 0 })
  const open = () => {
    const who = someone()
    world.balance.set(who, STAKE)
    return chain.houseOpen(who).catch(() => null)
  }
  const five = () => Promise.all(Array.from({ length: 5 }, open))
  const onTheWay = open()
  const sweep = chain.sweep()
  await new Promise((resolve) => setTimeout(resolve, 50))
  await Promise.all([onTheWay, sweep, five()])
  await five()
  expect(world.matches.filter((m) => m.state === 'Waiting')).toHaveLength(20)
}, 15_000)

test('a match that cannot be read does not hide the ones after it from the house', async () => {
  const { chain, world } = network()
  const me = house.publicKey()
  const row = { a: me, b: someone(), state: 'Open', turnA: true, deadline: Math.floor(Date.now() / 1000) + 100 }
  world.matches.push({ ...row, repliesA: 1 }, { ...row, repliesA: 2 }, { ...row, repliesA: 3 })
  world.broken = 1
  await chain.sweep()
  expect(world.sent.map((s) => s.args[0])).toEqual([0n, 2n])
})

test('asking the house for the same move many times queues it once, and nobody else is turned away', async () => {
  const { chain, world } = network()
  const me = house.publicKey()
  const soon = Math.floor(Date.now() / 1000) + 100
  world.matches.push(
    { a: me, b: someone(), state: 'Open', turnA: true, deadline: soon, repliesA: 0 },
    { a: someone(), b: someone(), state: 'Open', turnA: true, deadline: 0, repliesA: 0 },
  )
  const nudges = Array.from({ length: 100 }, () => chain.nudge(0))
  await chain.claim(1)
  await Promise.all(nudges)
  expect(methods(world.sent).sort()).toEqual(['claim', 'reply'])
})

test('test money that may still arrive is not handed out a second time', async () => {
  const { chain, world } = network()
  const who = someone()
  world.vanish = true
  await expect(chain.faucet(who)).rejects.toThrow('did not land')
  world.vanish = false
  await expect(chain.faucet(who)).rejects.toThrow('already has test money')
}, 60_000)

test('with no USDC issuer, an account that exists has nothing to set up and a new one is refused', async () => {
  const { chain, world } = network()
  const who = someone()
  const accountId = Keypair.fromPublicKey(who).xdrAccountId()
  world.accounts.add(xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId })).toXDR('base64'))
  expect(await chain.prepareSetup(who)).toEqual({ ready: true })
  await expect(chain.prepareSetup(someone())).rejects.toThrow('account setup is off')
})

test('an account is only empty with no money, no stake and nothing on its way', async () => {
  const { chain, store, world } = network()
  const who = someone()
  await chain.mustBeEmpty(who)
  world.balance.set(who, 1n)
  await expect(chain.mustBeEmpty(who)).rejects.toThrow('holds money')
  world.balance.delete(who)
  world.owed = 1n
  await expect(chain.mustBeEmpty(who)).rejects.toThrow('holds money')
  world.owed = 0n
  const deadline = Math.floor(Date.now() / 1000) + 100
  const match = { a: house.publicKey(), b: who, state: 'Waiting', turnA: false, deadline, repliesA: 0 }
  world.matches.push(match)
  await chain.mustBeEmpty(who)
  match.state = 'Open'
  await expect(chain.mustBeEmpty(who)).rejects.toThrow('chat open')
  // Their own stake sits in a match they opened themselves, even before anyone joins.
  match.state = 'Ended'
  const own = { ...match, a: who, b: house.publicKey(), state: 'Waiting' }
  world.matches.push(own)
  await expect(chain.mustBeEmpty(who)).rejects.toThrow('chat open')
  own.state = 'Ended'
  await chain.mustBeEmpty(who)
  await store.sent({ hash: crypto.randomUUID(), kind: 'join', who, sequence: '1', expires: 5 })
  await expect(chain.mustBeEmpty(who)).rejects.toThrow('on its way')
  world.down = true
  await expect(chain.mustBeEmpty(someone())).rejects.toThrow('timeout')
})

test('what cannot be read is never taken for an empty account', async () => {
  const { chain, world } = network()
  const who = someone()
  world.mute = true
  await expect(chain.mustBeEmpty(who)).rejects.toThrow('refused')
  world.mute = false
  const deadline = Math.floor(Date.now() / 1000) + 100
  world.matches.push({ a: house.publicKey(), b: who, state: 'Open', turnA: false, deadline, repliesA: 0 })
  world.broken = 0
  await expect(chain.mustBeEmpty(who)).rejects.toThrow('could not be read')
})

test('a match that closes while an account is checked still counts', async () => {
  const { chain, world } = network()
  const who = someone()
  const deadline = Math.floor(Date.now() / 1000) + 100
  const match = { a: house.publicKey(), b: who, state: 'Open', turnA: false, deadline, repliesA: 0 }
  world.matches.push(match)
  world.onOwed = () => {
    match.state = 'Ended'
    world.owed = STAKE
  }
  await expect(chain.mustBeEmpty(who)).rejects.toThrow('chat open')
})

test('a payout that lands while an account is checked still counts', async () => {
  const { chain, world } = network()
  const who = someone()
  world.owed = STAKE
  world.onBalance = () => {
    world.balance.set(who, STAKE)
    world.owed = 0n
  }
  await expect(chain.mustBeEmpty(who)).rejects.toThrow('holds money')
})

test('an account is never checked against an older ledger than the answer before', async () => {
  const { chain, world } = network()
  world.owed = STAKE
  let reads = 0
  // Both sides of the matches are read by then; the next answer comes from a node that lags.
  world.onRead = () => {
    if (++reads === 2) world.behind = 1
  }
  await expect(chain.mustBeEmpty(someone())).rejects.toThrow('holds money')
})

test('with a USDC issuer, an account that has the trustline is still asked what it holds', async () => {
  const { chain, world } = network({ issuer: true })
  const who = someone()
  await chain.mustBeEmpty(who)
  const accountId = Keypair.fromPublicKey(who).xdrAccountId()
  const asset = new Asset('USDC', ISSUER).toTrustLineXDRObject()
  world.accounts.add(xdr.LedgerKey.trustline(new xdr.LedgerKeyTrustLine({ accountId, asset })).toXDR('base64'))
  world.balance.set(who, 1n)
  await expect(chain.mustBeEmpty(who)).rejects.toThrow('holds money')
})
