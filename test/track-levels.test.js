import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Track, trackLevels } from '../public/track.js'
import { ClientRace } from '../public/client-race.js'
import { AIR_TIME, drive, KEY, Race, STEP } from '../public/race.js'

const roads = trackLevels.map((_, level) => new Track(0, undefined, level))
const player = { id: 1, car: 0, jet: 0, buffer: 0 }

test('All levels use the former Hard banking, with Medium and Hard 5% narrower than Easy', () => {
  const [easy] = roads
  assert.equal(easy.level.width, 1.05)
  assert.ok(easy.frames.some(f => Math.abs(f.bank) > 0.65))
  for (const [level, track] of roads.entries()) {
    assert.equal(track.length, easy.length)
    for (const [i, f] of track.frames.entries()) {
      const base = easy.frames[i]
      if (!f.tube) assert.ok(Math.abs(f.span - (level ? 0.95 : 1) * base.span) < 1e-8)
      if (f.tube === 1) assert.ok(Math.abs(f.span - base.span) < 1e-8)
      assert.equal(f.bank, base.bank)
      assert.equal(f.heading, base.heading)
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
        assert.equal(!!warning.unsafe, !!track.trackDifficulty && Math.abs(side) > 0.5)
        assert.equal(p.fall, 0)
      }
    }
  }
})

test('On an unguarded exit, drive past the curb before falling or steer back during the opening', () => {
  for (const level of [1, 2]) {
    const track = new Track(0, undefined, level)
    for (const f of track.frames) f.guard = 0
    for (const helix of track.helices.slice(0, 2)) {
      for (const side of [-1, 1]) {
        for (const recover of [false, true]) {
          const [p] = new Race(track, [player]).racers
          const steer = side > 0 ? KEY.LEFT : KEY.RIGHT
          Object.assign(p, { d: helix.end - 0.25, v: 50, keys: KEY.GAS | (recover ? steer : 0),
            x: side * 0.9 * Math.PI * helix.radius })
          let crossed = false
          for (let i = 0; i < 60 && !p.fall && p.d < helix.end + helix.exit + 3; i++) {
            drive(p, track, STEP)
            const beyond = Math.abs(p.x - track.sample(p.d, 'offset')) - track.sample(p.d, 'span')
            if (p.fall) assert.ok(crossed && beyond > 0)
            crossed ||= beyond > 0
          }
          assert.equal(!!p.fall, !recover)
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
    for (const [height, blocked] of [[0, true], [2, track.trackDifficulty > 0], [2.4, track.trackDifficulty > 1], [3.25, false]]) {
      const race = new Race(track, [player])
      const [p] = race.racers
      const jump = AIR_TIME / 2 * (1 - Math.sqrt(1 - height / 3.25))
      Object.assign(p, { x: wall.x, d: wall.d, v: 50, jump })
      race.collect(p, p.d - 0.1)
      assert.equal(p.hop > 0, blocked)
      if (blocked) assert.equal(p.v, 17)
    }
  }
})
