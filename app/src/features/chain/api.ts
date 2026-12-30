import type {
  AccountResponse,
  Call,
  CardRequest,
  ConfigResponse,
  MatchResponse,
  MessageRequest,
  MessageResponse,
  NudgeResponse,
  PairResponse,
  PersonResponse,
  PrepareResponse,
  SetupResponse,
  SetupSubmitRequest,
  SubmitRequest,
  SubmitResponse,
} from '@kite/sdk'

import { Refused } from './words'

export { Refused }

// A call that sends a transaction waits for it to land, so this is long; without it a dead backend hangs the app.
const PATIENCE_MS = 90_000

// Set by the account once someone is signed in; the backend asks for it on every call that spends.
let token: () => Promise<string | null> = async () => null
export const signCallsWith = (get: typeof token) => {
  token = get
}

const askAt = async <T>(base: string, path: string, body?: unknown): Promise<T> => {
  const stop = new AbortController()
  // Runs until the body is read: an answer that stalls after its headers would otherwise never end.
  const timer = setTimeout(() => stop.abort(), PATIENCE_MS)
  try {
    const mine = await token().catch(() => null)
    const res = await fetch(`${base}${path}`, {
      headers: mine ? { authorization: `Bearer ${mine}` } : {},
      signal: stop.signal,
      ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
    }).catch(() => Promise.reject(new Error('Kite could not be reached, check your connection')))
    const answer = (await res.json().catch(() => null)) as (T & { error?: string }) | null
    if (res.ok && answer) return answer
    const words = answer?.error ?? `the backend answered ${res.status}`
    throw [400, 401, 403, 429, 503].includes(res.status) ? new Refused(words) : new Error(words)
  } finally {
    clearTimeout(timer)
  }
}

export const apiFor = (base: string) => {
  // The phone signs what the backend hands it, so outside development nobody may sit in between.
  if (!__DEV__ && !base.startsWith('https://')) throw new Error('the backend must be https in a release build')
  const ask = <T>(path: string, body?: unknown) => askAt<T>(base, path, body)
  return {
    config: () => ask<ConfigResponse>('/config'),
    account: (who: string) => ask<AccountResponse>(`/accounts/${who}`),
    match: (id: number) => ask<MatchResponse>(`/matches/${id}`),
    matchesOf: (who: string) => ask<MatchResponse[]>(`/accounts/${who}/matches`),
    setupPrepare: (who: string) => ask<SetupResponse>('/setup/prepare', { who }),
    setupSubmit: (body: SetupSubmitRequest) => ask<SubmitResponse>('/setup/submit', body),
    prepare: (call: Call) => ask<PrepareResponse>('/calls/prepare', call),
    submit: (body: SubmitRequest) => ask<SubmitResponse>('/calls/submit', body),
    claim: (id: number) => ask<SubmitResponse>('/calls/claim', { id }),
    withdraw: (who: string) => ask<SubmitResponse>('/calls/withdraw', { who }),
    deleteAccount: (who: string) => ask<{ deleted: true }>('/account/delete', { who }),
    houseOpen: (who: string) => ask<SubmitResponse>('/house/open', { who }),
    faucet: (who: string) => ask<SubmitResponse>('/house/faucet', { who }),
    testAccount: () => ask<{ address: string }>('/test/account'),
    testSign: (payload: string) => ask<{ signature: string }>('/test/sign', { payload }),
    nudge: (id: number) => ask<NudgeResponse>('/house/nudge', { id }),
    saveCard: (card: CardRequest) => ask<{ saved: true }>('/me/card', card),
    people: () => ask<PersonResponse[]>('/people'),
    peopleAgain: () => ask<{ done: true }>('/people/again', {}),
    pairs: () => ask<PairResponse[]>('/pairs'),
    like: (who: string, yes: boolean) => ask<{ matched: boolean }>(`/people/${who}/like`, { yes }),
    block: (who: string) => ask<{ done: true }>(`/people/${who}/block`, {}),
    report: (who: string, reason: string) => ask<{ done: true }>(`/people/${who}/report`, { reason }),
    messages: (id: number) => ask<MessageResponse[]>(`/matches/${id}/messages`),
    write: (id: number, message: MessageRequest) => ask<{ said: true }>(`/matches/${id}/messages`, message),
    /** Photos of real people are only for someone signed in, so each one carries the sign-in along. */
    photosFrom: async () => {
      const mine = await token().catch(() => null)
      const headers: Record<string, string> = mine ? { authorization: `Bearer ${mine}` } : {}
      return (id: string) => ({ headers, uri: `${base}/photos/${id}` })
    },
  }
}

export type Api = ReturnType<typeof apiFor>
