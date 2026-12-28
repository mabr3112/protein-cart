import assert from 'node:assert/strict'
import { customSlot } from '../public/circuits.js'
import { setKeys } from '../public/race.js'
import { Track } from '../public/track.js'

export function straightTrack(length, options = {}) {
  const ca = Array.from({ length }, (_, i) => [0, 0, -i * 3.8])
  return new Track(customSlot, { name: 'Straight', pdb: 'Test', ca, helices: [], sheets: [], ...options })
}

export function tick(race, count = 1) {
  for (let i = 0; i < count; i++) race.step()
}

export function tap(driver, key, held = 0) {
  setKeys(driver, held | key)
  setKeys(driver, held)
}

export function assertClose(actual, expected, tolerance = 1e-8) {
  if (Math.abs(actual - expected) < tolerance) return
  assert.fail(`Expected ${actual} to be within ${tolerance} of ${expected}`)
}
