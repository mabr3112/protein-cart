import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ClientRace } from '../public/client-race.js'
import { courses } from '../public/circuits.js'
import { Track, RAMP_LENGTH, RAMP_RISE } from '../public/track.js'
import { AIR_TIME, canSlam, giveItem, JUMP_HEIGHT, jumpHeight, jumpProgress, KEY, moveKart, Race, setKeys,
  slamProgress, SLAM_RADIUS, STEP, topSpeed, wallHeight } from '../public/race.js'
import { assertClose, straightTrack, tap, tick } from './race-helpers.js'

const track = straightTrack(20, {
  name: 'Sheets', sheets: [[2, 6], [9, 12], [13, 15], [17, 19]], traits: 'F-FYW--W-YF---W----Y',
})
const ramps = track.items.filter(o => o.kind === 'ramp')
const [ramp] = ramps
function start(count = 1) {
  const race = new Race(track, Array.from({ length: count }, (_, i) => ({ id: i + 1, car: 0 })))
  race.time = 1
  return race
}
function launch(race, p = race.racers[0], site = ramp) {
  Object.assign(p, { d: site.d - 0.1, x: site.x, v: topSpeed(p), keys: KEY.GAS })
  race.step()
  assert.equal(p.ramp, site.ca)
}
function peak(race, p = race.racers[0]) {
  while (p.jump && jumpProgress(p) < 0.5) race.step()
  assert.ok(canSlam(p))
}
function slam(p) {
  tap(p, KEY.JUMP, KEY.GAS)
  assert.ok(p.slamHeight)
}

test('Each ordinary sheet gets one ramp at its first F, Y or W, clear of item boxes', () => {
  const lanes = new Set()
  assert.deepEqual(ramps.map(o => o.ca), [3, 10, 15])
  assert.equal(new Track(2, { ...track.course, traits: undefined }).items.some(o => o.kind === 'ramp'), false)
  for (const [i, source] of courses.entries()) {
    const road = new Track(i)
    const sites = road.items.filter(o => o.kind === 'ramp')
    const expected = source.sheets.filter(([a]) => !road.slides.some(s => s.first === a)).map(([a, b]) =>
      road.residues.findIndex((_, i) => i >= a - 1 && i < b && 'FYW'.includes(source.traits[i])) + 1)
    assert.deepEqual(sites.map(o => o.ca), expected.filter(Boolean), source.name)
    for (const site of sites) {
      assert.equal(site.d, road.residues[site.ca - 1])
      assert.ok(site.halfWidth < road.sample(site.d, 'span'))
      lanes.add(Math.sign(site.x))
      for (let d = site.d - RAMP_LENGTH; d <= site.d; d += 0.5) {
        const distance = Math.abs(site.x - road.sample(d, 'offset'))
        const span = road.sample(d, 'span')
        assert.ok(distance <= span * 0.6 + 1e-8 && distance + site.halfWidth <= span + 1e-8)
      }
      assert.ok(!road.items.some(o => o.kind === 'box' && o.ca === site.ca))
    }
  }
  assert.ok(lanes.has(-1) && lanes.has(1))
})

test('Sheet lanes vary without depending on the theme or player', () => {
  const positions = road => road.items.filter(o => o.kind === 'ramp').map(o => o.x)
  assert.equal(new Set(positions(track)).size, ramps.length)
  const other = new Track(2, { ...track.course, theme: 'orchid-flood' })
  assert.deepEqual(positions(track), positions(other))
})

test('Only driving up the wedge launches a free, higher jump and forward boost', () => {
  assert.equal(track.rampLift(ramp.d - RAMP_LENGTH / 2, ramp.x), RAMP_RISE / 2)
  const race = start(3)
  const [p, beside, above] = race.racers
  for (const q of [beside, above]) Object.assign(q, { d: ramp.d - 0.1, v: topSpeed(q), keys: KEY.GAS })
  beside.x = ramp.x + ramp.halfWidth + 0.1
  above.x = ramp.x
  above.jump = AIR_TIME / 2
  const charge = p.charge
  launch(race)
  assert.ok(p.v > beside.v && p.pad > 0 && p.charge >= charge)
  assert.ok(p.jump > AIR_TIME && jumpHeight(p) >= RAMP_RISE)
  assert.equal(beside.ramp, 0)
  assert.equal(above.ramp, 0)
  assert.equal(track.rampLift(ramp.d - 1, beside.x), 0)
  assert.equal(race.hidden.size, 0)
  peak(race)
  assert.ok(jumpHeight(p) > 2 * JUMP_HEIGHT)
  tick(race, 45)
  assert.ok(!p.ramp && !p.jump && !p.slamHeight && !race.walls.length)
})

test('A held, early, late or ordinary Jump never triggers a slam', () => {
  const race = start(), [p] = race.racers
  launch(race)
  setKeys(p, KEY.JUMP)
  peak(race)
  setKeys(p, KEY.JUMP)
  assert.ok(!p.slamHeight)
  setKeys(p, 0)
  while (canSlam(p)) race.step()
  setKeys(p, KEY.JUMP)
  assert.ok(!p.slamHeight)
  tick(race, 40)
  assert.ok(!p.jump && !p.ramp)
  setKeys(p, 0)
  setKeys(p, KEY.JUMP)
  tick(race, 22)
  assert.ok(p.jump && !canSlam(p))
  setKeys(p, 0)
  setKeys(p, KEY.JUMP)
  tick(race, 30)
  assert.ok(!p.jump && !race.walls.length && !race.events.some(([kind]) => kind === 'slam'))
})

test('The 280 ms slam window uses seconds, even at different speeds, frame rates and gravity', () => {
  for (const gravity of [0, 5]) {
    const race = start()
    const [p] = race.racers
    p.gravity = gravity
    launch(race)
    const peakTime = p.slamIn
    const opening = peakTime - 0.14
    for (const [v, frames] of [[0, 12], [50, 24], [95, 48]]) {
      const kart = { ...p, v, keys: 0 }
      for (let i = 0; i < frames; i++) moveKart(kart, track, (opening - 0.001) / frames)
      assert.ok(!canSlam(kart))
      moveKart(kart, track, 0.001)
      assert.ok(canSlam(kart))
      moveKart(kart, track, 0.14)
      assertClose(slamProgress(kart), 0.5)
      assertClose(jumpProgress(kart), 0.5)
      moveKart(kart, track, 0.14)
      assert.ok(canSlam(kart))
      moveKart(kart, track, 0.001)
      assert.ok(!canSlam(kart))
    }
  }
})

test('Starting or ending Centrifuge cannot move an open slam window', () => {
  for (const heavy of [false, true]) {
    const race = start(2), [p, rival] = race.racers
    p.gravity = heavy ? 5 : 0
    launch(race)
    while (!canSlam(p)) race.step()
    const before = p.slamIn
    if (heavy) p.gravity = STEP
    else {
      giveItem(rival, 'gravity')
      race.useItem(rival)
    }
    race.step()
    assert.equal(!!p.gravity, !heavy)
    assertClose(p.slamIn, before - STEP)
    assert.ok(canSlam(p))
  }
})

test('The dive keeps speed, boosts on touchdown and hits only rivals in the rear semicircle below it', () => {
  const race = start(8)
  const [p, below, behind, ahead, far, wide, flying, bubble] = race.racers
  launch(race)
  peak(race)
  const speed = p.v, height = jumpHeight(p)
  slam(p)
  assertClose(jumpHeight(p), height)
  tick(race, 8)
  assert.ok(p.jump && !race.walls.length)
  assert.equal(p.v, speed)
  const site = p.d + speed * STEP
  Object.assign(below, { d: site, x: p.x })
  Object.assign(behind, { d: site - SLAM_RADIUS + 0.1, x: p.x, jump: AIR_TIME / 2 })
  Object.assign(ahead, { d: site + 0.1, x: p.x - 4 })
  Object.assign(far, { d: site - SLAM_RADIUS - 0.1, x: p.x + 4 })
  Object.assign(wide, { d: site - 9, x: p.x + 9 })
  Object.assign(flying, { d: site - 4, x: p.x, jump: 0.6, landingSpeed: 36 })
  Object.assign(bubble, { d: site - 5, x: p.x - 4 })
  giveItem(bubble, 'shield')
  race.step()
  assert.equal(p.v, speed + 8)
  assert.equal(p.slamBoost, 1)
  assert.ok(!p.jump && !p.ramp && !p.slamHeight && !p.hop)
  assert.deepEqual(race.racers.filter(q => q.hit).map(q => q.id), [below.id, behind.id])
  assert.equal(bubble.blocks, 2)
  assert.deepEqual(race.events.filter(([kind]) => kind === 'slamHit'), [['slamHit', 2, 1], ['slamHit', 3, 1]])
  assert.equal(race.walls.length, 1)
  assert.equal(race.walls[0].d, site - 10)
})

test('Slam protection starts on the dive, works for simultaneous landings and expires one second later', () => {
  const race = start(2)
  const [a, b] = race.racers
  for (const p of [a, b]) Object.assign(p, { d: ramp.d - 0.1, x: ramp.x + (p === a ? -1 : 1), v: 50, keys: KEY.GAS })
  race.step()
  peak(race)
  slam(a)
  slam(b)
  giveItem(a, 'shield')
  race.impact(a, { kind: 'slam', owner: b.id })
  tick(race, 9)
  assert.equal(race.walls.length, 1)
  assert.deepEqual(race.racers.map(p => [p.stats.slams, p.hit]), [[1, 0], [1, 0]])
  assert.equal(a.blocks, 3)
  tick(race, 59)
  race.impact(b, { kind: 'slam', owner: a.id })
  assert.equal(b.hit, 0)
  race.step()
  assert.equal(b.slamBoost, 0)
  race.impact(b, { kind: 'slam', owner: a.id })
  assert.ok(b.hit)
})

test('A slam clears a dropped lipid at touchdown and crosses a natural slick at speed', () => {
  const race = start(2)
  const [p, rival] = race.racers
  launch(race)
  peak(race)
  slam(p)
  tick(race, 8)
  const before = p.v
  race.slicks.push({ d: p.d + 0.2, x: p.x, owner: rival.id, until: race.time + 10 })
  race.step()
  assert.ok(p.slamBoost && p.v > before && !p.slip)
  assert.equal(race.slicks.length, 0)
  assert.equal(rival.stats.slicks, 0)
  assert.ok(race.events.some(([type]) => type === 'lipidBreak'))

  const road = straightTrack(8, { traits: '---V----' })
  const natural = new Race(road, [{ id: 1, car: 0 }])
  const { d, x } = road.items.find(o => o.kind === 'lipid')
  const kart = natural.racers[0]
  Object.assign(kart, { d, x, v: 60, slamBoost: 0.5 })
  natural.collect(kart, d - 1)
  assert.ok(!kart.slip && kart.v === 60)
  kart.slamBoost = 0
  natural.collect(kart, d - 1)
  assert.ok(kart.slip && kart.v < 60)
})

test('A protected landing breaks temporary walls and passes proline at speed', () => {
  for (const kind of ['slam', 'c14']) {
    const race = start()
    const [p] = race.racers
    launch(race)
    peak(race)
    slam(p)
    tick(race, 8)
    const before = p.v
    race.walls.push({ d: p.d + 0.2, kind, until: race.time + 10 })
    race.step()
    assert.ok(p.v > before && !p.hop && !p.hit)
    assert.ok(race.events.some(([type]) => type === 'wallBreak'))
    assert.equal(race.walls.length, 1)
    assert.equal(race.walls[0].d, p.d - 10)
  }
  const road = straightTrack(20, { traits: '---P----------------' })
  const race = new Race(road, [{ id: 1, car: 0 }])
  const [p] = race.racers
  const wall = road.items.find(o => o.kind === 'proline')
  Object.assign(p, { d: wall.d, v: 60, slamBoost: 0.5 })
  race.collect(p, wall.d - 0.5)
  assert.ok(p.v === 60 && !p.hop)
  assert.equal(race.events.at(-1)[0], 'wallBreak')
  p.slamBoost = 0
  race.collect(p, wall.d - 0.5)
  assert.ok(p.hop && p.v < 60)
})

test('One wall per sheet rises across every lane, can be jumped and expires at 30 s', () => {
  const race = start(2), [p, q] = race.racers
  launch(race)
  peak(race)
  slam(p)
  tick(race, 9)
  const [wall] = race.walls
  assert.equal(wall.until, race.time + 30)
  assert.equal(wallHeight(track, wall, race.time), 0)
  tick(race, 7)
  assert.ok(wallHeight(track, wall, race.time) > 0 && wallHeight(track, wall, race.time) < track.level.proline)
  tick(race, 8)
  assert.equal(wallHeight(track, wall, race.time), track.level.proline)
  for (const fraction of [-1, 0, 1]) {
    Object.assign(q, { d: wall.d, x: track.sample(wall.d, 'span') * fraction, v: 50, jump: AIR_TIME / 2, hop: 0 })
    race.collect(q, wall.d - 1)
    assert.equal(q.v, 50)
    q.jump = 0
    race.collect(q, wall.d - 1)
    assert.ok(q.v < 50 && q.hop)
  }
  tick(race, 30)
  launch(race, q)
  peak(race, q)
  slam(q)
  tick(race, 9)
  assert.equal(race.events.filter(([kind]) => kind === 'slam').length, 2)
  assert.deepEqual(race.walls, [wall])
  tick(race, Math.round((wall.until - race.time) / STEP) - 1)
  assert.equal(race.walls.length, 1)
  race.step()
  assert.ok(!race.walls.length)
  race.landSlam(p, ramp.ca, 9)
  assert.ok(!race.walls.length)
  race.landSlam(p, ramps[1].ca, 9)
  assert.equal(race.walls.length, 1)
})

test('Host and client share the gravity-adjusted apex, dive, wall and expiry across reconnects', () => {
  const race = start(2), [p, rival] = race.racers
  const lineup = race.racers.map(({ id, car }) => ({ id, car }))
  const client = new ClientRace(track, lineup, p.id)
  launch(race)
  tick(race, 9)
  giveItem(rival, 'gravity')
  race.useItem(rival)
  peak(race)
  assert.ok(p.gravity && jumpHeight(p) < 9)
  client.receive(race.snapshot(), 0)
  assert.ok(canSlam(client.racers[0]))
  assertClose(client.racers[0].slamIn, p.slamIn, 0.001)
  assertClose(jumpProgress(client.racers[0]), jumpProgress(p), 0.002)
  slam(p)
  tick(race, 3)
  client.receive(race.snapshot(), 50)
  assert.ok(client.racers[0].slamHeight && !canSlam(client.racers[0]))
  assertClose(jumpHeight(client.racers[0]), jumpHeight(p), 0.02)
  tick(race, 6)
  race.snapshot()
  const late = new ClientRace(track, lineup, 0)
  late.receive(race.snapshot(), 150)
  assert.equal(late.walls.length, 1)
  assertClose(late.walls[0].until, race.walls[0].until, 0.006)
  assert.ok(!late.racers[0].slamHeight && !late.racers[0].ramp)
  assert.equal(late.racers[0].slamBoost, 1)
  tick(race, 1800)
  late.receive(race.snapshot(), 30150)
  assert.ok(!late.walls.length)
})
