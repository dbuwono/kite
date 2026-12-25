import type { Match, Rule } from '@kite/sdk'

import { hoursLeft, repliesToGo, usdc } from './match-book.ts'

const windowHours = (rule: Rule) => Math.round(rule.window / 3600)

/** Written from the rule so the copy cannot drift from the amounts. */
export const matchTerms = (rule: Rule, name: string) =>
  `You each put in ${usdc(rule.stake)} USDC to talk.\nGo silent for ${windowHours(rule)} hours\nand ${name} gets yours.`

export const bothBack = (rule: Rule) => `You both get ${usdc(rule.stake)} USDC back.`

export const repliesLine = (match: Match, rule: Rule) => {
  const left = repliesToGo(match, rule)
  return `${left} more ${left === 1 ? 'reply' : 'replies'} and you both get ${usdc(rule.stake)} USDC back`
}

export const timeLeft = (match: Match, now: number) => {
  const hours = hoursLeft(match, now)
  return hours === 1 ? '1 hour left' : `${hours} hours left`
}
