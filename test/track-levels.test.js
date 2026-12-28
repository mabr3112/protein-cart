import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Track, trackLevels } from '../public/track.js'
import { ClientRace } from '../public/client-race.js'
import { AIR_TIME, drive, JUMP_HEIGHT, KEY, Race, STEP } from '../public/race.js'
import { assertClose } from './race-helpers.js'

const roads = trackLevels.map((_, level) => new Track(0, undefined, level))
const player = { id: 1, car: 0, jet: 0, buffer: 0 }

test('Loop bend increases from 80% to 90% to 100% without changing the backbone', () => {
  const [easy, , hard] = roads
  const natural = new Track(0, undefined, 0, 100, 0)
  assert.equal(easy.level.width, 1.05 * 1.1)
  assert.ok(hard.frames.some((f, i) => Math.abs(f.bank - natural.frames[i].bank) > 0.4))
  for (const [level, track] of roads.entries()) {
    const bend = [80, 90, 100, 80][level]
    assert.equal(track.trackBend, bend)
    assert.equal(track.length, easy.length)
    assert.deepEqual(track.residues, hard.residues)
    for (const [i, f] of track.frames.entries()) {
      const base = easy.frames[i]
      if (!f.tube) assertClose(f.span, (level === 1 || level === 2 ? 0.95 : 1) * base.span)
      if (f.tube === 1) assertClose(f.span, base.span)
      const bank = natural.frames[i].bank
      const turn = hard.frames[i].bank - bank
      assertClose(f.bank - bank, turn * bend / 100)
      if (f.loop <= 0) assert.equal(turn, 0)
      assert.ok(f.pos.equals(hard.frames[i].pos))
    }
  }
  const override = new Track(0, undefined, 0, 100, 100)
  assert.deepEqual(override.frames.map(f => f.heading), hard.frames.map(f => f.heading))
})

test('Lobby track width scales each surface once without changing the route or pad angles', () => {
  const base = roads[2]
  for (const width of [75, 125]) {
    const factor = width / 100
    const track = new Track(0, undefined, 2, width)
    assert.equal(track.length, base.length)
    for (const [i, f] of track.frames.entries()) {
      const standard = base.frames[i]
      assertClose(f.span, standard.span * factor)
      assertClose(f.exitSpan, standard.exitSpan * factor)
      assert.equal(f.heading, standard.heading)
    }
    for (const [i, h] of track.helices.entries()) {
      const original = base.helices[i]
      for (const [j, pad] of h.pads.entries()) {
        assertClose(pad.x / h.radius, original.pads[j].x / original.radius)
        assertClose(pad.halfWidth, original.pads[j].halfWidth * factor)
      }
    }
  }
})

test('A far-side warning never resets a kart still on either kind of cylinder', () => {
  for (const track of roads) {
    for (const inside of [false, true]) {
      const helix = track.helices.find(h => h.inside === inside)
      for (const side of [-0.75, -0.46, 0.46, 0.75]) {
        const [p] = new Race(track, [player]).racers
        Object.assign(p, { d: helix.end - 0.25, v: 50, keys: KEY.GAS, x: side * Math.PI * helix.radius })
        const warning = track.exitGuide(p.d, p.x)
        drive(p, track, STEP)
        assert.ok(p.d > helix.end)
        assert.equal(!!warning.unsafe, !!track.level.strictExit && Math.abs(side) > 0.5)
        assert.equal(p.fall, 0)
      }
    }
  }
})

test('An open helix lip leads onto three guarded residues, stopping at the next approach', () => {
  for (const track of roads.filter(t => !t.level.fullRails)) for (const h of track.helices) {
    const start = h.end + h.exit
    const next = track.helices[track.helices.indexOf(h) + 1]
    const end = Math.min(track.residues[track.residue(start) + 2], next ? next.start - next.enter : Infinity)
    for (let d = h.start; d < start - track.step; d++) assert.equal(track.sample(d, 'guard'), 0)
    for (let d = start + 3; d < end - 11; d++) assert.equal(track.sample(d, 'guard'), 1)
    if (next) assert.equal(track.sample(next.start, 'guard'), 0)
    for (const side of [-1, 1]) {
      const [p] = new Race(track, [player]).racers
      Object.assign(p, { d: start + 3, x: track.sample(start + 3, 'offset') + side * track.sample(start + 3, 'span'),
        v: 71, boosting: 1, vx: side * 21, shove: side * 11, keys: KEY.GAS | (side > 0 ? KEY.RIGHT : KEY.LEFT) })
      while (p.d < end - 13) {
        drive(p, track, STEP)
        assert.ok(!p.fall && Math.abs(p.x - track.sample(p.d, 'offset')) < track.sample(p.d, 'span'))
      }
    }
  }
})

test('Drive past the exit curb before falling or steer back during the opening', () => {
  for (const track of roads) {
    for (const helix of track.helices.slice(0, 2)) {
      for (const side of [-1, 1]) {
        for (const recover of [false, true]) {
          const [p] = new Race(track, [player]).racers
          const inward = side > 0 ? KEY.LEFT : KEY.RIGHT
          const outward = side > 0 ? KEY.RIGHT : KEY.LEFT
          // Easy feeds the whole cylinder into the road. Steering out still
          // takes you off it. On Medium and Hard, coasting is enough.
          // With the wider cylinder, start the recovery drift just before
          // the double stripe. On Easy deliberately drive out over the edge.
          const steer = recover ? inward | KEY.DRIFT : track.level.strictExit ? 0 : outward
          Object.assign(p, { d: helix.end - (recover ? 5 : 0.25), v: 50, keys: KEY.GAS | steer,
            yaw: !track.level.strictExit && !recover ? side * 0.12 : 0, x: side * 0.85 * Math.PI * helix.radius })
          let crossed = false
          for (let i = 0; i < 60 && !p.fall && p.d < helix.end + helix.exit + 3; i++) {
            drive(p, track, STEP)
            const beyond = Math.abs(p.x - track.sample(p.d, 'offset')) - track.sample(p.d, 'span')
            if (p.fall) assert.ok(crossed && beyond > 0)
            crossed ||= beyond > 0
          }
          assert.equal(!!p.fall, !recover && !track.level.fullRails)
          assert.ok(p.d > helix.end + helix.exit / 2)
        }
      }
    }
  }
})

test('A delayed fall packet cannot start the drop animation over the ribbon', () => {
  const track = roads[2], helix = track.helices[0]
  const race = new Race(track, [player]), [p] = race.racers
  const view = new ClientRace(track, [player], player.id)
  const d = helix.end + 21
  const curb = track.sample(d, 'offset') + track.sample(d, 'span')
  Object.assign(p, { d, x: curb - 0.1 })
  view.receive(race.snapshot(), 0)
  p.x = curb + 3.1
  drive(p, track, STEP)
  view.receive(race.snapshot(), 120)
  assert.ok(view.racers[0].fall && view.racers[0].x > curb + 3)
})

test('Proline clearance rises at each level and the wall removes 66 percent of speed', () => {
  for (const track of roads) {
    const wall = track.items.find(item => item.kind === 'proline')
    for (const [height, blocked] of [[0, true], [2, !!track.level.strictExit], [2.4, track.trackDifficulty === 2], [3.25, false]]) {
      const race = new Race(track, [player])
      const [p] = race.racers
      const jump = AIR_TIME / 2 * (1 - Math.sqrt(1 - height / JUMP_HEIGHT))
      Object.assign(p, { x: wall.x, d: wall.d, v: 50, jump })
      race.collect(p, p.d - 0.1)
      assert.equal(p.hop > 0, blocked)
      if (blocked) assert.equal(p.v, 17)
    }
  }
})
