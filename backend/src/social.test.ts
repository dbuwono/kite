import { Keypair } from '@stellar/stellar-sdk'
import { SQL } from 'bun'
import { expect, test } from 'bun:test'

import { createApp } from './app'
import { BadCall } from './calls'
import type { Chain } from './chain'
import { loadEnv } from './env'
import { postgresSocial } from './social'
import { memoryStore } from './store'

const url = process.env.TEST_DATABASE_URL
const db = url ? new SQL(url) : null
const PHOTO = Buffer.from([0xff, 0xd8, 0xff, 0xda, 0, 3, 1, 7, 0xff, 0xd9]).toString('base64')

/** The real routes and tables, with a chain and a sign-in service that say what the test tells them. */
const town = () => {
  const accounts = new Map<string, string[] | null>()
  const store = memoryStore()
  const matches: Record<string, unknown>[] = []
  const opened: string[] = []
  const chain = {
    match: async (id: number) => matches[id] ?? Promise.reject(new BadCall('no such match')),
    matchesOf: async (who: string) =>
      matches.filter((m) => (m.a === who || m.b === who) && (m.state === 'open' || m.state === 'waiting')),
    isHouse: () => false,
    mustBeEmpty: async () => {},
    records: async () => new Map(),
    submit: async (call: { method: string; who: string; other: string; id: number }) => {
      if (call.method === 'goodbye') matches[call.id]!.state = 'ended'
      if (call.method !== 'open') return { hash: 'h', result: null }
      await Bun.sleep(20)
      opened.push(call.who)
      matches.push({ a: call.who, b: call.other, state: 'waiting', repliesA: 0, repliesB: 0 })
      return { hash: 'h', result: matches.length - 1 }
    },
  } as unknown as Chain
  const people = {
    accountsOf: async (me: string) => accounts.get(me) ?? null,
    remove: async (me: string) => void accounts.set(me, null),
  }
  const social = postgresSocial(db!, crypto.randomUUID())
  const app = createApp(loadEnv({}), chain, async (token) => token, store, people, social)
  const ask = async (me: string, path: string, body?: unknown) => {
    const res = await app.request(path, {
      headers: { authorization: `Bearer ${me}` },
      ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
    })
    const json = (res.headers.get('content-type') ?? '').includes('json')
    return { status: res.status, body: json ? ((await res.json()) as any) : null }
  }
  const newcomer = async (more: Record<string, unknown> = {}) => {
    const me = `did:${crypto.randomUUID()}`
    const who = Keypair.random().publicKey()
    accounts.set(me, [who])
    const card = { who, name: 'Ana', age: 30, bio: 'Hi', gender: 'women', show: 'everyone', photo: PHOTO, ...more }
    expect((await ask(me, '/me/card', card)).status).toBe(200)
    return { me, who, card }
  }
  type Person = Awaited<ReturnType<typeof newcomer>>
  const like = (from: Person, to: Person, yes = true) => ask(from.me, `/people/${to.who}/like`, { yes })
  const sees = async (from: Person, to: Person) =>
    ((await ask(from.me, '/people')).body as { account: string }[]).some((p) => p.account === to.who)
  return { accounts, ask, like, matches, newcomer, opened, sees, social, store }
}
const having = test.if(!!db)

having('a card is only for the account the sign-in service knows, and only of an adult', async () => {
  const { accounts, ask, newcomer } = town()
  const ana = await newcomer()
  const thief = 'did:thief'
  accounts.set(thief, [Keypair.random().publicKey()])
  expect((await ask(thief, '/me/card', ana.card)).status).toBe(400)
  expect((await ask(thief, '/people')).status).toBe(400)
  for (const wrong of [
    { age: 17 },
    { age: '30' },
    { gender: 'x' },
    { show: 'x' },
    { name: ' ' },
    { bio: 'x'.repeat(81) },
  ])
    expect((await ask(ana.me, '/me/card', { ...ana.card, ...wrong })).status).toBe(400)
  // Changed without a new photo, the old one stays.
  expect((await ask(ana.me, '/me/card', { ...ana.card, photo: undefined, bio: 'New' })).status).toBe(200)
})

having('people see who they asked for and who asked for them, with a rough distance and nothing private', async () => {
  const { ask, newcomer, sees } = town()
  const jakarta = { latitude: -6.21, longitude: 106.85 }
  const ana = await newcomer({ show: 'men', place: jakarta })
  const ben = await newcomer({ gender: 'men', show: 'women', place: { latitude: -6.91, longitude: 107.61 } })
  const cho = await newcomer({ gender: 'men', show: 'men' })
  const dee = await newcomer({ show: 'everyone' })
  expect([await sees(ana, ben), await sees(ana, cho), await sees(ana, dee), await sees(ana, ana)]).toEqual([
    true,
    false,
    false,
    false,
  ])
  const found = (await ask(ana.me, '/people')).body.find((p: { account: string }) => p.account === ben.who)
  expect(found.km).toBe(110)
  const nowhere = await newcomer({ gender: 'men' })
  const people = (await ask(ana.me, '/people')).body as { account: string; km: number | null }[]
  expect(people.find((p) => p.account === nowhere.who)!.km).toBeNull()
  expect(Object.keys(found).sort()).toEqual(['account', 'age', 'bio', 'km', 'name', 'photo', 'record'])
  expect((await ask(ana.me, `/photos/${found.photo}`)).status).toBe(200)
  expect((await ask('did:nobody', `/photos/${found.photo}`)).status).toBe(400)
})

having('a match takes two yeses, and a no can be taken back but a yes cannot', async () => {
  const { ask, like, newcomer, sees } = town()
  const [ana, ben] = [await newcomer(), await newcomer()]
  expect((await like(ana, ben, false)).body).toEqual({ matched: false })
  expect(await sees(ana, ben)).toBe(false)
  await ask(ana.me, '/people/again', {})
  expect(await sees(ana, ben)).toBe(true)
  expect((await like(ben, ana)).body).toEqual({ matched: false })
  expect((await ask(ana.me, '/pairs')).body).toEqual([])
  expect((await like(ana, ben)).body).toEqual({ matched: true })
  await like(ana, ben, false)
  expect((await ask(ben.me, '/pairs')).body[0].account).toBe(ana.who)
})

having('stakes go in only between two who said yes, and only once', async () => {
  const { ask, like, newcomer, opened } = town()
  const [ana, ben] = [await newcomer(), await newcomer()]
  const open = (from: typeof ana, to: typeof ana) => {
    const call = { method: 'open', who: from.who, other: to.who, entry: 'e', validUntil: 1, signature: 's' }
    return ask(from.me, '/calls/submit', call)
  }
  await like(ana, ben)
  expect((await open(ana, ben)).status).toBe(400)
  await like(ben, ana)
  const both = await Promise.all([open(ana, ben), open(ben, ana)])
  expect(both.map((r) => r.status).sort()).toEqual([200, 400])
  expect((await open(ben, ana)).body.error).toContain('already have a match')
  expect(opened).toHaveLength(1)
})

having('words show once the chain has their call, and only to the two of them', async () => {
  const { ask, like, matches, newcomer } = town()
  const [ana, ben, eve] = [await newcomer(), await newcomer(), await newcomer()]
  await like(ana, ben)
  await like(ben, ana)
  const match = { a: ana.who, b: ben.who, state: 'open', repliesA: 0, repliesB: 0 }
  matches.push(match)
  const say = async (me: string, body: unknown) => (await ask(me, '/matches/0/messages', body)).status
  const read = async (me: string) => (await ask(me, '/matches/0/messages')).body.map((m: { text: string }) => m.text)
  expect(await say(ben.me, { text: 'refused', turn: 0 })).toBe(200)
  expect(await say(ben.me, { text: 'hello', turn: 0 })).toBe(200)
  expect(await read(ana.me)).toEqual([])
  match.repliesB = 1
  expect(await read(ana.me)).toEqual(['hello'])
  // Read by now, so it cannot be swapped for something else, not even when an old node says the turn is still open.
  expect(await say(ben.me, { text: 'other', turn: 0 })).toBe(400)
  match.repliesB = 0
  expect(await say(ben.me, { text: 'other', turn: 0 })).toBe(400)
  match.repliesB = 1
  expect(await say(ben.me, { text: 'free' })).toBe(400)
  expect(await say(ana.me, { text: 'bye', goodbye: true })).toBe(200)
  expect(await read(ben.me)).toEqual(['hello'])
  // Ben ends it. Ana wrote a goodbye but never made the call, so hers stays unsaid.
  match.state = 'ended'
  expect(await read(ben.me)).toEqual(['hello'])
  match.state = 'open'
  const approved = { entry: 'e', validUntil: 1, signature: 's' }
  expect((await ask(ana.me, '/calls/submit', { method: 'goodbye', who: ana.who, id: 0, ...approved })).status).toBe(200)
  expect(await read(ben.me)).toEqual(['hello', 'bye'])
  match.state = 'returned'
  expect(await say(ana.me, { text: 'coffee?' })).toBe(200)
  expect(await read(ben.me)).toEqual(['hello', 'coffee?'])
  expect((await ask(eve.me, '/matches/0/messages')).status).toBe(400)
  expect(await say(eve.me, { text: 'hi' })).toBe(400)
})

having('a block hides both from each other, and three reports hide a card from everyone', async () => {
  const { ask, like, matches, newcomer, sees } = town()
  const [ana, ben] = [await newcomer(), await newcomer()]
  await like(ana, ben)
  await like(ben, ana)
  matches.push({ a: ana.who, b: ben.who, state: 'returned', repliesA: 1, repliesB: 1 })
  expect((await ask(ben.me, '/matches/0/messages')).status).toBe(200)
  await ask(ana.me, `/people/${ben.who}/block`, {})
  expect((await ask(ben.me, '/matches/0/messages')).status).toBe(400)
  expect([(await ask(ana.me, '/pairs')).body, (await ask(ben.me, '/pairs')).body]).toEqual([[], []])
  // Nobody can start a clock on someone who blocked them, or learn anything from liking them.
  matches.push({ a: ana.who, b: ben.who, state: 'waiting', repliesA: 0, repliesB: 0 })
  const join = { method: 'join', who: ben.who, id: 1, entry: 'e', validUntil: 1, signature: 's' }
  expect((await ask(ben.me, '/calls/submit', join)).status).toBe(400)
  expect((await like(ben, ana)).status).toBe(400)
  const others = [await newcomer(), await newcomer(), await newcomer(), await newcomer()]
  expect(await sees(others[3]!, ben)).toBe(true)
  for (const one of others.slice(0, 3)) {
    // Twice from one person is still one report.
    for (const reason of ['rude', 'spam'])
      expect((await ask(one.me, `/people/${ben.who}/report`, { reason })).status).toBe(200)
  }
  expect(await sees(others[3]!, ben)).toBe(false)
})

having('a deleted person is gone for everyone and cannot come back on the old sign-in', async () => {
  const { ask, like, matches, newcomer, sees, social } = town()
  const [ana, ben] = [await newcomer(), await newcomer()]
  await like(ana, ben)
  await like(ben, ana)
  matches.push({ a: ana.who, b: ben.who, state: 'returned', repliesA: 1, repliesB: 1 })
  await ask(ana.me, '/matches/0/messages', { text: 'my secret' })
  const { photo } = (await ask(ben.me, '/pairs')).body[0]
  expect((await ask(ana.me, '/account/delete', { who: ana.who })).status).toBe(200)
  expect(await social.said(0)).toEqual([])
  // Written while the deletion ran.
  expect(await social.say(0, ana.who, 'too late', null)).toBe(false)
  expect((await ask(ben.me, '/pairs')).body).toEqual([])
  expect(await sees(ben, ana)).toBe(false)
  expect((await ask(ben.me, `/photos/${photo}`)).status).toBe(404)
  expect((await ask(ana.me, '/me/card', ana.card)).status).toBe(400)
})
