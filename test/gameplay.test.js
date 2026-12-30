import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { molecules } from '../public/assets/chemistry.js'
import { racerModel, rivals } from '../public/rivals.js'
import { rng } from '../public/random.js'
import { Track } from '../public/track.js'
import { ClientRace } from '../public/client-race.js'
import { AIR_TIME, boostLevel, BOOST_UNIT, buffers, cars, COUNTDOWN, defaultTuning, difficulties, DRIFT_LENGTH, drive, FINISH_FLIGHT, finishSpeed, FLYOVER, jets, jumpHeight,
  KART_SCALE, KEY, launchPower, LONG_DRIFT, MAX_LIPIDS, moveKart, newDriver, Race, setKeys, STEP, topSpeed, turbo, unpack } from '../public/race.js'
import { assertClose, straightTrack, tap, tick } from './race-helpers.js'

const lyz = new Track(0)
// Leave the first five positions open for curb and recovery tests. A
// 100% loop fixture would now have rails along the entire backbone.
const straight = straightTrack(18, { sheets: [[6, 18]] })
const player = { id: 1, car: 0, jet: 0, buffer: 0 }
const advance = (p, frames, track = straight) => {
  for (let i = 0; i < frames; i++) drive(p, track, STEP)
}

test('The flyover precedes the three counts and ignores early input without losing held gas', () => {
  const race = new Race(straight, [player])
  const [p] = race.racers
  for (let i = 0; i < FLYOVER / STEP; i++) {
    tap(p, KEY.BOOST | KEY.JUMP | KEY.DROP, KEY.GAS)
    race.step()
    assert.ok(!p.v && !p.jumpTap && !p.dropTaps && p.startPower === null)
  }
  assert.equal(race.snapshot().time, -3)
  tick(race, COUNTDOWN / STEP)
  assert.equal(race.time, 0)
  race.step()
  assert.ok(p.v > 0 && !p.jump && !p.boosting && !p.startPower)
})

test('A finisher and a spectator see the whole departure before switching to a live kart', () => {
  const entries = [player, { ...player, id: 2 }]
  const race = new Race(straight, entries)
  const views = [player.id, null].map(id => new ClientRace(straight, entries, id))
  const show = () => {
    const snapshot = race.snapshot()
    for (const view of views) view.receive(snapshot, race.time * 1000)
    return snapshot
  }
  race.time = 10
  const [first, last] = race.racers
  Object.assign(first, { d: straight.length - 0.4, v: 46, keys: KEY.GAS })
  show()
  race.step()
  assert.deepEqual(show().events, [['finish', first.id]])
  const time = first.finish
  assert.ok(time > 10 && time < 10 + STEP)
  assert.equal(boostLevel(first, race.time), 1)
  assert.ok(first.v > 45 && finishSpeed(first, 0) === first.v)
  assert.ok(finishSpeed(first, 1) > first.v)
  for (const view of views) assert.ok(view.watching && view.focus === first.id)
  while (race.time + STEP < time + FINISH_FLIGHT) race.step()
  show()
  for (const view of views) assert.equal(view.focus, first.id)
  race.step()
  assert.deepEqual(show().events, [])
  for (const view of views) assert.equal(view.focus, last.id)
  assert.equal(first.finish, time)
  assert.equal(first.d, straight.length)
  assert.equal(boostLevel(first, race.time), 0)
  assert.ok(!race.done)
  Object.assign(last, { d: straight.length - 0.1, v: 50, keys: KEY.GAS })
  race.step()
  const lateViewer = new ClientRace(straight, entries, null)
  lateViewer.receive(race.snapshot(), race.time * 1000)
  assert.ok(last.finish && !race.done)
  assert.equal(lateViewer.focus, last.id)
})

test('Even the final or solo pilot flies away before scoring, without extending the race cutoff', () => {
  for (const late of [false, true]) {
    const entries = late ? [player, { ...player, id: 2 }, { ...player, id: 3 }] : [player]
    const race = new Race(straight, entries)
    const [p, trailing, winner] = race.racers
    race.time = 20
    if (late) {
      Object.assign(winner, { d: straight.length - 0.1, v: 45, keys: KEY.GAS })
      race.step()
      race.snapshot()
      race.time = race.endAt - STEP
      Object.assign(trailing, { d: straight.length - 1, x: 5, v: 45, keys: KEY.GAS })
    }
    Object.assign(p, { d: straight.length - 0.2, v: 45, keys: KEY.GAS })
    race.step()
    const time = p.finish
    assert.ok(time && !race.done)
    for (let i = 0; i < 2 / STEP && !race.done; i++) race.step()
    assert.ok(race.done && race.time >= time + FINISH_FLIGHT && race.time < time + FINISH_FLIGHT + 2 * STEP)
    assert.equal(p.finish, time)
    if (late) assert.equal(trailing.finish, 0)
    assert.deepEqual(race.events, [['finish', p.id]])
  }
})

test('Launch timing scales the first second of acceleration and keeps the starting cell', () => {
  // Use real countdown ticks on both boundaries including one tick too early.
  for (const [tapAt, power] of [[null, null], [121, -1], [120, 0.25], [105, 0.625], [90, 1],
    [75, 0.625], [60, 0.25], [54, 0.15], [45, 0], [36, -0.6], [30, -1], [1, -1]]) {
    const race = new Race(straight, [player])
    race.time = -COUNTDOWN
    const [p] = race.racers
    for (let n = 180; n > 0; n--) {
      if (n === tapAt) setKeys(p, KEY.GAS | KEY.BOOST)
      setKeys(p, KEY.GAS)
      race.step()
      assert.equal(Math.abs(p.d), 0)
      assert.equal(p.charge, BOOST_UNIT)
    }
    assert.equal(race.time, 0)
    assert.equal(turbo(p), power > 0)
    assertClose(boostLevel(p), Math.max(0, power))
    const state = unpack(race.snapshot().racers[0])
    if (power === null) assert.equal(state.startPower, null)
    else assertClose(state.startPower, power)
    tick(race, 60)
    const burst = tapAt === 90 ? 38 * STEP * 32 : 0
    const speed = cars[0].launch * (1 + 0.8 * power) + burst
    assertClose(p.v, speed, 1e-6)
    assert.ok(!turbo(p) && p.charge === BOOST_UNIT + 60)
    race.step()
    const change = speed > topSpeed(p) ? -24 : cars[0].launch
    assertClose(p.v, speed + change * STEP, 1e-6)
  }
})

test('The first tap wins for each driver, holding through GO never spends charge, and a fresh tap does', () => {
  const race = new Race(straight, [player, { ...player, id: 2 }])
  race.time = -COUNTDOWN
  const [early, timed] = race.racers
  const held = KEY.GAS | KEY.BOOST
  for (let n = 180; n > 0; n--) {
    setKeys(early, n % 2 ? KEY.GAS : held)
    setKeys(timed, n <= 90 ? held : KEY.GAS)
    race.step()
  }
  const client = new ClientRace(straight, [player, { ...player, id: 2 }], 2)
  race.step()
  client.receive(race.snapshot(), 0)
  for (let n = 1; n <= 6; n++) {
    setKeys(timed, held)
    race.step()
    const predicted = client.animate(1000 * n * STEP, STEP, held)
    assertClose(predicted.v, timed.v, 0.01)
    assert.ok(turbo(predicted))
  }
  assert.ok(early.v < cars[0].launch * STEP * 7 && early.v < timed.v)
  assert.equal(early.charge, timed.charge)
  assert.equal(timed.charge, BOOST_UNIT + 7)
  setKeys(timed, KEY.GAS)
  setKeys(timed, held)
  race.step()
  assert.ok(timed.boosting && timed.charge === 8)
})

test('Only the center tick earns the strongest launch, and the ramp is symmetric', () => {
  for (let n = 1; n <= 30; n++) {
    assert.ok(launchPower(1.5 + n * STEP) < launchPower(1.5 + (n - 1) * STEP))
    assertClose(launchPower(1.5 + n * STEP), launchPower(1.5 - n * STEP))
  }
})

test('A launch uses the stage II burst only on the inclusive 1.4–1.6 second window', () => {
  for (const ticks of [83, 84, 90, 96, 97]) {
    const race = new Race(straight, [player])
    race.time = -ticks * STEP
    const [p] = race.racers
    setKeys(p, KEY.BOOST)
    tick(race, ticks)
    const perfect = ticks >= 84 && ticks <= 96
    assert.equal(race.time, 0)
    assert.equal(p.miniStage, perfect ? 2 : 0)
    assert.equal(p.mini, perfect ? 0.64 : 0)
    assert.equal(race.events.some(e => e[0] === 'burst'), perfect)
    assert.equal(p.charge, BOOST_UNIT)
  }
})

test('Isoleucine loads a shared, capped inventory. Each tap drops one slick, even when held', () => {
  const track = new Track(2, { ...straight.course, traits: '---IIII-----------' })
  const race = new Race(track, [player, { ...player, id: 2 }])
  race.time = 1
  const [p, q] = race.racers
  const items = track.items.filter(o => o.kind === 'lipidPickup')
  assert.equal(items.length, 4)
  for (const o of items) {
    for (const kart of [p, q]) {
      Object.assign(kart, { d: o.d, x: o.x })
      race.collect(kart, o.d - 0.05)
      assert.equal(kart.slip, 0)
    }
  }
  assert.equal(p.lipids, MAX_LIPIDS)
  assert.equal(q.lipids, 1)
  q.d = p.d - 40
  for (let i = 0; i < 80; i++) {
    setKeys(p, KEY.DROP)
    race.step()
  }
  assert.equal(p.lipids, MAX_LIPIDS - 1)
  assert.equal(race.slicks.length, 1)
  assert.ok(race.slicks[0].d < p.d)
  const client = new ClientRace(track, [player, { ...player, id: 2 }], 2)
  client.receive(race.snapshot(), 0)
  assert.equal(client.racers[0].lipids, p.lipids)
  assert.equal(client.slicks[0].kind, 'lipid')
  assertClose(client.slicks[0].x, p.x, 0.01)
  setKeys(p, 0)
  tap(p, KEY.DROP)
  race.step()
  assert.equal(race.slicks.length, 2)
  race.time += 11
  race.step()
  assert.equal(race.slicks.length, 0)
})

test('Dropped lipids spare the owner and jumps, and vanish even when a protected rival crosses the seam', () => {
  for (const h of lyz.helices.slice(0, 2)) {
    const race = new Race(lyz, [player, { ...player, id: 2 }])
    const [p, q] = race.racers
    const edge = Math.PI * h.radius
    Object.assign(p, { d: h.start + 24, x: edge - 0.5, lipids: 1 })
    race.time = 4
    race.dropLipid(p)
    const [slick] = race.slicks
    p.d = q.d = slick.d + 0.2
    q.x = -edge + 0.5
    const cross = kart => race.collect(kart, slick.d - 0.5)
    cross(p)
    q.jump = AIR_TIME / 2
    cross(q)
    assert.ok(!q.slip && !p.slip && race.slicks.length === 1)
    q.jump = 0
    cross(q)
    assert.ok(q.slip && q.vx && !race.slicks.length)
    assert.ok(race.events.some(([kind, id]) => kind === 'slickHit' && id === p.id))
    for (const effect of ['shield', 'auto']) {
      q.slip = 0
      q[effect] = 1
      race.slicks.push(slick)
      cross(q)
      assert.equal(q.slip, 0)
      assert.deepEqual(race.snapshot().slicks, [])
      q[effect] = 0
    }
  }
})

test('Race speed scales early acceleration while steering and jump timing stay the same', () => {
  for (const [speed, factor] of [0.7, 0.85, 1.05].entries()) {
    const race = new Race(straight, [player, { ...player, id: 2, bot: true }], Math.random, speed)
    const [p, bot] = race.racers
    const normal = newDriver(player, p.x, p.d)
    assertClose(topSpeed(p), topSpeed(normal) * factor * (speed === 2 ? 1 : 1.1))
    assert.equal(bot.speedFactor, factor)
    for (const keys of [KEY.GAS, KEY.GAS | KEY.RIGHT, KEY.GAS | KEY.LEFT | KEY.DRIFT,
      KEY.GAS | KEY.BOOST, KEY.GAS | KEY.JUMP, KEY.BRAKE]) {
      for (const kart of [p, normal]) {
        kart.x = kart.d = kart.vx = 0
        if (keys & KEY.DRIFT) kart.v = 25 * kart.speedFactor
        setKeys(kart, keys)
        advance(kart, 12)
      }
      assertClose(p.v, normal.v * factor)
      assertClose(p.d, normal.d * factor)
      assertClose(p.yaw, normal.yaw)
      assert.equal(p.turn, normal.turn)
      assert.equal(p.jump, normal.jump)
      assert.equal(p.boosting, normal.boosting)
    }
    const view = new ClientRace(straight, [player], player.id)
    view.receive(race.snapshot(), 0)
    assert.equal(topSpeed(view.racers[0]), topSpeed(p))
  }
})

test('Outside and ragged helices gain another 10% radius while tunnels stay unchanged', () => {
  const track = new Track(2, { ...straight.course, sheets: [[4, 8]], helices: [[11, 16]] })
  const [start, end] = track.sheets[0]
  assert.equal(track.trackWidth, 100)
  assertClose(2 * track.sample(150, 'span'), 12.7 * 1.3 * 1.05 * 1.1 * 1.3, 1e-6)
  assertClose(2 * track.sample(start + 14, 'span'), 19.8 * 1.5 * 1.05 * 1.1 * 1.3, 1e-6)
  assert.ok(2 * track.sample(end - 33, 'span') > 38 * 1.3)
  assert.ok(straight.frames.every(f => !f.guard))
  for (const h of lyz.helices) assert.equal(h.radius, (h.inside ? 10.8 * 1.1 : 7.6 * 1.1 * 1.2 * 1.1) * 1.3)
  for (const f of track.frames) if (f.tube === 1) assert.equal(f.span, Math.PI * f.radius)
})

test('Tunnel approaches on an imported backbone stay open through the lip', () => {
  const track = new Track(2, { ...straight.course, sheets: [], helices: [[3, 7], [11, 16]] })
  const h = track.helices.find(h => h.inside)
  const lip = h.start - h.enter
  // The preceding exit covers the first three exposed residues.
  assert.equal(track.sample(lip - 80, 'guard'), 1)
  assert.equal(track.sample(lip, 'guard'), 0)
  assert.equal(track.sample(h.start + 10, 'guard'), 0)
  assert.ok(track.frames.every(f => Math.abs(f.rise) < 1e-8))
})

test('Both blind edges stop outward slides, including boosts, jumps and player impacts', () => {
  const halfHull = 3.55 * KART_SCALE / 2
  for (const side of [-1, 1]) {
    // Both sides of this long crest have constant width up to the exit.
    const track = lyz, d = 3700
    const curb = at => track.sample(at, 'offset') + side * track.sample(at, 'span')
    assert.equal(track.sample(d, 'guard'), 1)
    const race = new Race(track, [player, { ...player, id: 2 }])
    const [p, q] = race.racers
    Object.assign(p, { d, x: curb(d), v: 70, boosting: 1, vx: side * 24, yaw: side * 0.5,
      shove: side * 16, jump: 0.3, keys: KEY.GAS | (side > 0 ? KEY.RIGHT : KEY.LEFT) })
    const boosted = topSpeed(p) + buffers[p.buffer].strength
    const predicted = { ...p }
    for (let n = 0; n < 25; n++) {
      drive(p, track, STEP)
      moveKart(predicted, track, STEP)
      assert.equal(predicted.x, p.x)
      assert.equal(predicted.v, p.v)
      assert.ok((curb(p.d) - p.x) * side >= halfHull - 1e-8 && !p.fall && !p.edge)
      assertClose(p.v, boosted * 0.9)
      assert.equal(p.shove, 0)
      // The wall stops the slide but doesn't align the kart to the road.
      if (!n) assert.equal(p.yaw * side, 0.28)
      if (!p.vx) assert.ok(p.yaw * side <= 0.28)
    }
    assert.ok(p.d > d + 27)
    Object.assign(q, { d: p.d, x: p.x - side * 1.7 })
    p.v = boosted
    race.bump()
    assertClose(p.v, boosted * 0.9)
    assert.ok((curb(p.d) - p.x) * side >= halfHull - 1e-8 && p.shove === 0)
    const x = p.x
    // At full boost a drift is needed to recover on the outside of this bend.
    setKeys(p, KEY.GAS | KEY.DRIFT | (side > 0 ? KEY.LEFT : KEY.RIGHT))
    advance(p, 36, track)
    assert.ok((x - p.x) * side > 0.35 && p.yaw * side < 0 && !p.fall)
  }
})

test('A released turn retains its heading and throttle alone runs off a bend', () => {
  const p = newDriver(player, 0, 0)
  p.v = 30
  setKeys(p, KEY.GAS | KEY.LEFT)
  advance(p, 3)
  setKeys(p, KEY.GAS)
  advance(p, 22)
  const { x, yaw } = p
  advance(p, 21)
  assert.ok(p.x < x - 0.38)
  assertClose(p.yaw, yaw, 0.001)
  const race = new Race(lyz, [player])
  race.time = 0
  setKeys(race.racers[0], KEY.GAS)
  for (let i = 0; i < 1200 && !race.racers[0].fall; i++) race.step()
  assert.ok(race.racers[0].fall)
  assert.equal(race.racers[0].turn, 0)
  assert.equal(race.racers[0].boosting, 0)
})

test('A wing can skim either curb, but a sustained or large overshoot still falls', () => {
  for (const sign of [-1, 1]) {
    const p = newDriver(player, 0, 120)
    p.v = topSpeed(p)
    p.keys = KEY.GAS
    p.x = sign * (straight.sample(p.d, 'span') + 1.15)
    advance(p, 90)
    assert.ok(!p.fall && !p.edge && p.d > 190 && p.v === topSpeed(p))
    p.x += sign * 0.4
    advance(p, 15)
    assert.ok(!p.fall)
    assertClose(p.edge, 0.25)
    advance(p, 5)
    assert.ok(p.fall && !p.edge)
    p.fall = 0
    p.x = sign * (straight.sample(p.d, 'span') + 3.1)
    advance(p, 1)
    assert.ok(p.fall)
  }
})

test('A small overshoot can be countersteered back onto the road even at full HEPES boost', () => {
  for (const sign of [-1, 1]) for (const boosting of [0, 1]) {
    const border = straight.sample(120, 'span')
    const p = newDriver({ ...player, buffer: 1 }, sign * border, 120)
    p.v = topSpeed(p) + boosting * buffers[1].strength
    p.boosting = boosting
    p.yaw = sign * 0.12
    p.vx = p.v * Math.sin(p.yaw)
    setKeys(p, KEY.GAS)
    advance(p, 7)
    let worst = 0
    for (let i = 0; i < 44; i++) {
      const correct = p.yaw * sign > -0.07
      setKeys(p, KEY.GAS | (correct ? sign > 0 ? KEY.LEFT : KEY.RIGHT : 0))
      advance(p, 1)
      worst = Math.max(worst, Math.abs(p.x) - border)
      assert.equal(p.fall, 0)
    }
    assert.ok(worst > 1.5 && !p.edge && Math.abs(p.x) < border)
  }
})

test('An inward slide gets a short recovery window, bounded by time and distance', () => {
  for (const sign of [-1, 1]) {
    const border = straight.sample(120, 'span')
    for (const [overshoot, ticks] of [[2.3, 27], [3.1, 1]]) {
      const p = newDriver(player, sign * (border + overshoot), 120)
      Object.assign(p, { yaw: -sign * 0.01, v: 50, keys: KEY.GAS })
      advance(p, ticks - 1)
      assert.equal(p.fall, 0)
      advance(p, 1)
      assert.ok(p.fall)
    }
  }
})

test('Client prediction never flashes a false fall during a last-moment recovery', () => {
  for (const fps of [30, 60, 144, 240]) {
    const lineup = [{ ...player, buffer: 1 }]
    const race = new Race(straight, lineup)
    const client = new ClientRace(straight, lineup, player.id)
    const [p] = race.racers
    const border = straight.sample(120, 'span'), v = topSpeed(p) + buffers[1].strength
    Object.assign(p, { d: 120, x: border, v, yaw: 0.12, vx: v * Math.sin(0.12), boosting: 1 })
    race.time = 1
    client.receive(race.snapshot(), 0)
    const input = s => KEY.GAS | (s > 0.11 && s < 0.43 ? KEY.LEFT : 0)
    let serverTick = 0, maxEdge = 0
    for (let f = 1; f <= fps * 0.65; f++) {
      const now = f / fps
      while ((serverTick + 1) * STEP < now - 1e-6) {
        setKeys(p, input(serverTick * STEP))
        race.step()
        maxEdge = Math.max(maxEdge, p.edge)
        if (++serverTick % 3 === 0) client.receive(race.snapshot(), serverTick * STEP * 1000)
      }
      const local = client.animate(now * 1000, 1 / fps, input(now - 1 / fps))
      assert.equal(local.fall, 0, 'False fall at ' + fps + ' Hz')
    }
    assert.ok(maxEdge > 0.32 && maxEdge < 0.44 && !p.fall && client.racers[0].x < border)
    p.x = border + 5
    race.step()
    client.receive(race.snapshot(), (serverTick + 1) * STEP * 1000)
    assert.ok(p.fall && client.racers[0].fall)
  }
})

test('A shifting glycine edge can pass under the kart without an instant reset', () => {
  const track = new Track(2, { ...straight.course, traits: '----G-------------' })
  const lane = -track.sample(track.residues[4], 'span') - 0.5
  for (const boost of [0, 1]) {
    const p = newDriver({ ...player, buffer: 1 }, lane, track.residues[4] - 29)
    p.v = topSpeed(p) + boost * buffers[1].strength
    p.boosting = boost
    p.keys = KEY.GAS
    let longest = 0
    while (p.d < track.residues[4] + 30) {
      drive(p, track, STEP)
      assert.equal(p.fall, 0)
      longest = Math.max(longest, p.edge)
    }
    assert.ok(longest > 0.1 && longest < 0.32)
    assert.equal(p.edge, 0)
    assert.equal(p.x, lane)
  }
})

test('Plasma Twin has the sharpest steering. Other jets trade steering for speed', () => {
  const rows = jets.map((jet, i) => {
    const p = newDriver({ ...player, jet: i }, 0, 0)
    p.v = 50
    setKeys(p, KEY.GAS | KEY.RIGHT)
    advance(p, 12)
    return { jet, speed: topSpeed(p), yaw: p.yaw }
  }).sort((a, b) => b.jet.handling - a.jet.handling)
  assert.equal(rows[0].jet.name, 'Plasma Twin')
  assert.equal(rows[0].jet.handling, 1.17)
  assert.equal(rows[0].jet.acceleration, 1)
  for (let i = 1; i < rows.length; i++) {
    assert.ok(rows[i].yaw < rows[i - 1].yaw)
    if (i > 1) assert.ok(rows[i].speed > rows[i - 1].speed)
  }
})

test('Boost softens steering over the same distance for every jet and tank', () => {
  for (const [jet] of jets.entries()) {
    function turn(buffer, boosted) {
      const p = newDriver({ ...player, jet, buffer }, 0, 0)
      p.v = topSpeed(p)
      if (boosted) p.v += buffers[buffer].strength
      setKeys(p, KEY.GAS | KEY.LEFT | (boosted ? KEY.BOOST : 0))
      // Interpolate at exactly 15 m, not the next tick at each speed.
      while (p.d < 15) {
        const { d, yaw, x } = p
        drive(p, straight, STEP)
        assert.ok(p.d > d)
        if (p.d >= 15) {
          const fraction = (15 - d) / (p.d - d)
          return { yaw: yaw + (p.yaw - yaw) * fraction, x: x + (p.x - x) * fraction }
        }
      }
    }
    const base = turn(0, false)
    if (jets[jet].name === 'Ironclad') {
      // The heaviest jet covers 15 m faster and has only 78% steering.
      assertClose(base.yaw, -0.109, 0.001)
      assertClose(base.x, -0.499, 0.005)
    } else assert.ok(base.yaw < -0.124 && base.x < -0.57)
    for (const [buffer] of buffers.entries()) {
      const boosted = turn(buffer, true)
      const ratio = boosted.yaw / base.yaw
      assert.ok(ratio > 0.57 && ratio < 0.82, String(ratio))
      assert.ok(boosted.x / base.x > 0.51 && boosted.x / base.x < 0.8)
    }
  }
})

test('A 75 ms steering tap stays gentle after release, including partial prediction frames', () => {
  for (const [buffer, tank] of buffers.entries()) {
    let reference
    for (const fps of [30, 60, 144, 240]) {
      const p = newDriver({ ...player, buffer }, 0, 0)
      p.v = topSpeed(p) + tank.strength
      p.boosting = 1
      for (const [key, duration] of [[KEY.RIGHT, 0.075], [0, 0.375]]) {
        setKeys(p, KEY.GAS | key)
        for (let t = 0; t < duration; t += 1 / fps) moveKart(p, straight, Math.min(1 / fps, duration - t))
      }
      reference ??= p.yaw
      assertClose(p.yaw, reference)
      assert.ok(p.yaw > 0.045 && p.yaw < 0.052 && p.turn < 0.001)
    }
  }
})

test('The wheel eases in and cannot turn the kart in place', () => {
  const p = newDriver(player, 0, 0)
  setKeys(p, KEY.LEFT)
  advance(p, 30)
  assert.equal(p.yaw, 0)
  setKeys(p, 0)
  advance(p, 30)
  p.v = topSpeed(p)
  setKeys(p, KEY.GAS | KEY.RIGHT)
  advance(p, 3)
  const initialYaw = p.yaw
  advance(p, 3)
  assert.ok(initialYaw > 0 && p.yaw > initialYaw * 2)
})

test('At default inertia reversals carry through three ticks and stacked boosts cap the turn rate', () => {
  for (const sign of [-1, 1]) {
    let cruise
    for (const extra of [{}, { boosting: 1 }, { boosting: 1, pad: 1, mini: 0.64, miniStage: 2 }]) {
      const p = newDriver({ ...player, buffer: 1 }, 0, 0)
      Object.assign(p, extra)
      p.v = topSpeed(p) + p.boosting * buffers[1].strength + p.pad * 20 + (p.mini ? 18.2 : 0)
      setKeys(p, KEY.GAS | (sign > 0 ? KEY.RIGHT : KEY.LEFT))
      advance(p, 12)
      cruise ??= Math.abs(p.yaw)
      assert.ok(sign * p.yaw >= cruise && sign * p.yaw <= 1.251 * cruise)
      setKeys(p, KEY.GAS | (sign > 0 ? KEY.LEFT : KEY.RIGHT))
      advance(p, 3)
      assert.ok(p.turn * sign > 0 && p.vx * sign > 0)
      advance(p, 1)
      assert.ok(p.turn * sign < 0)
      const heading = p.yaw
      advance(p, 3)
      assert.ok((p.yaw - heading) * sign < 0)
    }
  }
})

test('Neutral drift holds an arc and countersteering widens it without changing sides', () => {
  const slide = steer => {
    const p = newDriver(player, -4, 0)
    p.v = topSpeed(p)
    setKeys(p, KEY.GAS | KEY.DRIFT | KEY.RIGHT)
    advance(p, 5)
    const before = p.yaw
    setKeys(p, KEY.GAS | KEY.DRIFT | steer)
    advance(p, 21)
    assert.equal(p.fall, 0)
    assert.equal(p.driftSide, 1)
    assert.ok(p.drift >= DRIFT_LENGTH && p.drift < LONG_DRIFT)
    assert.ok(p.yaw > before)
    return p.yaw
  }
  const neutral = slide(0)
  assert.ok(slide(KEY.RIGHT) > neutral && neutral > slide(KEY.LEFT))
})

test('Braking, jumping, slicks, hits and slow speeds cancel a charged slide', () => {
  for (const interruption of [{ keys: KEY.BRAKE }, { jumpTap: true }, { slip: 1 }, { hit: 1 }, { v: 10 }]) {
    const p = newDriver(player, 0, 0)
    Object.assign(p, { v: 45, driftSide: -1, drift: DRIFT_LENGTH }, interruption)
    advance(p, 1)
    assert.equal(p.driftSide, 0)
    assert.equal(p.drift, 0)
    assert.equal(p.mini, 0)
  }
})

test('A drift needs a sustained turn, then pays once on release without spending charge', () => {
  const race = new Race(straight, [player])
  const p = race.racers[0]
  p.v = 59
  race.time = 1
  p.x = -4
  setKeys(p, KEY.GAS | KEY.DRIFT)
  tick(race, 30)
  assert.equal(p.drift, 0)
  setKeys(p, KEY.GAS | KEY.DRIFT | KEY.RIGHT)
  tick(race, 6)
  const normal = newDriver(player, 0, 0)
  setKeys(normal, KEY.GAS | KEY.RIGHT)
  advance(normal, 6)
  assert.ok(p.yaw > normal.yaw)
  setKeys(p, KEY.GAS)
  race.step()
  assert.equal(p.mini, 0)
  setKeys(p, KEY.GAS | KEY.DRIFT | KEY.LEFT)
  tick(race, 26)
  assert.ok(p.drift >= DRIFT_LENGTH && p.drift < LONG_DRIFT)
  assert.equal(unpack(race.snapshot().racers[0]).driftSide, -1)
  const before = p.charge
  setKeys(p, KEY.GAS)
  race.step()
  assert.ok(p.mini > 0 && p.charge > before)
  assert.equal(p.drift, 0)
  assert.equal(race.events.filter(([kind]) => kind === 'drift').length, 1)
  assert.equal(p.miniStage, 1)
  setKeys(p, KEY.GAS | KEY.DRIFT | KEY.BRAKE)
  advance(p, 45)
  assert.equal(p.mini, 0)
})

test('Steering drops another 10% in normal turns and drifts on every jet', () => {
  for (const [jet, engine] of jets.entries()) {
    for (const drift of [false, true]) {
      const p = newDriver({ ...player, jet }, 0, 0)
      p.v = 40
      p.turn = drift ? 1.38 : 1
      setKeys(p, KEY.RIGHT | (drift ? KEY.DRIFT : 0))
      const previousRate = 1.312 * (drift ? 0.95 : 0.64) * engine.handling * cars[0].handling
      moveKart(p, straight, STEP)
      assertClose(p.yaw / (p.turn * STEP * previousRate), 0.9)
    }
  }
})

test('Stage II requires four times the slide and pays 30% more thrust on release', () => {
  assert.equal(LONG_DRIFT, 4 * DRIFT_LENGTH)
  for (const [meters, stage] of [[21.9, 0], [22, 1], [87.9, 1], [88, 2]]) {
    const race = new Race(straight, [player])
    race.time = 1
    const [p] = race.racers
    Object.assign(p, { v: topSpeed(p), drift: meters, driftSide: -1 })
    setKeys(p, KEY.GAS)
    race.step()
    const snapshot = race.snapshot()
    assert.equal(unpack(snapshot.racers[0]).miniStage, stage)
    if (stage === 2) assert.equal(snapshot.events[0][0], 'burst')
    advance(p, 26)
    assertClose(p.v - topSpeed(p), [0, 14, 14 * 1.3][stage], 1e-6)
    advance(p, 15)
    assert.equal(p.miniStage, 0)
  }
})

test('Charging, spending, sugar and boost speed use the chosen tank, including while coasting', () => {
  assert.deepEqual(new Set(buffers.map(b => b.bars)), new Set([3, 4, 5]))
  assert.equal(new Set(buffers.map(b => b.color)).size, 6)
  for (const [i, buffer] of buffers.entries()) {
    const race = new Race(lyz, [{ ...player, buffer: i }])
    const [p] = race.racers
    assert.ok(molecules[buffer.molecule])
    assert.equal(topSpeed(p), cars[0].top)
    p.charge = 0
    advance(p, 1200)
    assert.equal(p.charge, BOOST_UNIT * buffer.bars / 2)
    advance(p, 1200)
    const capacity = BOOST_UNIT * buffer.bars
    assert.equal(p.charge, capacity)
    setKeys(p, KEY.BOOST)
    drive(p, straight, STEP)
    assert.equal(p.boosting, buffer.duration)
    assert.ok(p.v > 0)
    assert.equal(p.charge, capacity - BOOST_UNIT + buffer.bars / 4)
    p.v = topSpeed(p)
    advance(p, 46)
    assert.equal(p.v, topSpeed(p) + buffer.strength)
    p.charge = 0
    const sugar = lyz.items.find(item => item.kind === 'sugar')
    p.x = sugar.x
    p.d = sugar.d
    race.collect(p, p.d - 0.5)
    assert.equal(p.charge, BOOST_UNIT)
  }
})

test('CPU top speeds are 90%, 95% and 100% of the same player kart at every race speed', () => {
  const entries = [player, ...difficulties.map((_, difficulty) => ({ ...player, id: -1 - difficulty, bot: true, difficulty }))]
  for (const speed of [0, 1, 2]) {
    const race = new Race(straight, entries, Math.random, speed)
    const view = new ClientRace(straight, entries, player.id)
    view.receive(race.snapshot(), 0)
    const base = topSpeed(race.racers[0])
    for (const [i, factor] of [1, 0.9, 0.95, 1].entries()) {
      assertClose(topSpeed(race.racers[i]), base * factor)
      assertClose(topSpeed(view.racers[i]), base * factor)
    }
  }
})

test('First, middle and last place have equal top speeds with and without a boost', () => {
  const race = new Race(straight, [player, { ...player, id: 2 }, { ...player, id: 3 }])
  const [first, middle, last] = race.racers
  race.time = 5 - STEP
  first.d = 320
  middle.d = 220
  last.d = 120
  race.step()
  for (const p of race.racers) {
    assert.equal(topSpeed(p), topSpeed(first))
    p.v = topSpeed(p)
    setKeys(p, KEY.GAS | KEY.BOOST)
    advance(p, 45)
    assert.ok(p.v > topSpeed(p))
  }
  assert.equal(middle.v, first.v)
  assert.equal(last.v, first.v)
})

test('CPUs hold drifts through corrections and earn both stages on bends, never on a straight', () => {
  for (const difficulty of difficulties.keys()) {
    const bot = { ...player, id: -1, rival: 0, bot: true, difficulty }
    const race = new Race(lyz, [bot], rng(42))
    const [p] = race.racers
    const sides = new Set()
    let countersteered = false
    while (!race.done) {
      race.step()
      if (!p.drift) continue
      assert.ok(p.keys & KEY.DRIFT)
      if (p.drift >= DRIFT_LENGTH) sides.add(p.driftSide)
      if (p.keys & (p.driftSide > 0 ? KEY.LEFT : KEY.RIGHT)) countersteered = true
    }
    assert.ok(countersteered && sides.size === 2)
    for (const event of ['drift', 'burst']) assert.ok(race.events.some(([kind]) => kind === event))
    const flat = new Race(straight, [bot], rng(42))
    while (!flat.done) flat.step()
    assert.equal(flat.racers[0].stats.driftResidues, 0)
  }
})

test('All three bot levels complete a course, in speed order', () => {
  const times = difficulties.map((_, difficulty) => {
    const race = new Race(lyz, [{ ...player, bot: true, id: -1, difficulty }])
    while (!race.done) race.step()
    return race.racers[0].finish
  })
  assert.ok(times[0] > times[1] && times[1] > times[2] && times[2] > 0, String(times))
})

test('Proline walls are permanent and jumpable across every lane, including the tunnel seam', () => {
  for (const track of [lyz, new Track(1)]) {
    const rocks = track.items.filter(o => o.kind === 'proline')
    assert.deepEqual(rocks.map(o => o.ca), track.index ? [37, 86, 143] : [70, 79])
    for (const rock of rocks) {
      assert.equal(rock.d, track.residues[rock.ca - 1])
      assert.equal(rock.halfWidth, track.sample(rock.d, 'span'))
      assert.equal(rock.x, track.sample(rock.d, 'offset'))
      for (const fraction of [-1, -0.5, 0, 0.5, 1]) {
        const race = new Race(track, [player])
        const [p] = race.racers
        Object.assign(p, { x: rock.x + rock.halfWidth * fraction, d: rock.d, v: 50, jump: AIR_TIME / 2 })
        race.collect(p, p.d - 0.1)
        assert.ok(p.v >= 50 && !p.hop)
        p.jump = 0
        race.collect(p, p.d - 0.1)
        assert.ok(p.v < 35 && p.hop > 0)
        assert.ok(!race.hidden.has(rock.id))
        advance(p, 9, track)
        assert.ok(jumpHeight(p) > 1)
      }
      const pad = track.pads.find(o => o.ca === rock.ca)
      if (pad) {
        const race = new Race(track, [player])
        const [p] = race.racers
        Object.assign(p, { d: pad.d, x: pad.x, v: 50 })
        race.collect(p, p.d - 0.1)
        assert.ok(!p.pad && p.hop)
        Object.assign(p, { hop: 0, jump: AIR_TIME / 2, v: 50 })
        race.collect(p, p.d - 0.1)
        assert.ok(p.v > 50 && p.pad && !p.hop)
      }
    }
  }
})

test('Each difficulty jumps the full-width barriers on both built-in courses', () => {
  for (const t of [lyz, new Track(1)]) for (const [difficulty] of difficulties.entries()) {
    const race = new Race(t, [{ ...player, id: -1, bot: true, difficulty }])
    while (!race.done) race.step()
    assert.ok(race.racers[0].finish && !race.events.some(([kind]) => kind === 'proline'))
    assert.ok(race.events.filter(([kind]) => kind === 'jump').length >= t.items.filter(o => o.kind === 'proline').length)
  }
})

test('A glycine pinches and shifts pavement on loops and sheets, leaving the kart and helix alone', () => {
  const source = { ...straight.course, sheets: [[4, 10]], helices: [[11, 16]] }
  const base = new Track(2, source)
  const traits = source.ca.map((_, i) => [1, 4, 12].includes(i) ? 'G' : '-').join('')
  const track = new Track(2, { ...source, traits })
  for (const i of [1, 4]) {
    const d = track.residues[i]
    assert.ok(track.section(d).width < base.section(d).width * 0.75)
    assert.ok(Math.abs(track.section(d).offset) > 0.6)
    assert.equal(track.section(d + 30).offset, 0)
    const p = newDriver(player, 0, d - 15)
    p.v = 60
    advance(p, 30, track)
    assert.equal(p.x, 0)
    assert.equal(p.yaw, 0)
    const edge = newDriver(player, -Math.sign(track.sample(d, 'offset')) * track.sample(d, 'span'), d)
    drive(edge, track, STEP)
    assert.ok(!edge.fall)
    edge.x = track.sample(d, 'offset') + track.sample(d, 'span') + 1.6
    advance(edge, 19, track)
    assert.ok(!edge.fall && edge.edge)
    advance(edge, 1, track)
    assert.ok(edge.fall)
  }
  const d = track.residues[12]
  assert.equal(track.section(d).span, base.section(d).span)
  assert.equal(track.section(d).offset, 0)
  assert.ok(lyz.frames.some(f => Math.abs(f.bank) > 0.2))
  assert.ok(lyz.frames.every(f => !f.tube || !f.bank))
})

test('Glucose and ATP retain the reference heavy atoms, rings, substitutions and stereochemistry', () => {
  for (const [key, expected] of [['BGC', { C: 6, O: 6 }], ['ATP', { C: 10, N: 5, O: 13, P: 3 }]]) {
    const { atoms, bonds } = molecules[key]
    const positions = {}, counts = {}, links = new Map()
    for (const [name, ...coords] of atoms) {
      positions[name] = new Vector3(...coords)
      counts[name[0]] = (counts[name[0]] || 0) + 1
    }
    assert.deepEqual(counts, expected)
    for (const [i, j, order] of bonds) {
      const a = atoms[i][0], b = atoms[j][0]
      links.set([a, b].sort().join(' '), order)
      const length = positions[a].distanceTo(positions[b])
      assert.ok(length > 1.15 && length < 1.75)
    }
    function chain(...names) {
      for (let i = 1; i < names.length; i++) assert.ok(links.has([names[i - 1], names[i]].sort().join(' ')))
    }
    function stereo(o, a, b, c) {
      const [x, y, z] = [a, b, c].map(name => positions[name].clone().sub(positions[o]))
      return Math.sign(x.cross(y).dot(z))
    }
    if (key === 'BGC') {
      assert.equal(links.size, 12)
      chain('C1', 'C2', 'C3', 'C4', 'C5', 'O5', 'C1')
      chain('C5', 'C6', 'O6')
      for (let i = 1; i <= 4; i++) chain('C' + i, 'O' + i)
      assert.deepEqual([1, 2, 3, 4, 5].map(i =>
        stereo('C' + i, 'O' + i, i === 1 ? 'O5' : 'C' + (i - 1), 'C' + (i + 1))), [1, -1, 1, -1, -1])
    } else {
      assert.equal(links.size, 33)
      chain('N9', "C1'", "C2'", "C3'", "C4'", "O4'", "C1'")
      chain("C4'", "C5'", "O5'", 'PA', 'O3A', 'PB', 'O3B', 'PG')
      for (const letter of 'ABG') assert.equal(links.get('O1' + letter + ' P' + letter), 2)
      assert.deepEqual([1, 2, 3, 4].map(i => stereo("C" + i + "'", i === 1 ? 'N9' : "O" + i + "'",
        i === 1 ? "O4'" : "C" + (i - 1) + "'", "C" + (i + 1) + "'")), [1, -1, -1, -1])
    }
  }
})

test('A tap in the last 150 ms buffers one jump at contact and survives a network tick', () => {
  const race = new Race(straight, [player]), [p] = race.racers
  race.time = 1
  tap(p, KEY.JUMP)
  race.step()
  while (p.jump > 0.18) race.step()
  tap(p, KEY.JUMP)
  assert.equal(p.jumpTap, false)
  while (p.jump > 0.15) race.step()
  tap(p, KEY.JUMP)
  assert.equal(p.jumpTap, true)
  const packet = race.snapshot()
  assert.deepEqual(packet.events, [['jump', player.id]])
  const client = new ClientRace(straight, [player], player.id)
  client.receive(packet, 0)
  assert.ok(client.racers[0].jumpTap)
  for (let tick = 1; tick <= 10; tick++) {
    const before = p.jump
    race.step()
    client.animate(tick * STEP * 1000, STEP, 0)
    if (before > STEP) assert.ok(p.jump < before)
    else break
  }
  assert.ok(!p.jumpTap && p.jump > AIR_TIME - STEP)
  assertClose(client.racers[0].jump, p.jump, 0.01)
  assert.deepEqual(race.events, [['jump', player.id]])
  tick(race, 80)
  assert.ok(!p.jump && !p.recovery && race.events.length === 1)
})

test('Race speed counts the local Cα interval and the garage uses the whole trace', () => {
  const sites = lyz.residues
  for (let i = 0; i < sites.length - 1; i++) {
    const spacing = sites[i + 1] - sites[i]
    assert.equal(lyz.residuesPerSecond(spacing, sites[i]), 1)
    assert.equal(lyz.residuesPerSecond(2 * spacing, sites[i] + spacing / 2), 2)
  }
  assert.equal(lyz.residuesPerSecond(sites[1] - sites[0], -6.5), 1)
  assert.equal(lyz.residuesPerSecond(sites.at(-1) - sites.at(-2), lyz.length), 1)
  assert.equal(lyz.residuesPerSecond(sites.at(-1) - sites[0]), sites.length - 1)
})

test('Live tuning changes inertia, speed and turn rate independently on host and client', () => {
  const race = new Race(straight, [player], Math.random, 2), [p] = race.racers
  race.time = 1
  Object.assign(p, { v: 52, vx: 2, d: 120, keys: KEY.GAS | KEY.RIGHT })
  const compare = tuning => {
    race.setTuning({ ...defaultTuning, ...tuning })
    const q = { ...p }
    moveKart(q, straight, STEP)
    return q
  }
  const base = compare({})
  const heavy = compare({ inertia: 175 })
  assert.ok(heavy.turn < base.turn && heavy.vx > base.vx && heavy.v === base.v)
  const nimble = compare({ handling: 150 })
  assertClose(nimble.yaw / base.yaw, 1.5)
  assert.equal(nimble.turn, base.turn)
  compare({ speed: 50 })
  compare({ speed: 50 })
  assert.equal(p.v, 26)
  assert.equal(p.vx, 1)
  const host = compare({ speed: 150, handling: 110, inertia: 70 })
  assert.equal(p.v, 78)
  const client = new ClientRace(straight, [player], player.id)
  client.receive(JSON.parse(JSON.stringify(race.snapshot())), 0)
  const predicted = client.animate(1000 * STEP, STEP, p.keys)
  assert.deepEqual(predicted.tuning, host.tuning)
  for (const key of ['v', 'd', 'x', 'vx', 'turn', 'yaw']) assert.equal(predicted[key], host[key])
  race.setTuning(defaultTuning)
  assertClose(p.v, 52)
  assert.equal(p.speedFactor, 1.05)
})

test('Faster cruising keeps the old Shift and stacked ceilings across jets, buffers, CPU levels and slides', () => {
  const slideRoad = straightTrack(18)
  for (const frame of slideRoad.frames) frame.slide = true
  for (const [level, factor] of [0.7, 0.85, 1.05].entries()) {
    const cruise = level === 2 ? 1 : 1.1
    for (const jet of jets.keys()) for (const buffer of buffers.keys()) {
      const models = [...cars.map((_, car) => ({ car })), ...rivals.map((_, rival) => ({ rival }))]
      const lineup = models.flatMap((model, i) => [{ ...player, ...model, jet, buffer, id: i + 1 },
        { ...player, ...model, jet, buffer, id: -i - 1, bot: true, difficulty: i % difficulties.length }])
      const race = new Race(straight, lineup, Math.random, level)
      for (const p of race.racers) {
        const scale = factor * (p.bot ? difficulties[p.difficulty].speed : 1)
        const car = racerModel(p)
        const base = car.top * jets[jet].speed * scale
        assertClose(topSpeed(p), base * cruise)
        const extra = buffers[buffer].strength * car.boostStrength * scale
        for (const sliding of [false, true]) for (const stacked of [false, true]) {
          const road = sliding ? slideRoad : straight
          const max = base * (sliding ? 1.38 : 1) + extra * (sliding ? 0.8 : 1) + (stacked ? 20 * scale : 0)
          Object.assign(p, { d: 60, x: 0, v: max - 0.01, boosting: 1, kick: stacked ? 1 : 0, keys: KEY.GAS })
          moveKart(p, road, STEP)
          assertClose(p.v, max)
        }
      }
    }
  }
})

test('Accelerating from rest and pressing Shift at top speed preserves each peak on the host and client', () => {
  for (const [level, factor] of [0.7, 0.85, 1.05].entries()) {
    const race = new Race(straight, [player], Math.random, level)
    const [p] = race.racers
    race.time = 10
    setKeys(p, KEY.GAS)
    advance(p, 300)
    const base = cars[0].top * jets[0].speed * factor
    assertClose(p.v, base * (level === 2 ? 1 : 1.1))
    const client = new ClientRace(straight, [player], p.id)
    client.receive(JSON.parse(JSON.stringify(race.snapshot())), 0)
    assert.equal(client.racers[0].cruiseScale, p.cruiseScale)
    setKeys(p, KEY.GAS | KEY.BOOST)
    for (let frame = 1; frame <= 45; frame++) {
      moveKart(p, straight, STEP)
      const now = frame * STEP * 1000
      const predicted = client.animate(now, STEP, p.keys)
      assertClose(predicted.v, p.v, 0.01)
      if (frame % 3 === 0) client.receive(JSON.parse(JSON.stringify(race.snapshot())), now)
    }
    assertClose(p.v, base + buffers[0].strength * cars[0].boostStrength * factor)
  }
})

test('Both drift stages retain 95% of the former bonus at the higher cruise, and Fast is unchanged', () => {
  for (const [level, factor] of [0.7, 0.85, 1.05].entries()) {
    const race = new Race(straight, [player], Math.random, level)
    for (const stage of [1, 2]) {
      const [p] = race.racers
      Object.assign(p, { v: topSpeed(p), mini: 0.64, miniStage: stage, keys: KEY.GAS })
      advance(p, 36)
      assertClose(p.v, topSpeed(p) + 14 * (stage === 2 ? 1.3 : 1) * factor * (level === 2 ? 1 : 0.95))
    }
  }
})
