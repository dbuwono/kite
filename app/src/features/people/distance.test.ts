import assert from 'node:assert/strict'
import { test } from 'node:test'

import { kmBetween, whereLine } from './distance.ts'

const jakarta = { latitude: -6.21, longitude: 106.85 }
const home = { city: 'Bandung', at: { latitude: -6.91, longitude: 107.61 } }
const london = { city: 'London', at: { latitude: 51.51, longitude: -0.13 } }

test('distance follows the globe, also across the date line', () => {
  assert.ok(Math.abs(kmBetween(jakarta, london.at) - 11_720) < 60)
  assert.ok(kmBetween({ latitude: 0, longitude: 179.5 }, { latitude: 0, longitude: -179.5 }) < 112)
  assert.equal(kmBetween(jakarta, jakarta), 0)
})

test('the card says no more than we know', () => {
  assert.equal(whereLine(home, null), 'Bandung')
  assert.equal(whereLine(home, home.at), 'Bandung, near you')
  assert.equal(whereLine(home, jakarta), 'Bandung, 110 km away')
  assert.equal(whereLine(london, jakarta), 'London, 11,700 km away')
})
