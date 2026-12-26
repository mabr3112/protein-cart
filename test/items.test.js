import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TAU, Track, wrap } from '../public/track.js'
import { ClientRace } from '../public/client-race.js'
import { AIR_TIME, BOOST_UNIT, buffers, giveItem, jumpHeight, jumpTime, KEY, lateral, MAX_AMMO, Race,
  releaseControls, setKeys, STEP, unpack } from '../public/race.js'
import { MEGA_COST, MEGA_STUN, MEGA_TIME, rewards, rollReward, SHOT_SPEEDS, TELE_HOVER, TELE_STUN } from '../public/items.js'

const flat = new Track(2, { name: 'Straight', pdb: 'Test', helices: [], sheets: [],
  ca: Array.from({ length: 130 }, (_, i) => [0, 0, -i * 3.8]) })
const fold = new Track(0)
function start(count = 1, track = flat) {
  const race = new Race(track, Array.from({ length: count }, (_, n) => ({ id: n + 1, car: 0 })), () => 0.3)
  race.time = 1
  for (const [i, p] of race.racers.entries()) Object.assign(p, { x: 0, d: 10 + i * 40 })
  return race
}
function tick(race, ticks = 1) {
  for (let i = 0; i < ticks; i++) race.step()
}
function tap(p, key) {
  setKeys(p, key)
  setKeys(p, 0)
}
function use(race, kind) {
  const [p] = race.racers
  giveItem(p, kind)
  tap(p, KEY.DROP)
  race.step()
}

test('Four boxes share each eligible site, including proline jumps, with gaps near 10 seconds', () => {
  for (const track of [flat, fold, new Track(1), new Track(30)]) {
    const boxes = track.items.filter(o => o.kind === 'box')
    assert.ok(boxes.length >= 4)
    if (track !== flat) assert.ok(boxes.some(o => o.hurdle))
    assert.ok(boxes[0].d >= 520)
    assert.ok(Math.abs(track.length / 52 / (boxes.length / 4) - 10) < 2)
    for (let i = 0; i < boxes.length; i += 4) {
      const row = boxes.slice(i, i + 4)
      assert.equal(new Set(row.map(o => o.x)).size, 4)
      for (const o of row) {
        assert.equal(o.d, row[0].d)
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
    const t = new Track(2, { ...flat.course, traits, ca: flat.course.ca.slice(0, traits.length) })
    const boxes = t.items.filter(o => o.kind === 'box')
    assert.equal(boxes.length, traits.length > 3 ? 4 : 0)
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
    for (let i = 0; i < 100; i++) bag.add(rollReward(race.racers, p, () => i / 100))
    return bag
  }
  assert.deepEqual(draws(leader), new Set(['single', 'triple', 'sugar', 'shield', 'heme']))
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
  assert.equal(front.shield + front.single + front.triple, 840)
  assert.equal(mid.sugar + mid.tank + mid.iptg, 300)
  assert.equal(mid.shield + mid.single + mid.triple, 320)
  assert.equal(mid.insulin + mid.heme + mid.gravity, 380)
  assert.equal(back.sugar + back.tank + back.iptg + back.super, 780)
  assert.ok(back.tank > draws(field[1]).tank && draws(field[1]).tank > mid.tank)
  assert.equal(draws(field[0], true).sugar, undefined)
  for (const p of field.slice(1)) p.finish = 20
  const alone = draws(field[0])
  assert.ok(!alone.tele && alone.tank >= back.tank)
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
  assert.equal(p.inventory[0].uses, 2)
  for (let i = 0; i < 3; i++) {
    tick(race, 50)
    tap(p, KEY.DROP)
    tick(race)
  }
  assert.equal(race.slicks.length, 4)
  assert.equal(p.lipids, 1)
  assert.ok(!p.inventory.length)
  tick(race, 50)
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

test('Only a deliberate full charge fires a mega shot. Box ammo can overfill, oxygen pickups cannot', () => {
  const race = start(1, fold)
  const [p] = race.racers
  p.ammo = MAX_AMMO
  giveItem(p, 'heme')
  assert.equal(p.ammo, 10)
  const o = fold.items.find(item => item.kind === 'oxygen')
  Object.assign(p, { d: o.d, x: o.x })
  race.collect(p, p.d - 0.1)
  assert.equal(p.ammo, 10)
  assert.ok(!race.hidden.has(o.id))
  setKeys(p, KEY.FIRE)
  tick(race, MEGA_TIME / STEP)
  assert.ok(!race.shots.length)
  releaseControls(p)
  tick(race)
  assert.ok(!race.shots.length && !p.fireHold)
  assert.equal(MEGA_TIME, 1)
  for (const n of [0, 59, 60]) {
    const before = p.ammo
    setKeys(p, KEY.FIRE)
    tick(race, n)
    setKeys(p, 0)
    tick(race)
    const mega = n === 60
    assert.equal(p.ammo, before - (mega ? 5 : 1))
    assert.equal(race.shots.at(-1).kind, mega ? 'mega' : 'oxygen')
    tick(race, 24)
  }
  assert.equal(SHOT_SPEEDS.mega, 124 * 0.8)
  assert.equal(MEGA_COST, 5)
  for (const rounds of [3, 4, 5]) {
    p.ammo = rounds
    setKeys(p, KEY.FIRE)
    tick(race, 62)
    assert.equal(p.fireHold, rounds === 5 ? 1 : 0)
    setKeys(p, 0)
    tick(race)
    assert.equal(race.shots.at(-1).kind, rounds === 5 ? 'mega' : 'oxygen')
    assert.equal(p.ammo, rounds === 5 ? 0 : rounds - 1)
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
    assert.ok(Math.abs(target.stun - 1.82) < 1e-8)
    const line = target.d
    for (let step = 1; step < MEGA_STUN / STEP; step++) {
      tick(race)
      assert.ok(!target.v && target.stun > 0 && jumpHeight(target) > 0)
      if (step === 54) {
        assert.ok(jumpHeight(target) > 7)
        const client = unpack(race.snapshot().racers[1])
        assert.ok(Math.abs(jumpHeight(client) - jumpHeight(target)) < 0.01)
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
    assert.equal(leader.blocks, 3)
  }
})

test('Slicks cost speed and grip. Jumping the natural ones grants a weaker, non-downgrading bubble', () => {
  const race = start(2, fold)
  const [p, q] = race.racers
  const oils = fold.items.filter(o => o.kind === 'lipid')
  assert.equal(oils.length, fold.items.filter(o => o.kind === 'shield').length)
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
  assert.ok(Math.abs(p.barrier - 2) < 1e-8)
  assert.ok(Math.abs(p.x - race.track.sample(p.d, 'offset')) < 0.01)
  tick(race, 2)
  assert.ok(p.turn < 0)
})

test('Cysteine columns fit the ribbon, hit airborne drivers and blur for five seconds independently of slip', () => {
  const vents = fold.items.filter(o => o.kind === 'sulfur')
  assert.deepEqual(vents.map(o => o.ca), [6, 30, 64, 76, 80, 94, 115, 127])
  for (const o of vents) {
    const span = fold.sample(o.d, 'span')
    assert.ok(o.halfWidth > 0 && o.halfWidth <= span * 0.35)
    assert.ok(Math.abs(o.x - fold.sample(o.d, 'offset')) + o.halfWidth <= span)
  }
  const race = start(2, fold)
  const [p, q] = race.racers
  const { d, x, halfWidth } = vents[2]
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
  const { d, x } = fold.items.find(o => o.kind === 'shield')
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

test('Both kinds of slick bypass a shield and a single sulfur burst breaks the entire shield', () => {
  const race = start(1, fold), [p] = race.racers
  giveItem(p, 'shield')
  const sulfur = fold.items.find(o => o.kind === 'sulfur')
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
  const course = { ...fold.course, traits: 'C'.repeat(fold.residues.length) }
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
  assert.ok(Math.abs(jumpTime(a) * 1.4 - AIR_TIME) < 1e-8)
  const peak = jumpHeight({ ...a, jump: jumpTime(a) / 2 })
  assert.ok(peak > 2.55 && peak < 2.8)
  const packet = race.snapshot()
  const rival = unpack(packet.racers[0])
  assert.ok(rival.gravity > 7.9 && Math.abs(jumpHeight(rival) - jumpHeight(a)) < 0.1)
  tick(race, 31)
  assert.ok(!a.jump && user.jump)
  tick(race, 447)
  assert.ok(a.gravity > 0 && bot.gravity > 0)
  tick(race)
  assert.ok(!a.gravity && !bot.gravity)
})

test('Changing gravity mid-jump preserves height and never counts as another jump', () => {
  const race = start(2), [user, target] = race.racers
  tap(target, KEY.JUMP)
  tick(race, 10)
  const height = jumpHeight(target), remaining = target.jump
  giveItem(user, 'gravity')
  race.useItem(user)
  assert.ok(Math.abs(jumpHeight(target) - height) < 1e-8 && target.jump < remaining)
  target.gravity = STEP
  tick(race)
  assert.ok(!target.gravity && jumpHeight(target) > height)
  assert.equal(race.events.filter(([kind]) => kind === 'jump').length, 1)
})
