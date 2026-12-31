<p align="center">
  <img src="landing/src/app/icon.svg" width="84" alt="The Kite logo: a red kite with a smiling face" />
</p>

<h1 align="center">Kite</h1>

<p align="center"><b>Someone is always on the other end.</b></p>

<p align="center">
  A dating app on Stellar where going silent costs you $2 and replying costs nothing.<br />
  Built for Stellar Hacks: Full Orbit. The contract is live on Stellar mainnet, with real USDC.
</p>

<p align="center">
  <a href="https://usekite.love">Website</a> &nbsp;·&nbsp;
  <a href="https://github.com/dbuwono/kite/releases/latest/download/kite-demo.mp4">Demo video</a> &nbsp;·&nbsp;
  <a href="https://github.com/dbuwono/kite/releases/latest/download/kite.apk">Android app</a> &nbsp;·&nbsp;
  <a href="https://testflight.apple.com/join/hNST5Tmf">iPhone app (TestFlight)</a>
</p>

<p align="center">
  <img src=".github/readme/banner.jpg" width="820" alt="The Kite landing page: Someone is always on the other end" />
</p>

## The problem

You match, you say hi, and nobody answers. Ghosting costs the person who does it nothing, so it is the normal way a chat ends.

## The rule

Kite is swipe and match as you know it, with one rule changed. With the numbers of the mainnet deploy:

1. At a match, each person puts in **$2** (2 USDC). A contract on Stellar holds both.
2. You take turns, and the person who joined second writes first. Each reply gives the other person a fresh **48 hours**.
3. Not feeling it? Say a kind goodbye and the chat ends.
4. Go silent past your 48 hours and your $2 goes to the person you left waiting.

| How the chat ends                     | You get | They get | Kite keeps |
| ------------------------------------- | ------- | -------- | ---------- |
| You both keep going (10 replies each) | $2      | $2       | $0         |
| One of you says goodbye               | $2      | $2       | $0         |
| They go silent for 48 hours           | $4      | $0       | $0         |

Kite never takes a cut. Be decent and the rule costs you nothing. The stake, the window and the number of replies are set when the contract is deployed.

<p align="center">
  <img src=".github/readme/matched.jpg" width="250" alt="The match screen: You each put in $2. Reply within 48 hours, or Lin gets yours." />
  &nbsp;&nbsp;&nbsp;
  <img src=".github/readme/goodbye.jpg" width="250" alt="The goodbye sheet: Let go kindly. You both get $2 back." />
  &nbsp;&nbsp;&nbsp;
  <img src=".github/readme/you.jpg" width="250" alt="The You page: chats kept going, goodbyes, the balance in USDC on Stellar, and the activity list with a link to the explorer" />
</p>

## How a match moves

```mermaid
stateDiagram-v2
    [*] --> Waiting: open, the first $2 goes in
    Waiting --> Open: join, the second $2 goes in
    Waiting --> Expired: claim, nobody joined in time, the $2 returns
    Open --> Open: reply, the clock moves to the other side
    Open --> Returned: 10 replies each, both get $2
    Open --> Ended: goodbye, both get $2
    Open --> Forfeited: claim after the window, the one left waiting gets $4
```

Anyone may send a `claim` once a clock has run out; the app and the backend do it for you. The chat itself is not on the chain. Only the fact that a reply happened is.

## Why Stellar

- **Nobody needs XLM**, the coin Stellar charges fees in. The backend is the source of every transaction and pays the fee. To join, reply or say goodbye, the person signs one approval for that one call, and the backend checks that it covers exactly that call before handing it out. The app does not decode the approval itself yet.
- **No wallet app and no seed phrase.** Sign in with email, Google, or Apple on iPhone. A new person gets a Stellar account and a USDC trustline (what an account needs before it can hold USDC) in one transaction, with the backend lending the XLM both must hold in reserve.
- **The stake is in dollars.** USDC is an asset on Stellar itself, so $2 means $2.
- **Every turn can afford to be a transaction.** An ordinary reply cost the fee payer about 0.0009 XLM when measured on mainnet.
- **The record lives on the chain.** For each person the contract counts the chats they kept going, the goodbyes they said, the times they vanished, and every chat of theirs that closed. Only the contract writes it, so the reply rate on your card is one the app cannot dress up.

## How a call reaches the chain

```mermaid
sequenceDiagram
    actor P as Person, in the app
    participant W as Privy wallet
    participant B as Backend, the fee payer
    participant K as Kite contract
    participant T as USDC
    P->>B: ask to join match 12
    B->>K: simulate the call
    B-->>P: the one approval to sign
    P->>W: sign it
    W-->>P: signature
    P->>B: submit
    B->>K: send the transaction and pay the fee
    K->>T: move $2 from the person into the contract
```

## What is real, and what is a stand-in

| Part             | State                                                                                                                                                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contracts/kite` | The rule as a Soroban contract (Soroban is Stellar's smart contract platform), with tests. Deployed on Stellar mainnet and testnet. The stake, the window and the goal are set when it is deployed.                                                                       |
| `packages/sdk`   | The same rule in TypeScript for the app, and the shared types for the backend, with tests.                                                                                                                                                                                |
| `backend`        | Bun and Hono. Builds each contract call, hands the person the one approval to sign, and sends the transaction as the source account. Postgres remembers what must outlive a restart; the money and the matches stay in the contract. Off until `FEE_PAYER_SECRET` is set. |
| `app`            | An Expo app: sign in with email, Google, or Apple on iPhone (Privy gives each person a Stellar wallet), discover, match, chat, goodbye, balance, withdraw. Every match is a real transaction.                                                                             |
| `landing`        | The landing page: Next.js, one static page. Nothing on it calls the backend.                                                                                                                                                                                              |

The contract, all four from the same code:

| Where   | Contract                                                                                                                                                               | Rule                                                                                                                   |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Mainnet | [`CAXL7O4DG3BWW3B3D2TTAUHFMF2LPBTK262FQE2RD7AXLRGFLJTLBQHM`](https://stellar.expert/explorer/public/contract/CAXL7O4DG3BWW3B3D2TTAUHFMF2LPBTK262FQE2RD7AXLRGFLJTLBQHM) | 2 USDC, 48 hours, 10 replies each. The official one.                                                                   |
| Mainnet | [`CDUBMWLPFUZRP5RAGQ3HSB55RB3OA5O5CEV7K2RTQNZARXJGDAAI6KAB`](https://stellar.expert/explorer/public/contract/CDUBMWLPFUZRP5RAGQ3HSB55RB3OA5O5CEV7K2RTQNZARXJGDAAI6KAB) | 2 USDC, **1 minute**, 2 replies each. Only for the demo video, so nobody has to wait 48 hours to see someone go quiet. |
| Testnet | `CBYSGLDYCUVKYI7FKL5QWXMPJY73CL6IGE47MWZQFS2DU7OKBMOFMAXE`                                                                                                             | 2 test USDC, 48 hours, 10 replies each.                                                                                |
| Testnet | `CDKN6MZOJMQ7FBF2CKAWYX7NL44L2276FYVZ5FRNB2HZKHBPTXRWR66X`                                                                                                             | 2 test USDC, 10 minutes, 3 replies each. The demo in the app.                                                          |

The matches in the demo video are real transactions with real USDC on the 1-minute contract. The waits are cut or sped up.

**Real people, or the demo.** After signing in you choose, and you can switch later on the You page.

- **Real people** are others who signed up. You like each other, one of you puts in the first $2 and the other joins. Your card, your chats, blocks and reports are on the backend, and the reply rate on a card is counted by the contract. Your location is rounded to about ten kilometers before it leaves the phone.
- **The demo** runs on testnet with free test money and a 10-minute clock, so one person can see the whole rule alone. A badge says so on the main screens. The next points are about the demo and the landing page.

**Stand-ins in the demo:**

- The people are sample people, and their reply rates are sample numbers.
- One account held by the backend plays all of them: it puts in the first stake, answers on its turn and takes the stakes of a match left silent. Its answers are pre-written lines, and which sample people like you back is fixed. In the demo video, `HOUSE_REPLIES` makes one of them go quiet on purpose.
- Your card and your messages stay on your phone in the demo.
- Deposit hands out test money from that same account. With real people it shows your address, and the money is your own.

## The contract

Closing a match only records what each side is owed. `withdraw` sends it, and the backend calls that for you.

- `open(a, b)`: `a` puts in the first stake. `b` has one window to join, or `a` gets it back.
- `join(id)`: `b` puts in the second stake. The clock starts on `b`.
- `reply(id, who, turn)`: only the side on the clock, only in time, and only for the turn it names, so an old approval cannot be used on a later turn. The clock restarts for the other side. When both sides have replied `goal` times, both stakes return.
- `goodbye(id, who)`: both stakes return. The side on the clock cannot use it after the clock ran out.
- `claim(id)`: after the deadline anyone may call it. In an open match both stakes go to the side that was left waiting. A match nobody joined returns the first stake.
- `withdraw(who)`: pays out what a closed match credited to `who`.
- `record(who)`: the chats `who` kept going, the goodbyes they said, the times they vanished, and every joined match of theirs that closed.

## Repo layout

```
app/            Expo (React Native) app
backend/        Bun + Hono service
landing/        Next.js landing page
packages/sdk/   @kite/sdk: the rule for the app, and types shared with the backend
contracts/      Soroban contracts (Rust)
```

## Run it

Needs Node 22+, npm, Bun, a Rust toolchain, and Android Studio or Xcode for the app.

```bash
npm install                      # once, at the repo root
npm run contracts                # contract tests
(cd contracts && stellar contract build)  # the wasm; needs the Stellar CLI and the wasm32v1-none target
npm run ci --workspace @kite/sdk # SDK checks
```

Then each of these in its own terminal:

```bash
cd backend && cp .env.example .env && bun run dev
cd app && cp .env.example .env && npm run android   # or: npm run ios
cd landing && npm run dev                            # http://localhost:3000
```

- The app has native modules, so it needs its own build (`npm run android` or `npm run ios`) and does not run in Expo Go.
- `EXPO_PUBLIC_API_URL` in `app/.env` must reach the backend from the device: `http://10.0.2.2:8787` on the Android emulator, the computer's network address on a phone.
- The app shows real people when `EXPO_PUBLIC_API_URL` is set and the demo when `EXPO_PUBLIC_DEMO_API_URL` is. The same backend serves the demo under `/demo` once `DEMO_FEE_PAYER_SECRET` and `DEMO_HOUSE_SECRET` are set: on testnet, with accounts of its own, so set the app's address to `<backend>/demo`.
- The routes for real people need a mainnet backend with `PRIVY_APP_ID`, `PRIVY_APP_SECRET` and `DATABASE_URL`.
- The backend's chain routes stay off until `FEE_PAYER_SECRET` is set in `backend/.env`, and the sample people and Deposit until `HOUSE_SECRET` is. Both are accounts you fund yourself, on testnet to try it out, and the house also needs a trustline to the stake token and a balance of it.
- To host the backend, build `backend/Dockerfile` from the root of the repository and pass the names in `backend/.env.example` as environment variables. With `PRIVY_APP_ID` set, every route but `/health` and `/config` asks for a Privy sign-in and limits each person. A mainnet backend refuses to start without it once it listens beyond its own computer. Leave `HOST` out there, since the image sets it. It also needs `DATABASE_URL`, a Postgres database: the backend makes its own tables and keeps the daily limits, the matches to ask the contract about and what was sent, so a restart loses none of it. All transactions share one account, so run one copy and turn zero-downtime deploys off. Give it a minute to stop, so a transaction on its way can finish.
- The TestFlight link takes new testers once Apple has approved the public beta.
- The Android and iPhone apps linked at the top run on mainnet: a match with a real person takes $2 of real USDC from you, by the official 48-hour contract.
- To host the landing page, build `landing/Dockerfile` from the root of the repository. It serves plain files on port 8080 and needs no settings.
- To try the app without a sign-in, `backend/.env.example` and `app/.env.example` describe a stand-in account for development builds.

`npm run check` at the root runs every check.

## Play the rule on testnet

`backend/scripts/e2e.ts` plays a full match through the backend routes against a live network: open, join, replies to the goal, then a second match that ends in a claim. It needs a deployed contract with a short window, a funded fee payer, and two funded test accounts:

```bash
cd backend
FEE_PAYER_SECRET=... E2E_A_SECRET=... E2E_B_SECRET=... \
KITE_CONTRACT_ID=... WINDOW_SECONDS=40 GOAL=2 bun run e2e
```

With `HOUSE_SECRET` set (a third funded account) it also plays a sample person: test money, a match the sample person opens, and an answer that arrives without being asked.

With `USDC_ISSUER` and `USDC_CONTRACT_ID` set it first gives a brand-new key an account and a USDC trustline, with the fee payer lending the reserves (1.5 XLM a person, which stays locked). The two test accounts and the house then need a trustline to that token and a balance of it: one stake each for the test accounts, six for the house.

`WINDOW_SECONDS`, `GOAL` and `STAKE` must match what that contract was deployed with. It is not part of CI, because it needs secrets and a network.

## License

Apache 2.0. See `LICENSE`.
