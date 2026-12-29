import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ashCover, ashDensity, eruptionGap, inLava, lavaLane, poolRadius, POOL_TIME } from '../public/caldera.js'
import { ClientRace, Hud } from '../public/client-race.js'
import { courses } from '../public/circuits.js'
import { PICKUP_RANGE } from '../public/items.js'
import { FALL_TIME, jumpTime, KEY, Race, setKeys, STEP, topSpeed } from '../public/race.js'
import { rng } from '../public/random.js'
import { Track, wrap } from '../public/track.js'
import { ring } from './disulfide-fixtures.js'
import { assertClose, straightTrack, tick } from './race-helpers.js'

const theme = 'caldera-of-bells'
const pilot = { id: 1, car: 0 }
const gorge = new Track(courses.findIndex(course => course.name === 'Glyoxalase Gorge'))

test('Caldera adds O₂ only at Ser and Thr, limits every row to two and gives floor shields at Lys', () => {
  const traits = 'ACDEFGHIKLMNPQRSTVWY'
  const track = straightTrack(traits.length, { theme, traits })
  const simple = straightTrack(traits.length, { traits, theme: 'moonlit-valley' })
  for (const [i, aa] of [...traits].entries()) {
    const row = t => t.items.filter(o => o.ca === i + 1 && o.kind === 'oxygen').map(o => o.x)
    const normal = aa === 'D' ? 2 : aa === 'E' ? 3 : 0
    assert.equal(row(simple).length, normal)
    assert.equal(row(track).length, 'DEST'.includes(aa) ? 2 : 0)
    if (aa === 'D') assert.deepEqual(row(track), row(simple))
  }
  assert.ok(!simple.items.some(o => o.kind === 'shield' && o.ground))
  const badge = track.items.find(o => o.kind === 'shield' && o.ground)
  assert.equal(badge.ca, traits.indexOf('K') + 1)
  const race = new Race(track, [pilot]), [p] = race.racers
  Object.assign(p, { x: badge.x, d: badge.d })
  race.collect(p, p.d - 0.1)
  assert.equal(p.jump, 0)
  assert.equal(p.blocks, 1)
  assert.equal(p.barrier, 5)
  assert.ok(track.items.some(o => o.kind === 'sugar' && traits[o.ca - 1] === 'T'))
  const old = straightTrack(14, { theme, sheets: [[4, 9]] })
  assert.equal(old.lavaSites.size, 0)
  assert.ok(!old.items.some(o => o.kind === 'oxygen'))
  assert.equal(new Race(simple, [pilot]).snapshot().caldera, undefined)
})

test('All Caldera layouts keep oxygen pairs apart from sugars, crests and molten lanes', () => {
  for (const [i, c] of courses.entries()) {
    if (c.theme !== theme) continue
    const track = new Track(i)
    for (const [j, aa] of [...c.traits].entries()) {
      const row = track.items.filter(o => o.ca === j + 1)
      const oxygen = row.filter(o => o.kind === 'oxygen')
      assert.equal(oxygen.length, 'DEST'.includes(aa) ? 2 : 0, c.name + ' ' + (j + 1))
      const shields = row.filter(o => o.kind === 'shield' && o.ground)
      if (aa === 'K') {
        assert.equal(shields.length, 1)
        const [shield] = shields, f = track.section(shield.d)
        assert.equal(shield.d, track.residues[j])
        assert.ok(Math.abs(shield.x - f.offset) <= f.span)
        if (f.ragged) assert.ok(Math.abs(wrap(shield.x - f.ragged.x(f.ragged.phase(shield.d)), f.radius)) > 6)
      } else if (shields.length) assert.ok('LV'.includes(aa))
      const sugar = row.find(o => o.kind === 'sugar')
      const pool = track.lavaSites.get(j + 1)
      for (const o of oxygen) {
        const f = track.section(o.d)
        if (sugar) assert.ok(Math.abs(f.tube ? wrap(o.x - sugar.x, f.radius) : o.x - sugar.x) > 3.6)
        if (pool) assert.ok(Math.abs(o.x - pool.x) > pool.radius)
        if (f.ragged) assert.ok(Math.abs(wrap(o.x - f.ragged.x(f.ragged.phase(o.d)), f.radius)) > 6)
      }
    }
  }
})

test('Every sheet F, Y and W has a strike on its own Cα, including the second aromatic on a sheet', () => {
  const expected = [13, 15, 49, 97, 99, 120, 121, 128, 134, 166]
  for (const width of [75, 100, 125]) {
    const track = new Track(gorge.index, gorge.course, 1, width)
    assert.deepEqual([...track.lavaSites.keys()], expected)
    for (const { ca, d, x, radius } of track.lavaSites.values()) {
      assert.equal(d, track.residues[ca - 1])
      const span = track.sample(d, 'span')
      assert.ok(radius / span > 0.28 && radius / span <= 1 / 3 + 1e-8)
      assert.ok(Math.abs(x - track.sample(d, 'offset')) + radius <= span)
      const ramp = track.items.find(o => o.kind === 'ramp' && o.ca === ca)
      if (ramp) assert.ok(Math.abs(x - ramp.x) > radius + ramp.halfWidth)
    }
  }
  const traits = 'FAYWFTYWFFWA'
  const options = { traits, sheets: [[3, 8]] }
  const other = straightTrack(traits.length, { ...options, theme: 'glass-tide' })
  assert.equal(other.lavaSites, undefined)
  const custom = straightTrack(traits.length, { ...options, theme })
  assert.deepEqual([...custom.lavaSites.keys()], [3, 4, 5, 7, 8])
})

test('Strongest eruption intervals average 350 residues with a broad, bounded spread', () => {
  const random = rng(65)
  const gaps = Array.from({ length: 20000 }, () => eruptionGap(random))
  const mean = gaps.reduce((sum, n) => sum + n, 0) / gaps.length
  const sd = Math.sqrt(gaps.reduce((sum, n) => sum + (n - mean) ** 2, 0) / gaps.length)
  assert.ok(gaps.every(n => n >= 50 && n <= 650))
  assertClose(mean, 350, 3)
  assertClose(sd, 120, 4)
})

test('The eruption clock runs once per pack across laps, never rewinds and uses all five levels', () => {
  const track = new Track(0, { name: 'Ring', pdb: 'Test', theme, ca: ring(32), route: [[1, 32]],
    traits: 'C' + '-'.repeat(30) + 'C', sheets: [], helices: [] })
  const race = new Race(track, [pilot, { ...pilot, id: 2 }], rng(306))
  const state = race.caldera
  const levels = new Set(), major = []
  for (let i = 0; i < 4000; i++) {
    race.time = i
    race.racers[i % 2].d = Math.floor(i / 32) * track.length + track.residues[i % 32] + 0.01
    state.update(race, topSpeed)
    assert.equal(state.progress, i + 1)
    if (state.eruption?.start !== race.time) continue
    levels.add(state.eruption.level)
    if (state.eruption.level === 5) major.push(i)
  }
  assert.deepEqual([...levels].sort(), [1, 2, 3, 4, 5])
  assert.ok(major.length >= 8 && major.length <= 16)
  race.racers.forEach(p => { p.d = 0 })
  race.time++
  state.update(race, topSpeed)
  assert.equal(state.progress, 4000)
  assert.equal(new Race(track, [pilot]).caldera.progress, 0)
})

test('Peak ash halves normal pickup depth for every chase camera, then clears completely', () => {
  assert.deepEqual([0, 3.2, 7, 11].map(ashCover), [0, 1, 1, 0])
  for (const offset of [9.8, 13.4]) {
    const distance = Math.sqrt(Math.LN10) / ashDensity(offset) - offset
    assertClose(distance, PICKUP_RANGE / 2)
  }
})

function approach() {
  const track = straightTrack(15, { theme, traits: '----F--Y-------', sheets: [[3, 10]] })
  const race = new Race(track, [pilot], rng(2))
  const p = race.racers[0], site = track.lavaSites.get(8)
  race.time = 10
  Object.assign(p, { x: site.x, d: site.d - 2.2 * topSpeed(p), v: topSpeed(p) })
  setKeys(p, KEY.GAS)
  race.step()
  return { track, race, p, site }
}

test('A shared comet warns, splashes, burns the driver once, then returns them 32 m back', () => {
  const { track, race, p, site } = approach()
  const [pool] = race.caldera.lava
  assert.equal(pool.ca, site.ca)
  assert.equal(poolRadius(pool, race.time), 0)
  assert.ok(lavaLane(race, { ...p, d: site.d - 34 }, site.x) !== undefined)
  assert.equal(lavaLane(race, p, site.x + pool.radius + 3), undefined)
  assert.equal(poolRadius(pool, pool.hit + 1), pool.radius)
  assert.equal(poolRadius(pool, pool.hit + POOL_TIME), 0)
  const client = new ClientRace(track, [pilot], 1)
  race.caldera.eruption = { level: 5, start: 10 }
  client.receive(race.snapshot(), 100)
  assert.deepEqual(client.caldera.eruption, race.caldera.eruption)
  assertClose(client.caldera.lava[0].hit, pool.hit, 0.006)
  assertClose(client.caldera.lava[0].x, pool.x)
  for (let i = 0; i < 180 && !p.fall; i++) race.step()
  assert.equal(p.fall, FALL_TIME)
  assert.equal(p.stats.falls, 1)
  assert.equal(p.v, 0)
  const before = p.d
  assert.ok(Math.abs(p.d - site.d) <= site.radius)
  const impact = race.snapshot()
  assert.deepEqual(impact.events.filter(([kind]) => kind === 'incinerate' || kind === 'fall'), [['incinerate', p.id]])
  client.receive(impact, 200)
  assert.equal(client.racers[0].lavaFall, 1)
  tick(race, Math.ceil(FALL_TIME / STEP) + 1)
  assert.equal(p.lavaFall, 0)
  assert.ok(!race.events.some(([kind]) => kind === 'incinerate'))
  assert.ok(p.shield > 0)
  assertClose(p.d, before - 32, 0.5)
  client.receive(race.snapshot(), 300)
  assert.equal(client.racers[0].lavaFall, 0)
  tick(race, 240)
  assert.equal(p.stats.falls, 1)
  assert.ok(!race.caldera.lava.length)
})

test('A high-speed crossing is swept, a jump or safe lane clears the pool, and cold lava is harmless', () => {
  const { race, p, site } = approach()
  const [pool] = race.caldera.lava
  p.d = site.d + 20
  assert.equal(inLava(race, p, site.d - 20, site.x), false)
  race.time = pool.hit + 1
  assert.equal(inLava(race, p, site.d - 20, site.x), true)
  p.x = site.x + site.radius + 0.1
  assert.equal(inLava(race, p, site.d - 20, p.x), false)
  p.x = site.x
  p.d = site.d - 0.1
  p.jump = jumpTime(p) / 2
  tick(race, 25)
  assert.ok(p.d > site.d + site.radius && p.stats.falls === 0)
  assert.ok(!race.events.some(([kind]) => kind === 'incinerate'))
  race.time = pool.hit + POOL_TIME
  assert.equal(inLava(race, p, site.d - 20, site.x), false)
})

test('A lap gate can show the next comet, but no comets spawn beyond the finish', () => {
  const track = new Track(0, { name: 'Ring', pdb: 'Test', theme, ca: ring(32), route: [[1, 32]],
    traits: 'CF' + '-'.repeat(29) + 'C', sheets: [[2, 4]], helices: [] })
  for (const lap of [1, track.laps]) {
    const race = new Race(track, [pilot])
    race.time = 2
    const p = race.racers[0]
    p.v = 80
    p.d = lap * track.length + track.lavaSites.get(2).d - p.v * 2.2
    assert.ok(p.d < lap * track.length)
    race.step()
    assert.deepEqual(race.caldera.lava.map(b => b.ca), lap === 1 ? [2] : [])
  }
})

test('Parking near a cooled pool does not repeatedly trigger impacts', () => {
  const { race, p, site } = approach()
  race.time = race.caldera.lava[0].hit + POOL_TIME
  p.v = 0
  p.d = site.d - 18
  race.caldera.update(race, topSpeed)
  assert.equal(race.caldera.lava.length, 0)
  p.v = 20
  race.time++
  race.caldera.update(race, topSpeed)
  assert.equal(race.caldera.lava[0].ca, site.ca)
})

test('Rumbles follow the shared eruption and nearby impacts, including repeated pause ticks', () => {
  const { race, p } = approach()
  const calls = []
  race.focus = p.id
  const hud = { race, sound: { incoming() {}, rumble(level) { calls.push(level) } } }
  const listen = () => Hud.prototype.events.call(hud, [])
  for (const level of [1, 2, 3, 4, 5]) {
    race.time += 0.1
    race.caldera.eruption = { level, start: race.time }
    listen()
    listen()
  }
  race.time = race.caldera.lava[0].hit
  listen()
  listen()
  race.caldera.lava.push({ d: p.d + 180, hit: ++race.time })
  listen()
  assert.deepEqual(calls, [3, 4, 5, 0])
})
