import { SQL } from 'bun'
import { expect, test } from 'bun:test'

import { memoryStore, postgresStore, type Store } from './store'

const url = process.env.TEST_DATABASE_URL
const scope = () => crypto.randomUUID()
const kinds: [string, () => Store][] = [['memory', memoryStore]]
if (url) kinds.push(['postgres', () => postgresStore(new SQL(url), scope())])

const tx = (hash: string, more = {}) => ({
  hash,
  kind: 'open',
  who: 'me',
  sequence: '9007199254740993',
  expires: 5,
  ...more,
})

test.each(kinds)('%s: a match stays closed, and one nobody could read is asked about again', async (_, open) => {
  const store = open()
  expect(await store.next()).toBe(0)
  await store.save([])
  await store.save([
    { id: 0, a: 'x', b: 'me', closed: false },
    { id: 1, a: 'x', b: 'you', closed: false },
    { id: 2, a: null, b: null, closed: false },
  ])
  expect(await store.next()).toBe(3)
  expect(await store.unclosed({ b: 'me' })).toEqual([0, 2])
  expect(await store.unclosed({ a: 'x' })).toEqual([0, 1, 2])
  await store.save([
    { id: 0, a: 'x', b: 'me', closed: true },
    { id: 2, a: 'y', b: 'you', closed: false },
  ])
  // An older answer arriving late must not open it again.
  await store.save([{ id: 0, a: 'x', b: 'me', closed: false }])
  expect(await store.unclosed({ a: 'x' })).toEqual([1])
  expect(await store.unclosed({ b: 'you' })).toEqual([1, 2])
  await store.close()
})

test.each(kinds)(
  '%s: a transaction is pending until its end is known, and only failures stop counting',
  async (_, open) => {
    const store = open()
    const id = scope()
    expect(await store.reached()).toEqual({ ledger: 0, sequence: 0n })
    await store.sent(tx(`${id}1`))
    await store.sent(tx(`${id}2`, { sequence: '9007199254740995', who: null }))
    expect(await store.pending()).toEqual([tx(`${id}1`), tx(`${id}2`, { sequence: '9007199254740995', who: null })])
    expect(await store.count('open')).toBe(2)
    await store.ended(`${id}1`, 'landed', 70)
    await store.ended(`${id}2`, 'lost')
    expect(await store.pending()).toEqual([])
    expect(await store.reached()).toEqual({ ledger: 70, sequence: 9007199254740993n })
    expect(await store.count('open')).toBe(1)
    expect(await store.count('open', { who: 'you' })).toBe(0)
    expect(await store.count('open', { who: 'me', since: Date.now() + 60_000 })).toBe(0)
    expect(await store.count('setup')).toBe(0)
    await store.close()
  },
)

test.each(kinds)('%s: a limit holds for calls made together and opens again after its span', async (_, open) => {
  const store = open()
  const all = await Promise.all(Array.from({ length: 20 }, () => store.within('send me', 5, 300)))
  expect(all.filter(Boolean)).toHaveLength(5)
  expect(await store.within('send you', 5, 300)).toBe(true)
  await new Promise((resolve) => setTimeout(resolve, 400))
  expect(await store.within('send me', 5, 300)).toBe(true)
  expect(await store.accountOf('me', 'first')).toBe('first')
  expect(await store.accountOf('me', 'second')).toBe('first')
  await store.close()
})

test.if(!!url)('postgres: another backend on the same scope finds what the first one wrote', async () => {
  const same = scope()
  const [one, two] = [postgresStore(new SQL(url!), same), postgresStore(new SQL(url!), same)]
  await Promise.all([one.next(), two.next()])
  await one.sent(tx(same))
  await one.save([{ id: 0, a: 'x', b: 'me', closed: false }])
  await one.close()
  expect(await two.pending()).toEqual([tx(same)])
  expect(await two.unclosed({ b: 'me' })).toEqual([0])
  await two.close()
})
