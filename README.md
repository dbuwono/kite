# Kite

**Someone is always on the other end.**

Kite is a swipe-and-match dating app with one rule changed. At a match, each person puts in 2 USDC. Reply, or end it
with a kind goodbye, and both get it back. Go silent for 48 hours and your 2 USDC goes to the person you left waiting.
Kite keeps none of it.

Built on Stellar for Stellar Hacks: Full Orbit.

## Status

What exists, and what is a stand-in:

| Part             | State                                                                                                                                                                                                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contracts/kite` | The stake rule as a Soroban contract, with tests. Deployed on Stellar testnet. The stake, the window and the goal are set when it is deployed.                                                                                                                                      |
| `packages/sdk`   | The same rule in TypeScript for the app and the backend, with tests.                                                                                                                                                                                                                |
| `backend`        | Bun and Hono. Builds each contract call, hands the person the one approval to sign, and sends the transaction as the source account, so the backend pays the network fee and the person pays only the stake. Off until `FEE_PAYER_SECRET` is set. No sign-in and no rate limit yet. |
| `app`            | An Expo app: sign in with email or Google (Privy gives each person a Stellar wallet), discover, match, chat, goodbye, balance, withdraw. Every match is a real transaction on testnet.                                                                                              |
| `landing`        | The landing page: Next.js, one static page. The people on it are made up and nothing on it calls the backend.                                                                                                                                                                       |

The contract on Stellar testnet: `CAQT3H5OYLLAFR76RERSFT45NT7XCQGQVKPZWMBK3IXCKS3JZNREYI4A`.

**Stand-ins, so the app can be tried alone:** the people in Discover are sample people. One account held by the backend plays all of them: it puts in the first stake, answers on its turn and takes the stakes of a match left silent. Deposit hands out test money from that same account. Chat messages stay on the phone; only the turns are on the chain.

## Layout

```
app/            Expo (React Native) app
backend/        Bun + Hono service
landing/        Next.js landing page
packages/sdk/   @kite/sdk: types and the rule, shared by app and backend
contracts/      Soroban contracts (Rust)
```

## The rule, as the contract enforces it

- `open(a, b)`: `a` puts in the first stake. `b` has one window to join, or `a` gets it back.
- `join(id)`: `b` puts in the second stake. The clock starts on `b`.
- `reply(id, who)`: only the side on the clock, only in time. The clock restarts for the other side. When both
  sides have replied `goal` times, both stakes return.
- `goodbye(id, who)`: both stakes return. The side on the clock cannot use it after the clock ran out.
- `claim(id)`: after the deadline anyone may call it. Both stakes go to the side that was left waiting.
- `record(who)`: kept going, goodbyes, vanished. Only the contract writes it.

The chat itself is not on the chain. Only the fact that a reply happened is.

## Run it

Needs Node 22+, npm, Bun and a Rust toolchain.

```bash
npm install                      # once, at the repo root
npm run contracts                # contract tests
(cd contracts && stellar contract build)  # the wasm; needs the Stellar CLI and the wasm32v1-none target
npm run ci --workspace @kite/sdk # SDK checks
cd backend && cp .env.example .env && bun run dev
cd app && npm run dev
cd landing && npm run dev       # http://localhost:3000
```

`npm run check` at the root runs every check.

## License

Apache 2.0. See `LICENSE`.

## Playing the rule on testnet

`backend/scripts/e2e.ts` plays a full match through the backend routes against a live network: open, join, replies to the goal, then a second match that ends in a claim. It needs a deployed contract with a short window, a funded fee payer, and two funded test accounts:

```bash
cd backend
FEE_PAYER_SECRET=... E2E_A_SECRET=... E2E_B_SECRET=... \
KITE_CONTRACT_ID=... WINDOW_SECONDS=40 GOAL=2 bun run e2e
```

With `HOUSE_SECRET` set (a third funded account) it also plays a sample person: test money, a match the sample person opens, and an answer that arrives without being asked.

With `USDC_ISSUER` and `USDC_CONTRACT_ID` set it first gives a brand-new key an account and a USDC trustline, with the fee payer lending the reserves (1.5 XLM a person, which stays locked). The two test accounts and the house then need a trustline to that token and a balance of it: one stake each for the test accounts, six for the house.

`WINDOW_SECONDS`, `GOAL` and `STAKE` must match what that contract was deployed with. It is not part of CI, because it needs secrets and a network.
