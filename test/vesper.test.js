import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3, Object3D, Quaternion, Vector3 } from 'three'
import { courses, customSlot } from '../public/circuits.js'
import { ClientRace } from '../public/client-race.js'
import { MEGA_STUN, SHOT_SPEEDS } from '../public/items.js'
import { AIR_TIME, DRIFT_TIME, KEY, Race, setKeys, STEP, topSpeed } from '../public/race.js'
import { TAU, Track, wrap } from '../public/track.js'
import { BLAST_SECONDS, bombContact, bombLane, bombRadius, bombRun, CANNON_SCALE, CANNON_SPEED,
  FALL_SECONDS, flightPlan, laserAngle, laserContact, laserGap, laserLane, OUTER_BEAMS,
  carrierFlight, placeCarrier, RAID_SPEED, shellHeight } from '../public/vesper.js'
import { assertClose, straightTrack, tick } from './race-helpers.js'

const theme = 'vesper-station'
const pilot = { id: 1, car: 0, jet: 0, buffer: 0 }
const tracks = courses.flatMap((c, i) => c.theme === theme ? [new Track(i)] : [])
const mog = tracks.find(t => t.course.name === 'Mog1 Junction')

test('Every sheet Thr has two facing cannons, excluding the entire β-slide', () => {
  for (const track of tracks) {
    const { course, station } = track
    const sites = []
    for (const [a, b] of course.sheets) for (let ca = a; ca <= b; ca++) {
      const d = track.residues[ca - 1]
      if (course.traits[ca - 1] !== 'T' || track.slides.some(s => s.start <= d && d <= s.end)) continue
      for (const side of [-1, 1]) sites.push([ca, d, side])
    }
    assert.deepEqual(station.cannons.map(o => [o.ca, o.d, o.side]), sites)
    for (const o of station.cannons) {
      assert.ok(o.bank * o.side > track.sample(o.d, 'span'))
      assert.ok(o.x * o.side > 0 && o.height > 10)
    }
  }
  assert.deepEqual(mog.station.cannons.filter(o => o.side === 1).map(o => o.ca), [88, 89, 98, 139])
  const other = new Track(mog.index, { ...mog.course, theme: 'midnight-transit' })
  assert.equal(other.station, undefined)
  assert.equal(new Race(other, [pilot]).snapshot().station, undefined)
})

test('Station removes outer turbos, halves tunnel pads and keeps the original rings and sulfur spills', () => {
  for (const track of tracks) {
    const ordinary = new Track(track.index, { ...track.course, theme: 'midnight-transit' })
    const picked = ordinary.helices.filter(h => h.inside).flatMap(h => h.pads).filter((_, i) => i % 2 === 0)
    assert.deepEqual(track.pads.map(o => o.ca), picked.map(o => o.ca))
    assert.deepEqual(track.items.filter(o => o.kind === 'pad').map(o => o.ca), picked.map(o => o.ca))
    assert.deepEqual([...track.orbits()].map(o => o.d), [...ordinary.orbits()].map(o => o.d))
    assert.deepEqual(track.station.lasers.filter(o => !o.inside).map(o => o.d), [...track.orbits()].map(o => o.d))
    const inside = []
    for (const h of track.helices) {
      if (!h.inside) assert.equal(h.pads.length, 0)
      else for (let d = h.start + 74; d < h.end - 4; d += 96) inside.push(d)
    }
    assert.deepEqual(track.station.lasers.filter(o => o.inside).map(o => o.d), inside)
  }
  const spec = { ...mog.course, traits: 'C'.repeat(mog.residues.length) }
  const spills = t => t.items.filter(o => o.kind === 'sulfur').map(({ id, ...o }) => o)
  assert.deepEqual(spills(new Track(0, spec)), spills(new Track(0, { ...spec, theme: 'midnight-transit' })))
})

test('S T Y N Q each have two distinct sugars centered on the outside lane, even on narrow imports', () => {
  for (const width of [75, 100, 125]) {
    const traits = 'STYNQ'.repeat(Math.ceil(mog.residues.length / 5)).slice(0, mog.residues.length)
    const t = new Track(0, { ...mog.course, traits }, 1, width)
    const covered = new Set()
    for (const [i, h] of t.helices.entries()) {
      const [a, b] = t.course.helices[i]
      for (let ca = a; ca <= b; ca++) {
        const trait = t.course.traits[ca - 1]
        const row = t.items.filter(o => o.ca === ca && o.kind === 'sugar')
        if (h.inside) {
          assert.equal(row.length, trait === 'T' ? 2 : 0)
          continue
        }
        covered.add(trait)
        assert.deepEqual(row.map(o => o.x), [-3, 3])
        const race = new Race(t, [pilot]), p = race.racers[0]
        Object.assign(p, { x: 0, d: row[0].d, charge: 0 })
        race.collect(p, p.d - 0.1)
        assert.equal(p.stats.sugars, 1)
        assert.ok(race.hidden.has(row[0].id) && !race.hidden.has(row[1].id))
      }
    }
    assert.equal(covered.size, 5)
  }
})

test('Seven clockwise spokes and both ends of a tunnel beam meet the same lanes as their swept hit tests', () => {
  assert.equal(OUTER_BEAMS, 7)
  const time = 3.71
  for (const track of tracks) for (const site of track.station.lasers) {
    const { radius, inside } = site
    const ends = inside ? 2 : 7
    assert.ok(laserAngle(site, time + STEP) > laserAngle(site, time))
    const d = site.d + (track.closed ? track.length : 0)
    const race = { track, time: time + STEP / 2 }
    for (let j = 0; j < ends; j++) {
      const theta = laserAngle(site, time) + TAU * j / ends
      const x = wrap((inside ? -1 : 1) * radius * theta, radius)
      assertClose(laserGap(site, x, time), 0)
      const crosses = x => laserContact(race, { d: d + 2, x }, d - 2, x, STEP)
      assert.ok(crosses(x))
      assert.ok(!crosses(x + Math.PI * radius / ends))
      const p = { d: d - 12, x, v: 50, yaw: 0, shield: 0, testosterone: 0 }
      const lane = laserLane({ track, time: time - 0.24 }, p, x)
      assert.ok(Math.abs(laserGap(site, lane, time)) > 2.5)
    }
  }
})

test('Lasers slow a kart in the beam even in midair, and respect shields, armor and autopilot', () => {
  for (const inside of [true, false]) for (const defense of [{}, { barrier: 3, blocks: 2 },
    { shield: 1 }, { testosterone: 1 }, { auto: 1 }]) {
    const site = mog.station.lasers.find(o => o.inside === inside)
    const race = new Race(mog, [pilot])
    race.time = 2
    const p = race.racers[0]
    const x = wrap((inside ? -1 : 1) * laserAngle(site, race.time) * site.radius, site.radius)
    Object.assign(p, { d: site.d - 0.1, x, v: 50, jump: AIR_TIME / 2, ...defense })
    race.step()
    if (!Object.keys(defense).length) {
      assert.equal(p.hitKind, 'laser')
      assert.ok(p.hit && p.v < 36)
      assert.deepEqual(race.events[0].slice(0, 2), ['laser', 1])
    } else assert.equal(p.hit, 0)
    if (defense.barrier) assert.equal(p.blocks, 1)
  }
})

function range() {
  const track = straightTrack(14, { theme, traits: '-------T------', sheets: [[3, 12]] })
  track.items = []
  const race = new Race(track, [pilot], () => 0.5)
  race.time = 10
  const p = race.racers[0]
  Object.assign(p, { d: track.residues[7] - 190, v: topSpeed(p), x: 0 })
  setKeys(p, KEY.GAS)
  return { track, race, p }
}

test('Both cannons charge for a second every seven seconds while a racer stays in range', () => {
  const { track, race, p } = range()
  Object.assign(p, { d: track.residues[7] - 85, v: 0, keys: 0, auto: 0, shield: 30 })
  race.step()
  const start = race.time
  assert.deepEqual(race.station.volleys.map(v => v.gun), [0, 1])
  for (const volley of race.station.volleys) assertClose(volley.fire - start, 1)
  tick(race, 59)
  assert.equal(race.shots.length, 0)
  race.step()
  assert.equal(race.shots.length, 2)
  assertClose(race.time - start, 1)
  tick(race, 419)
  assert.equal(race.shots.length, 0)
  race.step()
  assert.equal(race.shots.length, 2)
  assertClose(race.time - start, 8)
})

test('The smaller mega shot heads upstream, leads the racer and locks its lane at the flash', () => {
  const { track, race, p } = range()
  assert.ok(CANNON_SCALE < 1 && CANNON_SPEED < SHOT_SPEEDS.mega / 3)
  for (const x of [-18, 0, 17]) for (const gun of track.station.cannons) {
    p.x = x
    race.station.fire(race, gun.id)
    const s = race.shots.at(-1)
    assert.equal(s.kind, 'mega')
    const intercept = (gun.d - p.d) * CANNON_SPEED / (p.v + CANNON_SPEED)
    assertClose(s.slope, Math.max(-0.3, Math.min(0.3, (p.x - gun.x) / intercept)))
    assertClose(shellHeight(track, s), gun.height)
    p.x = -x
    race.step()
    assertClose(gun.d - s.d, STEP * CANNON_SPEED)
    assertClose(s.x - gun.x, s.slope * CANNON_SPEED * STEP)
    race.shots.length = 0
  }
})

test('A cannon prefers a reachable human to a closer CPU and can fall back to the CPU', () => {
  const { track, race, p } = range()
  const gun = track.station.cannons[0]
  const bot = { ...p, bot: true, id: 2, x: gun.x, d: p.d + 40 }
  for (const order of [[p, bot], [bot, p]]) {
    race.racers = order
    p.x = 0
    race.station.fire(race, gun.id)
    assert.ok(race.shots.at(-1).slope > 0)
    p.x = 18
    race.station.fire(race, gun.id)
    assertClose(race.shots.at(-1).slope, 0)
  }
})

test('Only a jump directly over a shell earns a single Stage II burst. Ground impacts use the mega stun', () => {
  for (const action of ['jump', 'miss', 'hit', 'shield']) {
    const { race, p } = range()
    let warned = false
    for (let i = 0; i < 245; i++) {
      if (p.megaIncoming) warned = true
      if (p.megaIncoming && p.megaIncoming < 0.39) {
        if (action === 'jump' || action === 'miss') setKeys(p, KEY.GAS | KEY.JUMP)
        if (action === 'miss') p.x = 16
        if (action === 'shield') Object.assign(p, { barrier: 3, blocks: 1 })
      }
      race.step()
      if (p.stun || p.mini) break
    }
    assert.ok(warned)
    assert.equal(p.stun, action === 'hit' ? MEGA_STUN : 0)
    assert.equal(p.mini, action === 'jump' ? DRIFT_TIME : 0)
    if (action === 'shield') assert.ok(race.events.some(([e]) => e === 'shatter'))
    assert.equal(p.stats.hits + p.stats.backfires, 0)
    if (action === 'jump') {
      assert.equal(p.miniStage, 2)
      tick(race, 24)
      assert.equal(race.events.filter(([e]) => e === 'burst').length, 1)
      assert.ok(p.v > topSpeed(p) + 10)
    }
  }
})

test('Jumping over another kart’s mega shot also awards the burst only at Vesper Station', () => {
  for (const id of [theme, 'midnight-transit']) {
    const track = straightTrack(14, { theme: id })
    const race = new Race(track, [pilot, { ...pilot, id: 2 }])
    const [p, shooter] = race.racers
    race.time = 10
    Object.assign(p, { d: 220, x: 0 })
    Object.assign(shooter, { d: 190, x: 0 })
    race.launchShot(shooter, 'mega')
    setKeys(p, KEY.JUMP)
    tick(race, 22)
    assert.equal(p.stun, 0)
    assert.equal(p.miniStage, id === theme ? 2 : 0)
  }
})

test('One carrier on average per race with variation across heats, independent of lap count', () => {
  for (const t of tracks) for (const [roll, n] of [[0, 0], [0.125, 1], [0.874, 1], [0.875, 2]]) {
    const plan = flightPlan(t, () => roll)
    assert.equal(plan.filter(o => o.large).length, n)
    assert.ok(plan.some(o => !o.large))
    for (const flight of plan) {
      assert.ok(flight.d > 0 && flight.d < t.raceLength)
      assert.ok(!t.section(flight.d).tube)
      assert.equal(flight.model, flight.large ? 1 : 2, 'Hammerhead and Badger stay fixed across heats')
      if (flight.large) assert.equal(!!flight.raid, t.course.name !== 'Ovalbumin Oval')
      if (!flight.raid) continue
      assert.ok(flight.large)
      for (const b of bombRun(t, { ...flight, cross: 5 })) {
        assert.ok(t.sheets.some(([a, end]) => b.d - b.radius >= a && b.d + b.radius <= end))
        assert.ok(!t.section(b.d).slide && !t.section(b.d).tube)
        assert.ok(t.station.cannons.every(g => Math.abs(g.d - b.d) > 100))
      }
    }
  }
})

test('2CIE keeps the oncoming bomber clear of the rising road and jumping racers', () => {
  // Saved game course from the RCSB importer, 2CIE chain A, Medium with 90% bends.
  const course = JSON.parse(readFileSync(new URL('vesper-2cie.json', import.meta.url), 'utf8'))
  const track = new Track(customSlot, course, 1, 100, 90)
  const pass = flightPlan(track, () => 0.5).find(f => f.raid)
  assert.ok(pass)
  const center = track.frame(pass.d)
  const ship = new Object3D(), inverse = new Quaternion(), local = new Vector3()
  placeCarrier(ship, center, pass, 0)
  assert.ok(ship.getWorldDirection(local).dot(center.forward) < -0.99)
  const bombs = bombRun(track, { ...pass, cross: 5 })
  assert.equal(bombs.length, 3)
  for (const b of bombs) assert.equal(b.height, pass.height)

  // Sample both edges and the center independently of the flight planner.
  const points = []
  for (const [i, frame] of track.frames.entries()) {
    if (i % 2 || frame.pos.distanceToSquared(center.pos) > 500 ** 2) continue
    for (const x of [-frame.span, 0, frame.span]) {
      const { pos, up } = track.frame(i * track.step, frame.offset + x)
      points.push(pos, pos.clone().addScaledVector(up, 11))
    }
  }
  const hull = new Box3(new Vector3(-40, -14, -69), new Vector3(40, 14, 58))
  for (let i = -10 * carrierFlight.lead; i <= 10 * carrierFlight.lead; i++) {
    placeCarrier(ship, center, pass, i / 10)
    inverse.copy(ship.quaternion).invert()
    for (const p of points) {
      if (p.distanceToSquared(ship.position) > 110 ** 2) continue
      local.copy(p).sub(ship.position).applyQuaternion(inverse)
      assert.ok(hull.distanceToPoint(local) > 5, 'Hammerhead must clear the jump by at least 5 m')
    }
  }
})

test('A carrier drops in reverse driving order. The same side stays open at all three targets', () => {
  for (const width of [75, 100, 125]) for (const side of [-1, 1]) {
    const track = new Track(mog.index, mog.course, 1, width)
    const cross = 17
    const bombs = bombRun(track, { d: 6164, side, cross })
    assert.equal(bombs.length, 3)
    assert.ok(bombs[0].d > bombs[1].d && bombs[1].d > bombs[2].d)
    const p = { d: bombs[2].d - 78, v: 50, yaw: 0, shield: 0, testosterone: 0 }
    const race = { station: { bombs }, time: bombs[2].hit - 1.1, track }
    const lane = bombLane(race, p, 0)
    assert.equal(Math.sign(lane), -side)
    assert.equal(bombLane(race, p, lane), undefined)
    for (const b of bombs) {
      assertClose(b.d, 6164 - RAID_SPEED * (b.drop - cross))
      assertClose(b.hit - b.drop, FALL_SECONDS)
      assert.equal(bombRadius(b, b.hit - STEP), 0)
      assert.equal(bombRadius(b, b.hit + 0.2), b.radius)
      assert.equal(bombRadius(b, b.hit + BLAST_SECONDS), 0)
      assert.ok(Math.abs(lane - b.x) > b.radius + 1)
      assert.ok(Math.abs(lane - track.sample(b.d, 'offset')) < track.sample(b.d, 'span') - 1)
    }
  }
})

test('The three impacts reach the pack at all race speeds and use a shared clock on late clients', () => {
  const track = straightTrack(40, { theme, sheets: [[1, 30]] })
  track.items = []
  for (const speed of [0, 1, 2]) {
    const race = new Race(track, [pilot], () => 0.5, speed)
    const p = race.racers[0]
    const flight = race.station.plan.find(f => f.raid)
    race.station.plan = [flight]
    race.time = 10
    Object.assign(p, { d: flight.d - 185, x: 0, v: topSpeed(p) })
    setKeys(p, KEY.GAS)
    race.step()
    const [pass] = race.station.passes
    const bombs = race.station.bombs
    assert.equal(bombs.length, 3)
    assert.ok(pass.over > pass.cross)
    for (const b of bombs) {
      const arrival = race.time + (b.d - p.d) / p.v
      assert.ok(arrival > b.hit && arrival < b.hit + BLAST_SECONDS)
    }
    const client = new ClientRace(track, [pilot], p.id)
    client.receive(JSON.parse(JSON.stringify(race.snapshot())), 0)
    assert.deepEqual(client.station.bombs, bombs)
    assert.equal(client.station.dock, 1, 'Ironwatch')
    assert.equal(client.station.passes[0].over, pass.over)
    tick(race, Math.ceil(8 / STEP))
    assert.equal(race.station.bombs.length, 0)
    assert.equal(race.events.filter(([kind]) => kind === 'blast').length, 1)
    assert.equal(p.stats.hits + p.stats.backfires, 0)
  }
})

test('Bomb contact sweeps a fast kart once per driver, after landing, and keeps hit records off the wire', () => {
  const { track, race, p } = range()
  race.station.plan = []
  const b = { d: p.d, x: 0, hit: race.time + 0.2, radius: 5 }
  race.station.bombs = [b]
  Object.assign(p, { from: b.d - 9, d: b.d + 9, fromX: -6, x: 6 })
  assert.equal(bombContact(race, p), false)
  race.time += 0.6
  assert.equal(bombContact(race, p), true)
  assert.equal(bombContact(race, p), false)
  assert.equal(bombContact(race, { ...p, id: 2 }), true)
  assert.equal(bombContact(race, { ...p, id: 3, fromX: 6 }), false)
  assert.ok(!('struck' in race.snapshot().station.bombs[0]))
})

test('An active blast causes a mega tumble, respects protection and cannot eat a second shield charge', () => {
  for (const defense of [{}, { barrier: 3, blocks: 2 }, { shield: 1 }, { testosterone: 1 }, { auto: 1 }]) {
    const { race, p } = range()
    race.station.plan = []
    race.station.bombs = [{ d: p.d, x: p.x, hit: race.time - 0.5, radius: 6 }]
    Object.assign(p, defense)
    race.step()
    assert.equal(p.stun, Object.keys(defense).length ? 0 : MEGA_STUN)
    if (defense.barrier) {
      tick(race, 4)
      assert.equal(p.blocks, 1)
      assert.equal(p.stats.shieldSaves, 1)
    }
  }
})

test('A breakaway CPU does not call in a low pass before the human pack arrives', () => {
  const { race, p } = range()
  race.racers.push({ ...p, id: 2, bot: true, d: p.d + 140 })
  race.station.plan = [{ large: false, side: 1, d: p.d + 200, along: 50 }]
  race.station.update(race)
  assert.equal(race.station.passes.length, 0)
  p.d += 100
  race.time += 2
  race.station.update(race)
  assert.equal(race.station.passes.length, 1)
  assertClose(race.station.passes[0].cross - race.time, 60 / p.v)
})

test('Late clients share flybys, charge times and upstream motion across network ticks and pause', () => {
  const { race, track, p } = range()
  race.station.plan = [{ large: true, side: 1, d: p.d + 180, along: 30 }]
  tick(race, 68)
  const packet = JSON.parse(JSON.stringify(race.snapshot()))
  const client = new ClientRace(track, [pilot], p.id)
  client.receive(packet, 0)
  assert.deepEqual(client.station.passes, race.station.passes)
  assert.ok(client.station.passes.length && client.station.volleys.length)
  const s = client.shots[0], before = { ...s }
  assert.equal(s.gun, race.shots[0].gun)
  client.setPaused(true, 0)
  client.animate(10, STEP, KEY.GAS)
  assert.deepEqual(s, before)
  client.setPaused(false, 10)
  client.animate(30, STEP, KEY.GAS)
  race.step()
  assertClose(s.d, race.shots[0].d, 0.006)
  assertClose(s.x, race.shots[0].x, 0.006)
})
