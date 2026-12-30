import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Match } from '@kite/sdk'

import { RULE, type Chat } from './match-book.ts'
import { reminders } from './reminders.ts'

const HOUR = 3600
const chat = (match: Partial<Match>): Chat => ({
  id: 7,
  personId: 'lin',
  messages: [],
  match: { state: 'open', turn: 'b', deadline: 48 * HOUR, repliesA: 0, repliesB: 0, ...match },
})
const plan = (chats: Chat[], now = 0, rule = RULE) => reminders(chats, rule, now, () => 'Lin')

test('your turn gets one reminder a day before the end and one two hours before', () => {
  assert.deepEqual(
    plan([chat({})]).map(({ at }) => at / HOUR),
    [24, 46],
  )
  assert.equal(plan([chat({})])[1]?.body, 'Reply within 2 hours, or Lin gets your $2.')
})

test('their turn is watched too, without saying it is yours', () => {
  const [first] = plan([chat({ turn: 'a' })])
  assert.equal(first?.at, 24 * HOUR)
  assert.match(first?.body ?? '', /may be your turn/)
})

test('nothing for a moment that has passed, a closed match or a window too short for it', () => {
  assert.equal(plan([chat({})], 30 * HOUR).length, 1)
  assert.equal(plan([chat({})], 47 * HOUR).length, 0)
  assert.equal(plan([chat({ state: 'returned' })]).length, 0)
  assert.equal(plan([chat({ deadline: 60 })], 0, { ...RULE, window: 60 }).length, 0)
})

test('a new turn gets new names, so an old reminder cannot stand in for it', () => {
  const ids = [...plan([chat({})]), ...plan([chat({ deadline: 50 * HOUR })])].map(({ id }) => id)
  assert.equal(new Set(ids).size, 4)
})

test('whoever put in the first stake is warned too, since the other may join and write with the app closed', () => {
  const plans = plan([chat({ state: 'waiting' })])
  assert.deepEqual(
    plans.map(({ at }) => at / HOUR),
    [24, 46],
  )
  assert.match(plans[0]?.body ?? '', /may have joined/)
})
