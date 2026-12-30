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
    // The same bytes sent again are on their way again.
    await store.sent(tx(`${id}2`))
    expect(await store.pending()).toHaveLength(1)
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
  expect(await store.accountOf('me', 'first', 300)).toBe('first')
  expect(await store.accountOf('me', 'second', 300)).toBe('first')
  await new Promise((resolve) => setTimeout(resolve, 400))
  expect(await store.accountOf('me', 'second', 300)).toBe('second')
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

test.if(!!url)(
  'postgres: a database that stops answering is given up on',
  async () => {
    const real = new URL(url!)
    let dead = false
    // Passes everything on until it goes quiet, as a link that died without a word.
    const proxy = Bun.listen<{ up?: Awaited<ReturnType<typeof Bun.connect>>; early: Buffer[] }>({
      hostname: '127.0.0.1',
      port: 0,
      socket: {
        open: async (down) => {
          down.data = { early: [] }
          const up = await Bun.connect({
            hostname: real.hostname,
            port: Number(real.port || 5432),
            socket: { data: (_, chunk) => void (dead || down.write(chunk)) },
          })
          for (const chunk of down.data.early) up.write(chunk)
          down.data.up = up
        },
        data: (down, chunk) => {
          if (dead) return
          if (down.data.up) down.data.up.write(chunk)
          else down.data.early.push(Buffer.from(chunk))
        },
      },
    })
    const through = new URL(url!)
    through.hostname = '127.0.0.1'
    through.port = String(proxy.port)
    const store = postgresStore(new SQL(through.href), scope())
    expect(await store.next()).toBe(0)
    dead = true
    await expect(store.next()).rejects.toThrow('did not answer')
    proxy.stop(true)
  },
  15_000,
)

test.each(kinds)('%s: a forgotten person has no account for a while, and nobody else is touched', async (_, open) => {
  const store = open()
  const day = 86_400_000
  for (const person of ['me', 'you']) await store.accountOf(person, 'old', day)
  await store.forget('me', day)
  expect(await store.accountOf('me', 'old', day)).toBe('')
  expect(await store.accountOf('you', 'new', day)).toBe('old')
  await store.forget('me', -1)
  expect(await store.accountOf('me', 'new', day)).toBe('new')
  await store.close()
})

test.each(kinds)('%s: what is over is cleaned up, and a forgotten person leaves no counts behind', async (_, open) => {
  const store = open()
  for (const person of ['did:me', 'did:you']) await store.within(`like ${person}`, 1, 60_000)
  await store.accountOf('did:old', 'x', -1)
  await store.tidy()
  await store.forget('did:me', 1000)
  if (_ === 'postgres') expect(await store.within('like did:me', 1, 60_000)).toBe(true)
  expect(await store.within('like did:you', 1, 60_000)).toBe(false)
  await store.close()
})
