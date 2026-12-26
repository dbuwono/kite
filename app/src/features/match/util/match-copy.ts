import { payout, type Match, type Rule } from '@kite/sdk'

import { hoursLeft, repliesToGo, usdc } from './match-book.ts'

const windowHours = (rule: Rule) => Math.round(rule.window / 3600)

/** Written from the rule so the copy cannot drift from the amounts. */
export const matchTerms = (rule: Rule, name: string) =>
  `You both put in $${usdc(rule.stake)}. Reply within\n${windowHours(rule)} hours or ${name} gets yours.`

export const bothBack = (rule: Rule) => `You both get $${usdc(rule.stake)} back.`

export const repliesLine = (match: Match, rule: Rule) => {
  const left = repliesToGo(match, rule)
  return `${left} more ${left === 1 ? 'reply' : 'replies'} and you both get $${usdc(rule.stake)} back`
}

export const timeLeft = (match: Match, now: number) => {
  const hours = hoursLeft(match, now)
  return hours === 1 ? '1 hour left' : `${hours} hours left`
}

/** What happened to your stake when the match closed. */
export const closedLine = (match: Match, rule: Rule, name: string) =>
  match.state === 'forfeited' && match.turn === 'b'
    ? `Your $${usdc(rule.stake)} went to ${name}`
    : `$${usdc(payout(match, rule).b)} came back to you`
