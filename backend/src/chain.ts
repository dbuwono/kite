import {
  Address,
  authorizeEntry,
  BASE_FEE,
  Keypair,
  nativeToScVal,
  Networks,
  Operation,
  rpc,
  scValToNative,
  StrKey,
  TransactionBuilder,
  xdr,
} from '@stellar/stellar-sdk'
import type { Call, PrepareResponse, SubmitResponse } from '@kite/sdk'

import type { Env } from './env'

export class BadCall extends Error {}

/** About ten minutes of ledgers: long enough to approve on a phone, short enough that a leaked approval dies. */
const APPROVAL_LEDGERS = 120

const isAccount = (value: unknown): value is string =>
  typeof value === 'string' && StrKey.isValidEd25519PublicKey(value)
const isMatchId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0

/** Narrows untrusted JSON to one of the calls the backend is willing to pay for. Nothing else reaches the chain. */
export const parseCall = (body: unknown): Call => {
  const b = (body ?? {}) as Record<string, unknown>
  if (!isAccount(b.who)) throw new BadCall('who must be a Stellar account')
  if (b.method === 'open') {
    if (!isAccount(b.other) || b.other === b.who) throw new BadCall('other must be a different Stellar account')
    return { method: 'open', who: b.who, other: b.other }
  }
  if (b.method === 'join' || b.method === 'reply' || b.method === 'goodbye') {
    if (!isMatchId(b.id)) throw new BadCall('id must be a match number')
    return { method: b.method, who: b.who, id: b.id }
  }
  throw new BadCall('method must be open, join, reply or goodbye')
}

const args = (call: Call): xdr.ScVal[] => {
  const who = new Address(call.who).toScVal()
  if (call.method === 'open') return [who, new Address(call.other).toScVal()]
  const id = nativeToScVal(call.id, { type: 'u64' })
  return call.method === 'join' ? [id] : [id, who]
}

export const createChain = (env: Env) => {
  if (!env.contractId || !env.feePayerSecret) return null
  const contractId = env.contractId
  const payer = Keypair.fromSecret(env.feePayerSecret)
  const passphrase = env.network === 'mainnet' ? Networks.PUBLIC : Networks.TESTNET
  const server = new rpc.Server(env.rpcUrl)

  const build = async (method: string, values: xdr.ScVal[], auth?: xdr.SorobanAuthorizationEntry[]) => {
    const source = await server.getAccount(payer.publicKey())
    return new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: passphrase })
      .addOperation(Operation.invokeContractFunction({ contract: contractId, function: method, args: values, auth }))
      .setTimeout(60)
      .build()
  }

  const simulate = async (method: string, values: xdr.ScVal[], auth?: xdr.SorobanAuthorizationEntry[]) => {
    const tx = await build(method, values, auth)
    const sim = await server.simulateTransaction(tx)
    if (!rpc.Api.isSimulationSuccess(sim)) throw new BadCall(`the contract refused: ${sim.error}`)
    return { tx, sim }
  }

  const send = async (tx: Awaited<ReturnType<typeof build>>, sim: rpc.Api.SimulateTransactionSuccessResponse) => {
    const ready = rpc.assembleTransaction(tx, sim).build()
    ready.sign(payer)
    const sent = await server.sendTransaction(ready)
    if (sent.status === 'ERROR')
      throw new Error(`the network rejected the transaction: ${sent.errorResult?.toXDR('base64')}`)
    const done = await server.pollTransaction(sent.hash, { attempts: 30 })
    if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS)
      throw new Error(`transaction ${sent.hash} ended as ${done.status}`)
    const result: unknown = done.returnValue ? scValToNative(done.returnValue) : null
    return { hash: sent.hash, result: typeof result === 'bigint' ? Number(result) : null } satisfies SubmitResponse
  }

  return {
    /** Works out what the person has to approve. Nothing is sent and nothing is paid here. */
    prepare: async (call: Call): Promise<PrepareResponse> => {
      const { sim } = await simulate(call.method, args(call))
      const entry = sim.result?.auth?.[0]
      if (!entry || sim.result?.auth?.length !== 1) throw new BadCall('expected exactly one approval')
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
      let signed: xdr.SorobanAuthorizationEntry
      try {
        const entry = xdr.SorobanAuthorizationEntry.fromXDR(entryXdr, 'base64')
        signed = await authorizeEntry(entry, async () => Buffer.from(signatureHex, 'hex'), validUntil, passphrase)
      } catch {
        throw new BadCall('the signature does not match the approval')
      }
      // Simulating with the signed entry attached makes the host check it against this exact call.
      const { tx, sim } = await simulate(call.method, args(call), [signed])
      return send(tx, sim)
    },

    /** Anyone may settle a match whose clock ran out, so no approval is involved. */
    claim: async (id: number) => {
      const { tx, sim } = await simulate('claim', [nativeToScVal(id, { type: 'u64' })])
      return send(tx, sim)
    },
  }
}

export type Chain = NonNullable<ReturnType<typeof createChain>>
