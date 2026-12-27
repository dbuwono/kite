// Plays the rule against a live network with the backend paying every fee.
// Needs FEE_PAYER_SECRET, KITE_CONTRACT_ID, E2E_A_SECRET and E2E_B_SECRET; see the README.
import { Asset, Keypair, Networks } from '@stellar/stellar-sdk'
import type { Call, PrepareResponse, SubmitResponse } from '@kite/sdk'

import { createApp } from '../src/app'
import { loadEnv } from '../src/env'

const need = (name: string) => process.env[name] || (console.error(`${name} is not set`), process.exit(1))
const a = Keypair.fromSecret(need('E2E_A_SECRET'))
const b = Keypair.fromSecret(need('E2E_B_SECRET'))
const env = loadEnv()
const app = createApp(env)

const post = async (path: string, body: unknown) => {
  const res = await app.request(path, { method: 'POST', body: JSON.stringify(body) })
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) process.exit(1)
}
const sign = (signer: Keypair, payload: string) => Buffer.from(signer.sign(Buffer.from(payload, 'hex'))).toString('hex')
const act = async (signer: Keypair, call: Call) => {
  const prepared = await post('/calls/prepare', call)
  check(prepared.status === 200, `prepare ${call.method}: ${JSON.stringify(prepared.body).slice(0, 90)}`)
  const { entry, validUntil, payload } = prepared.body as PrepareResponse
  const signature = sign(signer, payload)
  const sent = await post('/calls/submit', { ...call, entry, validUntil, signature })
  check(sent.status === 200, `submit ${call.method}: ${JSON.stringify(sent.body)}`)
  return sent.body as SubmitResponse
}
const xlm = async (account: string) => {
  const res = await fetch(`https://horizon-testnet.stellar.org/accounts/${account}`)
  const { balances } = (await res.json()) as { balances: { asset_type: string; balance: string }[] }
  return BigInt(balances.find((x) => x.asset_type === 'native')!.balance.replace('.', ''))
}
const get = async (path: string) => (await (await app.request(path)).json()) as Record<string, unknown>
/** The balance of the token the contract stakes, which is XLM only on a test copy. */
const held = async (account: string) => {
  const { balance, error } = await get(`/accounts/${account}`)
  if (typeof balance !== 'string') check(false, `the balance of ${account}: ${error}`)
  return BigInt(balance as string)
}

const [A, B] = [a.publicKey(), b.publicKey()]

if (env.usdcIssuer) {
  const fresh = Keypair.random()
  const who = fresh.publicKey()
  const prepared = await post('/setup/prepare', { who })
  check(prepared.status === 200, `prepare setup: ${JSON.stringify(prepared.body).slice(0, 60)}`)
  const { tx, tag, payload } = prepared.body as { tx: string; tag: string; payload: string }
  const bad = await post('/setup/submit', { who, tx, tag, signature: sign(a, payload) })
  check(bad.status === 400, 'a setup signed with the wrong key is refused')
  const sent = await post('/setup/submit', { who, tx, tag, signature: sign(fresh, payload) })
  check(sent.status === 200, `submit setup: ${JSON.stringify(sent.body)}`)
  // Horizon lags the RPC by a ledger or two.
  await Bun.sleep(8000)
  const made = (await (await fetch(`https://horizon-testnet.stellar.org/accounts/${who}`)).json()) as {
    num_sponsored: number
    balances: { asset_code?: string; asset_issuer?: string; balance: string }[]
  }
  check(
    made.num_sponsored === 3 && made.balances.some((x) => x.asset_code === 'USDC' && x.asset_issuer === env.usdcIssuer),
    `a new key with no XLM now has an account and a USDC trustline (${who}, sponsored ${made.num_sponsored})`,
  )
  check((await xlm(who)) === 0n, 'and it paid nothing')
  check((await post('/setup/prepare', { who })).body.ready === true, 'an account that is set up is not set up twice')

  if (env.houseSecret) {
    check((await get(`/accounts/${who}`)).ready === true, 'the new account reads as ready')
    check((await post('/house/faucet', { who })).status === 200, 'the house sends test money')
    const funded = (await get(`/accounts/${who}`)).balance
    check(funded === (env.stake * 5n).toString(), `the balance reads five stakes (${funded})`)
    check((await post('/house/faucet', { who })).status === 400, 'no second helping of test money')
    const poor = await post('/house/open', { who: Keypair.random().publicKey() })
    check(poor.status === 400, 'a sample person does not stake against an account with no money')
    const liked = (await post('/house/open', { who })).body.result as number
    check(Number.isInteger(liked), `a sample person opened match ${liked}`)
    const again = await post('/house/open', { who })
    check(again.body.result === liked, 'asking again gives the same waiting match')
    await act(fresh, { method: 'join', who, id: liked })
    await act(fresh, { method: 'reply', who, id: liked, turn: 0 })
    let answered = false
    for (let tries = 0; tries < 20 && !answered; tries++) {
      await Bun.sleep(2000)
      const m = await get(`/matches/${liked}`)
      answered = m.repliesA === 1 && m.turn === 'b'
    }
    check(answered, 'the sample person answered without being asked')
    check((await post('/house/nudge', { id: liked })).body.hash === null, 'a nudge out of turn does nothing')
    await act(fresh, { method: 'goodbye', who, id: liked })
    for (let tries = 0; tries < 30 && (await get(`/accounts/${who}`)).owed !== '0'; tries++) await Bun.sleep(2000)
    check((await get(`/accounts/${who}`)).balance === funded, 'after a goodbye the stake is back in the balance')
  }
}
const owed = async (who: string) => ((await (await app.request(`/owed/${who}`)).json()) as { owed: string }).owed
const collected = async () => {
  for (let tries = 0; tries < 30 && ((await owed(A)) !== '0' || (await owed(B)) !== '0'); tries++) await Bun.sleep(2000)
}
const late = Keypair.random()
const stale = env.usdcIssuer ? await post('/setup/prepare', { who: late.publicKey() }) : null
const [before, lumens] = [await held(A), await xlm(A)]
type Marks = { chats: number; keptGoing: number; goodbyes: number; vanished: number }
const marks = async (account: string) => (await get(`/accounts/${account}`)).record as Marks
const [wasA, wasB] = [await marks(A), await marks(B)]
const id = (await act(a, { method: 'open', who: A, other: B })).result!
check((await held(A)) === before - env.stake, 'opening cost the person exactly the stake')
if (stale) {
  const { tx, tag, payload } = stale.body as { tx: string; tag: string; payload: string }
  const out = await post('/setup/submit', { who: late.publicKey(), tx, tag, signature: sign(late, payload) })
  check(
    out.status === 400 && String(out.body.error).includes('out of date'),
    'a setup overtaken by another call asks to be prepared again',
  )
}

const forged = await post('/calls/prepare', { method: 'join', who: B, id })
const wrong = sign(a, forged.body.payload as string)
const refused = await post('/calls/submit', { method: 'join', who: B, id, ...forged.body, signature: wrong })
check(refused.status === 400 && String(refused.body.error).includes('signature'), 'a wrong-key signature is refused')

await act(b, { method: 'join', who: B, id })
for (let turn = 0; turn < env.goal; turn++) {
  await act(b, { method: 'reply', who: B, id, turn })
  await act(a, { method: 'reply', who: A, id, turn })
}
await collected()
check((await held(A)) === before, 'after the goal the person has every unit back')

const silent = (await act(a, { method: 'open', who: A, other: B })).result!
await act(b, { method: 'join', who: B, id: silent })
check((await post('/calls/claim', { id: silent })).status === 400, 'a claim before the window ends is refused')
console.log(`     waiting ${env.windowSeconds + 8}s for the window to end`)
await Bun.sleep((env.windowSeconds + 8) * 1000)
check(
  (await post('/calls/claim', { id: silent })).status === 200,
  'a claim after the window is paid for by the backend',
)
await collected()
check((await held(A)) === before + env.stake, 'the person left waiting ends up one stake ahead')
check((await post('/calls/withdraw', { who: A })).status === 400, 'a withdrawal with nothing owed is refused')
// Horizon lags the RPC by a ledger or two, and a stale read here would pass.
await Bun.sleep(8000)
const won = env.tokenId === Asset.native().contractId(Networks.TESTNET) ? env.stake : 0n
check((await xlm(A)) === lumens + won, 'and no call cost the person a fee')
const [nowA, nowB] = [await marks(A), await marks(B)]
check(
  nowA.chats === wasA.chats + 2 && nowA.keptGoing === wasA.keptGoing + 1 && nowA.vanished === wasA.vanished,
  'the record of the one left waiting counts both chats and no vanish',
)
check(
  nowB.chats === wasB.chats + 2 && nowB.keptGoing === wasB.keptGoing + 1 && nowB.vanished === wasB.vanished + 1,
  'the record of the silent one counts both chats and one vanish',
)
