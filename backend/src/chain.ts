import { createHmac, timingSafeEqual } from 'node:crypto'

import {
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

export class BadCall extends Error {}

/** About ten minutes of ledgers: long enough to approve on a phone, short enough that a leaked approval dies. */
const APPROVAL_LEDGERS = 120
/** Stroops per operation, well above the minimum so a busy network does not drop a reply near its deadline. */
const INCLUSION_FEE = '10000'
/** 20 XLM. The first call after a deploy pays weeks of storage rent; anything above this is not our call. */
const MAX_RESOURCE_FEE = 200_000_000n
const VALID_SECONDS = 30
/** Long enough for a phone to sign and answer. Any call landing in between makes the setup stale. */
const SETUP_SECONDS = 60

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

const MOST_WAITING = 20
const MOST_GIFTS = 50

type Server = Pick<
  rpc.Server,
  'getAccount' | 'getLedgerEntries' | 'simulateTransaction' | 'sendTransaction' | 'getTransaction'
>

export const createChain = (env: Env, server: Server = new rpc.Server(env.rpcUrl, { timeout: 10_000 })) => {
  if (!env.contractId || !env.feePayerSecret) return null
  const contractId = env.contractId
  const payer = Keypair.fromSecret(env.feePayerSecret)
  const passphrase = env.network === 'mainnet' ? Networks.PUBLIC : Networks.TESTNET
  const usdc = env.usdcIssuer ? new Asset('USDC', env.usdcIssuer) : null
  // A wrong issuer would hand every new person a trustline to someone else's token.
  if (usdc && usdc.contractId(passphrase) !== env.tokenId)
    throw new Error('USDC_ISSUER is not the issuer behind USDC_CONTRACT_ID')

  // ponytail: one source account means one transaction at a time. Use a pool of accounts when traffic needs it.
  let last: Promise<unknown> = Promise.resolve()
  const oneAtATime = <T>(job: () => Promise<T>): Promise<T> => {
    const run = last.then(job, job)
    last = run.catch(() => null)
    return run
  }

  type Auth = xdr.SorobanAuthorizationEntry[]
  const simulate = async (method: string, values: xdr.ScVal[], auth?: Auth, contract = contractId) => {
    const source = await server.getAccount(payer.publicKey())
    const tx = new TransactionBuilder(source, { fee: INCLUSION_FEE, networkPassphrase: passphrase })
      .addOperation(Operation.invokeContractFunction({ contract, function: method, args: values, auth }))
      .setTimeout(VALID_SECONDS)
      .build()
    const sim = await server.simulateTransaction(tx)
    if (!rpc.Api.isSimulationSuccess(sim)) throw new BadCall(`the contract refused: ${sim.error}`)
    return { tx, sim }
  }

  const land = async (ready: Transaction): Promise<SubmitResponse> => {
    // A request that throws may still have delivered the transaction, so it is watched like a sent one.
    const hash = Buffer.from(ready.hash()).toString('hex')
    const deliver = () =>
      server.sendTransaction(ready).then(
        (r) => r.status,
        (error) => (console.error(error), 'PENDING' as const),
      )
    let status = await deliver()
    for (let tries = 0; status === 'TRY_AGAIN_LATER' && tries < 3; tries++) {
      await new Promise((resolve) => setTimeout(resolve, 2000))
      status = await deliver()
    }
    if (status !== 'PENDING' && status !== 'DUPLICATE')
      throw new Error(`the network did not take the transaction: ${status}`)
    // Waits past the transaction's own expiry, so giving up here means it can no longer land.
    const giveUp = (Number(ready.timeBounds!.maxTime) + 15) * 1000
    while (Date.now() < giveUp) {
      await new Promise((resolve) => setTimeout(resolve, 1000))
      const done = await server.getTransaction(hash).catch(() => null)
      if (!done || done.status === rpc.Api.GetTransactionStatus.NOT_FOUND) continue
      if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS)
        throw new Error(`transaction ${hash} ended as ${done.status}`)
      const result: unknown = done.returnValue ? scValToNative(done.returnValue) : null
      return { hash, result: typeof result === 'bigint' ? Number(result) : null }
    }
    throw new Error(`transaction ${hash} did not land`)
  }

  const send = (method: string, values: xdr.ScVal[], auth?: Auth, contract = contractId) =>
    oneAtATime(async () => {
      const { tx, sim } = await simulate(method, values, auth, contract)
      // Sent with no approval, the fee payer's signature would cover any the network slipped in.
      if (!auth && sim.result?.auth?.length) throw new Error(`${method} came back asking for an approval`)
      if (BigInt(sim.minResourceFee) > MAX_RESOURCE_FEE)
        throw new Error(`refusing a resource fee of ${sim.minResourceFee}`)
      const ready = rpc.assembleTransaction(tx, sim).build()
      ready.sign(payer)
      return land(ready)
    })

  const tagFor = (tx: Transaction) => createHmac('sha256', payer.rawSecretKey()).update(tx.hash()).digest()

  /** Which of the two things a person needs before they can hold USDC is still missing. */
  const missing = async (who: string, asset: Asset) => {
    const accountId = Keypair.fromPublicKey(who).xdrAccountId()
    const keys = [
      xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId })),
      xdr.LedgerKey.trustline(new xdr.LedgerKeyTrustLine({ accountId, asset: asset.toTrustLineXDRObject() })),
    ]
    const found = new Set((await server.getLedgerEntries(...keys)).entries.map((e) => e.key.toXDR('base64')))
    const [account, trustline] = keys.map((key) => !found.has(key.toXDR('base64')))
    return { account, trustline }
  }

  const account = (who: string) => new Address(who).toScVal()
  const matchId = (id: number) => nativeToScVal(id, { type: 'u64' })

  const owed = async (who: string) => {
    const { sim } = await simulate('owed', [account(who)])
    return scValToNative(sim.result!.retval) as bigint
  }

  const withdraw = async (who: string) => {
    if ((await owed(who)) <= 0n) throw new BadCall('nothing is owed to this account')
    return send('withdraw', [account(who)])
  }

  const read = async <T>(method: string, values: xdr.ScVal[] = [], contract = contractId) =>
    scValToNative((await simulate(method, values, undefined, contract)).sim.result!.retval) as T

  // The contract is the authority on its own rule, so it is asked once instead of trusting the environment.
  let asked: Promise<{ token: string; stake: bigint; window: bigint; goal: number }> | null = null
  const rule = () =>
    (asked ??= read<Awaited<NonNullable<typeof asked>>>('config').catch((e) => ((asked = null), Promise.reject(e))))

  const match = async (id: number): Promise<MatchResponse> => {
    const m = await read<Record<string, unknown>>('get_match', [matchId(id)])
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

  // The house plays the sample people and hands out test money. It signs its own approvals here.
  const house = env.houseSecret ? Keypair.fromSecret(env.houseSecret) : null
  // Anyone can make the house put in a stake, so it may only ever hold test money.
  if (house && env.network !== 'testnet') throw new Error('HOUSE_SECRET is for testnet only')
  // As the source account its stake could be spent by an approval that names nobody, so it must not be the fee payer.
  if (house?.publicKey() === payer.publicKey()) throw new Error('HOUSE_SECRET must not be the fee payer')
  const asHouse = async (
    method: string,
    values: xdr.ScVal[],
    contract = contractId,
    beneath: xdr.SorobanAuthorizedInvocation[] = [],
  ) => {
    if (!house) throw new BadCall('the sample people are off: set HOUSE_SECRET')
    const { sim } = await simulate(method, values, undefined, contract)
    const entry = sim.result?.auth?.[0]
    if (!entry || sim.result?.auth?.length !== 1) throw new BadCall('expected exactly one approval')
    mustBeApprovedBy(entry, house.publicKey())
    mustBeExactly(entry, invocation(contract, method, values, beneath))
    const signed = await authorizeEntry(entry, house, sim.latestLedger + APPROVAL_LEDGERS, passphrase)
    return send(method, values, [signed], contract)
  }

  /** Does what the house owes this match, if anything. Anyone may ask. */
  const move = async (id: number) => {
    const m = await match(id)
    const todo = house && houseMove(m, house.publicKey(), Math.floor(Date.now() / 1000))
    if (!todo) return null
    const sent =
      todo === 'claim'
        ? await send('claim', [matchId(id)])
        : await asHouse('reply', [matchId(id), account(m.a), nativeToScVal(m.repliesA, { type: 'u32' })])
    collect(id)
    return sent
  }

  // ponytail: reads every match that is not closed, one call each. Keep a list of the house's own once there are many.
  const closed = new Set<number>()
  let waitingNow = 0
  /** Goes through the matches so the house never misses an answer or leaves a stake behind. Run it on a timer. */
  let sweeping = false
  const sweep = async () => {
    // A pass can outlast the timer that starts the next one.
    if (!house || sweeping) return
    sweeping = true
    try {
      await pass(house.publicKey())
    } finally {
      sweeping = false
    }
  }
  const pass = async (me: string) => {
    let waiting = 0
    for (let id = 0; ; id++) {
      if (closed.has(id)) continue
      const m = await match(id).catch((e) => (e instanceof BadCall ? null : Promise.reject(e)))
      if (!m) break
      if (m.state !== 'open' && m.state !== 'waiting') closed.add(id)
      else if (m.a === me) {
        if (m.state === 'waiting') waiting++
        await move(id).catch(console.error)
      }
    }
    waitingNow = waiting
  }
  // ponytail: kept in memory, so a restart forgets. Move to storage with the first database.
  const waiting = new Map<string, number>()
  const gifted = new Set<string>()
  const opening = new Set<string>()

  // Closing a match only credits the payouts. Runs after the response, so a slow collection never fails the call.
  const collect = (id: number) =>
    void (async () => {
      const { sim } = await simulate('get_match', [matchId(id)])
      const match = scValToNative(sim.result!.retval) as { a: string; b: string }
      // One person's payout failing must not stop the other's.
      const payOut = async (who: string) => (await owed(who)) > 0n && send('withdraw', [account(who)])
      for (const who of [match.a, match.b]) await payOut(who).catch(console.error)
    })().catch(console.error)

  // Sending money out is a call on the token, not on Kite.
  const target = async (call: Call) =>
    call.method === 'send'
      ? { contract: (await rule()).token, method: 'transfer' }
      : { contract: contractId, method: call.method }

  return {
    /** Works out what the person has to approve. Nothing is sent and nothing is paid here. */
    prepare: async (call: Call): Promise<PrepareResponse> => {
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
      // The person signs bytes they cannot read, so a transfer is checked here to be this one and nothing more.
      if (call.method === 'send') mustBeExactly(entry, invocation(contract, method, args(call)))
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
      // The signed entry covers contract, function and arguments, so the host refuses it for any other call.
      const { contract, method } = await target(call)
      const sent = await send(method, args(call), [signed], contract)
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

    account: async (who: string): Promise<AccountResponse> => {
      const record = await read<{ kept_going: number; goodbyes: number; vanished: number }>('record', [account(who)])
      const need = usdc ? await missing(who, usdc) : null
      return {
        balance: (await balance(who)).toString(),
        owed: (await owed(who)).toString(),
        ready: need ? !need.account && !need.trustline : null,
        record: { keptGoing: record.kept_going, goodbyes: record.goodbyes, vanished: record.vanished },
      }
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
        const before = waiting.get(who)
        if (before !== undefined) {
          // A match nobody joined in time is settled here, so the person can be liked again.
          await move(before).catch(() => null)
          // Asked again after a join that failed: the same match, not a refusal that lasts the whole window.
          if ((await match(before)).state === 'waiting') return { hash: null, result: before }
        }
        if (waitingNow >= MOST_WAITING) throw new BadCall('the sample people are busy, try again later')
        waitingNow++
        const me = account(house.publicKey())
        const stakeIn = invocation(token, 'transfer', [me, account(contractId), nativeToScVal(stake, { type: 'i128' })])
        const sent = await asHouse('open', [me, account(who)], contractId, [stakeIn])
        if (sent.result !== null) waiting.set(who, sent.result)
        return sent
      } finally {
        opening.delete(who)
      }
    },

    nudge: async (id: number) => (await move(id)) ?? { hash: null, result: null },
    sweep,

    /** Test money for a new person: once per account, and only so many in all. */
    faucet: async (who: string) => {
      if (!house) throw new BadCall('test money is off: set HOUSE_SECRET')
      if (who === house.publicKey() || who === payer.publicKey()) throw new BadCall('who must be someone else')
      if (gifted.has(who)) throw new BadCall('this account already has test money')
      if (gifted.size >= MOST_GIFTS) throw new BadCall('the test money has run out for now')
      // Marked before sending, so calls made at the same moment cannot each be paid.
      gifted.add(who)
      try {
        const { token, stake } = await rule()
        const amount = stake * 5n
        if ((await balance(who)) >= amount) throw new BadCall('this account already has test money')
        const values = [account(house.publicKey()), account(who), nativeToScVal(amount, { type: 'i128' })]
        return await asHouse('transfer', values, token)
      } catch (error) {
        if (!(error instanceof BadCall && error.message.includes('already'))) gifted.delete(who)
        throw error
      }
    },

    /** Builds the one transaction that lets `who` hold USDC, with the backend lending both reserves. */
    prepareSetup: async (who: string): Promise<SetupResponse> => {
      if (!usdc) throw new BadCall('account setup is off: set USDC_ISSUER')
      if (who === payer.publicKey()) throw new BadCall('the fee payer cannot be set up')
      const done = (need: { account: boolean; trustline: boolean }) => !need.account && !need.trustline
      if (done(await missing(who, usdc))) return { ready: true }
      // Queued so the sequence number and the missing pieces are read after any call still in flight.
      return oneAtATime(async () => {
        const need = await missing(who, usdc)
        if (done(need)) return { ready: true }
        const source = await server.getAccount(payer.publicKey())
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
      })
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
      return oneAtATime(async () => {
        const source = await server.getAccount(payer.publicKey())
        // Another call used the sequence number, or the time ran out. Sending would only be refused.
        if (
          BigInt(source.sequenceNumber()) + 1n !== BigInt(tx.sequence) ||
          Number(tx.timeBounds!.maxTime) * 1000 < Date.now()
        )
          throw new BadCall('the setup is out of date: prepare it again')
        tx.sign(payer)
        return land(tx)
      })
    },
  }
}

export type Chain = NonNullable<ReturnType<typeof createChain>>
