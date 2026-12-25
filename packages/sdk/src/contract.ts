/** The API contract between the app and the backend. Change it in one pull request for both sides. */

export type ConfigResponse = {
  network: 'testnet' | 'mainnet'
  /** The Kite contract, or null while none is deployed. */
  contractId: string | null
  /** The USDC asset contract. */
  tokenId: string | null
  stake: string
  windowSeconds: number
  goal: number
}

/** A contract call that one person has to approve. The backend builds, pays for and sends it. */
export type Call =
  | { method: 'open'; who: string; other: string }
  | { method: 'join' | 'goodbye'; who: string; id: number }
  /** `turn` is the number of replies this person has already made in the match. */
  | { method: 'reply'; who: string; id: number; turn: number }

export type PrepareResponse = {
  /** The unsigned approval, base64 XDR. Send it back unchanged. */
  entry: string
  /** The ledger after which the approval stops being valid. Send it back unchanged. */
  validUntil: number
  /** The 32 bytes to sign with the person's ed25519 key, as hex. */
  payload: string
}

export type SubmitRequest = Call & { entry: string; validUntil: number; signature: string }

export type SubmitResponse = {
  hash: string
  /** The new match number after `open`, otherwise null. */
  result: number | null
}

/** What the contract still owes an account, in the token's smallest unit. Normally zero: the backend collects. */
export type OwedResponse = { owed: string }

export type WithdrawRequest = { who: string }

/** The transaction that gives a new person an account and a USDC trustline, with the backend lending the reserves. */
export type SetupResponse = {
  /** The transaction, base64 XDR, already signed by the backend. Send it back unchanged. */
  tx: string
  /** The 32 bytes to sign with the person's ed25519 key, as hex. */
  payload: string
}

export type SetupSubmitRequest = { who: string; tx: string; signature: string }
