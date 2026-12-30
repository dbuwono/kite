import assert from 'node:assert/strict'
import { test } from 'node:test'

import { missing, parseProfile, tooYoung, unfinished, wants, type Draft } from './profile.ts'

const whole: Draft = { name: 'Alex', age: '27', bio: 'Swims before work.', photo: 'photo.jpg', show: 'women' }

test('the card asks for the first part that is missing, from the top down', () => {
  assert.equal(missing(whole), null)
  assert.equal(missing({ name: '', age: '', bio: '', photo: null, show: 'everyone' }), 'photo')
  assert.equal(missing({ ...whole, name: '  ', bio: '' }), 'name')
  assert.equal(missing({ ...whole, bio: ' ' }), 'bio')
})

test('parts can be filled in any order', () => {
  assert.deepEqual(unfinished({ name: '', age: '', bio: '', photo: null, show: 'everyone' }), [
    'photo',
    'name',
    'age',
    'bio',
  ])
  assert.deepEqual(unfinished({ ...whole, age: '17', photo: null }), ['photo', 'age'])
  assert.deepEqual(unfinished(whole), [])
})

test('only adults can finish the card', () => {
  assert.equal(missing({ ...whole, age: '17' }), 'age')
  assert.equal(missing({ ...whole, age: '18' }), null)
  assert.equal(missing({ ...whole, age: '2x' }), 'age')
  assert.equal(missing({ ...whole, age: '999' }), 'age')
  assert.equal(tooYoung('1'), false)
  assert.equal(tooYoung('17'), true)
  assert.equal(tooYoung('18'), false)
})

test('a saved profile that is broken or not whole counts as none', () => {
  const saved = { ...whole, age: 27 }
  assert.deepEqual(parseProfile(JSON.stringify(saved)), saved)
  assert.equal(parseProfile('{"name":"Al'), null)
  assert.equal(parseProfile('null'), null)
  assert.equal(parseProfile(JSON.stringify({ ...saved, photo: undefined })), null)
  assert.equal(parseProfile(JSON.stringify({ ...saved, age: 12 })), null)
})

test('a card from before the choice, or with one we do not know, shows everyone', () => {
  const { show, ...older } = { ...whole, age: 27 }
  assert.equal(parseProfile(JSON.stringify(older))?.show, 'everyone')
  assert.equal(parseProfile(JSON.stringify({ ...older, show: 'robots' }))?.show, 'everyone')
  assert.equal(parseProfile(JSON.stringify({ ...older, show }))?.show, 'women')
})

test('Discover holds only the people you asked to see', () => {
  assert.deepEqual([wants('women', 'women'), wants('women', 'men')], [true, false])
  assert.deepEqual([wants('men', 'women'), wants('men', 'men')], [false, true])
  assert.deepEqual([wants('everyone', 'women'), wants('everyone', 'men')], [true, true])
})
