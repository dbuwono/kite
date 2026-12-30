import type { CardRequest, Gender, MessageResponse, Show } from '@kite/sdk'
import type { SQL } from 'bun'

import { BadCall } from './calls'
import { allInTime } from './store'

export type Card = { account: string; name: string; age: number; bio: string; photo: string; km: number | null }
export type Pair = Card & { since: number }
export type NewCard = Omit<CardRequest, 'who' | 'photo'> & { photo: Buffer | null }
/** `turn` ties words to a reply on the chain, see `MessageRequest`. A goodbye has no number of its own. */
export type Said = MessageResponse & { turn: number | null; kept: boolean }
export const GOODBYE = -1

/** People and what they say to each other. Everyone is known here by their Stellar account. */
export type Social = {
  /** The account behind this sign-in, or null before there is a card. */
  accountOf: (person: string) => Promise<string | null>
  saveCard: (person: string, account: string, card: NewCard) => Promise<void>
  /** People to show to `account`, the ones seen last first. */
  people: (account: string) => Promise<Card[]>
  photo: (id: string) => Promise<Buffer | null>
  /** Notes a yes or a no. Answers whether you both said yes. */
  like: (from: string, to: string, yes: boolean) => Promise<boolean>
  /** Lets the people you passed on come by again. */
  passAgain: (account: string) => Promise<void>
  pairs: (account: string) => Promise<Pair[]>
  /** Both said yes and neither blocked the other. */
  paired: (one: string, two: string) => Promise<boolean>
  block: (by: string, who: string) => Promise<void>
  report: (by: string, who: string, reason: string) => Promise<void>
  /** Words for the same call replace the ones before, unless they were kept. Answers whether they were taken. */
  say: (match: number, from: string, text: string, turn: number | null) => Promise<boolean>
  /** Their goodbye is on the chain, so the words that went with it stand. */
  saidGoodbye: (match: number, from: string) => Promise<void>
  /** Someone reads these now, so from here on they stand. Answers with the words as they are kept. */
  keep: (ids: number[]) => Promise<Map<number, string>>
  said: (match: number) => Promise<Said[]>
  forget: (person: string) => Promise<void>
  /** Drops reports that are old. Run it on a timer. */
  tidy: () => Promise<void>
}

const TABLES = [
  `create table if not exists cards (
    person text primary key, account text not null unique, name text not null, age integer not null, bio text not null,
    gender text not null, show text not null, photo_id text not null unique, photo bytea not null,
    latitude double precision, longitude double precision, seen_at timestamptz not null default now())`,
  `create index if not exists cards_seen on cards (seen_at desc)`,
  `create table if not exists likes (
    from_account text not null references cards (account) on delete cascade,
    to_account text not null references cards (account) on delete cascade,
    yes boolean not null, at timestamptz not null default now(), primary key (from_account, to_account))`,
  `create index if not exists likes_to on likes (to_account)`,
  // Only the one who blocks is linked to a card: the other cannot undo it by making a new one.
  `create table if not exists blocks (
    by_account text not null references cards (account) on delete cascade, account text not null, at timestamptz not null default now(),
    primary key (by_account, account))`,
  `create index if not exists blocks_account on blocks (account)`,
  // The words of the card are copied: the person may change them before anyone looks.
  `create table if not exists reports (
    id bigint generated always as identity primary key,
    by_account text not null references cards (account) on delete cascade, account text not null,
    reason text not null, name text not null, bio text not null, at timestamptz not null default now(),
    unique (by_account, account))`,
  `create index if not exists reports_account on reports (account)`,
  `create table if not exists messages (
    id bigint generated always as identity primary key, contract text not null, match_id bigint not null,
    from_account text not null references cards (account) on delete cascade, text text not null, turn integer,
    kept boolean not null default false, at timestamptz not null default now(),
    unique (contract, match_id, from_account, turn))`,
  `create index if not exists messages_match on messages (contract, match_id, id)`,
  `create index if not exists messages_from on messages (from_account)`,
]

const EARTH_KM = 6371
/** Kept coarse, so that nobody can be found by asking from several places. */
const STEP_KM = 10
/** This many different people have to report someone before the card is no longer shown. */
const REPORTS_TO_HIDE = 3
const MOST_PEOPLE = 30
/** ponytail: older words are not shown any more. Read them in pages when chats get that long. */
const MOST_WORDS = 200

/** `contract` keeps the chats of one contract apart from another's, since match numbers start again. */
export const postgresSocial = (db: SQL, contract: string): Social => {
  let made: Promise<unknown> | null = null
  const make = () =>
    db.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(5484)`
      for (const table of TABLES) await tx.unsafe(table)
    })
  const ready = () => (made ??= make().catch((e) => ((made = null), Promise.reject(e))))

  type Row = Record<string, unknown>
  const toCard = (r: Row): Card => ({
    account: r.account as string,
    name: r.name as string,
    age: r.age as number,
    bio: r.bio as string,
    photo: r.photo_id as string,
    km: r.km === null ? null : Math.max(STEP_KM, Math.round(Number(r.km) / STEP_KM) * STEP_KM),
  })
  // Everything `toCard` reads, for a card `c` seen from a card `me`.
  const seen = db.unsafe.bind(db)
  // `least` skips a null, so without the case someone without a place would be half the globe away.
  const COLUMNS = `c.account, c.name, c.age, c.bio, c.photo_id,
    case when c.latitude is null or me.latitude is null then null else 2 * ${EARTH_KM} * asin(least(1, sqrt(
    sin(radians(c.latitude - me.latitude) / 2) ^ 2 + cos(radians(me.latitude)) * cos(radians(c.latitude)) *
    sin(radians(c.longitude - me.longitude) / 2) ^ 2))) end as km`
  const UNBLOCKED = `not exists (select 1 from blocks b where (b.by_account = me.account and b.account = c.account)
    or (b.by_account = c.account and b.account = me.account))`

  return allInTime<Social>({
    accountOf: async (person) => {
      await ready()
      const [row] = await db`select account from cards where person = ${person}`
      if (!row) return null
      // Asked with every request, so written only now and then.
      await db`update cards set seen_at = now()
        where person = ${person} and seen_at < now() - interval '10 minutes'`
      return row.account
    },
    saveCard: async (person, account, card) => {
      await ready()
      const { age, bio, gender, name, place, show } = card
      const [latitude, longitude] = [place?.latitude ?? null, place?.longitude ?? null]
      if (!card.photo) {
        const rows = await db`update cards set name = ${name}, age = ${age}, bio = ${bio}, gender = ${gender},
          show = ${show}, latitude = ${latitude}, longitude = ${longitude}, seen_at = now()
          where person = ${person} and account = ${account} returning 1`
        if (!rows.length) throw new BadCall('a new card needs a photo')
        return
      }
      const id = crypto.randomUUID()
      await db`insert into cards (person, account, name, age, bio, gender, show, photo_id, photo, latitude, longitude)
        values (${person}, ${account}, ${name}, ${age}, ${bio}, ${gender}, ${show}, ${id}, ${card.photo}, ${latitude},
          ${longitude})
        on conflict (person) do update set name = excluded.name, age = excluded.age, bio = excluded.bio,
          gender = excluded.gender, show = excluded.show, photo_id = excluded.photo_id, photo = excluded.photo,
          latitude = excluded.latitude, longitude = excluded.longitude, seen_at = now()`
    },
    people: async (account) => {
      await ready()
      const rows: Row[] = await seen(
        `select ${COLUMNS} from cards c join cards me on me.account = $1
          where c.account <> me.account
            and (me.show = 'everyone' or me.show = c.gender) and (c.show = 'everyone' or c.show = me.gender)
            and not exists (select 1 from likes l where l.from_account = me.account and l.to_account = c.account)
            and ${UNBLOCKED}
            and (select count(*) from reports r where r.account = c.account) < ${REPORTS_TO_HIDE}
          order by c.seen_at desc limit ${MOST_PEOPLE}`,
        [account],
      )
      return rows.map(toCard)
    },
    photo: async (id) => {
      await ready()
      const [row] = await db`select photo from cards where photo_id = ${id}`
      return row ? Buffer.from(row.photo) : null
    },
    like: async (from, to, yes) => {
      await ready()
      // A yes stays a yes: a match may already hold money because of it.
      const known = await db`insert into likes (from_account, to_account, yes)
        select ${from}, c.account, ${yes} from cards c where c.account = ${to} and not exists (select 1 from blocks b
          where (b.by_account = ${from} and b.account = ${to}) or (b.by_account = ${to} and b.account = ${from}))
        on conflict (from_account, to_account) do update set yes = likes.yes or excluded.yes, at = now() returning 1`
      if (!known.length) throw new BadCall('that person is no longer here')
      const [back] = await db`select 1 from likes where from_account = ${to} and to_account = ${from} and yes`
      return yes && !!back
    },
    passAgain: async (account) => {
      await ready()
      await db`delete from likes where from_account = ${account} and not yes`
    },
    pairs: async (account) => {
      await ready()
      const rows: Row[] = await seen(
        `select ${COLUMNS}, greatest(mine.at, theirs.at) as since from cards me
          join likes mine on mine.from_account = me.account and mine.yes
          join likes theirs on theirs.from_account = mine.to_account and theirs.to_account = me.account and theirs.yes
          join cards c on c.account = mine.to_account
          where me.account = $1 and ${UNBLOCKED} order by since desc`,
        [account],
      )
      return rows.map((r) => ({ ...toCard(r), since: (r.since as Date).getTime() }))
    },
    paired: async (one, two) => {
      await ready()
      const [row] = await db`select count(*) as n from likes where yes
        and ((from_account = ${one} and to_account = ${two}) or (from_account = ${two} and to_account = ${one}))
        and not exists (select 1 from blocks where (by_account = ${one} and account = ${two})
          or (by_account = ${two} and account = ${one}))`
      return Number(row.n) === 2
    },
    block: async (by, who) => {
      await ready()
      await db`insert into blocks (by_account, account) values (${by}, ${who}) on conflict do nothing`
    },
    report: async (by, who, reason) => {
      await ready()
      const made = await db`insert into reports (by_account, account, reason, name, bio)
        select ${by}, account, ${reason}, name, bio from cards where account = ${who}
        on conflict (by_account, account) do update set reason = excluded.reason returning id`
      if (!made.length) throw new BadCall('that person is no longer here')
    },
    say: async (match, from, text, turn) => {
      await ready()
      const rows = await db`insert into messages (contract, match_id, from_account, text, turn)
        select ${contract}, ${match}, account, ${text}, ${turn} from cards where account = ${from}
        on conflict (contract, match_id, from_account, turn) do update set text = excluded.text, at = now()
        where not messages.kept returning 1`
      return rows.length > 0
    },
    saidGoodbye: async (match, from) => {
      await ready()
      await db`update messages set kept = true where contract = ${contract} and match_id = ${match}
        and from_account = ${from} and turn = ${GOODBYE}`
    },
    keep: async (ids) => {
      if (!ids.length) return new Map()
      await ready()
      const rows: Row[] = await db`update messages set kept = true where id in ${db(ids)} returning id, text`
      return new Map(rows.map((row) => [Number(row.id), row.text as string]))
    },
    said: async (match) => {
      await ready()
      const rows: Row[] = await db`select id, from_account, text, turn, kept, at from messages
        where contract = ${contract} and match_id = ${match} order by at desc, id desc limit ${MOST_WORDS}`
      return rows.reverse().map((r) => ({
        id: Number(r.id),
        from: r.from_account as string,
        text: r.text as string,
        at: (r.at as Date).getTime(),
        turn: r.turn as number | null,
        kept: r.kept as boolean,
      }))
    },
    forget: async (person) => {
      await ready()
      // Everything of theirs is linked to the card and goes with it, also what is being written right now.
      await db`delete from cards where person = ${person}`
    },
    tidy: async () => {
      await ready()
      await db`delete from reports where at < now() - interval '90 days'`
    },
  })
}

const words = (raw: unknown, name: string, most: number) => {
  const text = typeof raw === 'string' ? raw.trim() : ''
  // Postgres cannot keep a zero byte, and two hundred line breaks would push everything else off the screen.
  if (!text || text.length > most || /\0/.test(text)) throw new BadCall(`${name} must be 1 to ${most} characters`)
  return text.replace(/\n{3,}/g, '\n\n')
}
export const parseText = (raw: unknown) => words(raw, 'text', 1000)
export const parseReason = (raw: unknown) => words(raw, 'reason', 300)

const GENDERS: Gender[] = ['women', 'men', 'other']
const SHOWS: Show[] = ['women', 'men', 'everyone']

export const parseCard = (body: unknown): Omit<NewCard, 'photo'> => {
  const b = (body ?? {}) as Record<string, unknown>
  const { age, gender, place, show } = b
  if (!Number.isInteger(age) || (age as number) < 18 || (age as number) > 120)
    throw new BadCall('age must be 18 or more')
  if (!GENDERS.includes(gender as Gender)) throw new BadCall('gender must be women, men or other')
  if (!SHOWS.includes(show as Show)) throw new BadCall('show must be women, men or everyone')
  const card = {
    age: age as number,
    bio: words(b.bio, 'bio', 80),
    gender: gender as Gender,
    name: words(b.name, 'name', 20),
    show: show as Show,
  }
  if (!place) return card
  const { latitude, longitude } = place as Record<string, unknown>
  const within = (v: unknown, most: number) => typeof v === 'number' && Math.abs(v) <= most
  if (!within(latitude, 90) || !within(longitude, 180)) throw new BadCall('place must be on the globe')
  // Rounded here too, so an app that forgets to cannot make us keep more than we said.
  const step = (v: number, by: number) => Math.round(v / by) * by
  const north = step(latitude as number, 0.1)
  // Lines of longitude come together towards the poles, so the same distance is more degrees there.
  const east = step(longitude as number, 0.1 / Math.max(0.1, Math.cos((north * Math.PI) / 180)))
  return { ...card, place: { latitude: north, longitude: Math.max(-180, Math.min(180, east)) } }
}
