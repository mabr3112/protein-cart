import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TAU, Track, wrap } from '../public/track.js'
import { ClientRace } from '../public/client-race.js'
import { AIR_TIME, BOOST_UNIT, buffers, canDropLipid, carriedLipids, giveItem, jumpHeight, jumpTime, KEY, lateral, MAX_AMMO, Race,
  moveKart, releaseControls, setKeys, STEP, topSpeed, unpack } from '../public/race.js'
import { MEGA_STUN, rewards, rollReward, SHOT_SPEEDS, TELE_HOVER, TELE_STUN } from '../public/items.js'
import { assertClose, straightTrack, tap, tick } from './race-helpers.js'

const flat = straightTrack(130)
const fold = new Track(0)
function start(count = 1, track = flat) {
  const race = new Race(track, Array.from({ length: count }, (_, n) => ({ id: n + 1, car: 0 })), () => 0.3)
  race.time = 1
  for (const [i, p] of race.racers.entries()) Object.assign(p, { x: 0, d: 10 + i * 40 })
  return race
}
function use(race, kind) {
  const [p] = race.racers
  giveItem(p, kind)
  tap(p, KEY.DROP)
  race.step()
}

test('Up to six spaced boxes fit a row, including proline jumps, about every 10 seconds', () => {
  for (const [width, count] of [[75, 4], [85, 5], [100, 6]]) {
    const track = new Track(flat.index, flat.course, 0, width)
    const boxes = track.items.filter(o => o.kind === 'box')
    assert.equal(boxes.filter(o => o.d === boxes[0].d).length, count)
  }
  for (const track of [flat, fold, new Track(1), new Track(30)]) {
    const boxes = track.items.filter(o => o.kind === 'box' && !o.overGap)
    assert.ok(boxes.length >= 4)
    if (track !== flat) assert.ok(boxes.some(o => o.hurdle))
    assert.ok(boxes[0].d >= 520)
    const sites = new Set(boxes.map(o => o.d))
    assertClose(track.length / 52 / sites.size, 10, 2)
    for (const d of sites) {
      const row = boxes.filter(o => o.d === d)
      assert.equal(row.length, 6)
      for (const [i, o] of row.entries()) {
        assert.ok(Math.abs(o.x - track.sample(d, 'offset')) + o.halfWidth <= track.sample(d, 'span') + 1e-8)
        if (i) assert.ok(o.x - row[i - 1].x >= 3.8 - 1e-8)
        assert.notEqual(track.course.traits?.[o.ca - 1], 'G')
        assert.equal(o.hurdle, track.course.traits?.[o.ca - 1] === 'P')
        assert.ok(!track.section(o.d).pinch)
      }
    }
  }
  const race = start(2, fold)
  race.time = 10
  const [p, q] = race.racers
  const boxes = fold.items.filter(o => o.kind === 'box' && o.hurdle)
  const { d, x } = boxes[1]
  Object.assign(p, { d, x, v: 50 })
  race.collect(p, d - 1)
  assert.ok(p.hop && !p.inventory.length)
  Object.assign(p, { d, x, hop: 0, jump: AIR_TIME / 2 })
  race.collect(p, d - 1)
  Object.assign(q, { d, x, jump: AIR_TIME / 2 })
  race.collect(q, d - 1)
  assert.equal(q.inventory.length, 0)
  q.x = boxes[0].x
  race.collect(q, d - 1)
  assert.ok(q.inventory.length === 1 && p.inventory.length === 1)
  assert.equal(race.hidden.size, 2)
})

test('Short imports keep a clear start and glycine-rich imports still prefer a later proline', () => {
  for (const traits of ['P--', 'GGG', 'G'.repeat(50) + 'P' + 'G'.repeat(50)]) {
    const t = straightTrack(traits.length, { traits })
    const boxes = t.items.filter(o => o.kind === 'box')
    assert.equal(boxes.length, traits.length > 3 ? 6 : 0)
    for (const box of boxes) assert.equal(box.ca, traits.indexOf('P') + 1)
  }
})

test('Box collection opens at ten seconds, gives instant rewards and respawns after exactly two seconds', () => {
  const race = start()
  const [p] = race.racers
  const box = flat.items.find(o => o.kind === 'box')
  Object.assign(p, { d: box.d, x: box.x })
  giveItem(p, 'triple')
  giveItem(p, 'insulin')
  const inventory = structuredClone(p.inventory)
  race.random = () => 0.5
  race.time = 10 - STEP
  race.collect(p, p.d - 0.1)
  assert.equal(p.charge, BOOST_UNIT)
  assert.equal(race.hidden.size, 0)
  race.time = 10
  race.collect(p, p.d - 0.1)
  assert.equal(p.charge, 2 * BOOST_UNIT)
  assert.deepEqual(p.inventory, inventory)
  assert.equal(race.hidden.get(box.id), 12)
  tick(race, 119)
  assert.ok(race.hidden.has(box.id))
  tick(race)
  assert.ok(!race.hidden.has(box.id))
  giveItem(p, 'tank')
  giveItem(p, 'shield')
  giveItem(p, 'heme')
  giveItem(p, 'iptg')
  giveItem(p, 'super')
  assert.equal(p.ammo, 3)
  assert.equal(p.iptg, 20)
  assert.equal(p.auto, 8)
  assert.deepEqual(p.inventory, inventory)
  assert.ok(p.charge > 6 * BOOST_UNIT && p.barrier === 10 && p.blocks === 3)
})

test('Position changes the odds, and a close last place cannot draw a comeback item', () => {
  const race = start(4)
  const [last, third, second, leader] = race.racers
  function draws(p) {
    const bag = new Set()
    for (let i = 0; i < 100; i++) bag.add(rollReward(race.racers, p, () => (i + 0.5) / 100))
    return bag
  }
  assert.deepEqual(draws(leader), new Set(['single', 'triple', 'sugar', 'shield', 'testosterone', 'heme', 'mega']))
  assert.notEqual(rollReward(race.racers, leader, () => 0.5, true), 'sugar')
  assert.ok(!draws(last).has('tele') && !draws(third).has('super'))
  leader.d += 360
  assert.ok(!draws(second).has('super') && !draws(second).has('tele'))
  assert.deepEqual(draws(last), new Set(Object.keys(rewards)))
  leader.finish = 10
  assert.ok(draws(second).has('tank'))
  assert.ok(!draws(second).has('tele'))
})

test('Item box draws favor defense up front, combat in the pack and speed at the back', () => {
  const field = start(5).racers
  for (const [i, p] of field.entries()) p.d = 50 + 120 * i
  function draws(p, full) {
    const counts = {}
    for (let i = 0; i < 1000; i++) {
      const kind = rollReward(field, p, () => (i + 0.5) / 1000, full)
      counts[kind] = (counts[kind] || 0) + 1
    }
    return counts
  }
  const front = draws(field[4]), mid = draws(field[2]), back = draws(field[0])
  assert.deepEqual([front.testosterone, mid.testosterone, back.testosterone], [20, 60, 80])
  assert.equal(front.shield + front.single + front.triple + front.testosterone, 840)
  assert.equal(mid.sugar + mid.tank + mid.iptg, 300)
  assert.equal(mid.shield + mid.single + mid.triple + mid.testosterone, 320)
  assert.equal(mid.insulin + mid.heme + mid.mega + mid.gravity + mid.c14, 380)
  assert.deepEqual([front.mega, mid.mega, back.mega], [30, 50, 10])
  assert.equal(back.sugar + back.tank + back.iptg + back.super + back.testosterone, 800)
  assert.equal(back.gravity, 10)
  assert.ok(back.tank > draws(field[1]).tank && draws(field[1]).tank > mid.tank)
  assert.equal(draws(field[0], true).sugar, undefined)
  for (const p of field.slice(1)) p.finish = 20
  const alone = draws(field[0])
  assert.ok(!alone.tele && !alone.c14 && alone.tank >= back.tank)
})

test('Lipid count includes all stock, while the front item and racer state determine use', () => {
  const race = start(), [p] = race.racers
  function ready(expected, count = 1) {
    for (const driver of [p, unpack(race.snapshot().racers[0])]) {
      assert.equal(canDropLipid(driver), expected)
      assert.equal(carriedLipids(driver), count)
    }
  }
  ready(false, 0)
  p.lipids = 1
  ready(true)
  for (const key of ['stun', 'fall', 'finish']) {
    p[key] = 1
    ready(false)
    p[key] = 0
  }
  giveItem(p, 'insulin')
  giveItem(p, 'triple')
  ready(false, 4)
  race.useItem(p)
  ready(true, 4)
  race.useItem(p)
  ready(true, 3)
  assert.equal(p.inventory[0].uses, 2)
  p.lipids = 0
  ready(true, 2)
  const single = start()
  giveItem(single.racers[0], 'single')
  assert.ok(canDropLipid(single.racers[0]))
})

test('FIFO uses two slots, keeps triple charges together, and preserves natural lipid stock', () => {
  const race = start()
  const [p] = race.racers
  p.lipids = 1
  for (const kind of ['insulin', 'triple', 'single']) giveItem(p, kind)
  tap(p, KEY.DROP)
  tick(race)
  assert.deepEqual(p.inventory, [{ kind: 'triple', uses: 2 }, { kind: 'single', uses: 1 }])
  tap(p, KEY.DROP)
  tick(race)
  assert.equal(p.inventory[0].uses, 1)
  // Two complete taps in one update use both remaining boxed lipids.
  tap(p, KEY.DROP)
  tap(p, KEY.DROP)
  tick(race)
  assert.equal(race.slicks.length, 4)
  assert.equal(p.lipids, 1)
  assert.ok(!p.inventory.length)
  tap(p, KEY.DROP)
  tick(race)
  assert.ok(race.slicks.length === 5 && !p.lipids)
})

test('Tank adds exactly one full capacity, IPTG allows 20 seconds of free boost, sugar respects the cap', () => {
  for (const [buffer, { bars }] of buffers.entries()) {
    const race = start()
    const [p] = race.racers
    p.buffer = buffer
    p.charge = (bars - 0.25) * BOOST_UNIT
    giveItem(p, 'sugar')
    assert.equal(p.charge, bars * BOOST_UNIT)
    giveItem(p, 'tank')
    giveItem(p, 'sugar')
    tick(race, 50)
    assert.equal(p.charge, 2 * bars * BOOST_UNIT)
    assert.equal(p.inventory.length, 0)
    tap(p, KEY.BOOST)
    tick(race)
    assert.equal(p.charge, (2 * bars - 1) * BOOST_UNIT)
    p.charge = p.boosting = 0
    giveItem(p, 'sugar')
    assert.ok(p.charge === BOOST_UNIT && !p.inventory.length)
    giveItem(p, 'iptg')
    assert.ok(p.iptg === 20 && !p.inventory.length)
    p.charge = 0
    setKeys(p, KEY.BOOST)
    tick(race)
    assert.ok(p.boostPressed && p.boosting)
    tick(race, 1198)
    assert.ok(p.iptg > 0 && p.boosting > 0 && p.charge >= bars * 0.49 * BOOST_UNIT)
    tick(race, 3)
    assert.ok(!p.iptg && !p.boosting)
  }
})

test('Heme fills up to three, then the driver leaves oxygen on the road and draws other items', () => {
  const race = start(1, fold), [p] = race.racers
  assert.equal(MAX_AMMO, 3)
  for (let ammo = 0; ammo <= MAX_AMMO; ammo++) {
    p.ammo = ammo
    giveItem(p, 'heme')
    assert.equal(p.ammo, 3)
  }
  for (let i = 0; i < 100; i++) assert.notEqual(rollReward([p], p, () => i / 100), 'heme')
  const o = fold.items.find(item => item.kind === 'oxygen')
  Object.assign(p, { d: o.d, x: o.x })
  race.collect(p, p.d - 0.1)
  assert.equal(p.ammo, 3)
  assert.ok(!race.hidden.has(o.id))
})

test('A mega box gives one stored homing shot, independent of O₂ and its firing interval', () => {
  assert.equal(SHOT_SPEEDS.mega, 124 * 0.8)
  for (const ammo of [0, 1, 3]) {
    const race = start(), [p] = race.racers
    const box = flat.items.find(o => o.kind === 'box')
    race.time = 12
    race.random = () => 0.99
    Object.assign(p, { d: box.d, x: box.x, ammo, cooldown: 0.3 })
    race.collect(p, p.d - 0.1)
    assert.deepEqual(race.events, [['box', p.id, 'mega']])
    assert.deepEqual(unpack(race.snapshot().racers[0]).inventory, [{ kind: 'mega', uses: 1 }])
    assert.equal(race.shots.length, 0)
    tap(p, KEY.DROP)
    tick(race)
    assert.equal(p.ammo, ammo)
    assert.deepEqual(p.inventory, [])
    assert.deepEqual(race.shots.map(s => s.kind), ['mega'])
    assert.deepEqual(race.events, [['use', p.id, 'mega']])
  }
})

test('O₂ fires on the first tick of a press, never on a hold, release or cancelled tap', () => {
  for (const rounds of [1, 2, 3]) {
    const race = start(), [p] = race.racers
    p.ammo = rounds
    setKeys(p, KEY.FIRE)
    tick(race)
    assert.deepEqual(race.shots.map(s => s.kind), ['oxygen'])
    assert.equal(p.ammo, rounds - 1)
    for (let i = 0; i < 30; i++) {
      setKeys(p, KEY.FIRE)
      tick(race)
    }
    setKeys(p, 0)
    tick(race)
    assert.equal(p.ammo, rounds - 1)
    tap(p, KEY.FIRE)
    releaseControls(p)
    tick(race)
    assert.equal(p.ammo, rounds - 1)
    tap(p, KEY.FIRE)
    tap(p, KEY.FIRE)
    tick(race)
    assert.equal(p.ammo, Math.max(0, rounds - 2))
    tap(p, KEY.FIRE)
    tick(race, 24)
    assert.equal(p.ammo, Math.max(0, rounds - 2))
    assert.ok(race.shots.every(s => s.kind === 'oxygen'))
  }
})

test('O₂ clears just the first slick in its lane and leaves uncollected lipids alone', () => {
  const race = start(2), [p, q] = race.racers
  const site = (d, x) => ({ kind: 'lipid', d, x, owner: q.id, until: 11 })
  const near = site(11, 0), far = site(12, 0), wide = site(10.5, 5)
  race.slicks.push(far, wide, near)
  race.launchShot(p, 'oxygen')
  race.projectiles()
  assert.deepEqual(race.slicks, [far, wide])
  assert.equal(race.shots.length, 0)
  assert.deepEqual(race.events, [['lipidPop', p.id, null, 11, 0]])
  for (const kind of ['insulin', 'mega']) race.launchShot(p, kind)
  race.projectiles()
  assert.equal(race.shots.length, 2)
  assert.deepEqual(race.slicks, [far, wide])

  const track = straightTrack(14, { traits: '---I--V-------' })
  const road = start(1, track), driver = road.racers[0]
  for (const o of track.items.filter(o => o.kind === 'lipidPickup' || o.kind === 'lipid')) {
    Object.assign(driver, { d: o.d - 1, x: o.x })
    road.launchShot(driver, 'oxygen')
    road.projectiles()
    assert.equal(road.hidden.has(o.id), o.kind === 'lipid')
    assert.equal(road.shots.length, o.kind === 'lipid' ? 0 : 1)
    road.shots.length = 0
  }
  assert.equal(road.hidden.size, 1)
  tick(road, 169)
  assert.equal(road.hidden.size, 0)
})

test('Each hanging lipid absorbs one O₂, including queued and reserve drops, before the kart takes a hit', () => {
  const race = start(2), [p, q] = race.racers
  giveItem(q, 'gravity')
  giveItem(q, 'triple')
  q.lipids = 1
  p.lipids = 3
  for (let left = 3; left >= 0; left--) {
    race.launchShot(p, 'oxygen')
    tick(race, 19)
    assert.equal(carriedLipids(q), left)
    assert.equal(q.inventory[0].kind, 'gravity')
    assert.equal(p.lipids, 3)
    assert.equal(q.hit, 0)
    assert.equal(race.shots.length, 0)
    const snapshot = race.snapshot()
    assert.equal(carriedLipids(unpack(snapshot.racers[1])), left)
    assert.deepEqual(snapshot.events.find(e => e[0] === 'lipidPop').slice(0, 3), ['lipidPop', p.id, q.id])
  }
  assert.equal(p.stats.hits, 0)
  race.launchShot(p, 'oxygen')
  tick(race, 19)
  assert.ok(q.hit && p.stats.hits === 1)
})

test('A nearer kart blocks an O₂ shot before a slick, and jumping lifts its lipids above the shot', () => {
  for (const jump of [0, AIR_TIME / 2]) {
    const race = start(2), [p, q] = race.racers
    Object.assign(q, { d: 12, jump, lipids: jump ? 1 : 0 })
    race.slicks.push({ d: 12.4, x: 0, owner: q.id })
    race.launchShot(p, 'oxygen')
    race.projectiles()
    assert.equal(!!q.hit, !jump)
    assert.equal(race.slicks.length, jump ? 0 : 1)
    if (jump) assert.equal(q.lipids, 1)
  }
})

test('CPU oxygen aim has a small stable error per shot without changing player or mega aim', () => {
  const race = start(2), [p] = race.racers
  race.random = () => 0.9
  race.launchShot(p, 'oxygen')
  p.bot = true
  race.launchShot(p, 'oxygen')
  race.launchShot(p, 'mega')
  race.random = () => 0.1
  race.launchShot(p, 'oxygen')
  for (let i = 0; i < 10; i++) race.projectiles()
  const [player, right, mega, left] = race.shots
  assert.equal(player.x, 0)
  assert.equal(mega.x, 0)
  assertClose(right.x, 4.725 * 10 * STEP)
  assertClose(left.x, -right.x)
})

test('C14 targets the nearest live rival, raises a shared, jumpable proline and expires after 30 s', () => {
  const race = start(4), [owner, target, leader, finished] = race.racers
  leader.d = 400
  Object.assign(finished, { d: owner.d + 2, finish: 0.8 })
  use(race, 'c14')
  assert.deepEqual(owner.inventory, [])
  assert.deepEqual(race.events, [['mutation', target.id, owner.id], ['use', owner.id, 'c14']])
  const [wall] = race.walls
  assert.ok(flat.residues.includes(wall.d) && wall.d > target.d + 60 && wall.d < leader.d)
  assert.equal(wall.until, race.time + 30)
  const client = new ClientRace(flat, race.racers, target.id)
  client.receive(race.snapshot(), 100)
  assert.equal(client.walls[0].kind, 'c14')
  assertClose(client.walls[0].d, wall.d, 0.006)
  tick(race, 15)
  for (const side of [-1, 1]) {
    Object.assign(target, { d: wall.d, v: 50, jump: AIR_TIME / 2, hop: 0, x: side * flat.section(wall.d).width })
    race.collect(target, wall.d - 1)
    assert.equal(target.v, 50)
    target.jump = 0
    race.collect(target, wall.d - 1)
    assert.ok(target.hop && target.v < 25)
    assert.deepEqual(race.events.at(-1), ['proline', target.id])
  }
  assert.equal(race.walledRamps.size, 0)
  race.time = wall.until - STEP
  tick(race)
  assert.deepEqual(race.walls, [])
})

test('C14 stays queued without a target or room to jump and avoids other barriers', () => {
  const race = start(2), [p, q] = race.racers
  q.d = p.d - 1
  use(race, 'c14')
  assert.deepEqual(race.events.at(-1), ['noTarget', p.id])
  q.d = flat.length - 10
  race.useItem(p)
  assert.deepEqual(race.events.at(-1), ['noSite', p.id])
  assert.equal(p.inventory[0].kind, 'c14')
  assert.equal(race.walls.length, 0)
  q.d = 100
  race.walls.push({ d: flat.residues[1], kind: 'slam', until: race.time + 20 })
  race.useItem(p)
  assert.equal(race.walls[1].d, flat.residues[2])
  assert.equal(p.inventory.length, 0)
  const box = flat.items.find(o => o.kind === 'box')
  q.d = box.d - 70
  use(race, 'c14')
  assert.equal(race.walls.at(-1).d, flat.residues[box.ca])
})

test('C14 skips the opening ramp on Lysozyme Sprint and reaches the next clear residue', () => {
  const race = start(2, fold)
  race.racers[1].d = 120
  use(race, 'c14')
  const ramp = fold.items.find(o => o.kind === 'ramp')
  assert.ok(race.walls[0].d - ramp.d >= topSpeed(race.racers[1]) * AIR_TIME)
})

test('A jump on the HUD cue clears a Hard C14 wall even during a centrifuge pulse', () => {
  const hard = new Track(2, flat.course, 2)
  for (const jump of [false, true]) {
    const race = start(2, hard), [p, q] = race.racers
    const speed = topSpeed(q)
    Object.assign(q, { keys: KEY.GAS, v: speed })
    use(race, 'gravity')
    use(race, 'c14')
    const [wall] = race.walls
    assert.ok(wall.d - q.d >= 1.2 * speed)
    while (q.d < wall.d && race.time < 5) {
      if (jump && wall.d - q.d <= speed * jumpTime(q) * 0.6) setKeys(q, KEY.GAS | KEY.JUMP)
      tick(race)
    }
    assert.ok(q.d >= wall.d && q.gravity > 0 && !p.gravity)
    assert.equal(!q.hop && q.v >= speed, jump)
    assert.equal(jumpHeight(q) > hard.level.proline, jump)
  }
})

test('A homing mega shot warns even at point blank, can be jumped and catches a close shooter', () => {
  for (const [gap, x, jump] of [[85, 8, false], [85, 0, true], [5, 0, false]]) {
    const race = start(2)
    const [owner, target] = race.racers
    target.d = owner.d + gap
    target.x = x
    race.launchShot(owner, 'mega')
    let warned = false
    for (let i = 0; i < 60 && !target.stun; i++) {
      if (jump && !target.recovery && target.megaIncoming && target.megaIncoming < 0.42) tap(target, KEY.JUMP)
      tick(race)
      warned ||= race.events.some(([kind, id]) => kind === 'megaWarn' && id === target.id)
    }
    assert.ok(warned)
    assert.equal(!!target.stun, !jump)
    assert.equal(!!owner.stun, gap < 12)
    if (jump) continue
    setKeys(target, KEY.GAS)
    assert.equal(target.stun, MEGA_STUN)
    assertClose(target.stun, 1.82)
    const line = target.d
    for (let step = 1; step < MEGA_STUN / STEP; step++) {
      tick(race)
      assert.ok(!target.v && target.stun > 0 && jumpHeight(target) > 0)
      if (step === 54) {
        assert.ok(jumpHeight(target) > 7)
        const client = unpack(race.snapshot().racers[1])
        assertClose(jumpHeight(client), jumpHeight(target), 0.01)
      }
    }
    tick(race)
    assert.ok(!target.stun && target.v >= 18 && target.d > line)
    assert.equal(jumpHeight(target), 0)
  }
})

test('A mid-jump blast rises from the current height and the predicted landing restores throttle', () => {
  const race = start(2)
  const [shooter, p] = race.racers
  setKeys(p, KEY.GAS | KEY.JUMP)
  tick(race, 4)
  const height = jumpHeight(p)
  assert.ok(height > 0 && height < 1.8)
  race.impact(p, { kind: 'mega', owner: shooter.id })
  assert.equal(jumpHeight(p), height)
  tick(race, 108)
  const client = new ClientRace(flat, race.racers, p.id)
  client.receive(race.snapshot(), 0)
  const target = client.animate(10, 0.01, KEY.GAS)
  assert.ok(target.stun && jumpHeight(target) > 0 && !target.v)
  client.animate(25, 0.015, KEY.GAS)
  assert.equal(jumpHeight(target), 0)
  assert.ok(!target.stun && target.v >= 18 && target.d > p.d)
})

test('Mega-shot contact distances shrink 20 percent along each axis', () => {
  function contact(gap, x, height) {
    const race = start(2)
    const [owner, target] = race.racers
    target.d = owner.d + SHOT_SPEEDS.mega * STEP + gap
    target.x = x
    // Test a single collision step before the homing correction.
    if (height) {
      target.jump = 0.2
      target.landingSpeed += (height - jumpHeight(target)) / target.jump
    }
    race.launchShot(owner, 'mega')
    race.projectiles()
    return !!target.stun
  }
  assert.ok(contact(1.67, 2.99, 1.79))
  assert.ok(!contact(1.69, 0, 0))
  assert.ok(contact(-SHOT_SPEEDS.mega * STEP - 0.95, 0, 0))
  assert.ok(!contact(-SHOT_SPEEDS.mega * STEP - 0.97, 0, 0))
  assert.ok(!contact(1, -3.01, 0))
  assert.ok(!contact(1, 0, 1.81))
})

test('Insulin travels to the target, empties even an overfilled tank and respects a shield', () => {
  for (const shield of [true, false]) {
    const race = start(2)
    const [, target] = race.racers
    if (shield) giveItem(target, 'shield')
    const full = 7 * BOOST_UNIT
    target.charge = full
    use(race, 'insulin')
    assert.equal(race.shots[0].kind, 'insulin')
    assert.equal(target.charge, full)
    for (let n = 0; n < 24 && race.shots.length; n++) tick(race)
    assert.equal(target.charge, shield ? full : 0)
    assert.equal(target.blocks, shield ? 2 : 0)
  }
})

test('The telepathic shot clears other racers, hovers 90 ticks and accepts six fresh boost ticks only', () => {
  for (const when of [-1, 0, 1, 2, 3, 4, 5, 6, null]) {
    const race = start(3)
    const [p, between, leader] = race.racers
    leader.d = 350
    leader.barrier = 10
    leader.blocks = 3
    use(race, 'tele')
    const [shot] = race.shots
    assert.ok(shot.d > p.d && shot.d < between.d)
    for (let n = 0; n < 110 && shot.target == null; n++) tick(race)
    assert.equal(shot.target, leader.id)
    assert.equal(shot.lock, 0)
    tick(race, TELE_HOVER / STEP - 1)
    if (when === -1) setKeys(leader, KEY.BOOST)
    if (when === null) tap(leader, KEY.JUMP)
    tick(race)
    assert.equal(shot.lock, 90)
    assert.ok(!leader.stun)
    for (let t = 0; t < 18; t++) {
      if (t === when) tap(leader, KEY.BOOST)
      tick(race)
    }
    assert.ok(!race.shots.length && !between.stun && !p.stun)
    assert.equal(leader.stun, when !== null && when >= 0 && when < 6 ? 0 : TELE_STUN)
    assert.equal(leader.stats.lastTeleHit, leader.stun ? race.time : null)
    assert.equal(leader.blocks, 3)
  }
})

test('Slicks cost speed and grip. Jumping the natural ones grants a weaker, non-downgrading bubble', () => {
  const race = start(2, fold)
  const [p, q] = race.racers
  const oils = fold.items.filter(o => o.kind === 'lipid')
  assert.deepEqual(oils.map(o => o.ca), fold.items.filter(o => o.kind === 'shield' && !o.ground).map(o => o.ca))
  const { d, x } = oils[0]
  Object.assign(p, { d, x, v: 50 })
  race.collect(p, d - 1)
  assert.equal(p.v, 45)
  assert.ok(p.slip && !p.barrier)
  p.jump = AIR_TIME / 2
  race.collect(p, d - 1)
  assert.ok(p.weak && p.barrier === 5 && p.blocks === 1)
  race.impact(p, { kind: 'oxygen', owner: q.id })
  assert.ok(!p.barrier && !p.hit)
  giveItem(p, 'shield')
  race.collect(p, d - 1)
  assert.ok(!p.weak && p.barrier === 10 && p.blocks === 3)
  const charge = p.charge
  for (const kind of ['insulin', 'oxygen', 'mega']) race.impact(p, { kind, owner: q.id })
  assert.ok(!p.barrier && !p.stun && !p.hit && p.charge === charge)
  race.impact(p, { kind: 'insulin', owner: q.id })
  assert.equal(p.charge, 0)
})

test('Autopilot immediately drives a hard track for 8 seconds, then hands control back', () => {
  const race = start(1, new Track(1, undefined, 2))
  const [p] = race.racers
  p.d = 1100
  p.x = -4
  setKeys(p, KEY.LEFT | KEY.BRAKE)
  giveItem(p, 'shield')
  giveItem(p, 'super')
  giveItem(p, 'triple')
  const client = new ClientRace(race.track, [{ id: p.id, car: 0, jet: 0, buffer: 0 }], p.id)
  client.receive(JSON.parse(JSON.stringify(race.snapshot())), 0)
  client.animate(10, 0.01, KEY.RIGHT)
  const [predicted] = client.racers
  assert.deepEqual(predicted.inventory, p.inventory)
  assert.ok(predicted.auto > 7.9 && predicted.blocks === 3 && predicted.d > p.d)
  setKeys(p, KEY.LEFT | KEY.BRAKE)
  tick(race, 479)
  assert.ok(p.auto > 0)
  tick(race)
  assert.ok(!p.fall && !p.stun && !p.auto && p.d > 1780)
  assertClose(p.barrier, 2)
  assertClose(p.x, race.track.sample(p.d, 'offset'), 0.01)
  tick(race, 2)
  assert.ok(p.turn < 0)
})

test('Cysteine columns fit the ribbon, hit airborne drivers and blur for five seconds independently of slip', () => {
  const vents = fold.items.filter(o => o.kind === 'sulfur')
  assert.deepEqual(vents.map(o => o.ca), [30, 64, 76, 94, 115, 127])
  for (const ca of [6, 80]) assert.ok(fold.section(fold.residues[ca - 1]).ragged)
  for (const o of vents) {
    const span = fold.sample(o.d, 'span')
    assert.ok(o.halfWidth > 0 && o.halfWidth <= span * 0.35)
    assert.ok(Math.abs(o.x - fold.sample(o.d, 'offset')) + o.halfWidth <= span)
  }
  const race = start(2, fold)
  const [p, q] = race.racers
  const { d, x, halfWidth } = vents.find(o => o.ca === 64)
  Object.assign(p, { d, x, v: 50, jump: AIR_TIME / 2 })
  Object.assign(q, { d, x: x + halfWidth + 0.01, v: 50 })
  for (const driver of [p, q]) race.collect(driver, d - 0.1)
  assert.ok(p.sulfur === 5 && p.slip === 1.4 && p.v === 45)
  assert.ok(!q.sulfur && !q.slip && q.v === 50)
  assert.equal(unpack(race.snapshot().racers[0]).sulfur, 5)
  Object.assign(p, { d: 0, x: 0, v: 0, vx: 0 })
  tick(race, 299)
  assert.ok(!p.slip && p.sulfur > 0)
  tick(race)
  assert.equal(p.sulfur, 0)
})

test('O₂, sugar and ATP accept glancing pickups above the old reach', () => {
  for (const [kind, offset, jump] of [['oxygen', 2.3, AIR_TIME / 6], ['sugar', 2.9, AIR_TIME / 4],
    ['atp', 3.2, AIR_TIME / 4]]) {
    const race = start(1, fold), [p] = race.racers
    const o = fold.items.find(item => item.kind === kind && !fold.section(item.d).tube)
    Object.assign(p, { d: o.d, x: o.x + offset, jump })
    assert.ok(jumpHeight(p) > 1.9)
    race.collect(p, p.d - 0.1)
    assert.ok(race.hidden.has(o.id))
    assert.equal(race.hidden.size, 1)
  }
})

test('The whole shield badge catches a jump from takeoff through the landing tick', () => {
  const { d, x } = fold.items.find(o => o.kind === 'shield' && !o.ground)
  for (const jump of [AIR_TIME - 0.001, AIR_TIME / 2, 0.001, 0]) {
    for (const side of [-1, 0, 1]) {
      const race = start(1, fold), [p] = race.racers
      Object.assign(p, { d, x: x + side * 3.8, jump, v: 50 })
      race.collect(p, d - 0.1, jump === 0)
      assert.ok(p.weak && p.barrier === 5 && p.blocks === 1)
      assert.ok(!p.slip && p.v === 50)
    }
  }
})

test('Jumping through another badge with either shield gives 10% speed for two seconds without stacking', () => {
  const track = straightTrack(10, { traits: 'V---------' })
  const { d, x } = track.items.find(o => o.kind === 'shield')
  for (const strong of [false, true]) {
    const race = start(1, track), [p] = race.racers
    const speed = topSpeed(p)
    Object.assign(p, { d, x, jump: AIR_TIME / 2, v: speed, keys: KEY.GAS })
    if (strong) giveItem(p, 'shield')
    else race.collect(p, d - 0.1)
    assert.equal(p.shieldBoost, 0)
    p.barrier = 3
    race.collect(p, d - 0.1)
    assert.equal(p.barrier, strong ? 3 : 5)
    assert.equal(p.blocks, strong ? 3 : 1)
    assertClose(p.v, speed * 1.1)
    assertClose(topSpeed(p), p.v)
    assert.equal(unpack(race.snapshot().racers[0]).shieldBoost, 2)

    p.shieldBoost = 0.5
    race.collect(p, d - 0.1)
    assert.equal(p.shieldBoost, 2)
    assertClose(p.v, speed * 1.1)
    tick(race, 119)
    assertClose(p.shieldBoost, STEP)
    assertClose(p.v, speed * 1.1)
    tick(race)
    assert.equal(p.shieldBoost, 0)
    assertClose(p.d - d, speed * 1.1 * 2)
    assertClose(topSpeed(p), speed)
    assertClose(p.v, speed)
  }
})

test('Both kinds of slick bypass a shield and a single sulfur burst breaks the entire shield', () => {
  const race = start(1, fold), [p] = race.racers
  giveItem(p, 'shield')
  const sulfur = fold.items.find(o => o.kind === 'sulfur' && !fold.section(o.d).tube)
  const lipid = fold.items.find(o => o.kind === 'lipid')
  const dropped = { d: 10, x: 0, owner: 2, until: 11 }
  race.slicks.push(dropped)
  for (const { d, x } of [lipid, dropped]) {
    Object.assign(p, { d, x, v: 50 })
    race.collect(p, d - 0.1)
    assert.equal(p.blocks, 3)
    assert.ok(p.slip && !p.sulfur && p.v === 45)
    p.slip = 0
  }
  Object.assign(p, { d: sulfur.d, x: sulfur.x, v: 50 })
  race.collect(p, p.d - 0.1)
  assert.ok(!p.blocks && !p.slip && !p.sulfur && p.v === 50)
  assert.ok(!p.barrier && !race.slicks.length)
  assert.deepEqual(race.events.filter(([kind]) => kind === 'shatter'), [['shatter', p.id, 0]])
  Object.assign(p, { d: lipid.d, x: lipid.x, jump: AIR_TIME / 2 })
  race.collect(p, p.d - 0.1)
  assert.ok(p.weak && p.blocks === 1)
  Object.assign(p, { d: sulfur.d, x: sulfur.x })
  race.collect(p, p.d - 0.1)
  assert.ok(!p.barrier && !p.weak && !p.slip && !p.sulfur)
  assert.equal(race.events.filter(([kind]) => kind === 'shatter').length, 2)
  race.collect(p, p.d - 0.1)
  assert.ok(p.slip && p.sulfur)
})

test('An outside cysteine blocks one quarter of a cylinder, including across its seam', () => {
  const course = { ...fold.course, theme: 'midnight-transit', traits: 'C'.repeat(fold.residues.length) }
  for (const width of [75, 100, 125]) {
    const track = new Track(2, course, 2, width)
    const spills = track.items.filter(o => o.kind === 'sulfur' && o.arc)
    const outside = track.helices.filter(h => !h.inside).flatMap(h => h.pads)
    assert.deepEqual(spills.map(o => o.ca), outside.map(o => o.ca))
    for (const [i, o] of spills.entries()) {
      const { radius } = track.section(o.d)
      assert.equal(o.halfWidth * 2, TAU * radius / 4)
      assert.ok(Math.abs(lateral(track, o.d, o.x, outside[i].x)) > o.halfWidth + outside[i].halfWidth)
    }
    const o = spills.find(o => Math.abs(o.x) + o.halfWidth > Math.PI * track.section(o.d).radius)
    const { radius } = track.section(o.d)
    for (const side of [-1, 1]) for (const hit of [false, true]) {
      const race = start(1, track), [p] = race.racers
      Object.assign(p, { d: o.d, x: wrap(o.x + side * (o.halfWidth + (hit ? -0.01 : 0.01)), radius),
        jump: AIR_TIME / 2 })
      race.collect(p, p.d - 0.1)
      assert.equal(!!p.sulfur, hit)
    }
  }
})

test('Testosterone is carried, refreshes without stacking and lasts 600 driving ticks', () => {
  const race = start(), [p] = race.racers
  const normal = topSpeed(p)
  Object.assign(p, { v: normal, keys: KEY.GAS })
  giveItem(p, 'testosterone')
  assert.equal(p.testosterone, 0)
  assert.equal(unpack(race.snapshot().racers[0]).inventory[0].kind, 'testosterone')
  tap(p, KEY.DROP, KEY.GAS)
  tick(race)
  assert.equal(p.inventory.length, 0)
  assertClose(p.v, normal * 1.2)
  giveItem(p, 'testosterone')
  race.useItem(p)
  assert.equal(unpack(race.snapshot().racers[0]).testosterone, 10)
  assertClose(topSpeed(p), p.v)
  const startD = p.d
  for (let i = 0; i < 599; i++) moveKart(p, flat, STEP)
  assertClose(p.testosterone, STEP)
  assertClose(p.v, normal * 1.2)
  moveKart(p, flat, STEP)
  assertClose(p.d - startD, normal * 1.2 * 10)
  assert.equal(p.testosterone, 0)
  assertClose(p.v, normal)
  assertClose(topSpeed(p), normal)
})

test('Armor adds 50% thrust and 20% speed independently with boost, draft, shield and rails', () => {
  for (const boost of [false, true]) {
    const race = start(2), [p, normal] = race.racers
    for (const kart of [p, normal]) {
      kart.keys = KEY.GAS
      if (boost) Object.assign(kart, { boosting: 2, draft: 1, shieldBoost: 2 })
    }
    giveItem(p, 'testosterone')
    race.useItem(p)
    for (const kart of [p, normal]) moveKart(kart, flat, STEP)
    assertClose(p.v, 1.5 * normal.v)
    assertClose(topSpeed(p), 1.2 * topSpeed(normal))
    for (const kart of [p, normal]) {
      Object.assign(kart, { glycine: 2, x: flat.sample(kart.d, 'span'), v: 200 })
      moveKart(kart, flat, STEP)
    }
    assertClose(p.v, 1.2 * normal.v)
  }
})

test('Armored contact knocks even a boosted rival aside and hits only once per collision', () => {
  for (const side of [-1, 1]) {
    const race = start(2), [p, q] = race.racers
    if (side === -1) race.racers.reverse()
    Object.assign(q, { d: p.d, x: side * 0.8, boosting: 1, v: 50 })
    giveItem(p, 'testosterone')
    race.useItem(p)
    race.bump()
    assert.ok(q.shove * side > 18 && q.v < 30 && q.hit === 1.65)
    assert.equal(p.shove, 0)
    assert.equal(p.stats.hits, 0)
    assert.equal(p.stats.rams, 1)
    assert.deepEqual(race.events.at(-1), ['ramHit', q.id, p.id])
    assert.equal(unpack(race.snapshot().racers.find(row => row[0] === q.id)).hitKind, 'ramHit')
    q.shield = 0
    race.bump()
    assert.equal(p.stats.rams, 1)
    q.x = 5
    race.bump()
    q.x = 0
    race.bump()
    assert.equal(p.stats.rams, 2)
  }
})

test('Armor absorbs attacks and sulfur before shields, including a telepathic dive', () => {
  const race = start(2, fold), [p, q] = race.racers
  giveItem(p, 'shield')
  use(race, 'testosterone')
  const charge = p.charge
  for (const kind of ['oxygen', 'insulin', 'mega', 'slam']) race.impact(p, { kind, owner: q.id })
  race.blast(p, { kind: 'tele', owner: q.id })
  const rock = fold.items.find(o => o.kind === 'sulfur' && !o.spinRadius)
  Object.assign(p, { d: rock.d, x: rock.x })
  race.collect(p, p.d - 0.1)
  assert.equal(p.charge, charge)
  assert.equal(p.blocks, 3)
  assert.equal(race.events.filter(([kind]) => kind === 'armorBlock').length, 6)
  assert.ok(!p.slip && !p.hit && !p.stun && !p.sulfur)
  Object.assign(q, { d: p.d, x: p.x, testosterone: 5 })
  race.bump()
  assert.ok(!p.shove && !q.shove && !p.hit && !q.hit)
})

test('Armor shatters temporary walls and slicks but leaves fixed hazards for the next kart', () => {
  const race = start(2, fold), [p, q] = race.racers
  use(race, 'testosterone')
  Object.assign(p, { v: 60, x: 1 })
  for (const kind of ['c14', 'slam']) {
    race.walls.push({ d: 40, kind, until: race.time + 25 })
    p.d = 40.2
    race.collect(p, 39)
    assert.equal(race.walls.length, 0)
    assert.deepEqual(race.events.at(-1), ['wallBreak', p.id, kind, 40, 1, 60])
  }
  race.slicks.push({ d: 48, x: 1, owner: q.id })
  p.d = 48.2
  race.collect(p, 47)
  assert.equal(race.slicks.length, 0)
  assert.equal(q.stats.slicks, 0)
  for (const kind of ['lipid', 'proline']) {
    const { d, x } = fold.items.find(o => o.kind === kind)
    for (const kart of [p, q]) {
      Object.assign(kart, { d, x })
      race.collect(kart, d - 0.1)
    }
  }
  assert.ok(q.hop && q.slip && !p.hop && !p.slip)
  assert.equal(p.v, 60)
  assert.equal(p.stats.walls + p.stats.slips, 0)
})

test('Centrifuge shortens every rival jump for eight seconds and leaves the user alone', () => {
  const race = start(3), [a, user, bot] = race.racers
  bot.bot = true
  giveItem(user, 'gravity')
  tap(user, KEY.DROP)
  for (const p of race.racers) tap(p, KEY.JUMP)
  tick(race)
  assert.equal(user.gravity, 0)
  assert.equal(user.inventory.length, 0)
  assert.equal(a.gravity, bot.gravity)
  assert.equal(a.jump, bot.jump)
  const peak = p => jumpHeight({ ...p, jump: jumpTime(p) / 2 })
  assertClose(peak(user), 3.9)
  assertClose(peak(a), 3.9 * 1.2 / 1.6)
  assertClose(jumpTime(a), AIR_TIME * Math.sqrt(1.2) / 1.6)
  const packet = race.snapshot()
  const rival = unpack(packet.racers[0])
  assert.ok(rival.gravity > 7.9)
  assertClose(jumpHeight(rival), jumpHeight(a), 0.1)
  tick(race, 31)
  assert.ok(!a.jump && user.jump)
  tick(race, 447)
  assert.ok(a.gravity > 0 && bot.gravity > 0)
  tick(race)
  assert.ok(!a.gravity && !bot.gravity)
  tap(a, KEY.JUMP)
  tick(race)
  assert.equal(peak(a), peak(user))
})

test('Changing gravity mid-jump preserves height and never counts as another jump', () => {
  const race = start(2), [user, target] = race.racers
  tap(target, KEY.JUMP)
  tick(race, 10)
  const height = jumpHeight(target), remaining = target.jump
  giveItem(user, 'gravity')
  race.useItem(user)
  assertClose(jumpHeight(target), height)
  assert.ok(target.jump < remaining)
  target.gravity = STEP
  tick(race)
  assert.ok(!target.gravity && jumpHeight(target) > height)
  assert.equal(race.events.filter(([kind]) => kind === 'jump').length, 1)
})

test('Each fall increases Glycine odds at any rank without granting other comeback items or overriding Boomer', () => {
  const race = start(4)
  const [last, , second, first] = race.racers
  first.d += 400
  for (const p of [first, second, last]) {
    const count = (fullRails = false) => {
      let n = 0
      for (let i = 0; i < 1000; i++) {
        const reward = rollReward(race.racers, p, () => (i + 0.5) / 1000, false, fullRails)
        if (reward === 'glycine') n++
        if (p === first) assert.ok(!['tele', 'super'].includes(reward))
      }
      return n
    }
    let previous = count()
    assert.equal(previous, p === last ? 50 : 0)
    for (let falls = 1; falls <= 7; falls++) {
      p.stats.falls = falls
      const next = count()
      assert.ok(next > previous)
      previous = next
    }
    assert.equal(count(true), 0)
  }
})
