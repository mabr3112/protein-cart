import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { Room } from '../room.js'
import { courses } from '../public/circuits.js'
import { ClientRace } from '../public/client-race.js'
import { MEGA_STUN } from '../public/items.js'
import { attract, CAPTURE_RADIUS, capturedBy, escapeLane, releaseLane, TidalClock } from '../public/m87.js'
import { cores, GravityWells } from '../public/m87-art.js'
import { Music } from '../public/music.js'
import { KEY, Race, setKeys, STEP } from '../public/race.js'
import { rng } from '../public/random.js'
import { Track } from '../public/track.js'
import { assertClose, tick } from './race-helpers.js'

const indices = courses.flatMap((c, i) => c.theme === 'shadow-of-m87' ? [i] : [])
const arc = new Track(courses.findIndex(c => c.name === 'Adaptin Arc'))
const pilot = { id: 1, car: 0, jet: 0, buffer: 0 }

test('M87 adds 30% more holes while keeping the route open on every course and width', () => {
  const previous = [39, 32, 10]
  assert.equal(indices.length, previous.length)
  for (const i of indices) for (const width of [75, 100, 125]) {
    const track = new Track(i, courses[i], 0, width)
    const { wells } = track
    assert.equal(wells.length, Math.round(previous[indices.indexOf(i)] * 1.3))
    for (const [a, b] of track.sheets) assert.ok(wells.some(w => !w.inside && w.d >= a && w.d <= b))
    assert.deepEqual(wells, new Track(i, courses[i], 0, width).wells)
    const inside = wells.filter(w => w.inside)
    assert.ok(inside.length > 0 && inside.length <= wells.length / 5)
    assert.ok(wells.some(w => w.y > 5) && wells.some(w => w.y < 3))
    assert.deepEqual(new Set(wells.map(w => w.side)), new Set([-1, 1]))
    for (const [j, w] of wells.entries()) {
      assert.equal(w.id, j + 1)
      assert.ok(w.d >= 80 && w.d <= track.length - 72)
      assert.ok(track.sheets.some(([a, b]) => w.d >= a && w.d <= b))
      assert.ok(!j || w.d - wells[j - 1].d >= 68)
      assert.ok(!track.section(w.d).slide?.cuts.some(c => !c.side && w.d >= c.start - 32 && w.d <= c.end + 22))
      const span = track.sample(w.d, 'span')
      const dx = Math.abs(w.x - track.sample(w.d, 'offset'))
      if (w.inside) {
        assert.ok(dx + 4 < span)
        assert.ok(!track.section(w.d).slide)
      } else assert.ok(dx > span)
    }
  }
  const ordinary = new Track(0)
  assert.equal(ordinary.wells, undefined)
  assert.ok(!('timeScale' in new Race(ordinary, [pilot]).snapshot()))
})

test('M87 has a solid black core from every approach and a disk extending around it', () => {
  const sky = { material: { uniforms: { plasma: { value: new Vector3() } } } }
  const wells = new GravityWells(arc, sky)
  const well = arc.wells.find(w => w.inside)
  const { pos, forward, right, up } = arc.frame(well.d, well.x, well.y)
  wells.update(well.d, 0, 1)
  const field = wells.children.find(f => f.visible && f.position.distanceTo(pos) < .001)
  assert.ok(field)
  const { core, disk } = field
  assert.equal(cores[wells.design.value], 'Flare')
  assert.equal(disk.material.uniforms.brightness.value, .8)
  assert.equal(core.material.color.getHex(), 0)
  assert.ok(core.material.depthWrite && !core.material.transparent)
  for (const design of cores.keys()) {
    wells.select(0, design)
    assert.equal(disk.material.uniforms.brightness.value, cores[design] === 'Flare' ? .8 : 1)
    wells.updateMatrixWorld()
    for (const direction of [forward, forward.clone().negate(), right, up]) {
      const origin = pos.clone().addScaledVector(direction, -10)
      const [hit] = new Raycaster(origin, direction).intersectObject(core)
      assert.ok(hit)
      assertClose(hit.point.distanceTo(pos), core.scale.x, .02)
    }
  }
  disk.geometry.computeBoundingBox()
  const { min, max } = disk.geometry.boundingBox
  for (const axis of ['x', 'z']) assert.ok(min[axis] < -CAPTURE_RADIUS && max[axis] > CAPTURE_RADIUS)
  assert.ok(min.y < 0 && max.y > 0)
})

test('Pull falls off with height and distance, sweeps fast passes and repeats on later laps', () => {
  const track = new Track(indices.find(i => new Track(i).closed))
  const well = track.wells.find(w => w.inside)
  const { x, d, y } = well
  function pull(dx, dy, lap = 0) {
    const p = { x: x + dx, d: d + lap * track.length, v: 50, shove: 0 }
    attract(track, p, y + dy, STEP)
    return p.shove
  }
  assert.ok(pull(-7, 0) > pull(-15, 0))
  assert.ok(pull(-7, 0) > pull(-7, 8))
  assertClose(pull(-7, 0), -pull(7, 0, 1))
  assert.equal(pull(72, 0), 0)
  assert.ok(pull(-71, 0) > 0)
  assert.ok(pull(-60, 0) > pull(-71, 0))
  assert.ok(pull(-60, 0) < pull(-7, 0) * 0.01)
  assert.ok(pull(-24, 0) < pull(-7, 0) * 0.05)
  const end = { d: d + 6 + track.length, x }
  assert.equal(capturedBy(track, end, end.d - 12, x, y, y), well)
  assert.equal(capturedBy(track, end, end.d - 12, x, y + 2.72, y + 2.72), well)
  assert.equal(capturedBy(track, end, end.d - 12, x, y + 2.74, y + 2.74), undefined)
})

test('Overlapping M87 fields add their pull, including on opposite sides of the road', () => {
  const behind = { x: 8, y: 2, d: 100 }, ahead = { ...behind, d: 168 }
  function pass(...wells) {
    const p = { x: 0, d: 134, v: 50, shove: 0 }
    attract({ local: d => d, wells }, p, 2, STEP)
    return p
  }
  const one = pass(behind)
  assert.ok(one.shove > 0 && one.v < 50)
  assertClose(pass(behind, ahead).shove, 2 * one.shove)
  assertClose(pass(behind, ahead).v, 50)
  assertClose(pass(behind, { ...ahead, x: -8 }).shove, 0)
})

function approach(residue, offset) {
  const race = new Race(arc, [pilot], rng(87))
  const p = race.racers[0]
  const w = arc.wells.find(w => arc.residue(w.d) === residue)
  const d = w.d - 49
  race.time = 12
  Object.assign(p, { d, x: offset ? w.side * (arc.sample(w.d, 'span') - offset) : w.x,
    v: 42, yaw: arc.turn(d, w.d, w.x) / 2 })
  setKeys(p, KEY.GAS)
  return { race, p, w }
}

test('A grazing pass pulls a kart off the edge for an ordinary fall and recovery', () => {
  const { race, p } = approach(28, 2.75)
  const safe = approach(28, 2.75)
  safe.p.shield = 2
  tick(race, 100)
  tick(safe.race, 100)
  assert.ok(p.fall && !p.stun && !p.captured)
  assert.equal(p.stats.falls, 1)
  assert.equal(safe.p.stats.falls, 0)
  assert.ok(race.events.some(([kind]) => kind === 'fall'))
  tick(race, 65)
  assert.ok(!p.fall && p.shield && p.v > 0)
})

test('A direct capture freezes the kart for one mega stun and releases it clear of the field', () => {
  const { race, p, w } = approach(216)
  const escape = approach(216)
  assert.ok(escapeLane(arc, p, p.x) > p.x)
  setKeys(escape.p, KEY.RIGHT | KEY.GAS)
  tick(escape.race, 21)
  setKeys(escape.p, KEY.GAS)
  tick(escape.race, 87)
  assert.ok(escape.p.d > w.d + 20 && !escape.p.stun && !escape.p.fall)
  for (let i = 0; i < 80 && !p.captured; i++) race.step()
  assert.equal(p.captured, w.id)
  assert.equal(p.stun, MEGA_STUN)
  const location = p.d, lane = releaseLane(arc, p)
  const client = new ClientRace(arc, [pilot], pilot.id)
  const snapshot = race.snapshot()
  client.receive(snapshot, 1000)
  assert.equal(client.racers[0].captured, w.id)
  assert.deepEqual(snapshot.events, [['capture', pilot.id]])
  setKeys(p, KEY.GAS | KEY.JUMP | KEY.BOOST | KEY.LEFT)
  tick(race, Math.floor(MEGA_STUN / STEP))
  assert.equal(p.d, location)
  assert.ok(!p.v && !p.jump && !p.boosting && !p.fall && p.stun)
  race.step()
  assertClose(p.x, lane, 0.02)
  assert.ok(!p.stun && !p.captured && p.shield && p.v > 0)
  assert.equal(p.stats.falls, 0)
  assert.equal(p.stats.hits, 0)
})

test('Clock pulses average 30 seconds, reach both limits and never stack', () => {
  const clock = new TidalClock(rng(562))
  let count = 0, last = 0, low = 1, high = 1
  while (count < 500) {
    const rate = clock.rate
    const steps = clock.advance(STEP)
    assert.ok(steps === 0 || steps === 1 || steps === 2)
    assert.ok(Math.abs(clock.rate - rate) < 0.0013)
    low = Math.min(low, clock.rate)
    high = Math.max(high, clock.rate)
    if (clock.start > last) {
      assert.ok(clock.start - last >= 20 && clock.start - last <= 40)
      assert.equal(rate, 1)
      last = clock.start
      count++
    }
  }
  assertClose(low, 0.85)
  assertClose(high, 1.15)
  assertClose(last / count, 30, 0.8)
})

function m87Room(themeOverrides = {}) {
  const room = new Room('test')
  function join() {
    const c = { send(m) { if (m.type === 'tick') this.tick = m } }
    for (const type of ['hello', 'join']) room.handle(c, { type }, 0)
    return c
  }
  const host = join(), guest = join()
  room.handle(host, { type: 'setup', course: indices[0], bots: 0 }, 0)
  room.track.theme = { ...room.track.theme, ...themeOverrides }
  room.handle(guest, { type: 'ready', ready: true }, 0)
  room.handle(host, { type: 'start' }, 0)
  return { room, host, guest }
}

test('M87 keeps normal time for both racers past the first possible clock pulse', () => {
  const { room, host, guest } = m87Room()
  const { race } = room
  assert.ok(race.track.wells.length)
  race.time = 0
  for (let i = 1; i <= 45 * 60; i++) room.step(i * STEP * 1000)
  assertClose(race.time, 45)
  assert.ok(!('timeScale' in host.tick))
  assert.deepEqual(guest.tick, host.tick)
  const client = new ClientRace(race.track, race.racers, race.racers[1].id)
  client.receive(guest.tick, 45000)
  assert.equal(client.timeScale, 1)
  client.animate(45025, .025, 0)
  assertClose(client.time, 45.025)
})

test('An enabled tidal clock scales all clients and pauses cleanly', () => {
  const { room, host, guest } = m87Room({ tidalClock: true })
  const { race } = room
  const client = new ClientRace(race.track, race.racers, race.racers[0].id)
  let now = 0
  const second = () => { for (let i = 0; i < 60; i++) room.step(now += STEP * 1000) }
  second()
  assert.equal(race.clock.elapsed, 0)
  race.time = 1
  race.clock.elapsed = 4
  race.clock.start = 0
  for (const sign of [-1, 1]) {
    race.clock.sign = sign
    const before = race.time, rate = 1 + sign * .15
    second()
    assertClose(race.time - before, rate)
    assert.equal(host.tick.timeScale, rate)
    assert.deepEqual(guest.tick, host.tick)
    const prior = client.displayTime(now)
    client.receive(guest.tick, now)
    assertClose(prior, client.displayTime(now))
    assertClose(client.displayTime(now + 50) - prior, rate * 50)
    client.animate(now + 25, .025, 0)
    assertClose(client.time - guest.tick.time, rate * .025)
    room.handle(host, { type: 'pause', paused: true }, now)
    const frozen = race.clock.elapsed
    second()
    assert.equal(race.clock.elapsed, frozen)
    room.handle(host, { type: 'pause', paused: false }, now)
  }
})

test('Retiming the score preserves its fractional beat and the next unsent note', () => {
  const music = Object.assign(Object.create(Music.prototype), {
    ctx: { currentTime: 31.7 }, song: { echo: [6] }, origin: 1,
    echo: { setTargetAtTime(v) { this.value = v } }, step: 310, tick: .1, rate: 1,
  })
  for (const rate of [.85, 1, 1.15, 1]) {
    const beat = (music.ctx.currentTime - music.origin) / music.tick
    music.setRate(rate)
    assertClose((music.ctx.currentTime - music.origin) / music.tick, beat)
    assertClose(music.tick, .1 / rate)
    assertClose(music.echo.value, 6 * music.tick)
    assert.equal(music.step, 310)
    music.ctx.currentTime += .077
  }
})
