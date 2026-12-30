import { payout, type Match, type Rule } from '@kite/sdk'

import { repliesToGo, usdc, type Book } from './match-book.ts'

export const LAST_SECONDS = 90

// Our clock is a little behind the chain's, so a fresh ten minutes must not read as eleven.
const SLACK = 20

// Under an hour it counts minutes, so a short window never reads as zero hours.
// Hours round down, since a deadline must never read later than it is. The slack keeps a fresh 48 from reading as 47.
const parts = (seconds: number): [number, string] => {
  const minutes = Math.max(0, Math.ceil((seconds - SLACK) / 60))
  return minutes < 60 ? [minutes, 'minute'] : [Math.max(1, Math.floor((seconds + 120) / 3600)), 'hour']
}

const span = (seconds: number) => {
  const [count, unit] = parts(seconds)
  return `${count} ${unit}${count === 1 ? '' : 's'}`
}

/** Written from the rule so the copy cannot drift from the amounts. */
export const matchTerms = (rule: Rule, name: string) =>
  `You each put in $${usdc(rule.stake)}. Reply within ${span(rule.window)}, or ${name} gets yours.`

/** While you wait: what happens if they do not come, and that your own clock can start while you are away. */
export const waitTerms = (rule: Rule, name: string) =>
  `Your $${usdc(rule.stake)} is in. If ${name} does not join, it comes back to you. Once ${name} joins and writes, you have ${span(rule.window)} to reply.`

export const bothBack = (rule: Rule) => `You both get $${usdc(rule.stake)} back.`
export const onItsWayBack = (rule: Rule) => `Your $${usdc(rule.stake)} is on its way back.`

export const repliesLeft = (match: Match, rule: Rule) => {
  const left = repliesToGo(match, rule)
  return `${left} more ${left === 1 ? 'reply' : 'replies'}`
}

export const thenBothBack = (rule: Rule) => `Then you both get $${usdc(rule.stake)} back`

// Minutes round up, which is too kind when only one is left.
const lastSeconds = (match: Pick<Match, 'deadline'>, now: number) =>
  match.deadline - now < LAST_SECONDS ? Math.max(0, match.deadline - now) : null

export const timeLeft = (match: Pick<Match, 'deadline'>, now: number) => {
  const left = lastSeconds(match, now)
  return left === null ? `${span(match.deadline - now)} left` : `${left} second${left === 1 ? '' : 's'} left`
}

export const timeLeftShort = (match: Pick<Match, 'deadline'>, now: number) => {
  const left = lastSeconds(match, now)
  if (left !== null) return `${left}s`
  const [count, unit] = parts(match.deadline - now)
  return `${count}${unit[0]}`
}

/** What happened to your stake when the match closed. */
export const closedLine = (match: Match, rule: Rule, name: string) =>
  match.state === 'forfeited' && match.turn === 'b'
    ? `Your $${usdc(rule.stake)} went to ${name}`
    : `$${usdc(payout(match, rule).b)} came back to you`

/** What a card says about its owner: the share of their closed chats they did not vanish from. */
export const cardLine = ({ chats, vanished }: Book['record']) =>
  // Rounded down, so only someone who never vanished reads 100%.
  chats ? `Replies ${Math.floor((100 * (chats - vanished)) / chats)}% of the time` : 'New here'
