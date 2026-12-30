import { createHmac, timingSafeEqual } from 'node:crypto'

import {
  Account,
  Address,
  Asset,
  authorizeEntry,
  Keypair,
  nativeToScVal,
  Networks,
  Operation,
  rpc,
  scValToNative,
  StrKey,
  Transaction,
  TransactionBuilder,
  xdr,
} from '@stellar/stellar-sdk'
import type { AccountResponse, Call, MatchResponse, PrepareResponse, SetupResponse, SubmitResponse } from '@kite/sdk'

import type { Env } from './env'
import { memoryStore, type Known, type Side, type Store } from './store'

export class BadCall extends Error {}

/** About ten minutes of ledgers: long enough to approve on a phone, short enough that a leaked approval dies. */
const APPROVAL_LEDGERS = 120
/** Stroops per operation, well above the minimum so a busy network does not drop a reply near its deadline. */
const INCLUSION_FEE = '10000'
/** The network answers 200 keys a call, and one of them is the contract's own. */
const READ_TOGETHER = 199
/** 20 XLM. The first call after a deploy pays weeks of storage rent; anything above this is not our call. */
const MAX_RESOURCE_FEE = 200_000_000n
const VALID_SECONDS = 30
/** How long after a transaction's own expiry the network is still asked about it. */
const LATE_SECONDS = 15
/** Long enough for a phone to sign and answer. Any call landing in between makes the setup stale. */
const SETUP_SECONDS = 60

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const isAccount = (value: unknown): value is string =>
  typeof value === 'string' && StrKey.isValidEd25519PublicKey(value)
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0

/** Narrows untrusted JSON to one of the calls the backend is willing to pay for. Nothing else reaches the chain. */
export const parseCall = (body: unknown): Call => {
  const b = (body ?? {}) as Record<string, unknown>
  if (!isAccount(b.who)) throw new BadCall('who must be a Stellar account')
  if (b.method === 'open') {
    if (!isAccount(b.other) || b.other === b.who) throw new BadCall('other must be a different Stellar account')
    return { method: 'open', who: b.who, other: b.other }
  }
  if (b.method === 'send') {
    if (!isAccount(b.to) || b.to === b.who) throw new BadCall('to must be a different Stellar account')
    // Short enough to fit the token's 128-bit amounts with room to spare.
    if (typeof b.amount !== 'string' || !/^[1-9]\d{0,18}$/.test(b.amount))
      throw new BadCall('amount must be a whole number above zero')
    return { method: 'send', who: b.who, to: b.to, amount: b.amount }
  }
  if (b.method !== 'join' && b.method !== 'reply' && b.method !== 'goodbye')
    throw new BadCall('method must be open, join, reply, goodbye or send')
  if (!isCount(b.id)) throw new BadCall('id must be a match number')
  if (b.method !== 'reply') return { method: b.method, who: b.who, id: b.id }
  if (!isCount(b.turn)) throw new BadCall('turn must be the number of replies already made')
  return { method: 'reply', who: b.who, id: b.id, turn: b.turn }
}

const args = (call: Call): xdr.ScVal[] => {
  const who = new Address(call.who).toScVal()
  if (call.method === 'send')
    return [who, new Address(call.to).toScVal(), nativeToScVal(BigInt(call.amount), { type: 'i128' })]
  if (call.method === 'open') return [who, new Address(call.other).toScVal()]
  const id = nativeToScVal(call.id, { type: 'u64' })
  if (call.method === 'join') return [id]
  return call.method === 'reply' ? [id, who, nativeToScVal(call.turn, { type: 'u32' })] : [id, who]
}

// The backend signs as the source account, and that signature approves any entry asking for the source account.
// So an entry counts only when it names the person as a plain signer.
export const mustBeApprovedBy = (entry: xdr.SorobanAuthorizationEntry, who: string) => {
  const c = entry.credentials
  const signer =
    c.type === 'sorobanCredentialsAddress' ? c.address : c.type === 'sorobanCredentialsAddressV2' ? c.addressV2 : null
  if (!signer || Address.fromScAddress(signer.address).toString() !== who)
    throw new BadCall('the approval is not from the person making the call')
}

/** What one approval is allowed to cover: this call, these arguments, and only these calls beneath it. */
export const invocation = (
  contract: string,
  method: string,
  values: xdr.ScVal[],
  beneath: xdr.SorobanAuthorizedInvocation[] = [],
) =>
  new xdr.SorobanAuthorizedInvocation({
    function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
      new xdr.InvokeContractArgs({
        contractAddress: new Address(contract).toScAddress(),
        functionName: method,
        args: values,
      }),
    ),
    subInvocations: beneath,
  })

// The backend signs these itself, so it cannot take the network's word for what it is signing.
export const mustBeExactly = (entry: xdr.SorobanAuthorizationEntry, expected: xdr.SorobanAuthorizedInvocation) => {
  if (entry.rootInvocation.toXDR('base64') !== expected.toXDR('base64'))
    throw new BadCall('the approval asks for something other than the call')
}

type Turn = { a: string; state: string; turn: 'a' | 'b'; deadline: number }
/** What the house owes a match right now: an answer, a settlement, or nothing. */
export const houseMove = (match: Turn, house: string, now: number) => {
  if (match.a !== house || (match.state !== 'open' && match.state !== 'waiting')) return null
  if (now > match.deadline) return 'claim'
  return match.state === 'open' && match.turn === 'a' ? 'reply' : null
}

/** What the house's own opens are noted as; a person's are `open`. */
const HOUSE_OPEN = 'house open'
const MOST_WAITING = 20
/** A day. */
const MOST_GIFTS = 50
/** At a few seconds a call, the last of these still lands inside the 90 seconds the app waits for an answer. */
const MOST_QUEUED = 12

type Server = Pick<
  rpc.Server,
  | 'getAccount'
  | 'getAccountEntry'
  | 'getLatestLedger'
  | 'getLedgerEntries'
  | 'simulateTransaction'
  | 'sendTransaction'
  | 'getTransaction'
>

export const createChain = (
  env: Env,
  server: Server = new rpc.Server(env.rpcUrl, { timeout: 10_000 }),
  store: Store = memoryStore(),
) => {
  if (!env.contractId || !env.feePayerSecret) return null
  const contractId = env.contractId
  const payer = Keypair.fromSecret(env.feePayerSecret)
  const passphrase = env.network === 'mainnet' ? Networks.PUBLIC : Networks.TESTNET
  const usdc = env.usdcIssuer ? new Asset('USDC', env.usdcIssuer) : null
  // A wrong issuer would hand every new person a trustline to someone else's token.
  if (usdc && usdc.contractId(passphrase) !== env.tokenId)
    throw new Error('USDC_ISSUER is not the issuer behind USDC_CONTRACT_ID')

  // ponytail: one source account means one transaction at a time. Use a pool of accounts when traffic needs it.
  let queued = 0
  // `ours` is work the backend started itself. It is bounded by what really happened, so a crowd cannot shut it out.
  const oneAtATime = async <T>(job: () => Promise<T>, ours = false): Promise<T> => {
    if (!ours && queued >= MOST_QUEUED) throw new BadCall('Kite is busy, try again in a moment')
    queued++
    const run = last.then(job, job).finally(() => queued--)
    last = run.catch(() => null)
    return run
  }

  // A public node may answer from before our last transaction landed. Reads wait for that ledger, and the sequence
  // number never goes back.
  let landedIn = 0
  let lastSequence = 0n
  const payerAccount = async () => {
    const found = await server.getAccount(payer.publicKey())
    return BigInt(found.sequenceNumber()) < lastSequence ? new Account(payer.publicKey(), String(lastSequence)) : found
  }
  // The newest ledger any answer came from.
  let newest = 0
  const caughtUp = async <T extends { latestLedger: number }>(ask: () => Promise<T>) => {
    for (let tries = 0; tries < 20; tries++) {
      const found = await ask()
      newest = Math.max(newest, found.latestLedger)
      if (!(found.latestLedger < landedIn)) return found
      await pause(500)
    }
    // Not a BadCall: an old answer says nothing about what the contract would do now.
    throw new Error('the network node is behind our last transaction')
  }

  type Auth = xdr.SorobanAuthorizationEntry[]
  // Only a transaction that will be sent needs the real sequence number; a simulation does not check it.
  const simulate = async (method: string, values: xdr.ScVal[], auth?: Auth, contract = contractId, toSend = false) => {
    const source = toSend ? await payerAccount() : new Account(payer.publicKey(), '0')
    // Built again on every try, so waiting does not use up the time it is valid. Building moves the source's number.
    const build = () =>
      new TransactionBuilder(new Account(source.accountId(), source.sequenceNumber()), {
        fee: INCLUSION_FEE,
        networkPassphrase: passphrase,
      })
        .addOperation(Operation.invokeContractFunction({ contract, function: method, args: values, auth }))
        .setTimeout(VALID_SECONDS)
        .build()
    let tx!: Transaction
    const sim = await caughtUp(() => server.simulateTransaction((tx = build())))
    if (!rpc.Api.isSimulationSuccess(sim)) throw new BadCall(`the contract refused: ${sim.error}`)
    return { tx, sim }
  }

  type Note = { kind: string; who?: string }
  /** Notes how a transaction ended. Its answer is already certain, so a database that is away must not hide it. */
  const ended = (hash: string, sequence: string, success: boolean, ledger: number) => {
    landedIn = Math.max(landedIn, ledger)
    if (BigInt(sequence) > lastSequence) lastSequence = BigInt(sequence)
    return store.ended(hash, success ? 'landed' : 'failed', ledger).catch(console.error)
  }

  const land = async (ready: Transaction, { kind, who = null }: { kind: string; who?: string | null }) => {
    const hash = Buffer.from(ready.hash()).toString('hex')
    const expires = Number(ready.timeBounds!.maxTime)
    await store.sent({ hash, kind, who, sequence: ready.sequence, expires })
    // A request that throws may still have delivered the transaction, so it is watched like a sent one.
    const deliver = () =>
      server.sendTransaction(ready).then(
        // A node that has not seen our last transaction calls the next number wrong. The same bytes cannot pay twice.
        (r) => (r.status === 'ERROR' ? (r.errorResult?.result.type ?? r.status) : r.status),
        (error) => (console.error(error), 'PENDING' as const),
      )
    let status = await deliver()
    for (let tries = 0; (status === 'TRY_AGAIN_LATER' || status === 'txBadSeq') && tries < 5; tries++) {
      await pause(2000)
      status = await deliver()
    }
    if (status !== 'PENDING' && status !== 'DUPLICATE') {
      await store.ended(hash, 'failed').catch(console.error)
      throw new Error(`the network did not take the transaction: ${status}`)
    }
    // Waits past the transaction's own expiry, so giving up here means it can no longer land.
    const giveUp = (expires + LATE_SECONDS) * 1000
    while (Date.now() < giveUp) {
      await pause(1000)
      const done = await server.getTransaction(hash).catch(() => null)
      if (!done || done.status === rpc.Api.GetTransactionStatus.NOT_FOUND) continue
      const success = done.status === rpc.Api.GetTransactionStatus.SUCCESS
      await ended(hash, ready.sequence, success, done.ledger)
      if (!success) throw new Error(`transaction ${hash} ended as ${done.status}`)
      const result: unknown = done.returnValue ? scValToNative(done.returnValue) : null
      return { hash, result: typeof result === 'bigint' ? Number(result) : null }
    }
    // Left as sent: the next pass finds out whether it landed after all.
    throw new Error(`transaction ${hash} did not land`)
  }

  /** Finds out how earlier transactions ended. Runs in the queue, so nothing new leaves while one may still land. */
  const settle = async () => {
    const before = await store.reached()
    landedIn = Math.max(landedIn, before.ledger)
    if (before.sequence > lastSequence) lastSequence = before.sequence
    for (const { hash, sequence, expires } of await store.pending())
      for (;;) {
        // One that cannot be read must not keep the others, or the house's answers, waiting.
        const done = await server.getTransaction(hash).catch((e) => (console.error(e), null))
        if (done && done.status !== rpc.Api.GetTransactionStatus.NOT_FOUND) {
          await ended(hash, sequence, done.status === rpc.Api.GetTransactionStatus.SUCCESS, done.ledger)
          break
        }
        // The network has closed a ledger past its time, so it can no longer land.
        if (done && done.latestLedgerCloseTime > expires) {
          await store.ended(hash, 'lost')
          break
        }
        // By our own clock it is over too, but this node cannot say how. The next pass asks again.
        if (Date.now() > (expires + LATE_SECONDS) * 1000) break
        await pause(1000)
      }
  }
  // Everything new waits for this: what was in flight when the last backend stopped comes first.
  const settled = (async () => {
    for (;;) {
      try {
        return await settle()
      } catch (error) {
        console.error(error)
        await pause(2000)
      }
    }
  })()
  let last: Promise<unknown> = settled

  const send = async (
    method: string,
    values: xdr.ScVal[],
    auth?: Auth,
    contract = contractId,
    ours = false,
    note: Note = { kind: method },
  ) => {
    // A call the contract refuses is turned away here, so it never holds up the people behind it.
    await simulate(method, values, auth, contract)
    return oneAtATime(async () => {
      const { tx, sim } = await simulate(method, values, auth, contract, true)
      // Sent with no approval, the fee payer's signature would cover any the network slipped in.
      if (!auth && sim.result?.auth?.length) throw new Error(`${method} came back asking for an approval`)
      const ready = rpc.assembleTransaction(tx, sim).build()
      // Read off the transaction itself: that is the number the signature commits to.
      if (BigInt(ready.fee) > MAX_RESOURCE_FEE) throw new Error(`refusing a fee of ${ready.fee}`)
      ready.sign(payer)
      return land(ready, note)
    }, ours)
  }

  /** Refuses to start anything new on the last of the XLM. */
  const mustHaveRoom = async (what = 'matches') => {
    if (!env.minXlm) return
    const { balance, ext, numSubEntries } = await server.getAccountEntry(payer.publicKey())
    const held = ext.type === 'v1' && ext.v1.ext.type === 'v2' ? ext.v1.ext.v2 : { numSponsored: 0, numSponsoring: 0 }
    const reserve = BigInt(2 + numSubEntries + held.numSponsoring - held.numSponsored) * 5_000_000n
    if (balance - reserve < BigInt(env.minXlm) * 10_000_000n) throw new BadCall(`Kite is not starting new ${what}`)
  }

  const tagFor = (tx: Transaction) => createHmac('sha256', payer.rawSecretKey()).update(tx.hash()).digest()

  /** Which of the two things a person needs before they can hold USDC is still missing. */
  const missing = async (who: string, asset?: Asset) => {
    const accountId = Keypair.fromPublicKey(who).xdrAccountId()
    const keys = [
      xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId })),
      ...(asset
        ? [xdr.LedgerKey.trustline(new xdr.LedgerKeyTrustLine({ accountId, asset: asset.toTrustLineXDRObject() }))]
        : []),
    ]
    const found = new Set(
      (await caughtUp(() => server.getLedgerEntries(...keys))).entries.map((e) => e.key.toXDR('base64')),
    )
    const [account, trustline] = keys.map((key) => !found.has(key.toXDR('base64')))
    return { account: !!account, trustline: !!trustline }
  }

  const account = (who: string) => new Address(who).toScVal()
  const matchId = (id: number) => nativeToScVal(id, { type: 'u64' })

  const owed = async (who: string) => {
    const { sim } = await simulate('owed', [account(who)])
    return scValToNative(sim.result!.retval) as bigint
  }

  const withdraw = async (who: string) => {
    if ((await owed(who)) <= 0n) throw new BadCall('nothing is owed to this account')
    return send('withdraw', [account(who)], undefined, contractId, false, { kind: 'withdraw', who })
  }

  const read = async <T>(method: string, values: xdr.ScVal[] = [], contract = contractId) =>
    scValToNative((await simulate(method, values, undefined, contract)).sim.result!.retval) as T

  type Rule = { token: string; stake: bigint; window: bigint; goal: number }
  // The contract is the authority on its window and goal, so it is asked once.
  let asked: Promise<Rule> | null = null
  const rule = () =>
    (asked ??= read<Rule>('config')
      .then((found) => {
        // The backend signs and hands out transfers of this token and amount, so the network alone does not set them.
        if (found.token !== env.tokenId) throw new Error('USDC_CONTRACT_ID is not the token the contract holds')
        if (found.stake !== env.stake) throw new Error('STAKE is not the stake the contract takes')
        return found
      })
      .catch((e) => ((asked = null), Promise.reject(e))))

  const match = async (id: number) => toMatch(id, await read('get_match', [matchId(id)]))
  const toMatch = (id: number, m: Record<string, unknown>): MatchResponse => {
    const state = String(Array.isArray(m.state) ? m.state[0] : m.state).toLowerCase() as MatchResponse['state']
    return {
      id,
      a: m.a as string,
      b: m.b as string,
      state,
      turn: m.turn_a ? 'a' : 'b',
      deadline: Number(m.deadline),
      repliesA: m.replies_a as number,
      repliesB: m.replies_b as number,
    }
  }

  // An account that does not exist yet has no balance to read, which the token reports as a refusal.
  const balance = async (who: string) =>
    read<bigint>('balance', [account(who)], (await rule()).token).catch((e) =>
      e instanceof BadCall ? 0n : Promise.reject(e),
    )

  // The house plays the sample people and, on testnet, hands out test money. It signs its own approvals here.
  // Anyone can make the house put in a stake, so on mainnet it holds only what may be lost.
  const house = env.houseSecret ? Keypair.fromSecret(env.houseSecret) : null
  // As the source account its stake could be spent by an approval that names nobody, so it must not be the fee payer.
  if (house?.publicKey() === payer.publicKey()) throw new Error('HOUSE_SECRET must not be the fee payer')
  const asHouse = async (
    method: string,
    values: xdr.ScVal[],
    contract = contractId,
    beneath: xdr.SorobanAuthorizedInvocation[] = [],
    note: Note = { kind: method },
  ) => {
    if (!house) throw new BadCall('the sample people are off: set HOUSE_SECRET')
    const { sim } = await simulate(method, values, undefined, contract)
    const entry = sim.result?.auth?.[0]
    if (!entry || sim.result?.auth?.length !== 1) throw new BadCall('expected exactly one approval')
    mustBeApprovedBy(entry, house.publicKey())
    mustBeExactly(entry, invocation(contract, method, values, beneath))
    const signed = await authorizeEntry(entry, house, sim.latestLedger + APPROVAL_LEDGERS, passphrase)
    return send(method, values, [signed], contract, true, note)
  }

  /** Does what the house owes this match, if anything. Anyone may ask. */
  // The house's calls skip the queue's cap, so anyone asking for the same move again must not add another.
  const moving = new Set<number>()
  const move = async (id: number, known?: MatchResponse) => {
    const m = known ?? (await match(id))
    const todo = house && houseMove(m, house.publicKey(), Math.floor(Date.now() / 1000))
    if (!todo || moving.has(id) || (todo === 'reply' && m.repliesA >= env.houseReplies)) return null
    moving.add(id)
    return act(id, m, todo).finally(() => moving.delete(id))
  }
  const act = async (id: number, m: MatchResponse, todo: 'reply' | 'claim') => {
    const sent =
      todo === 'claim'
        ? await send('claim', [matchId(id)], undefined, contractId, true)
        : await asHouse('reply', [matchId(id), account(m.a), nativeToScVal(m.repliesA, { type: 'u32' })])
    collect(id)
    return sent
  }

  let sweeping = false
  /** Goes through the matches so the house never misses an answer or leaves a stake behind. Run it on a timer. */
  const sweep = async () => {
    // A pass can outlast the timer that starts the next one.
    if (sweeping) return
    sweeping = true
    try {
      if ((await store.pending()).length) await oneAtATime(settle, true).catch(console.error)
      if (!house) return
      for (const m of await unclosed({ a: house.publicKey() })) await move(m.id, m).catch(console.error)
    } finally {
      sweeping = false
    }
  }
  const stored = (key: xdr.ScVal) =>
    xdr.LedgerKey.contractData(
      new xdr.LedgerKeyContractData({
        contract: new Address(contractId).toScAddress(),
        key,
        durability: xdr.ContractDataDurability.persistent,
      }),
    )
  /** Reads matches straight from the contract's storage, many in one call, and how many there are. */
  const readTogether = async (ids: number[]) => {
    const keys = [
      stored(xdr.ScVal.scvLedgerKeyContractInstance()),
      ...ids.map((id) => stored(xdr.ScVal.scvVec([xdr.ScVal.scvSymbol('Match'), matchId(id)]))),
    ]
    const found = new Map<number, MatchResponse>()
    let count: number | null = null
    for (const { val } of (await caughtUp(() => server.getLedgerEntries(...keys))).entries) {
      if (val.type !== 'contractData') continue
      const { key, val: value } = val.contractData
      if (value.type === 'scvContractInstance') {
        const next = value.instance.storage?.find((e) => String(scValToNative(e.key)) === 'NextId')
        count = next ? Number(scValToNative(next.val)) : 0
      } else {
        const id = Number((scValToNative(key) as [string, bigint])[1])
        found.set(id, toMatch(id, scValToNative(value) as Record<string, unknown>))
      }
    }
    if (count === null) throw new Error('the contract could not be read')
    return { count, found }
  }
  /**
   * The unclosed matches with this person on this side, as the contract has them now. The store says which ones to
   * ask about; matches it has never seen are read along the way, so one opened without this backend is found too.
   */
  const unclosed = async (side: Side, strict = false) => {
    const mine: MatchResponse[] = []
    await settled
    // In this order: a match saved in between is then in both answers and dropped from one, never in neither.
    let next = await store.next()
    const ask = (await store.unclosed(side)).filter((id) => id < next)
    let count = Infinity
    while (ask.length || next < count) {
      const ids = ask.splice(0, READ_TOGETHER)
      while (ids.length < READ_TOGETHER && next < count) ids.push(next++)
      const read = await readTogether(ids)
      count = read.count
      const seen: Known[] = []
      for (const id of ids.filter((i) => i < count)) {
        // A node may leave out what is archived. The contract can still say how such a match stands.
        const m =
          read.found.get(id) ?? (await match(id).catch((e: unknown) => (e instanceof Error ? e : new Error(String(e)))))
        if (m instanceof Error) {
          if (strict || !(m instanceof BadCall)) throw new Error('a match could not be read', { cause: m })
          // One match the contract cannot show must not hide the others.
          console.error(m)
          seen.push({ id, a: null, b: null, closed: false })
          continue
        }
        const closed = m.state !== 'open' && m.state !== 'waiting'
        seen.push({ id, a: m.a, b: m.b, closed })
        if (!closed && ('a' in side ? m.a === side.a : m.b === side.b)) mine.push(m)
      }
      await store.save(seen)
    }
    return mine
  }
  const gifting = new Set<string>()
  const opening = new Set<string>()
  // Stakes the house began to put in since the start, and how many of those calls have ended.
  let begun = 0
  let finished = 0

  // Closing a match only credits the payouts. Runs after the response, so a slow collection never fails the call.
  const collect = (id: number) =>
    void (async () => {
      const m = await match(id)
      if (m.state === 'open' || m.state === 'waiting') return
      // One person's payout failing must not stop the other's.
      const payOut = async (who: string) =>
        (await owed(who)) > 0n && send('withdraw', [account(who)], undefined, contractId, true)
      for (const who of [m.a, m.b]) await payOut(who).catch(console.error)
    })().catch(console.error)

  // Sending money out is a call on the token, not on Kite.
  const target = async (call: Call) =>
    call.method === 'send'
      ? { contract: (await rule()).token, method: 'transfer' }
      : { contract: contractId, method: call.method }

  return {
    /** Works out what the person has to approve. Nothing is sent and nothing is paid here. */
    prepare: async (call: Call): Promise<PrepareResponse> => {
      if (call.method === 'open' || call.method === 'join') await mustHaveRoom()
      const { contract, method } = await target(call)
      if (call.method === 'send') {
        if (usdc && (await missing(call.to, usdc)).trustline) throw new BadCall('that account cannot hold USDC yet')
        if ((await balance(call.who)) < BigInt(call.amount)) throw new BadCall('that is more than this account holds')
      }
      const { sim } = await simulate(method, args(call), undefined, contract).catch((e) => {
        // The token's own refusal is a host error nobody can read.
        if (call.method === 'send' && e instanceof BadCall)
          throw new BadCall('the transfer was refused: check that the address can receive this money')
        throw e
      })
      const entry = sim.result?.auth?.[0]
      if (!entry || sim.result?.auth?.length !== 1) throw new BadCall('expected exactly one approval')
      mustBeApprovedBy(entry, call.who)
      // The person signs bytes they cannot read, so the approval is checked here to be this call and nothing more.
      const stakeIn =
        call.method === 'open' || call.method === 'join'
          ? [
              await rule().then((r) =>
                invocation(r.token, 'transfer', [
                  account(call.who),
                  account(contractId),
                  nativeToScVal(r.stake, { type: 'i128' }),
                ]),
              ),
            ]
          : []
      mustBeExactly(entry, invocation(contract, method, args(call), stakeIn))
      const validUntil = sim.latestLedger + APPROVAL_LEDGERS
      // The SDK only hands out the bytes to sign through its signing callback, so stop it there.
      let payload: Uint8Array | null = null
      await authorizeEntry(
        entry,
        async (_preimage, bytes) => {
          payload = bytes
          throw new Error('captured')
        },
        validUntil,
        passphrase,
      ).catch(() => null)
      if (!payload) throw new Error('the approval payload could not be derived')
      return { entry: entry.toXDR('base64'), validUntil, payload: Buffer.from(payload).toString('hex') }
    },

    /** Attaches the person's signature and sends the call. The backend is the source account, so it pays. */
    submit: async (call: Call, entryXdr: string, validUntil: number, signatureHex: string) => {
      let entry: xdr.SorobanAuthorizationEntry
      try {
        entry = xdr.SorobanAuthorizationEntry.fromXDR(entryXdr, 'base64')
      } catch {
        throw new BadCall('the approval cannot be read')
      }
      mustBeApprovedBy(entry, call.who)
      const signature = async () => Buffer.from(signatureHex, 'hex')
      const signed = await authorizeEntry(entry, signature, validUntil, passphrase, call.who).catch(() => {
        throw new BadCall('the signature does not match the approval')
      })
      // The approval's own number is stored until then, and the fee payer pays that rent. The extra minute is for a
      // network node that lags behind the one that prepared it.
      if (validUntil > (await server.getLatestLedger()).sequence + APPROVAL_LEDGERS + 12)
        throw new BadCall('the approval lasts too long: prepare it again')
      if (call.method === 'open' || call.method === 'join') await mustHaveRoom()
      // The signed entry covers contract, function and arguments, so the host refuses it for any other call.
      const { contract, method } = await target(call)
      const sent = await send(method, args(call), [signed], contract, false, { kind: call.method, who: call.who })
      if (call.method === 'reply' || call.method === 'goodbye') collect(call.id)
      if (call.method === 'reply') move(call.id).catch(console.error)
      return sent
    },

    /** Anyone may settle a match whose clock ran out, so no approval is involved. */
    claim: async (id: number) => {
      const sent = await send('claim', [matchId(id)])
      collect(id)
      return sent
    },

    /** Sends `who` what the contract owes them. It can only go to `who`, so no approval. */
    withdraw,

    owed: async (who: string) => (await owed(who)).toString(),

    rule,
    match,

    /** The unclosed matches `who` was invited to, so a phone that lost its notes can find its stakes again. */
    matchesOf: (who: string) => unclosed({ b: who }),

    account: async (who: string): Promise<AccountResponse> => {
      const [record, need, held, due] = await Promise.all([
        read<{ kept_going: number; goodbyes: number; vanished: number; chats: number }>('record', [account(who)]),
        usdc ? missing(who, usdc) : null,
        balance(who),
        owed(who),
      ])
      return {
        balance: held.toString(),
        owed: due.toString(),
        ready: need ? !need.account && !need.trustline : null,
        record: {
          keptGoing: record.kept_going,
          goodbyes: record.goodbyes,
          vanished: record.vanished,
          chats: record.chats,
        },
      }
    },

    /** Refuses while anything of value hangs on this account: whoever gives up the wallet gives that up too. */
    mustBeEmpty: async (who: string) => {
      const onItsWay = async () => (await store.pending()).some((t) => t.who === who)
      if (await onItsWay()) throw new BadCall('something is still on its way for this account')
      // Money moves from a match to what is owed and then to the balance. Read in that order, and never from an older
      // ledger than the last answer, it cannot slip past.
      const inOrder = async <T>(ask: () => Promise<T>) => {
        landedIn = Math.max(landedIn, newest)
        return ask()
      }
      const opened = await inOrder(() => unclosed({ a: who }, true))
      const invited = await inOrder(() => unclosed({ b: who }, true))
      // An invitation nobody joined holds only the stake of the one who opened it.
      if (opened.length || invited.some((m) => m.state === 'open'))
        throw new BadCall('this account still has a chat open')
      const due = await inOrder(() => owed(who))
      const need = await inOrder(async () => (usdc ? missing(who, usdc) : null))
      // Not `balance`, which takes a refusal for zero.
      const held = need?.trustline
        ? 0n
        : await inOrder(async () => read<bigint>('balance', [account(who)], (await rule()).token))
      if (held > 0n || due > 0n) throw new BadCall('this account still holds money')
    },

    /** A sample person likes `who` back and puts in the first stake. `who` joins like any other match. */
    houseOpen: async (who: string) => {
      if (!house) throw new BadCall('the sample people are off: set HOUSE_SECRET')
      if (who === house.publicKey() || who === payer.publicKey()) throw new BadCall('who must be someone else')
      // Held from here to the end, so calls made at the same moment cannot each get a match.
      if (opening.has(who)) throw new BadCall('a sample person is already on the way')
      opening.add(who)
      try {
        const { token, stake } = await rule()
        if ((await balance(who)) < stake) throw new BadCall('this account cannot cover a stake yet')
        await settled
        const done = finished
        // Opened by an earlier call whose end is still unknown, so the contract may not show it yet.
        const unclear = (await store.pending()).filter((t) => t.kind === HOUSE_OPEN)
        if (unclear.some((t) => t.who === who)) throw new BadCall('a sample person is already on the way')
        const missed = unclear.filter((t) => !opening.has(t.who!)).length
        const waiting = (await unclosed({ a: house.publicKey() })).filter((m) => m.state === 'waiting')
        for (const m of waiting.filter((m) => m.b === who)) {
          // A match nobody joined in time is settled here, so the person can be liked again.
          await move(m.id, m).catch(() => null)
          // Asked again after a join that failed: the same match, not a refusal that lasts the whole window.
          if ((await match(m.id)).state === 'waiting') return { hash: null, result: m.id }
        }
        await mustHaveRoom()
        // Whatever had not ended before the matches were read may be missing from them, so it counts too.
        if (waiting.length + begun - done + missed >= MOST_WAITING)
          throw new BadCall('the sample people are busy, try again later')
        const me = account(house.publicKey())
        const stakeIn = invocation(token, 'transfer', [me, account(contractId), nativeToScVal(stake, { type: 'i128' })])
        begun++
        return await asHouse('open', [me, account(who)], contractId, [stakeIn], { kind: HOUSE_OPEN, who }).finally(
          () => finished++,
        )
      } finally {
        opening.delete(who)
      }
    },

    /** Resolves once nothing is on its way to the network any more. */
    idle: async () => {
      while (queued) await last
    },

    nudge: async (id: number) => (await move(id)) ?? { hash: null, result: null },
    sweep,

    /** Test money for a new person: once per account, and only so many in all. */
    faucet: async (who: string) => {
      if (!house) throw new BadCall('test money is off: set HOUSE_SECRET')
      if (env.network !== 'testnet') throw new BadCall('there is no test money on mainnet')
      if (who === house.publicKey() || who === payer.publicKey()) throw new BadCall('who must be someone else')
      // Held from here to the end, so calls made at the same moment cannot each be paid.
      if (gifting.has(who)) throw new BadCall('this account already has test money')
      gifting.add(who)
      try {
        await settled
        // One whose end is unknown counts as paid: the money may still arrive.
        if (await store.count('faucet', { who })) throw new BadCall('this account already has test money')
        if ((await store.count('faucet', { since: Date.now() - 86_400_000 })) + gifting.size > MOST_GIFTS)
          throw new BadCall('the test money has run out for now')
        const { token, stake } = await rule()
        const amount = stake * 5n
        if ((await balance(who)) >= amount) throw new BadCall('this account already has test money')
        const values = [account(house.publicKey()), account(who), nativeToScVal(amount, { type: 'i128' })]
        return await asHouse('transfer', values, token, [], { kind: 'faucet', who })
      } finally {
        gifting.delete(who)
      }
    },

    /** Builds the one transaction that lets `who` hold USDC, with the backend lending both reserves. */
    prepareSetup: async (who: string): Promise<SetupResponse> => {
      // A test copy on another token needs no trustline, so an account that exists has nothing left to set up.
      if (!usdc && !(await missing(who)).account) return { ready: true }
      if (!usdc) throw new BadCall('account setup is off: set USDC_ISSUER')
      if (who === payer.publicKey()) throw new BadCall('the fee payer cannot be set up')
      const done = (need: { account: boolean; trustline: boolean }) => !need.account && !need.trustline
      if (done(await missing(who, usdc))) return { ready: true }
      // Nothing is sent here, so it takes no place in the queue. It only waits out the call in flight, so the
      // sequence number is the next one. A setup overtaken anyway is refused when it comes back.
      await last
      const need = await missing(who, usdc)
      if (done(need)) return { ready: true }
      const source = await payerAccount()
      const tx = new TransactionBuilder(source, { fee: INCLUSION_FEE, networkPassphrase: passphrase })
      tx.addOperation(Operation.beginSponsoringFutureReserves({ sponsoredId: who }))
      if (need.account) tx.addOperation(Operation.createAccount({ destination: who, startingBalance: '0' }))
      if (need.trustline) tx.addOperation(Operation.changeTrust({ asset: usdc, source: who }))
      const ready = tx
        .addOperation(Operation.endSponsoringFutureReserves({ source: who }))
        .setTimeout(SETUP_SECONDS)
        .build()
      // Handed out unsigned: with the backend's signature on it, the person could send it around the queue.
      return {
        ready: false,
        tx: ready.toXDR(),
        tag: tagFor(ready).toString('hex'),
        payload: Buffer.from(ready.hash()).toString('hex'),
      }
    },

    /** Sends a prepared setup once `who` has signed it. The tag proves the backend built the transaction. */
    submitSetup: async (who: string, txXdr: string, tag: string, signatureHex: string) => {
      let tx: Transaction
      try {
        tx = TransactionBuilder.fromXDR(txXdr, passphrase) as Transaction
      } catch {
        throw new BadCall('the setup cannot be read')
      }
      const first = tx instanceof Transaction ? tx.operations[0] : null
      const ours = /^[0-9a-f]{64}$/.test(tag) && timingSafeEqual(Buffer.from(tag, 'hex'), tagFor(tx))
      if (!ours || tx.signatures.length || first?.type !== 'beginSponsoringFutureReserves' || first.sponsoredId !== who)
        throw new BadCall('this is not a setup the backend prepared for this account')
      try {
        tx.addSignature(who, Buffer.from(signatureHex, 'hex').toString('base64'))
      } catch {
        throw new BadCall('the signature does not match the setup')
      }
      // Another call used the sequence number, or the time ran out. Sending would only be refused.
      const fresh = async () => {
        const source = await payerAccount()
        if (
          BigInt(source.sequenceNumber()) + 1n !== BigInt(tx.sequence) ||
          Number(tx.timeBounds!.maxTime) * 1000 < Date.now()
        )
          throw new BadCall('the setup is out of date: prepare it again')
      }
      // Checked before the queue too, so copies of a spent setup never take a place in it.
      await fresh()
      await mustHaveRoom('accounts')
      return oneAtATime(async () => {
        await fresh()
        const since = Math.floor(Date.now() / 86_400_000) * 86_400_000
        if ((await store.count('setup', { since })) >= env.newPeoplePerDay)
          throw new BadCall('no more new accounts today')
        tx.sign(payer)
        return land(tx, { kind: 'setup', who })
      })
    },
  }
}

export type Chain = NonNullable<ReturnType<typeof createChain>>
