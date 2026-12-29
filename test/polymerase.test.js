import { test } from 'node:test'
import assert from 'node:assert/strict'
import { courses } from '../public/circuits.js'
import { ClientRace } from '../public/client-race.js'
import { FORK_PERIOD, forkPair, replication, template } from '../public/environments/duplex.js'
import { collectBase } from '../public/polymerase.js'
import { DRIFT_TIME, flyoverStartTime, KEY, moveKart, Race, STEP, topSpeed } from '../public/race.js'
import { Track } from '../public/track.js'
import { assertClose, straightTrack, tick } from './race-helpers.js'

const theme = 'polymerase-drift'
const circuits = courses.flatMap((c, i) => c.theme === theme ? [i] : [])
const pilot = { id: 1, car: 0, jet: 0, buffer: 0 }
const track = straightTrack(20, { theme, traits: 'AYTSGMNQCDEFHIKLPRVW' })
const tokens = t => t.items.filter(o => o.kind === 'base')

test('The fork feeds complementary bases through two full turns per recycling cycle', () => {
  assert.equal(template.length, 2 * 10.5)
  for (let i = -60; i <= 60; i++) {
    assert.ok(['AT', 'TA', 'GC', 'CG'].includes(forkPair(i).join('')))
    assert.deepEqual(forkPair(i), forkPair(i + template.length))
  }
  const start = replication(0), mid = replication(FORK_PERIOD / 2), end = replication(FORK_PERIOD * .8)
  assert.equal(start.primer, start.tip)
  assert.ok(mid.primer < mid.tip && mid.tip < mid.previous)
  assertClose(end.tip, end.previous)
  assert.deepEqual(replication(FORK_PERIOD), start)
})

test('Only Polymerase Drift adds three bases at AY, TS, GM and NQ, including slide rims', () => {
  const ordinary = straightTrack(20, { traits: track.course.traits })
  assert.deepEqual(tokens(ordinary), [])
  assert.equal(new Race(ordinary, [pilot]).time, flyoverStartTime(ordinary))
  assert.ok(track.items.some(o => o.ca === 9 && o.kind === 'sulfur'))
  assert.ok(track.items.some(o => o.ca === 3 && o.kind === 'sugar'))
  const check = t => {
    const expected = [...t.course.traits].flatMap((residue, i) => {
      const base = { A: 'A', Y: 'A', T: 'T', S: 'T', G: 'G', M: 'G', N: 'C', Q: 'C' }[residue]
      return base ? Array(3).fill([i + 1, base]) : []
    })
    const items = tokens(t)
    assert.deepEqual(items.map(o => [o.ca, o.base]), expected)
    for (const [i, o] of items.entries()) {
      assert.equal(o.d, t.residues[o.ca - 1])
      assert.ok(Math.abs(o.x - t.sample(o.d, 'offset')) < t.sample(o.d, 'span'))
      assert.ok(!t.section(o.d).deck?.missing(o.d, o.x))
      if (i % 3) assertClose(o.x - items[i - 1].x, 2 * o.halfWidth)
    }
  }
  check(track)
  for (const i of circuits) for (const width of [75, 100, 125]) check(new Track(i, courses[i], 2, width))
})

test('All Polymerase heats add five seconds before the normal structure or flight', () => {
  for (const i of circuits) {
    const t = new Track(i), race = new Race(t, [pilot])
    const client = new ClientRace(t, [pilot], pilot.id)
    assert.equal(client.time, race.time)
    assert.equal(race.time, flyoverStartTime(t) - 5)
    tick(race, 300)
    assertClose(race.time, flyoverStartTime(t))
    assertClose(race.racers[0].d, 0)
    tick(race, Math.round(-race.time / STEP))
    assert.equal(race.time, 0)
  }
})

test('A pass on a seam leaves two bases for rivals until the row respawns', () => {
  const race = new Race(track, [pilot, { ...pilot, id: 2 }, { ...pilot, id: 3 }])
  const [p, ...rivals] = race.racers, row = tokens(track).slice(0, 3)
  race.time = 1
  Object.assign(p, { x: (row[0].x + row[1].x) / 2, d: row[0].d })
  race.collect(p, p.d - .1)
  assert.deepEqual(p.bases, { A: [5] })
  assert.equal(race.hidden.size, 1)
  for (const q of rivals) {
    const other = row.find(o => !race.hidden.has(o.id))
    Object.assign(q, { x: other.x, d: other.d })
    race.collect(q, q.d - .1)
    assert.deepEqual(q.bases, { A: [5] })
  }
  assert.equal(race.events.filter(e => e[0] === 'base').length, 3)
  assert.ok(row.every(o => race.hidden.has(o.id)))
  tick(race, 170)
  assert.ok(row.every(o => !race.hidden.has(o.id)))
})

function driver(letters = '') {
  const [p] = new Race(track, [pilot]).racers
  Object.assign(p, { keys: KEY.GAS, charge: 0, d: 220 })
  for (const letter of letters) collectBase(p, letter)
  return p
}

test('A, T and C stack on regeneration, speed, acceleration and damage', () => {
  const race = new Race(track, [pilot])
  const original = driver()
  moveKart(original, track, STEP)
  const loss = p => {
    p.v = 50
    race.hit(p, 'hit')
    return 50 - p.v
  }
  const normalLoss = loss(driver())
  for (const n of [1, 2, 4]) {
    const p = driver('ATC'.repeat(n))
    moveKart(p, track, STEP)
    assertClose(p.charge, original.charge * (1 + n * .168))
    assertClose(topSpeed(p), topSpeed(original) * (1 + n * .084))
    assertClose(p.v, original.v * (1 + n * .14))
    assertClose(loss(p), normalLoss * .86 ** n)
  }
})

test('Each G adds 56% drift boost at either stage, with the original duration', () => {
  for (const stage of [1, 2]) {
    const extra = letters => {
      const p = driver(letters)
      Object.assign(p, { v: topSpeed(p), mini: DRIFT_TIME, miniStage: stage })
      for (let i = 0; i < 36; i++) moveKart(p, track, STEP)
      assertClose(p.mini, DRIFT_TIME - 36 * STEP)
      return p.v - topSpeed(p)
    }
    assertClose(extra('G'), extra('') * 1.56)
    assertClose(extra('GG'), extra('') * 2.12)
  }
})

test('Timers survive a LAN round trip, pause, stun and fall, then expire independently on tick 300', () => {
  const race = new Race(track, [pilot]), [p] = race.racers
  race.time = 1
  p.stunDuration = p.stun = 1
  for (const letter of 'ATGC') collectBase(p, letter)
  tick(race, 60)
  p.fall = 1
  tick(race, 60)
  p.v = topSpeed(p)
  for (const letter of 'ATGC') collectBase(p, letter)
  const packet = JSON.parse(JSON.stringify(race.snapshot()))
  const client = new ClientRace(track, [pilot], pilot.id)
  client.receive(packet, 0)
  for (const queue of Object.values(client.racers[0].bases)) assert.deepEqual(queue, [3, 5])
  client.setPaused(true, 0)
  client.animate(10, STEP, 0)
  assert.deepEqual(client.racers[0].bases.T, [3, 5])
  client.setPaused(false, 10)
  client.animate(20, STEP, 0)
  assertClose(client.racers[0].bases.T[0], 3 - STEP)
  assertClose(p.bases.T[0], 3)
  for (let i = 0; i < 179; i++) moveKart(p, track, STEP)
  assert.equal(p.bases.T.length, 2)
  moveKart(p, track, STEP)
  for (const queue of Object.values(p.bases)) {
    assert.equal(queue.length, 1)
    assertClose(queue[0], 2)
  }
  assertClose(topSpeed(p), topSpeed(driver()) * 1.084)
  for (let i = 0; i < 120; i++) moveKart(p, track, STEP)
  assert.equal(p.bases, undefined)
  assertClose(topSpeed(p), topSpeed(driver()))
})
