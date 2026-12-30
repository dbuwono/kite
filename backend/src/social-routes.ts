import type { MessageResponse, PairResponse, PersonResponse } from '@kite/sdk'
import { Hono } from 'hono'
import { etag } from 'hono/etag'

import { BadCall, isAccount } from './calls'
import type { Chain } from './chain'
import { DAY, type People } from './guard'
import { cleanJpeg } from './photo'
import { GOODBYE, parseCard, parseReason, parseText, type Card, type Social } from './social'
import type { Store } from './store'

/** Uses a day. Enough for a person, too few to copy everybody's card or to flood someone. */
const MOST = { again: 20, block: 100, card: 30, like: 300, message: 500, report: 20 }

const NO_RECORD = { keptGoing: 0, goodbyes: 0, vanished: 0, chats: 0 }

export const socialRoutes = (social: Social, chain: Chain, people: People, store: Store) => {
  const app = new Hono<{ Variables: { me: string } }>()

  /** The account of the person asking. It was checked with the sign-in service when the card was made. */
  const mine = async (me: string) => {
    const account = await social.accountOf(me)
    if (!account) throw new BadCall('make your card first')
    return account
  }
  const use = async (me: string, what: keyof typeof MOST) => {
    if (!(await store.within(`${what} ${me}`, MOST[what], DAY))) throw new BadCall('that is all for today')
  }
  const other = (raw: unknown, account: string) => {
    if (!isAccount(raw) || raw === account) throw new BadCall('that must be another person')
    return raw
  }
  const withRecords = async <T extends Card>(cards: T[]): Promise<(T & PersonResponse)[]> => {
    const records = await chain.records(cards.map((c) => c.account))
    return cards.map((c) => ({ ...c, record: records.get(c.account) ?? NO_RECORD }))
  }
  type Asked = { req: { json: () => Promise<unknown> } }
  const bodyOf = async (c: Asked) => ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>

  app.post('/me/card', async (c) => {
    const me = c.get('me')
    const body = await bodyOf(c)
    const { photo, who } = body
    if (!isAccount(who)) throw new BadCall('who must be a Stellar account')
    const card = { ...parseCard(body), photo: photo === undefined ? null : cleanJpeg(photo) }
    // Asked every time: otherwise anyone could take the public address of someone else, and a deleted person whose
    // sign-in still works for a while could come back.
    if (!(await people.accountsOf(me))?.includes(who)) throw new BadCall('that is not your account')
    const known = await social.accountOf(me)
    if (known && known !== who) throw new BadCall('your card belongs to another account of yours')
    await use(me, 'card')
    await social.saveCard(me, who, card)
    return c.json({ saved: true })
  })

  app.get('/people', async (c) => c.json(await withRecords(await social.people(await mine(c.get('me'))))))

  app.post('/people/again', async (c) => {
    const account = await mine(c.get('me'))
    await use(c.get('me'), 'again')
    await social.passAgain(account)
    return c.json({ done: true })
  })

  app.post('/people/:account/:what', async (c) => {
    const me = c.get('me')
    const account = await mine(me)
    const who = other(c.req.param('account'), account)
    const what = c.req.param('what')
    const body = await bodyOf(c)
    if (what === 'like') {
      if (typeof body.yes !== 'boolean') throw new BadCall('yes must be true or false')
      await use(me, 'like')
      return c.json({ matched: await social.like(account, who, body.yes) })
    }
    if (what === 'block') {
      await use(me, 'block')
      await social.block(account, who)
      return c.json({ done: true })
    }
    if (what === 'report') {
      const reason = parseReason(body.reason)
      await use(me, 'report')
      await social.report(account, who, reason)
      return c.json({ done: true })
    }
    return c.notFound()
  })

  app.get('/pairs', async (c) => c.json<PairResponse[]>(await withRecords(await social.pairs(await mine(c.get('me'))))))

  app.get('/photos/:id', async (c) => {
    await mine(c.get('me'))
    const photo = await social.photo(c.req.param('id'))
    if (!photo) return c.notFound()
    // A new photo gets a new id, so the phone may keep this one.
    return c.body(new Uint8Array(photo), 200, {
      'cache-control': 'private, max-age=604800, immutable',
      'content-type': 'image/jpeg',
      'x-content-type-options': 'nosniff',
    })
  })

  /** The match and the side of the person asking, if both people in it still want to talk. */
  const talk = async (me: string, rawId: string) => {
    const account = await mine(me)
    const id = Number(rawId)
    if (!/^\d+$/.test(rawId) || !Number.isSafeInteger(id)) throw new BadCall('id must be a match number')
    const match = await chain.match(id)
    const them = match.a === account ? match.b : match.b === account ? match.a : null
    if (!them || !(await social.paired(account, them))) throw new BadCall('that chat is not yours to read')
    return { account, id, match }
  }

  // The app asks every few seconds, so an answer it already has costs nothing to send.
  app.get('/matches/:id/messages', etag(), async (c) => {
    const { id, match } = await talk(c.get('me'), c.req.param('id'))
    const said = (await social.said(id)).filter(({ from, kept, turn }) => {
      if (turn === null) return true
      // The match does not say who ended it, so only a goodbye we saw land counts.
      if (turn === GOODBYE) return kept && match.state === 'ended'
      return (from === match.a ? match.repliesA : match.repliesB) > turn
    })
    const stand = await social.keep(said.filter((m) => !m.kept).map((m) => m.id))
    return c.json<MessageResponse[]>(
      said.map(({ at, from, id, text }) => ({ at, from, id, text: stand.get(id) ?? text })),
    )
  })

  app.post('/matches/:id/messages', async (c) => {
    const me = c.get('me')
    const body = await bodyOf(c)
    const text = parseText(body.text)
    const { account, id, match } = await talk(me, c.req.param('id'))
    const replies = account === match.a ? match.repliesA : match.repliesB
    // While stakes are in, words only go with a call on the chain. Once both kept going, talking is free.
    const turn = body.goodbye === true ? GOODBYE : body.turn === undefined ? null : body.turn
    if (match.state === 'open' ? turn !== GOODBYE && turn !== replies : match.state !== 'returned' || turn !== null)
      throw new BadCall('that is not what the chat is waiting for')
    await use(me, 'message')
    if (!(await social.say(id, account, text, turn as number | null))) throw new BadCall('that was already said')
    return c.json({ said: true })
  })

  return app
}

/** Joining starts a clock on both, so a block has to stop it too. The sample people like everyone. */
export const mayJoin = async (social: Social, chain: Chain, who: string, id: number) => {
  const { a, b } = await chain.match(id)
  if (b !== who || (!chain.isHouse(a) && !(await social.paired(who, a))))
    throw new BadCall('you have not both said yes')
}

/**
 * Runs `send` only if `who` and `other` both said yes and have no match yet. Held to the end for the two of them, so
 * two phones at the same moment cannot put in two first stakes.
 */
export const oneMatchEach = (social: Social, chain: Chain, store: Store) => {
  const busy = new Set<string>()
  return async <T>(me: string, who: string, other: string, send: () => Promise<T>) => {
    if ((await social.accountOf(me)) !== who || !(await social.paired(who, other)))
      throw new BadCall('you have not both said yes')
    const pair = [who, other].sort().join()
    if (busy.has(pair)) throw new BadCall('a match is already on its way')
    busy.add(pair)
    try {
      // One whose end is still unknown may land yet, and the contract cannot show it.
      const unclear = (await store.pending()).some((t) => t.kind === 'open' && (t.who === who || t.who === other))
      if (unclear) throw new BadCall('a match is already on its way')
      if ((await chain.matchesOf(who)).some((m) => m.a === other || m.b === other))
        throw new BadCall('you already have a match together')
      // Asked again: a block can come while the chain is being read.
      if (!(await social.paired(who, other))) throw new BadCall('you have not both said yes')
      return await send()
    } finally {
      busy.delete(pair)
    }
  }
}
