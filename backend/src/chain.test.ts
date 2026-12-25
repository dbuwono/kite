import { Account, Address, Keypair, Networks, Operation, TransactionBuilder, xdr } from '@stellar/stellar-sdk'
import { expect, test } from 'bun:test'

import { createApp } from './app'
import { BadCall, createChain, mustBeApprovedBy } from './chain'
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

const setup = (signer: Keypair, forWho: string) => {
  const tx = new TransactionBuilder(new Account(payer.publicKey(), '1'), {
    fee: '100',
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(Operation.beginSponsoringFutureReserves({ sponsoredId: forWho }))
    .addOperation(Operation.endSponsoringFutureReserves({ source: forWho }))
    .setTimeout(60)
    .build()
  tx.sign(signer)
  return tx.toXDR()
}

const submitSetup = async (tx: string) => {
  const touched: string[] = []
  const network = new Proxy({}, { get: (_, name) => () => (touched.push(String(name)), Promise.reject(new Error())) })
  const env = loadEnv({ KITE_CONTRACT_ID: KITE, FEE_PAYER_SECRET: payer.secret() })
  const app = createApp(env, createChain(env, network as never))
  const body = { who: person, tx, signature: '00'.repeat(64) }
  const res = await app.request('/setup/submit', { method: 'POST', body: JSON.stringify(body) })
  return { status: res.status, error: ((await res.json()) as { error: string }).error, touched }
}

const notOurs = { status: 400, error: 'this is not a setup the backend prepared for this account', touched: [] }

test('a setup the backend did not sign is refused before anything reaches the network', async () => {
  expect(await submitSetup(setup(Keypair.random(), person))).toEqual(notOurs)
})

test('a setup prepared for someone else is refused', async () => {
  expect(await submitSetup(setup(payer, stranger))).toEqual(notOurs)
})

test('a setup signature that does not verify is refused before anything reaches the network', async () => {
  const out = await submitSetup(setup(payer, person))
  expect(out).toEqual({ status: 400, error: 'the signature does not match the setup', touched: [] })
})

test('a wrong issuer stops the backend from starting', () => {
  const env = loadEnv({
    KITE_CONTRACT_ID: KITE,
    FEE_PAYER_SECRET: payer.secret(),
    USDC_CONTRACT_ID: 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA',
    USDC_ISSUER: stranger,
  })
  expect(() => createChain(env)).toThrow('USDC_ISSUER')
})
