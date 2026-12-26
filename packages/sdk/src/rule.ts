/**
 * The stake rule, mirrored from the Soroban contract so the app and the backend can show what the
 * contract will do before asking it. The contract is the authority: when the two disagree, this file is wrong.
 */

export type Side = 'a' | 'b'

export type MatchState = 'waiting' | 'open' | 'returned' | 'ended' | 'forfeited' | 'expired'

export type Match = {
  state: MatchState
  /** Whose reply the clock is waiting for. */
  turn: Side
  /** Unix seconds. Past this, `claim` pays out. */
  deadline: number
  repliesA: number
  repliesB: number
}

export type Rule = {
  /** In the token's smallest unit: USDC on Stellar has 7 decimals. */
  stake: bigint
  /** Seconds a person has to reply. */
  window: number
  /** Replies each side needs before both stakes return on their own. */
  goal: number
}

export const USDC_DECIMALS = 7

export const other = (side: Side): Side => (side === 'a' ? 'b' : 'a')

export const secondsLeft = (match: Match, now: number) => Math.max(0, match.deadline - now)

/** A reply counts only from the side whose turn it is, and only before the deadline. */
export const canReply = (match: Match, side: Side, now: number) =>
  match.state === 'open' && match.turn === side && now <= match.deadline

/** The side that is waiting may end it at any time; the side on the clock only while it still runs. */
export const canSayGoodbye = (match: Match, side: Side, now: number) =>
  match.state === 'open' && (match.turn !== side || now <= match.deadline)

export const canClaim = (match: Match, now: number) =>
  (match.state === 'open' || match.state === 'waiting') && now > match.deadline

export const reply = (match: Match, side: Side, now: number, rule: Rule): Match => {
  if (!canReply(match, side, now)) throw new Error('not your turn, or too late')
  const repliesA = match.repliesA + (side === 'a' ? 1 : 0)
  const repliesB = match.repliesB + (side === 'b' ? 1 : 0)
  const done = repliesA >= rule.goal && repliesB >= rule.goal
  return { state: done ? 'returned' : 'open', turn: other(side), deadline: now + rule.window, repliesA, repliesB }
}

/** What each side holds once the match is closed, in the token's smallest unit. */
export const payout = (match: Match, rule: Rule): Record<Side, bigint> => {
  if (match.state === 'forfeited') {
    const winner = other(match.turn)
    return { a: winner === 'a' ? rule.stake * 2n : 0n, b: winner === 'b' ? rule.stake * 2n : 0n }
  }
  if (match.state === 'expired') return { a: rule.stake, b: 0n }
  if (match.state === 'returned' || match.state === 'ended') return { a: rule.stake, b: rule.stake }
  return { a: 0n, b: 0n }
}

export const formatUsdc = (amount: bigint) => {
  const unit = 10n ** BigInt(USDC_DECIMALS)
  const cents = ((amount % unit) * 100n) / unit
  return `${amount / unit}.${cents.toString().padStart(2, '0')}`
}

/** Reads an amount as a person types it, such as `2` or `2.50`. Null when it is not one. */
export const parseUsdc = (text: string) => {
  const found = /^(\d{1,12})(?:\.(\d{1,7}))?$/.exec(text.trim())
  if (!found) return null
  return BigInt(found[1]!) * 10n ** BigInt(USDC_DECIMALS) + BigInt((found[2] ?? '').padEnd(USDC_DECIMALS, '0'))
}

/** The whole amount as a person would type it, so nothing is left behind: at least two decimals, at most seven. */
export const typedUsdc = (amount: bigint) => {
  const unit = 10n ** BigInt(USDC_DECIMALS)
  const rest = (amount % unit)
    .toString()
    .padStart(USDC_DECIMALS, '0')
    .replace(/0{0,5}$/, '')
  return `${amount / unit}.${rest}`
}
