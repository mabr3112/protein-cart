import { test } from 'node:test'
import assert from 'node:assert/strict'
import { courses } from '../public/circuits.js'
import { ClientRace } from '../public/client-race.js'
import { AIR_TIME, DRIFT_TIME, KEY, moveKart, Race, raceSpeeds, setKeys, STEP, topSpeed } from '../public/race.js'
import { PORTAL_RADIUS, Track } from '../public/track.js'
import { assertClose, straightTrack, tick } from './race-helpers.js'

const theme = 'last-spectrum'
const tracks = courses.flatMap((c, i) => c.theme === theme ? [new Track(i)] : [])
const pilot = { id: 1, car: 0, jet: 0, buffer: 0 }
const ordinary = t => new Track(t.index, { ...t.course, theme: 'midnight-transit' }, t.trackDifficulty, t.trackWidth)
const gates = t => t.items.filter(o => o.kind === 'portal')
const boxes = t => t.items.filter(o => o.kind === 'box' && !o.overGap)
const rows = t => new Set(boxes(t).map(o => o.d)).size

test('Last Spectrum widens the deck and both helix types once, and adds 30% more usable box rows', () => {
  for (const t of [...tracks, new Track(0, tracks[0].course, 2, 75)]) {
    const control = ordinary(t)
    for (const [i, f] of t.frames.entries()) {
      assertClose(f.span, control.frames[i].span * 1.1)
      assertClose(f.radius, control.frames[i].radius * 1.1)
    }
    for (const [i, h] of t.helices.entries()) assertClose(h.radius, control.helices[i].radius * 1.1)
    assert.equal(rows(t), Math.round(rows(control) * 1.3))
    const blocked = new Set(gates(t).map(o => o.ca))
    assert.ok(boxes(t).every(o => !blocked.has(o.ca)))
  }
})

test('All speed levels, CPUs, live tuning and network prediction keep the 7% Spectrum bonus', () => {
  const track = tracks[0]
  const entries = [pilot, { ...pilot, id: 2, bot: true, difficulty: 2 }]
  for (const level of raceSpeeds.keys()) {
    const race = new Race(track, entries, Math.random, level)
    const control = new Race(ordinary(track), entries, Math.random, level)
    for (const speed of [100, 145, 90, 100]) {
      race.setTuning({ ...race.tuning, speed })
      const client = new ClientRace(track, entries, pilot.id)
      client.receive(race.snapshot(), 0)
      for (const [i, p] of race.racers.entries()) {
        assertClose(topSpeed(p), topSpeed(control.racers[i]) * 1.07 * speed / 100)
        assertClose(topSpeed(client.racers[i]), topSpeed(p))
      }
    }
  }
})

test('Both drift stages add 50% more speed above cruise without extending the burst', () => {
  const track = straightTrack(30, { theme })
  for (const stage of [1, 2]) {
    const extra = road => {
      const [p] = new Race(road, [pilot]).racers
      Object.assign(p, { d: 220, v: topSpeed(p), mini: DRIFT_TIME, miniStage: stage, keys: KEY.GAS })
      for (let i = 0; i < 36; i++) moveKart(p, road, STEP)
      assertClose(p.mini, DRIFT_TIME - 36 * STEP)
      return (p.v - topSpeed(p)) / p.speedFactor
    }
    assertClose(extra(track), extra(ordinary(track)) * 1.5)
  }
})

test('Every sheet Ser and Thr gets one gate over a jagged gap with two safe rims, including sheet tips and imports', () => {
  const custom = straightTrack(10, { theme, traits: 'STTASGTTST', sheets: [[2, 5], [7, 8]] })
  assert.deepEqual(gates(custom).map(o => o.ca), [2, 3, 5, 7, 8])
  for (const t of [...tracks, custom]) {
    const { traits, sheets } = t.course
    const expected = [...traits].flatMap((residue, i) => 'ST'.includes(residue) &&
      sheets.some(([a, b]) => a <= i + 1 && i + 1 <= b) ? [i + 1] : [])
    assert.deepEqual(gates(t).map(o => o.ca), expected)
    for (const o of gates(t)) {
      assert.equal(o.d, t.residues[o.ca - 1])
      assert.equal(o.x, t.sample(o.d, 'offset'))
      const { deck, slide } = t.section(o.d)
      const cut = deck.cutAt(o.d)
      assert.ok(o.overGap && cut.hole && cut.ca === o.ca)
      if (slide) assert.equal(deck, slide)
      for (let d = cut.start + t.step / 2; d < cut.end; d += t.step) {
        const x = t.sample(d, 'offset'), span = t.sample(d, 'span')
        assert.equal(t.section(d).deck, deck)
        assert.ok(deck.missing(d, x))
        for (const side of [-1, 1]) {
          const lip = x + side * span * cut.width(d, side)
          assert.ok(deck.missing(d, lip - side * .01))
          assert.ok(!deck.missing(d, lip + side * .01))
          assert.ok(!deck.missing(d, x + side * span * .8))
        }
      }
    }
    assert.deepEqual(gates(ordinary(t)), [])
  }
})

test('Ordinary Spectrum sheets keep normal handling, allow both detours and drop a grounded kart before the ring', () => {
  const t = tracks.find(t => t.course.name === 'Atg7 Afterglow')
  const run = (ca, lane, keys = 0, auto = 0) => {
    const gate = gates(t).find(o => o.ca === ca)
    assert.ok(!t.section(gate.d).slide)
    const race = new Race(t, [pilot])
    const [p] = race.racers
    race.time = 12
    Object.assign(p, { d: gate.d - 25, x: gate.x + lane * t.sample(gate.d, 'span'), v: 70, charge: 0, auto })
    setKeys(p, KEY.GAS | keys)
    tick(race, 38)
    return { race, p, gate }
  }
  for (const lane of [-.8, .8]) {
    const { p, gate } = run(85, lane)
    assert.ok(p.d > gate.d && !p.fall && !p.pad)
  }
  for (const { p, race } of [run(45, 0, KEY.JUMP), run(45, 0, 0, 3)]) {
    assert.ok(p.pad && !p.fall && race.events.some(([kind]) => kind === 'sugar'))
  }
  const { p, race, gate } = run(40, 0)
  assert.ok(p.fall && p.d < gate.d && !p.pad)
  // Thr 40 is only 57 m beyond Ser 39. Allow a new run at both.
  const prior = gates(t).find(o => o.ca === 39)
  tick(race, Math.ceil(p.fall / STEP) + 1)
  assert.ok(!p.fall && p.d <= t.section(prior.d).deck.cutAt(prior.d).start - 41)
})

test('Only an airborne crossing inside the circle earns a medium boost, independently per driver and lap', () => {
  const t = tracks.find(t => t.closed)
  const gate = gates(t).find(o => !t.section(o.d).slide)
  const race = new Race(t, [pilot, { ...pilot, id: 2 }])
  const [p, q] = race.racers
  const cross = (driver, x, jump, lap = 0) => {
    Object.assign(driver, { d: gate.d + lap * t.length, x: gate.x + x, jump, v: 50, pad: 0 })
    race.collect(driver, driver.d - 1)
    return driver.pad
  }
  assert.equal(cross(p, 0, 0), 0)
  p.hop = .09
  assert.equal(cross(p, 0, 0), 0)
  p.hop = 0
  assert.equal(cross(p, 0, .01), 0)
  assert.equal(cross(p, PORTAL_RADIUS + .01, AIR_TIME / 2), 0)
  assert.equal(cross(p, PORTAL_RADIUS - .1, AIR_TIME / 10), 0)
  assert.equal(cross(p, PORTAL_RADIUS - .1, AIR_TIME / 2), .85)
  assertClose(p.v, 50 + 10 * race.speedFactor)
  assert.equal(cross(q, 0, AIR_TIME / 2), .85)
  assert.equal(cross(p, 0, AIR_TIME / 2, 1), .85)
  assert.equal(race.hidden.has(gate.id), false)
  assert.equal(p.stats.pads, 0)
  assert.equal(race.events.filter(([kind]) => kind === 'portal').length, 3)
})

test('A jump through a slide gate also collects the original suspended prize', () => {
  const t = tracks.find(t => t.course.name === 'Atg7 Afterglow')
  const gate = gates(t).find(o => o.ca === 129)
  const race = new Race(t, [pilot])
  const [p] = race.racers
  race.time = 12
  Object.assign(p, { d: gate.d - 25, x: gate.x, v: 70 })
  setKeys(p, KEY.GAS | KEY.JUMP)
  tick(race, 25)
  assert.ok(p.d > gate.d && p.jump && p.pad && !p.fall)
  assert.equal(p.ammo, 1)
  assert.equal(race.events.filter(([kind]) => kind === 'portal').length, 1)
})
