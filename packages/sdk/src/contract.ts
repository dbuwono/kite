/** The API contract between the app and the backend. Change it in one pull request for both sides. */

export type ConfigResponse = {
  network: 'testnet' | 'mainnet'
  /** The Kite contract, or null while none is deployed. */
  contractId: string | null
  /** The USDC asset contract. */
  tokenId: string | null
  stake: string
  windowSeconds: number
  goal: number
}
