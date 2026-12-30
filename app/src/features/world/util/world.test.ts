import assert from 'node:assert/strict'
import test from 'node:test'

import { NOBODY, startIn } from './world.ts'

test('the choice is kept, and asked for when there is none', () => {
  assert.equal(startIn(true, 'demo', []), 'demo')
  assert.equal(startIn(true, 'real', ['matches-demo-GA.json']), 'real')
  assert.equal(startIn(true, null, ['profile.json', 'matches-demo-GA.json']), null)
  assert.equal(startIn(false, 'demo', []), 'real')
})

test('chats from before the demo keep their owner in the real world, but not the next person', () => {
  assert.equal(startIn(true, null, ['matches-GA.json']), 'real')
  assert.equal(startIn(true, NOBODY, ['matches-GA.json']), null)
})
