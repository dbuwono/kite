import assert from 'node:assert/strict'
import { test } from 'node:test'

import { invalidSubjects } from './scripts/commit-lint.mjs'

test('conventional subjects pass, with or without a scope or a breaking mark', () => {
  assert.deepEqual(
    invalidSubjects([
      'feat(match): add the stake check',
      'fix: handle a closed room',
      'feat(api)!: rename the match route',
    ]),
    [],
  )
})

test('free-form subjects, unknown types and a missing space fail', () => {
  const subjects = [
    'Make it Kite: package id, unit tests',
    'feature(match): add the stake check',
    'feat(match):add the stake check',
    'feat(Match): add the stake check',
  ]
  assert.deepEqual(invalidSubjects(subjects), subjects)
})
