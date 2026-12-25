import assert from 'node:assert/strict'
import { test } from 'node:test'

import { ruleSteps } from './rule-steps.ts'

test('the match screen names the stake and the window of the rule it is given', () => {
  const steps = ruleSteps({ stake: 20_000_000n, window: 48 * 3600, goal: 10 })
  assert.equal(steps[0].title, 'You each put in 2 USDC')
  assert.equal(steps[2].title, 'Vanish for 48 hours')
  assert.equal(steps[2].detail, 'Your 2 USDC goes to the person left waiting.')
})
