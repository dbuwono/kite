import { Address, nativeToScVal, StrKey, xdr } from '@stellar/stellar-sdk'
import type { Call } from '@kite/sdk'

export class BadCall extends Error {}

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

export const args = (call: Call): xdr.ScVal[] => {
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
