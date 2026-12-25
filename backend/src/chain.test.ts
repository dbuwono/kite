import { Address, Keypair, xdr } from '@stellar/stellar-sdk'
import { expect, test } from 'bun:test'

import { createApp } from './app'
import { createChain } from './chain'
import { loadEnv } from './env'

const KITE = 'CALLGBKI2TN5QCFV7WFWS245OLLRVTWD6ONHP3UWSIDD54Z2VH5XJEZK'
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
