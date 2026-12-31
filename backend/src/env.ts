import { Keypair } from '@stellar/stellar-sdk'

export type Env = {
  port: number
  network: 'testnet' | 'mainnet'
  rpcUrl: string
  contractId: string | null
  tokenId: string | null
  /** The classic account behind the USDC asset. Without it account setup is off. */
  usdcIssuer: string | null
  /** Pays the network fee for every call. Without it the chain routes are off. */
  feePayerSecret: string | null
  /** Plays the sample people and, on testnet, hands out test money. Without it those routes are off. */
  houseSecret: string | null
  /** A stand-in for a person's wallet, so the app can be driven by a script. Testnet only. */
  testAccountSecret: string | null
  /** The Privy app people sign in with. With it, every route that reads or spends asks for a sign-in. */
  privyAppId: string | null
  /** Lets the backend delete a person at Privy. Without it nobody can delete their account. */
  privyAppSecret: string | null
  /** Where to keep what must outlive a restart. Without it that is kept in memory. */
  databaseUrl: string | null
  /** New accounts a day, for everyone together. */
  newPeoplePerDay: number
  /** Below this much spendable XLM no match or account is started, so the open ones can still be finished. */
  minXlm: number
  /** After this many answers in a chat a sample person goes quiet and loses the stake. */
  houseReplies: number
  /** Where to listen. */
  host: string
  stake: bigint
  windowSeconds: number
  goal: number
}

const positive = (name: string, raw: string | undefined, fallback: number) => {
  const value = raw === undefined || raw === '' ? fallback : Number(raw)
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${name} must be a positive whole number`)
  return value
}

const testnetRpc = (network: string) => {
  if (network !== 'testnet') throw new Error('STELLAR_RPC_URL must be set outside testnet')
  return 'https://soroban-testnet.stellar.org'
}

export const loadEnv = (source: Record<string, string | undefined> = process.env): Env => {
  const network = source.STELLAR_NETWORK || 'testnet'
  if (network !== 'testnet' && network !== 'mainnet') throw new Error('STELLAR_NETWORK must be testnet or mainnet')
  const privyAppId = source.PRIVY_APP_ID || null
  const local = '127.0.0.1'
  // Without a sign-in anyone who can reach the routes can spend the money behind them.
  if (network === 'mainnet' && !privyAppId && source.HOST && source.HOST !== local)
    throw new Error('PRIVY_APP_ID must be set before a mainnet backend listens beyond this computer')
  // Without a database every restart hands out the daily limits again and forgets what was in flight.
  if (network === 'mainnet' && !source.DATABASE_URL && source.HOST && source.HOST !== local)
    throw new Error('DATABASE_URL must be set before a mainnet backend listens beyond this computer')
  // A sample person who goes quiet hands real money to whoever matched, so that is only for a recording at home.
  if (network === 'mainnet' && source.HOUSE_REPLIES && source.HOST && source.HOST !== local)
    throw new Error('HOUSE_REPLIES must be empty on a mainnet backend that listens beyond this computer')
  return {
    port: positive('PORT', source.PORT, 8787),
    network,
    rpcUrl: source.STELLAR_RPC_URL || testnetRpc(network),
    contractId: source.KITE_CONTRACT_ID || null,
    tokenId: source.USDC_CONTRACT_ID || null,
    usdcIssuer: source.USDC_ISSUER || null,
    feePayerSecret: source.FEE_PAYER_SECRET || null,
    houseSecret: source.HOUSE_SECRET || null,
    testAccountSecret: source.TEST_ACCOUNT_SECRET || null,
    privyAppId,
    privyAppSecret: source.PRIVY_APP_SECRET || null,
    databaseUrl: source.DATABASE_URL || null,
    newPeoplePerDay: positive('NEW_PEOPLE_PER_DAY', source.NEW_PEOPLE_PER_DAY, 10),
    minXlm: network === 'mainnet' ? positive('MIN_XLM', source.MIN_XLM, 10) : 0,
    houseReplies: source.HOUSE_REPLIES ? positive('HOUSE_REPLIES', source.HOUSE_REPLIES, 1) : Infinity,
    host: source.HOST || (network === 'mainnet' ? local : '0.0.0.0'),
    stake: BigInt(positive('STAKE', source.STAKE, 20_000_000)),
    windowSeconds: positive('WINDOW_SECONDS', source.WINDOW_SECONDS, 48 * 3600),
    goal: positive('GOAL', source.GOAL, 10),
  }
}

/**
 * The demo beside the real thing: sample people and test money, on accounts of its own. Only what is named here is
 * taken over, so no secret or contract of the real one can reach it. Null without its secrets, and it throws on bad ones.
 */
export const demoEnv = (source: Record<string, string | undefined> = process.env): Env | null => {
  const keys = [source.DEMO_FEE_PAYER_SECRET, source.DEMO_HOUSE_SECRET]
  if (!keys.some(Boolean)) return null
  for (const key of keys) {
    if (!key) throw new Error('DEMO_FEE_PAYER_SECRET and DEMO_HOUSE_SECRET must both be set')
    if ([source.FEE_PAYER_SECRET, source.HOUSE_SECRET].includes(key)) throw new Error('the demo needs keys of its own')
    Keypair.fromSecret(key)
  }
  if (keys[0] === keys[1]) throw new Error('DEMO_FEE_PAYER_SECRET and DEMO_HOUSE_SECRET must differ')
  return loadEnv({
    STELLAR_NETWORK: 'testnet',
    STELLAR_RPC_URL: 'https://soroban-testnet.stellar.org',
    KITE_CONTRACT_ID: 'CDKN6MZOJMQ7FBF2CKAWYX7NL44L2276FYVZ5FRNB2HZKHBPTXRWR66X',
    USDC_CONTRACT_ID: 'CB7SADH632VQ4AJ2FYG7BPOMTUS2ZNLLU4Q4Q72JCVX3FNJZDA2USW7I',
    USDC_ISSUER: 'GC2JWFZIJLWWLOY2QPZ3LA2YG4RF43F5URRACD2Q65IWCF6ALMJKC2HV',
    WINDOW_SECONDS: '600',
    GOAL: '3',
    NEW_PEOPLE_PER_DAY: '100',
    PRIVY_APP_ID: source.PRIVY_APP_ID,
    DATABASE_URL: source.DATABASE_URL,
    FEE_PAYER_SECRET: keys[0],
    HOUSE_SECRET: keys[1],
  })
}
