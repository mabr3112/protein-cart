import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Track } from '../public/track.js'
import { BOOST_UNIT, buffers, defaultTuning, giveItem, jets, KEY, moveKart, newDriver, Race,
  refillSeconds, STEP, topSpeed, unpack } from '../public/race.js'
import { proteinStats } from '../public/protein.js'
import { cars, rivals } from '../public/rivals.js'

const flat = new Track(2, { name: 'Straight', pdb: 'Test', helices: [], sheets: [],
  ca: Array.from({ length: 130 }, (_, i) => [0, 0, -i * 3.8]) })
const fold = new Track(0)
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b)

function convoy(ids = [1, 2], track = flat) {
  const race = new Race(track, ids.map(id => ({ id, car: 0 })))
  race.time = 0
  for (const p of race.racers) Object.assign(p, { x: 0, d: 24 * p.id, v: topSpeed(p), keys: KEY.GAS })
  return race
}

function ticks(race, n) {
  for (let i = 0; i < n; i++) race.step()
}

test('Windschatten begins at three continuous seconds in either grid order and lasts 1.5 s outside', () => {
  for (const ids of [[1, 2], [2, 1]]) {
    const race = convoy(ids)
    const [p, leader] = [...race.racers].sort((a, b) => a.id - b.id)
    const cruise = topSpeed(p)
    ticks(race, 179)
    assert.equal(p.draft, 0)
    close(p.followTime, 179 / 60)
    race.step()
    assert.equal(p.draft, 1.5)
    assert.equal(leader.draft, 0)
    close(topSpeed(p), cruise * 1.1)
    const state = unpack(race.snapshot().racers.find(row => row[0] === p.id))
    assert.equal(state.followTime, 3)
    assert.equal(state.draft, 1.5)
    const copy = { ...p, ...state, v: 20 }
    const control = { ...copy, draft: 0 }
    for (const kart of [copy, control]) moveKart(kart, flat, STEP)
    close(copy.v - 20, 1.3 * (control.v - 20))
    ticks(race, 18)
    close(p.v, cruise * 1.1)
    leader.x = 3.1
    ticks(race, 89)
    close(p.draft, STEP)
    assert.equal(p.followTime, 0)
    race.step()
    assert.equal(p.draft, 0)
    close(topSpeed(p), cruise)
  }
})

test('Changing targets or losing the line resets acquisition. A passing kart cannot steal a lock', () => {
  const race = convoy([1, 2, 3])
  const [p, a, b] = race.racers
  ticks(race, 90)
  b.d = p.d + 12
  race.step()
  assert.equal(p.followId, a.id)
  a.x = 4
  ticks(race, 90)
  assert.equal(p.followId, b.id)
  close(p.followTime, 1.5)
  assert.equal(p.draft, 0)
  b.d = p.d + 36.1
  race.step()
  assert.equal(p.followTime, 0)
  b.d = p.d + 32
  b.x = 3
  race.step()
  close(p.followTime, STEP)
  b.d = p.d - 10
  race.step()
  assert.equal(p.followTime, 0)
})

test('Only moving racers tow. Falling, finishing or tumbling cancels the draft', () => {
  for (const state of [{ v: 0 }, { fall: 1 }, { finish: 0.1 }, { stun: 1 }]) {
    const race = convoy(), [p, q] = race.racers
    Object.assign(q, state)
    race.step()
    assert.equal(p.followTime, 0)
  }
  for (const state of [{ fall: 1 }, { finish: 1 }, { stun: 1 }]) {
    const race = convoy(), [p] = race.racers
    Object.assign(p, { draft: 1, followTime: 3, ...state })
    race.step()
    assert.equal(p.draft, 0)
    assert.equal(p.followTime, 0)
  }
})

test('Both inside and outside helix seams allow slipstreaming', () => {
  for (const helix of fold.helices.slice(0, 2)) {
    const race = convoy([1, 2], fold), [p, q] = race.racers
    p.d = (helix.start + helix.end) / 2
    q.d = p.d + 9
    p.x = Math.PI * helix.radius - 1
    q.x = -p.x
    race.step()
    assert.equal(p.followId, q.id)
  }
})

test('A pad adds the same impulse, time and speed allowance on every jet and pace', () => {
  const pad = fold.helices[0].pads[1]
  for (const jet of jets.keys()) for (const pace of [1, 1.1]) for (const speed of [0, 1, 2]) {
    const race = new Race(fold, [{ id: 1, car: 0, jet }], Math.random, speed)
    const [p] = race.racers
    Object.assign(p, { d: pad.d, x: pad.x, pace, v: 7 })
    race.collect(p, p.d - 0.1)
    close(p.v, 7 + 10 * p.speedFactor)
    assert.equal(p.pad, 0.85)
    race.collect(p, p.d - 0.1)
    close(p.v, 7 + 10 * p.speedFactor)
    p.v = topSpeed(p)
    for (let i = 0; i < 45; i++) moveKart(p, flat, STEP)
    close(p.v - topSpeed(p), 20 * p.speedFactor)
  }
})

test('Sheets speed up full-tank regeneration equally across buffers without erasing overfill', () => {
  for (const [helix, sheet, seconds] of [[60, 0, 40], [0, 60, 25], [30, 30, 40 / 1.3], [0, 0, 40 / 1.3]]) {
    const protein = proteinStats({ residues: 200, helix, sheet })
    close(refillSeconds(protein), seconds)
    for (const [buffer, { bars }] of buffers.entries()) {
      const p = newDriver({ id: 1, protein, buffer }, 0, 0)
      p.charge = 0
      for (let i = 1; i < Math.ceil(seconds / STEP); i++) moveKart(p, flat, STEP)
      assert.ok(p.charge < bars * BOOST_UNIT)
      moveKart(p, flat, STEP)
      assert.equal(p.charge, bars * BOOST_UNIT)
      giveItem(p, 'tank')
      moveKart(p, flat, STEP)
      assert.equal(p.charge, 2 * bars * BOOST_UNIT)
    }
  }
  assert.ok(cars.every(c => refillSeconds(c) === 40))
  assert.ok(Math.round(refillSeconds(rivals[0])) === 27 && refillSeconds(rivals[1]) === 40)
})

test('100% inertia has the old 130% wheel response', () => {
  assert.deepEqual(defaultTuning, { inertia: 100, handling: 100, speed: 100 })
  const p = newDriver({ id: 1, car: 0 }, 0, 0)
  p.keys = KEY.GAS | KEY.LEFT
  p.v = 40
  moveKart(p, flat, STEP)
  close(p.turn, Math.exp(-17 * STEP / 1.3) - 1)
})
