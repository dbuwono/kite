import type { Match } from './rule.ts'

/** The API contract between the app and the backend. Change it in one pull request for both sides. */

export type ConfigResponse = {
  network: 'testnet' | 'mainnet'
  /** The Kite contract, or null while none is deployed. */
  contractId: string | null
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
  /** Moves `amount` of the stake token, in its smallest unit, from `who` to another account. */
  | { method: 'send'; who: string; to: string; amount: string }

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
  /** The match number after an open, otherwise null. */
  result: number | null
}

/** What the contract still owes an account, in the token's smallest unit. Normally zero: the backend collects. */
export type OwedResponse = { owed: string }

/** `ready: true` means the account can already hold USDC. Otherwise sign `payload` and send the rest back. */
export type SetupResponse =
  | { ready: true }
  | {
      ready: false
      /** The unsigned transaction, base64 XDR. Send it back unchanged. */
      tx: string
      /** Proves the backend built `tx`. Send it back unchanged. */
      tag: string
      /** The 32 bytes to sign with the person's ed25519 key, as hex. */
      payload: string
    }

/** A 400 that says "prepare it again" means another call got in first or a minute passed: redo both steps. */
export type SetupSubmitRequest = { who: string; tx: string; tag: string; signature: string }

/** One match as the contract holds it, with the two accounts. `a` opened it. */
export type MatchResponse = Match & { id: number; a: string; b: string }

export type AccountResponse = {
  /** What the account holds of the stake token, in its smallest unit. */
  balance: string
  owed: string
  /** Whether the account can hold USDC yet. Null when the backend has account setup off. */
  ready: boolean | null
  /** `chats` is every joined match that closed; the other three count only what this person did. */
  record: { keptGoing: number; goodbyes: number; vanished: number; chats: number }
}

/** `POST /house/nudge`: asks the sample person to answer if the clock is on them. `hash` is null when it was not. */
export type NudgeResponse = { hash: string | null; result: number | null }

export type Gender = 'women' | 'men' | 'other'
export type Show = 'women' | 'men' | 'everyone'

/** What a person tells others about themselves. `gender`, `show` and `place` are never sent to anyone else. */
export type CardRequest = {
  who: string
  name: string
  age: number
  bio: string
  gender: Gender
  show: Show
  /** A JPEG in base64. Left out, the photo from before stays. */
  photo?: string
  /** Rounded on the phone. Left out, distances are not shown. */
  place?: { latitude: number; longitude: number }
}

/** Another person, as far as you may see them. */
export type PersonResponse = {
  account: string
  name: string
  age: number
  bio: string
  /** For `GET /photos/:id`. */
  photo: string
  /** Null when either of you has not shared a place. */
  km: number | null
  record: AccountResponse['record']
}

/** You both said yes. The stakes are a match of the contract, if there is one yet. */
export type PairResponse = PersonResponse & {
  /** Unix milliseconds. */
  since: number
}

export type MessageResponse = { id: number; from: string; text: string; at: number }

/**
 * `turn` marks the words that go with a reply on the chain: the number of replies this person had made before it.
 * `goodbye` marks the words that go with a goodbye. Both show only once the chain has the call.
 */
export type MessageRequest = { text: string; turn?: number; goodbye?: true }
