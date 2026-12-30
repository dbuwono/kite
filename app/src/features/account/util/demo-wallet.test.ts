import assert from 'node:assert/strict'
import test from 'node:test'

import { Keypair } from '@stellar/stellar-sdk'

import { demoWallet } from './demo-wallet.ts'

test('the demo key is a real Stellar account that signs, and everyone has their own', () => {
  const { address, sign } = demoWallet('did:privy:me')
  const payload = 'ab'.repeat(32)
  // The library checks the address and the signature, so a mistake in ours cannot agree with itself.
  const seen = Keypair.fromPublicKey(address)
  assert.ok(seen.verify(Buffer.from(payload, 'hex'), Buffer.from(sign(payload), 'hex')))
  assert.equal(demoWallet('did:privy:me').address, address)
  assert.notEqual(demoWallet('did:privy:you').address, address)
})
