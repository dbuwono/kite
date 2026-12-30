import type { SQL } from 'bun'

/** What the index knows of a match. `a` is null while the network could not say who is in it. */
export type Known = { id: number; a: string | null; b: string | null; closed: boolean }
export type Side = { a: string } | { b: string } | { either: string }
export const isOn = (side: Side, m: { a: string | null; b: string | null }) =>
  'a' in side ? m.a === side.a : 'b' in side ? m.b === side.b : m.a === side.either || m.b === side.either
/** `sent` until the network says how it ended. `lost` ran out of time without landing. */
export type Ending = 'landed' | 'failed' | 'lost'
export type Sent = { hash: string; kind: string; who: string | null; sequence: string; expires: number }

/**
 * What must outlive a restart. Money and matches live in the contract; this only remembers which matches to ask it
 * about, what was sent, and who has used up what.
 */
export type Store = {
  /** Unclosed matches with this person on this side, as last seen, and the ones nobody could read yet. */
  unclosed: (side: Side) => Promise<number[]>
  /** The first match number never saved. */
  next: () => Promise<number>
  save: (matches: Known[]) => Promise<void>
  /** Written before a transaction leaves, so one in flight at a crash is still known afterwards. */
  sent: (tx: Sent) => Promise<void>
  ended: (hash: string, how: Ending, ledger?: number) => Promise<void>
  pending: () => Promise<Sent[]>
  /** The newest ledger and sequence number our own transactions reached. */
  reached: () => Promise<{ ledger: number; sequence: bigint }>
  /** Transactions of a kind that landed or still may. `since` is in milliseconds. */
  count: (kind: string, only?: { who?: string; since?: number }) => Promise<number>
  /** Counts one more use of `key`, or says no when `most` were counted in this span. */
  within: (key: string, most: number, span: number) => Promise<boolean>
  /** The account this person uses: the first one they came with, until `span` is over. */
  accountOf: (person: string, account: string, span: number) => Promise<string>
  /**
   * Drops what ties this person to an account. They match no account until `span` is over, because their sign-in works a
   * little longer than they exist. The rest is a copy of what the chain shows everyone.
   */
  forget: (person: string, span: number) => Promise<void>
  /** Drops what tied people to accounts and counts once its time is over. Run it on a timer. */
  tidy: () => Promise<void>
  close: () => Promise<void>
}

/** For tests and for trying Kite at home. Forgets everything at a restart. */
export const memoryStore = (): Store => {
  const matches = new Map<number, Known>()
  const txs = new Map<string, Sent & { how: Ending | null; ledger: number; at: number }>()
  const uses = new Map<string, { count: number; until: number }>()
  const accounts = new Map<string, { account: string; until: number }>()
  return {
    unclosed: async (side) =>
      [...matches.values()]
        .filter((m) => !m.closed && (m.a === null || isOn(side, m)))
        .map((m) => m.id)
        .sort((x, y) => x - y),
    next: async () => [...matches.keys()].reduce((most, id) => Math.max(most, id + 1), 0),
    save: async (found) => {
      for (const m of found) {
        const old = matches.get(m.id)
        matches.set(m.id, {
          id: m.id,
          a: m.a ?? old?.a ?? null,
          b: m.b ?? old?.b ?? null,
          closed: m.closed || !!old?.closed,
        })
      }
    },
    sent: async (tx) => void txs.set(tx.hash, { ...tx, how: null, ledger: 0, at: Date.now() }),
    ended: async (hash, how, ledger = 0) => void Object.assign(txs.get(hash) ?? {}, { how, ledger }),
    pending: async () =>
      [...txs.values()]
        .filter((t) => !t.how)
        .map(({ hash, kind, who, sequence, expires }) => ({ hash, kind, who, sequence, expires })),
    reached: async () => {
      const done = [...txs.values()].filter((t) => t.ledger)
      return {
        ledger: Math.max(0, ...done.map((t) => t.ledger)),
        sequence: done.reduce((most, t) => (BigInt(t.sequence) > most ? BigInt(t.sequence) : most), 0n),
      }
    },
    count: async (kind, { who, since = 0 } = {}) =>
      [...txs.values()].filter(
        (t) => t.kind === kind && (!who || t.who === who) && t.at >= since && (!t.how || t.how === 'landed'),
      ).length,
    within: async (key, most, span) => {
      const now = Date.now()
      const at = uses.get(key)
      const live = at && at.until > now ? at : { count: 0, until: now + span }
      if (live.count >= most) return false
      uses.set(key, { ...live, count: live.count + 1 })
      return true
    },
    accountOf: async (person, account, span) => {
      const now = Date.now()
      if ((accounts.get(person)?.until ?? 0) <= now) accounts.set(person, { account, until: now + span })
      return accounts.get(person)!.account
    },
    forget: async (person, span) => void accounts.set(person, { account: '', until: Date.now() + span }),
    // ponytail: gone at the next restart anyway.
    tidy: async () => {},
    close: async () => {},
  }
}

const TABLES = [
  `create table if not exists matches (
    scope text not null, id bigint not null, a text, b text, closed boolean not null,
    primary key (scope, id))`,
  `create index if not exists matches_a on matches (scope, a) where not closed`,
  `create index if not exists matches_b on matches (scope, b) where not closed`,
  `create table if not exists transactions (
    hash text primary key, scope text not null, kind text not null, who text, sequence numeric not null,
    expires bigint not null, status text not null default 'sent', ledger bigint,
    created_at timestamptz not null default now())`,
  `create index if not exists transactions_kind on transactions (scope, kind, created_at)`,
  `create index if not exists transactions_pending on transactions (scope) where status = 'sent'`,
  `create index if not exists transactions_reached on transactions (scope, sequence) where ledger is not null`,
  `create table if not exists uses (
    scope text not null, key text not null, count integer not null, until timestamptz not null,
    primary key (scope, key))`,
  `create table if not exists people (
    scope text not null, person text not null, account text not null, until timestamptz not null,
    primary key (scope, person))`,
]

type Ask = (...asked: unknown[]) => Promise<unknown>
const inTime =
  (ask: Ask): Ask =>
  (...asked) => {
    let timer: Timer
    const late = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('the database did not answer')), 6000)
    })
    return Promise.race([ask(...asked), late]).finally(() => clearTimeout(timer))
  }

/** The client has no limit of its own, and a link that went dead without a word would hold up every transaction. */
export const allInTime = <T extends object>(store: T) =>
  Object.fromEntries(Object.entries(store).map(([name, ask]) => [name, inTime(ask as Ask)])) as T

/** `scope` keeps one contract and fee payer apart from another in the same database. */
export const postgresStore = (db: SQL, scope: string): Store => {
  let made: Promise<unknown> | null = null
  // Two backends starting together would both create the tables, and one would fail.
  const make = () =>
    db.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(5483)`
      for (const table of TABLES) await tx.unsafe(table)
    })
  // Asked again after a failure, so a database that starts later than the backend is still found.
  const ready = () => (made ??= make().catch((e) => ((made = null), Promise.reject(e))))
  type Row = Record<string, unknown>
  const toSent = (r: Row): Sent => ({
    hash: r.hash as string,
    kind: r.kind as string,
    who: r.who as string | null,
    sequence: String(r.sequence),
    expires: Number(r.expires),
  })
  const store: Store = {
    unclosed: async (side) => {
      await ready()
      const rows: Row[] =
        'a' in side
          ? await db`select id from matches where scope = ${scope} and not closed and (a = ${side.a} or a is null) order by id`
          : 'b' in side
            ? await db`select id from matches where scope = ${scope} and not closed and (b = ${side.b} or a is null) order by id`
            : await db`select id from matches where scope = ${scope} and not closed
                and (a = ${side.either} or b = ${side.either} or a is null) order by id`
      return rows.map((r) => Number(r.id))
    },
    next: async () => {
      await ready()
      const [row] = await db`select coalesce(max(id) + 1, 0) as next from matches where scope = ${scope}`
      return Number(row.next)
    },
    save: async (found) => {
      if (!found.length) return
      await ready()
      const rows = found.map((m) => ({ scope, id: m.id, a: m.a, b: m.b, closed: m.closed }))
      await db`insert into matches ${db(rows)} on conflict (scope, id) do update set
        a = coalesce(excluded.a, matches.a), b = coalesce(excluded.b, matches.b),
        closed = matches.closed or excluded.closed`
    },
    sent: async (tx) => {
      await ready()
      await db`insert into transactions (hash, scope, kind, who, sequence, expires)
        values (${tx.hash}, ${scope}, ${tx.kind}, ${tx.who}, ${tx.sequence}::numeric, ${tx.expires})
        on conflict (hash) do update set status = 'sent', ledger = null`
    },
    ended: async (hash, how, ledger) => {
      await ready()
      await db`update transactions set status = ${how}, ledger = ${ledger ?? null} where hash = ${hash}`
    },
    pending: async () => {
      await ready()
      const rows: Row[] =
        await db`select * from transactions where scope = ${scope} and status = 'sent' order by sequence`
      return rows.map(toSent)
    },
    reached: async () => {
      await ready()
      // The highest number of one account is also in its latest ledger.
      const [row] = await db`select ledger, sequence from transactions
        where scope = ${scope} and ledger is not null order by sequence desc limit 1`
      return { ledger: Number(row?.ledger ?? 0), sequence: BigInt(row?.sequence ?? 0) }
    },
    count: async (kind, { who, since = 0 } = {}) => {
      await ready()
      const [row] = await db`select count(*) as n from transactions
        where scope = ${scope} and kind = ${kind} and status in ('sent', 'landed')
        and created_at >= ${new Date(since)} and (${who ?? null}::text is null or who = ${who ?? null})`
      return Number(row.n)
    },
    within: async (key, most, span) => {
      await ready()
      const until = new Date(Date.now() + span)
      // One statement, so calls made at the same moment are still counted one by one.
      const rows = await db`insert into uses (scope, key, count, until) values (${scope}, ${key}, 1, ${until})
        on conflict (scope, key) do update set
          count = case when uses.until <= now() then 1 else uses.count + 1 end,
          until = case when uses.until <= now() then excluded.until else uses.until end
        where uses.until <= now() or uses.count < ${most} returning count`
      return rows.length > 0
    },
    accountOf: async (person, account, span) => {
      await ready()
      await db`insert into people (scope, person, account, until)
        values (${scope}, ${person}, ${account}, ${new Date(Date.now() + span)})
        on conflict (scope, person) do update set account = excluded.account, until = excluded.until
        where people.until <= now()`
      const [row] = await db`select account from people where scope = ${scope} and person = ${person}`
      return row.account
    },
    forget: async (person, span) => {
      await ready()
      // Also under earlier contracts, which nothing else cleans up.
      await db`update people set account = '', until = ${new Date(Date.now() + span)} where person = ${person}`
      await db`delete from uses where right(key, ${person.length + 1}) = ${' ' + person}`
      await db`insert into people (scope, person, account, until)
        values (${scope}, ${person}, '', ${new Date(Date.now() + span)})
        on conflict (scope, person) do update set account = excluded.account, until = excluded.until`
    },
    tidy: async () => {
      await ready()
      // Under every contract, since nothing else looks at the earlier ones.
      await db`delete from people where until <= now()`
      await db`delete from uses where until <= now()`
    },
    close: () => db.close({ timeout: 5 }),
  }
  return allInTime(store)
}
