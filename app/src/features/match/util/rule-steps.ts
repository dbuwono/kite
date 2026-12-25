import { formatUsdc, type Rule } from '@kite/sdk'

export type RuleStep = { title: string; detail: string }

/** The three lines of the match screen, written from the rule so the copy cannot drift from the amounts. */
export const ruleSteps = (rule: Rule): RuleStep[] => {
  const stake = `${formatUsdc(rule.stake).replace(/\.00$/, '')} USDC`
  const hours = Math.round(rule.window / 3600)
  return [
    { title: `You each put in ${stake}`, detail: 'Held while you talk. It is not a fee.' },
    { title: 'Reply, or say goodbye', detail: 'Either way, you both get it back.' },
    { title: `Vanish for ${hours} hours`, detail: `Your ${stake} goes to the person left waiting.` },
  ]
}
