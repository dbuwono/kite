import { payout, type Match, type Rule } from '@kite/sdk'

import { repliesToGo, usdc, type Book } from './match-book.ts'

// Under an hour it counts minutes, so a short window never reads as zero hours.
const parts = (seconds: number, whole = Math.ceil): [number, string] => {
  const minutes = Math.max(0, Math.ceil(seconds / 60))
  return minutes < 60 ? [minutes, 'minute'] : [whole(seconds / 3600), 'hour']
}

const span = (seconds: number, whole?: (n: number) => number) => {
  const [count, unit] = parts(seconds, whole)
  return `${count} ${unit}${count === 1 ? '' : 's'}`
}

/** Written from the rule so the copy cannot drift from the amounts. */
export const matchTerms = (rule: Rule, name: string) =>
  `You both put in $${usdc(rule.stake)}. Reply within\n${span(rule.window, Math.round)} or ${name} gets yours.`

export const bothBack = (rule: Rule) => `You both get $${usdc(rule.stake)} back.`
export const bothGotBack = (rule: Rule) => `You both got your $${usdc(rule.stake)} back.`

export const repliesLine = (match: Match, rule: Rule) => {
  const left = repliesToGo(match, rule)
  return `${left} more ${left === 1 ? 'reply' : 'replies'} and you both get $${usdc(rule.stake)} back`
}

export const timeLeft = (match: Match, now: number) => `${span(match.deadline - now)} left`

export const timeLeftShort = (match: Match, now: number) => {
  const [count, unit] = parts(match.deadline - now)
  return `${count}${unit[0]}`
}

/** What happened to your stake when the match closed. */
export const closedLine = (match: Match, rule: Rule, name: string) =>
  match.state === 'forfeited' && match.turn === 'b'
    ? `Your $${usdc(rule.stake)} went to ${name}`
    : `$${usdc(payout(match, rule).b)} came back to you`

/** What a card says about its owner, from the contract's record: the share of their closed chats they did not vanish from. */
export const cardLine = ({ chats, vanished }: Book['record']) =>
  // Rounded down, so only someone who never vanished reads 100%.
  chats ? `Replies to ${Math.floor((100 * (chats - vanished)) / chats)}%` : 'New here'
