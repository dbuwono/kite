export type Env = {
  port: number
  network: 'testnet' | 'mainnet'
  rpcUrl: string
  contractId: string | null
  tokenId: string | null
  /** Pays the network fee for every call. Without it the chain routes are off. */
  feePayerSecret: string | null
  stake: bigint
  windowSeconds: number
  goal: number
}

const positive = (name: string, raw: string | undefined, fallback: number) => {
  const value = raw === undefined || raw === '' ? fallback : Number(raw)
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${name} must be a positive whole number`)
  return value
}

export const loadEnv = (source: Record<string, string | undefined> = process.env): Env => {
  const network = source.STELLAR_NETWORK || 'testnet'
  if (network !== 'testnet' && network !== 'mainnet') throw new Error('STELLAR_NETWORK must be testnet or mainnet')
  return {
    port: positive('PORT', source.PORT, 8787),
    network,
    rpcUrl: source.STELLAR_RPC_URL || 'https://soroban-testnet.stellar.org',
    contractId: source.KITE_CONTRACT_ID || null,
    tokenId: source.USDC_CONTRACT_ID || null,
    feePayerSecret: source.FEE_PAYER_SECRET || null,
    stake: BigInt(positive('STAKE', source.STAKE, 20_000_000)),
    windowSeconds: positive('WINDOW_SECONDS', source.WINDOW_SECONDS, 48 * 3600),
    goal: positive('GOAL', source.GOAL, 10),
  }
}
