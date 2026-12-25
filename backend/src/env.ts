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
  /** Plays the sample people and hands out test money. Without it those routes are off. */
  houseSecret: string | null
  /** A stand-in for a person's wallet, so the app can be driven by a script. Testnet only. */
  testAccountSecret: string | null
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
    stake: BigInt(positive('STAKE', source.STAKE, 20_000_000)),
    windowSeconds: positive('WINDOW_SECONDS', source.WINDOW_SECONDS, 48 * 3600),
    goal: positive('GOAL', source.GOAL, 10),
  }
}
