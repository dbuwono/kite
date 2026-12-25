# Kite

**Someone is always on the other end.**

Kite is a swipe-and-match dating app with one rule changed. At a match, each person puts in 2 USDC. Reply, or end it
with a kind goodbye, and both get it back. Go silent for 48 hours and your 2 USDC goes to the person you left waiting.
Kite keeps none of it.

Built on Stellar for Stellar Hacks: Full Orbit.

## Status

This is a scaffold. What exists and what does not:

| Part             | State                                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `contracts/kite` | The stake rule as a Soroban contract, with tests. Deployed on testnet as `CAP55NWJ3QDHNNHYLP557L2CWL2Q5VKY3SUL572TG6V6UV5X3P2ZJWNP`. No match has been played on it yet. |
| `packages/sdk`   | The same rule in TypeScript for the app and the backend, with tests.                                                                                                     |
| `backend`        | A Bun + Hono service with `/health` and `/config`. It does not talk to the chain yet.                                                                                    |
| `app`            | An Expo app with the whole flow on sample people and sample money: discover, match, chat, goodbye, balance. No sign-in, no wallet, no payments.                          |

## Layout

```
app/            Expo (React Native) app
backend/        Bun + Hono service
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
```

`npm run check` at the root runs every check.

## License

Apache 2.0. See `LICENSE`.
