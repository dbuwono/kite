import { payout, type Match, type Rule } from '@kite/sdk'

import { repliesToGo, usdc } from './match-book.ts'

// Under an hour it counts minutes, so a short window never reads as zero hours.
const parts = (seconds: number): [number, string] =>
  seconds >= 3600 ? [Math.ceil(seconds / 3600), 'hour'] : [Math.max(0, Math.ceil(seconds / 60)), 'minute']

const span = (seconds: number) => {
  const [count, unit] = parts(seconds)
  return `${count} ${unit}${count === 1 ? '' : 's'}`
}

/** Written from the rule so the copy cannot drift from the amounts. */
export const matchTerms = (rule: Rule, name: string) =>
  `You both put in $${usdc(rule.stake)}. Reply within\n${span(rule.window)} or ${name} gets yours.`

export const bothBack = (rule: Rule) => `You both get $${usdc(rule.stake)} back.`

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
