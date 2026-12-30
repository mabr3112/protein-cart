import { test } from 'node:test'
import { steer } from './pilot.js'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { courses } from '../public/assets/molecules.js'
import { rng } from '../public/random.js'
import { Track, EDGE_LIMIT, INNER_RADIUS, makeFrame, RADIUS, wrap } from '../public/track.js'
import { AIR_TIME, BOOST_UNIT, cars, HELIX_YAW, jets, JUMP_HEIGHT, jumpHeight, KART_SCALE, KEY, lateral, MAX_AMMO, buffers,
  MAX_PLAYERS, Race, STEP, drive, gridStartIndex, rank, setKeys, topSpeed, unpack } from '../public/race.js'
import { assertClose, straightTrack, tap, tick } from './race-helpers.js'

const tracks = courses.map((c, i) => new Track(i))
const first = tracks[0]
const entry = { id: 1, car: 0, jet: 0, name: 'Test' }

test('RAD35 is the only RAD racer and has a complete art file', async () => {
  assert.deepEqual(cars.map(c => c.id), ['RAD35'])
  for (const c of cars) {
    const buf = await readFile(new URL('../public/assets/' + c.id + '.bin', import.meta.url))
    const n = buf.readUInt16LE()
    assert.ok(n > 100)
    assert.equal(buf.readUInt16LE(2), 2)
    let offset = 4 + n * 7
    let previous = Infinity
    for (let lod = 0; lod < 2; lod++) {
      offset += offset % 2
      const vertices = buf.readUInt16LE(offset), faces = buf.readUInt16LE(offset + 2)
      assert.ok(vertices > 100 && vertices < previous)
      previous = vertices
      offset += 4 + 9 * vertices
      offset += offset % 2
      for (let j = 0; j < faces * 3; j++, offset += 2) assert.ok(buf.readUInt16LE(offset) < vertices)
    }
    assert.equal(offset, buf.length)
  }
  assert.ok(jets.length >= 2)
})

for (const track of tracks) {
  test(track.course.pdb + ' has a continuous 3D ribbon and a pad for each ordinary helical Cα', () => {
    const { course, pads, residues, frames } = track
    assert.equal(residues.length, course.pdb === '1LYZ' ? 129 : 164)
    const helical = course.helices.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))
    assert.equal(helical.length, course.pdb === '1LYZ' ? 35 : 107)
    const ordinary = helical.filter(ca => !track.raggedHelices.some(h => ca >= h.first && ca <= h.last))
    assert.deepEqual(pads.map(p => p.ca), ordinary)
    for (let i = 1; i < residues.length; i++) assert.ok(residues[i] > residues[i - 1])
    for (const pad of pads) {
      assert.equal(pad.d, residues[pad.ca - 1])
      assert.equal(track.section(pad.d).tube, 1)
      const { inside, radius } = track.section(pad.d)
      assert.equal(radius, (inside ? INNER_RADIUS : RADIUS) * track.widthScale)
      const a = track.frame(pad.d, pad.x), b = track.frame(pad.d, pad.x + 2 * radius * Math.PI)
      assert.ok(a.pos.distanceTo(b.pos) < 0.0001)
      assert.ok(a.up.distanceTo(b.up) < 0.0001)
      const center = track.frame(pad.d, pad.x, inside ? radius : -radius)
      assert.ok(center.pos.distanceTo(track.section(pad.d).pos) < 1.1)
      assert.ok(a.right.dot(track.frame(pad.d, pad.x + 0.1).pos.sub(a.pos)) > 0.099)
    }
    assert.equal(track.helices.filter(h => h.inside).length, track.helices.length / 2)
    assert.ok(track.helices.every((h, i) => h.inside === !!(i % 2)))
    assert.ok(frames.some(f => !f.tube && !f.arrow && !f.pinch && Math.abs(f.width - 6.35 * 1.3 * 1.05 * 1.1 * 1.3) < 1e-6))
    for (let i = 1; i < frames.length; i++) {
      assert.ok(frames[i].pos.distanceTo(frames[i - 1].pos) < 2.2)
      assert.ok(frames[i].up.dot(frames[i - 1].up) > 0.97)
      assert.ok(Math.abs(frames[i].right.dot(frames[i].forward)) < 1e-6)
    }
    assert.equal(track.residue(track.length), course.ca.length)
    const temp = makeFrame()
    for (let d = -15; d < track.length + 20; d++) {
      track.frame(d, 1.7, 0.1, temp)
      assertClose(temp.rotation.length(), 1, 0.00001)
    }
  })

  test(track.course.pdb + ' banks loops inward and gives advance directions over crests', () => {
    const { frames, step } = track
    let turns = 0, inward = 0, signs = 0, last = -Infinity
    for (let i = 6; i < frames.length - 6; i++) {
      const f = frames[i], d = i * step
      const bend = frames[i + 6].forward.clone().sub(frames[i - 6].forward).divideScalar(12 * step)
      assert.ok(f.guard >= 0 && f.guard <= 1)
      if (f.tube === 1) assert.equal(f.guard, 0)
      const byHelix = track.helices.some(h => d > h.start - h.enter - 24 && d < h.end + h.exit + 36)
      if (!byHelix && (f.airArrow || (!f.tube && bend.dot(f.up) <= -0.0025))) assert.equal(f.guard, 1)
      // The former Hard lean adds up to three degrees of roll per metre.
      assert.ok(Math.abs(f.bank - frames[i - 1].bank) < Math.PI / 60 * step)
      if (f.tube || f.arrow) assert.equal(Math.abs(f.bank), 0)
      if (!f.tube && !f.arrow && bend.length() > 0.005) {
        turns++
        if (bend.dot(f.up) > 0) inward++
      }
      if (f.airArrow) {
        assert.ok(!f.tube && bend.dot(f.up) < 0 && d - last >= 36)
        const change = track.sample(d + 28, 'heading') - track.sample(d - 4, 'heading')
        assert.equal(f.airArrow.direction, Math.abs(change) < 0.095 ? 0 : Math.sign(change))
        signs++
        last = d
      }
      if (!f.tube && bend.dot(f.up) < -0.003) assert.ok(d - last < 36)
    }
    assert.ok(signs > 0 && inward / turns > 0.8)
  })

  test(track.course.pdb + ' places a separate, shared pickup lane for each side-chain reward', () => {
    const rewards = track.items.filter(o => ['oxygen', 'sugar', 'lipid', 'lipidPickup'].includes(o.kind))
    for (const [i, trait] of [...track.course.traits].entries()) {
      const row = rewards.filter(o => o.ca === i + 1)
      const ragged = track.raggedHelices.some(h => i + 1 >= h.first && i + 1 <= h.last)
      const kinds = ragged ? ('STNQY'.includes(trait) ? ['sugar', 'sugar'] : []) :
        trait === 'E' ? ['oxygen', 'oxygen', 'oxygen'] : trait === 'D' ? ['oxygen', 'oxygen'] :
        trait === 'T' ? ['sugar', 'sugar'] : trait === 'I' ? ['lipidPickup'] : 'VL'.includes(trait) ? ['lipid'] : []
      assert.deepEqual(row.map(o => o.kind), kinds, trait + (i + 1))
      for (const [lane, o] of row.entries()) {
        assert.equal(o.d, track.residues[i])
        assert.ok(Math.abs(o.x - track.sample(o.d, 'offset')) < track.sample(o.d, 'span'))
        if (lane) assert.ok(o.x - row[lane - 1].x + 1e-8 >= o.halfWidth + row[lane - 1].halfWidth)
        if (o.kind === 'lipid') {
          assert.ok(o.halfWidth >= 2.7)
          const pad = track.pads.find(p => p.ca === o.ca)
          if (pad) assert.ok(Math.abs(lateral(track, o.d, o.x, pad.x)) > o.halfWidth + pad.halfWidth)
        }
      }
    }
    const [oxygen] = rewards.filter(o => o.kind === 'oxygen')
    const lanes = rewards.filter(o => o.d === oxygen.d)
    const race = new Race(track, [entry, { ...entry, id: 2 }])
    for (const [i, p] of race.racers.entries()) {
      p.d = oxygen.d
      p.x = lanes[i].x
      race.collect(p, p.d - 0.1)
      assert.equal(p.ammo, 1)
    }
    assert.equal(race.hidden.size, 2)
    assert.deepEqual(new Track(track.index).items, track.items)
  })

  test(track.course.pdb + ' supports a full starting grid', () => {
    const race = new Race(track, Array.from({ length: MAX_PLAYERS }, (_, i) => ({
      ...entry, id: i ? -i : 1, car: 0, rival: i ? i - 1 : undefined, bot: !!i,
    })), rng(42))
    assert.ok(gridStartIndex(track) * track.step < race.racers.at(-1).d)
    for (let n = 0; n < 60 * 190 && !race.done; n++) {
      if (n % 4 === 0) setKeys(race.racers[0], KEY.GAS | steer(race, race.racers[0]))
      race.step()
    }
    assert.ok(race.done)
    for (const p of race.racers) {
      assert.ok(p.finish > 0)
      assert.equal(p.d, track.length)
      assert.ok(p.ammo >= 0 && p.ammo <= MAX_AMMO)
    }
    assert.ok(race.events.some(e => e[0] === 'hit'))
    assert.ok(race.events.some(e => e[0] === 'pad'))
    assert.ok(race.events.some(e => e[0] === 'atp'))
    assert.equal([...race.racers].sort(rank)[0].finish, Math.min(...race.racers.map(p => p.finish)))
  })
}

test('Oxygen is shared, capped at three, respawns and can be fired once per press', () => {
  const race = new Race(first, [entry, { ...entry, id: 2 }])
  race.time = 0
  const [a, b] = race.racers
  const shared = first.items.find(o => o.kind === 'oxygen' && !first.section(o.d).tube)
  a.d = b.d = shared.d
  a.x = b.x = shared.x
  race.collect(a, shared.d - 0.1)
  race.collect(b, shared.d - 0.1)
  assert.equal(a.ammo, 1)
  assert.equal(b.ammo, 0)
  tick(race, 180)
  b.x = shared.x // The collision has separated the two karts.
  race.collect(b, shared.d - 0.1)
  assert.equal(b.ammo, 1)
  for (const o of first.items.filter(o => o.kind === 'oxygen').slice(5, 15)) {
    a.d = o.d + 0.1
    a.x = o.x
    race.collect(a, o.d - 0.2)
  }
  assert.equal(a.ammo, 3)
  a.d = 6
  b.d = a.d + 25
  b.v = a.v = 50
  a.x = b.x = 0
  setKeys(a, KEY.FIRE)
  tick(race, 24)
  assert.equal(a.ammo, 2)
  assert.ok(b.hit > 0)
  assert.ok(b.v < a.v)
  assert.equal(a.hit, 0)
  const snapshot = race.snapshot()
  assert.ok(snapshot.events.some(([kind, target, owner]) => kind === 'hit' && target === b.id && owner === a.id))
  assert.equal(unpack(snapshot.racers[0]).ammo, 2)
  assert.equal(race.snapshot().events.length, 0)
})

test('The targeted kart gets a countdown, and jumping on the cue dodges an O₂ shot', () => {
  for (const dodge of [false, true]) {
    const race = new Race(first, [entry, { ...entry, id: 2 }])
    race.time = 1
    const [shooter, target] = race.racers
    Object.assign(shooter, { ammo: 1, fire: true, x: 0 })
    Object.assign(target, { d: 90, x: 0, v: cars[0].top, keys: KEY.GAS })
    let warned, previous = Infinity
    for (let i = 0; i < 80; i++) {
      if (dodge && i === warned + 18) setKeys(target, KEY.GAS | KEY.JUMP)
      race.step()
      assert.equal(shooter.incoming, 0)
      if (target.jump || target.hit) assert.equal(target.incoming, 0)
      if (!target.incoming) continue
      assert.ok(target.incoming < previous)
      if (warned === undefined) {
        warned = i
        assert.ok(target.incoming > 0.79 && target.incoming <= 0.82)
        const row = race.snapshot().racers[1]
        assertClose(unpack(row).incoming, target.incoming, 0.006)
      }
      previous = target.incoming
    }
    assert.ok(warned > 0)
    assert.equal(!!target.hit, !dodge)
    assert.equal(target.incoming, 0)
  }
})

test('O₂ warnings respect reach, shot lifetime, shields and the nearest target across a cylinder seam', () => {
  for (const h of first.helices.slice(0, 2)) {
    const race = new Race(first, [entry, { ...entry, id: 2 }, { ...entry, id: 3 }])
    const [shooter, target, other] = race.racers
    const edge = Math.PI * h.radius
    Object.assign(shooter, { d: h.start + 5, x: edge - 0.5, ammo: 1 })
    Object.assign(target, { d: shooter.d + 55, x: 0 })
    Object.assign(other, { d: shooter.d + 70, x: -edge + 0.5, shield: 1 })
    race.shoot(shooter)
    race.projectiles()
    assert.ok(race.racers.every(p => !p.incoming))
    other.shield = 0
    target.x = -edge + 0.5
    race.projectiles()
    assert.ok(target.incoming > 0 && !other.incoming)
    race.shots.push({ ...race.shots[0], d: target.d - 16 })
    race.projectiles()
    assert.ok(target.incoming < 0.1 && target.incoming > 0)
    for (const s of race.shots) s.life = STEP * 2
    race.projectiles()
    assert.ok(race.racers.every(p => !p.incoming))
  }
})

test('Sugar is stored for Shift, ATP and pads fire immediately, lipids reduce grip', () => {
  const race = new Race(first, [entry])
  const p = race.racers[0]
  function take(kind) {
    const obj = first.items.find(o => o.kind === kind)
    p.d = obj.d
    p.x = obj.x
    race.collect(p, p.d - 0.5)
  }
  p.charge = 47
  take('sugar')
  assert.equal(p.charge, BOOST_UNIT + 47)
  setKeys(p, KEY.GAS)
  p.v = cars[0].top
  drive(p, first, STEP)
  assert.equal(p.charge, BOOST_UNIT + 48)
  setKeys(p, KEY.GAS | KEY.BOOST)
  drive(p, first, STEP)
  assert.equal(p.charge, 49)
  assert.ok(p.v > cars[0].top)
  take('pad')
  assert.ok(p.pad > 0 && p.v > cars[0].top)
  take('atp')
  assert.ok(p.kick > 1 && p.v > cars[0].top)
  take('lipid')
  assert.ok(p.slip > 1 && Math.abs(p.vx) > 10)
})

test('Boost refills only in play. A press spends one whole unit even when held or released early', () => {
  const race = new Race(first, [entry])
  const [p] = race.racers
  tick(race, 120)
  assert.equal(p.charge, BOOST_UNIT)
  p.charge = 0
  for (let i = 0; i < BOOST_UNIT - 2; i++) drive(p, first, STEP)
  setKeys(p, KEY.BOOST)
  drive(p, first, STEP)
  assert.equal(p.boosting, 0)
  assert.equal(unpack(race.snapshot().racers[0]).charge, BOOST_UNIT - 1)
  drive(p, first, STEP)
  assert.equal(p.charge, BOOST_UNIT)
  assert.equal(p.boosting, 0)
  p.charge = BOOST_UNIT * 3
  setKeys(p, 0)
  setKeys(p, KEY.BOOST)
  for (let i = 0; i < 60; i++) {
    setKeys(p, KEY.BOOST | KEY.GAS)
    drive(p, first, STEP)
    assert.ok(p.boosting > 0)
  }
  drive(p, first, STEP)
  assert.equal(p.boosting, 0)
  assert.equal(p.charge, BOOST_UNIT * 2 + 61)
  for (let i = 0; i < 2; i++) {
    setKeys(p, 0)
    tap(p, KEY.BOOST)
    drive(p, first, STEP)
  }
  const state = unpack(race.snapshot().racers[0])
  assert.equal(state.charge, 63)
  assert.equal(state.boosting, 1.98)
})

test('Passive charge and sugar respect the cap, leaving unneeded sugar for other players', () => {
  const race = new Race(first, [entry])
  const [p] = race.racers
  const run = first.items.filter(o => o.kind === 'sugar')
  const full = BOOST_UNIT * buffers[0].bars
  p.charge = full - 1
  drive(p, first, STEP)
  drive(p, first, STEP)
  assert.equal(p.charge, full)
  for (const [i, o] of run.slice(0, 2).entries()) {
    if (i) p.charge -= 11
    p.d = o.d
    p.x = o.x
    race.collect(p, p.d - 0.2)
    assert.equal(p.charge, full)
    assert.equal(race.hidden.has(o.id), !!i)
  }
})

test('Wrapping a cylinder is safe, missing a flat edge respawns behind', () => {
  const race = new Race(first, [entry])
  const p = race.racers[0]
  race.time = 1
  p.d = first.pads[3].d
  p.v = 50
  p.keys = KEY.RIGHT
  p.x = Math.PI * first.section(p.d).radius - 0.2
  tick(race, 15)
  assert.ok(p.x < 0 && !p.fall)
  assertClose(wrap(p.x, first.section(p.d).radius), p.x, 0.001)
  p.d = 700
  p.x = first.sample(p.d, 'offset') + first.sample(p.d, 'span') + EDGE_LIMIT + 0.6
  race.step()
  assert.ok(p.fall)
  const fallPoint = p.d
  p.keys = 0
  while (p.fall) race.step()
  assert.equal(p.x, first.section(p.d).offset)
  assert.equal(p.d, fallPoint - 32)
  assert.equal(p.yaw, 0)
  assert.ok(p.shield)
})

test('Helix cues lead to the exit lane all the way around both surfaces', () => {
  for (const track of tracks) for (const helix of track.helices) {
    const { start, end, radius } = helix
    assert.equal(track.exitGuide(start - 1, 0), null)
    assert.deepEqual(track.exitGuide(end, 0), { direction: 'ahead', distance: 0 })
    assert.equal(track.exitGuide(end + helix.exit, 0), null)
    assert.deepEqual(track.exitGuide(start + 1, 0), { direction: 'ahead', distance: track.residueDistance(start + 1, end) })
    for (const distance of [0.1, 9.2, 24]) {
      const d = end - distance
      assert.equal(track.exitGuide(d, -1.5).direction, 'ahead')
      assertClose(track.exitGuide(d, 1.5).distance, track.residueDistance(d, end))
      assert.equal(track.exitGuide(d, -5).direction, 'right')
      assert.equal(track.exitGuide(d, 5).direction, 'left')
      assert.equal(track.exitGuide(d, radius * Math.PI - 0.1).direction, 'left')
      if (track.section(d).tube === 1) assert.equal(track.exitGuide(d, radius * Math.PI + 0.1).direction, 'right')
    }
  }
})

test('Unsteered karts keep their bearing through a bend on every side of a helix', () => {
  for (const track of tracks) for (const h of track.helices) {
    const [p] = new Race(track, [entry]).racers
    let strongest = 0
    for (let i = Math.ceil(h.start / track.step) + 1; (i + 2) * track.step < h.end; i++) {
      for (const side of [-0.5, 0, 0.5, 1]) {
        const x = side * Math.PI * h.radius
        Object.assign(p, { d: i * track.step, x, yaw: 0, vx: 0, v: topSpeed(p), keys: KEY.GAS })
        const before = track.frame(p.d, x)
        const { forward } = track.frame(p.d + track.step, x)
        const corner = Math.atan2(forward.dot(before.right), forward.dot(before.forward))
        strongest = Math.max(strongest, Math.abs(corner))
        drive(p, track, track.step / p.v)
        assert.ok(!p.fall && Math.abs(p.yaw + corner) < 1e-8)
      }
    }
    assert.ok(strongest > 0.001)
  }
})

test('Unrolling a straight helix preserves the chosen fraction of the lane', () => {
  const track = straightTrack(36, { helices: [[5, 12], [20, 28]] })
  for (const h of track.helices) {
    const [p] = new Race(track, [entry]).racers
    Object.assign(p, { d: h.end + 1, v: 40, keys: KEY.GAS })
    p.x = track.sample(p.d, 'span') / 2
    while (track.section(p.d).tube > 0.85) {
      drive(p, track, STEP)
      assertClose(p.x / track.sample(p.d, 'span'), 0.5, 1e-6)
    }
  }
})

test('Even sustained drift and full boost carry the kart down either type of helix', () => {
  for (const track of tracks) for (const h of track.helices) {
    for (const key of [KEY.LEFT, KEY.RIGHT]) {
      const race = new Race(track, [{ ...entry, buffer: 1, jet: 2 }])
      const [p] = race.racers
      p.d = h.start
      p.v = 85
      p.boosting = 12
      setKeys(p, KEY.GAS | KEY.DRIFT | key)
      let frames = 0
      while (p.d < h.end && frames++ < 60 * 10) {
        const from = p.d
        drive(p, track, STEP)
        assert.ok(!p.fall && Math.abs(p.yaw) <= HELIX_YAW)
        assert.ok(p.d - from >= p.v * STEP * 0.89)
      }
      assert.ok(p.d >= h.end)
      assert.ok(Math.abs(p.yaw) > 0.33)
    }
  }
})

test('A pad boosts along the chosen line without steering or cancelling the slide', () => {
  // Use the two long cylinders without a crest replacing either pad run.
  const road = new Track(0, { ...first.course, theme: 'midnight-transit' })
  for (const h of road.helices.slice(0, 2)) for (const sign of [-1, 1]) {
    const pad = h.pads[1]
    const race = new Race(road, [entry])
    const [p] = race.racers
    Object.assign(p, { d: pad.d, x: pad.x, v: 70, vx: 30 * sign, yaw: sign * HELIX_YAW, boosting: 1 })
    race.collect(p, p.d - 0.1)
    assert.equal(p.v, 80)
    assert.equal(p.vx, 30 * sign)
    assert.equal(p.yaw, sign * HELIX_YAW)
    const snapshot = unpack(race.snapshot().racers[0])
    assert.equal(snapshot.pad, 0.85)
    assert.equal(snapshot.vx, 30 * sign)
    drive(p, road, STEP)
    assertClose(p.d - pad.d, p.v * Math.cos(HELIX_YAW) * STEP)
    assert.ok(sign * p.vx > 30)
    setKeys(p, KEY.GAS | (sign === 1 ? KEY.LEFT : KEY.RIGHT))
    for (let i = 0; i < 48; i++) drive(p, road, STEP)
    assert.ok(p.pad > 0 && sign * p.yaw < HELIX_YAW && sign * p.vx < 30)
    // At full lock the new steering can take just over a pad to reverse.
    for (let i = 0; i < 6; i++) drive(p, road, STEP)
    assert.ok(sign * p.yaw < 0 && sign * p.vx < 0)
  }
})

test('Helix pads reward steering adjustments on either surface, with a safe exit', () => {
  const gains = { inside: 0, outside: 0 }
  for (const track of tracks) for (const h of track.helices) {
    const run = adjust => {
      const race = new Race(track, [entry])
      const [p] = race.racers
      race.time = 1
      p.v = 60
      p.d = h.start - 26
      for (let n = 0; p.d < h.end + 38 && n < 2400; n++) {
        p.keys = KEY.GAS
        if (!adjust && p.d >= h.start && p.d < h.end) p.keys |= h.inside ? KEY.LEFT : KEY.RIGHT
        // Aim for the next reachable pad, looking into the bend. Use a
        // drift for sharper turns and leave room to straighten at the exit.
        const next = h.pads.find(o => o.d > p.d + 2 && o.d + 24 < h.end &&
          Math.abs(lateral(track, p.d, p.x, o.x)) < o.halfWidth + Math.max(0, o.d - p.d - 6) * 0.35)
        if (adjust && next) {
          const dx = lateral(track, p.d, p.x, next.x)
          const turn = Math.atan2(dx, Math.max(12, next.d - p.d)) + track.turn(p.d, next.d, p.x) / 2 - p.yaw - p.turn * 0.07
          if (Math.abs(turn) > 0.035) p.keys |= turn > 0 ? KEY.RIGHT : KEY.LEFT
          if (Math.abs(turn) > 0.23) p.keys |= KEY.DRIFT
        } else if (adjust) p.keys |= steer(race, p)
        race.step()
        if (!adjust && p.d > h.end) break
      }
      assert.ok(p.d >= h.end + (adjust ? 38 : 0) && !p.fall)
      assert.ok(!race.events.some(e => e[0] === 'fall'))
      return race.events.filter(e => e[0] === 'pad').length
    }
    const held = run(false)
    assert.ok(held <= h.pads.length / 2)
    const aimed = run(true)
    assert.ok(aimed >= held)
    gains[h.inside ? 'inside' : 'outside'] += aimed - held
  }
  assert.ok(gains.inside > 0 && gains.outside > 0)
})

test('Jump is a single local-normal arc, clears hazards and ignores held keys', () => {
  const race = new Race(first, [entry, { ...entry, id: 2 }])
  race.time = 1
  const [p, q] = race.racers
  q.d = -50
  tap(p, KEY.JUMP)
  tick(race, Math.ceil(AIR_TIME / (2 * STEP)))
  const decoded = unpack(race.snapshot().racers[0])
  assertClose(jumpHeight(decoded), 3.9, 0.005)
  const peak = jumpHeight({ ...p, jump: AIR_TIME / 2 })
  assertClose(8 * peak / AIR_TIME ** 2, 1.5 * 8 * 3.25 / 0.8 ** 2)
  for (const h of first.helices) {
    const d = (h.start + h.end) / 2, x = h.radius
    const ground = first.frame(d, x)
    const air = first.frame(d, x, jumpHeight(decoded))
    assert.ok(air.pos.sub(ground.pos).dot(ground.up) > 3.89)
  }
  for (const kind of ['oxygen', 'sugar', 'lipid', 'lipidPickup', 'pad', 'atp']) {
    const o = first.items.find(o => o.kind === kind)
    p.d = o.d
    p.x = o.x
    race.collect(p, p.d - 0.5)
  }
  assert.ok(!p.ammo && !p.slip && !p.kick && !p.pad && !race.hidden.size)
  q.d = p.d - 1
  q.x = p.x
  q.ammo = 1
  race.shoot(q)
  race.projectiles()
  race.bump()
  assert.equal(p.hit, 0)
  assert.equal(p.shove, 0)
  q.d = 0
  for (let i = 0; i < 90; i++) {
    setKeys(p, KEY.JUMP)
    race.step()
  }
  assert.equal(p.jump, 0)
  assert.ok(p.slip === 0 && !p.recovery)
  setKeys(p, 0)
  setKeys(p, KEY.JUMP)
  race.step()
  assert.ok(p.jump > 0)
  assert.equal(race.events.filter(([kind]) => kind === 'jump').length, 1)
})

test('A wider lipid patch can be clipped at the edge, skirted, or jumped', () => {
  for (const track of tracks) {
    const slick = track.items.find(o => o.kind === 'lipid' && !track.section(o.d).tube)
    for (const [distance, jump, slips] of [[2.7, 0, true], [2.9, 0, false], [0, AIR_TIME / 2, false]]) {
      const race = new Race(track, [entry])
      const [p] = race.racers
      Object.assign(p, { d: slick.d, x: slick.x - Math.sign(slick.x) * distance, jump })
      race.collect(p, p.d - 0.1)
      assert.equal(!!p.slip, slips)
    }
  }
})

test('Only ordinary oxygen has the narrower lock and gentler homing turn', () => {
  const firstStep = (kind, x) => {
    const race = new Race(first, [entry, { ...entry, id: 2 }])
    const [a, b] = race.racers
    a.x = 0
    Object.assign(b, { x, d: 46 })
    race.launchShot(a, kind)
    race.projectiles()
    return race.shots[0].x
  }
  assert.equal(firstStep('oxygen', 5), 0)
  assertClose(firstStep('oxygen', 3), 6.75 * 0.7 * STEP)
  assert.equal(firstStep('mega', 7), 45 * STEP)
  assert.equal(firstStep('insulin', 5), 18 * STEP)
})

test('An oxygen shot must hit the smaller hull', () => {
  for (const [x, hit] of [[1.15, true], [1.16, false]]) {
    const race = new Race(first, [entry, { ...entry, id: 2 }])
    const [a, b] = race.racers
    Object.assign(a, { ammo: 1, x: 0, d: 10 })
    Object.assign(b, { x, d: 12.5 })
    race.shoot(a)
    race.projectiles()
    assert.equal(!!b.hit, hit)
  }
})

test('Racer contact extends 50% farther on every axis without resizing the visible kart', () => {
  assert.equal(KART_SCALE, 0.578 * 0.85)
  for (const [x, d, height] of [[3.55, 0, 0], [0, 2.8, 0], [0, 0, 2.1]]) {
    for (const size of [1.49, 1.51]) {
      const race = new Race(first, [entry, { ...entry, id: 2 }])
      const [a, b] = race.racers
      const scale = KART_SCALE * size
      const jump = AIR_TIME / 2 * (1 - Math.sqrt(1 - height * scale / JUMP_HEIGHT))
      Object.assign(b, { x: a.x + x * scale, d: a.d + d * scale, jump })
      assertClose(jumpHeight(b), height * scale)
      race.bump()
      assert.equal(a.shove * b.shove < 0, size < 1.5)
    }
  }
})

test('A boost bump transfers a strong sideways impulse only once, including across tunnel seams', () => {
  const run = (boost, tunnel = false) => {
    const race = new Race(first, [entry, { ...entry, id: 2 }])
    race.time = 1
    const [a, b] = race.racers
    const edge = tunnel ? Math.PI * first.helices[1].radius : 0
    a.d = tunnel ? first.helices[1].start + 30 : 10
    b.d = a.d + 1
    a.x = edge - 0.55
    b.x = -edge + 0.55
    a.boosting = boost
    race.bump()
    const speed = unpack(race.snapshot().racers[1]).shove
    race.bump()
    assert.equal(b.shove, speed)
    assert.ok(a.shove < 0 && b.shove > 0)
    const x = b.x
    for (let i = 0; i < 18; i++) drive(b, first, STEP)
    return b.x - x
  }
  assert.ok(run(1) > run(0) + 1.8)
  assert.ok(run(1, true) > 2.5)
})

test('A pass through the middle takes one molecule. The other lane stays live and each respawns after three seconds', () => {
  for (const kind of ['sugar', 'atp']) {
    const race = new Race(first, [entry, { ...entry, id: 2 }])
    const [a, b] = race.racers
    const site = first.items.find(o => o.kind === kind)
    const pair = first.items.filter(o => o.kind === kind && o.d === site.d)
    assert.equal(pair.length, 2)
    const take = (p, x) => {
      Object.assign(p, { d: site.d, x, charge: 0 })
      race.collect(p, site.d - 0.1)
    }
    race.time = 10
    take(a, (pair[0].x + pair[1].x) / 2)
    assert.equal(race.hidden.size, 1)
    const available = pair.find(o => !race.hidden.has(o.id))
    assert.ok(available)
    a.d = 0
    tick(race, 30)
    take(b, available.x)
    assert.equal(race.hidden.size, 2)
    b.d = 10
    tick(race, 149)
    assert.equal(race.hidden.size, 2)
    race.step()
    assert.deepEqual([...race.hidden.keys()], [available.id])
    tick(race, 30)
    assert.equal(race.hidden.size, 0)
  }
})
