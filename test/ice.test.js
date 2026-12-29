import { test } from 'node:test'
import assert from 'node:assert/strict'
import { courses } from '../public/circuits.js'
import { ClientRace } from '../public/client-race.js'
import { BERG_SHAPES, frozenSegment, iceContact, iceLane, ORBIT_SECTOR } from '../public/ice.js'
import { FALL_TIME, KEY, Race, setKeys, STEP, topSpeed, turbo } from '../public/race.js'
import { TAU, Track, wrap } from '../public/track.js'
import { assertClose, straightTrack, tick } from './race-helpers.js'

const theme = 'glass-tide'
const pilot = { id: 1, car: 0 }
const iceway = new Track(courses.findIndex(c => c.name === 'OBP Iceway'))
const wall = iceway.ice.find(o => o.segment === 0)
const berg = iceway.ice.find(o => o.kind === 'iceberg' && !iceway.section(o.d).slide)

function approach(site, gap = 0.2) {
  const race = new Race(iceway, [pilot])
  race.time = 12
  const p = race.racers[0]
  Object.assign(p, { d: site.d - site.depth - gap, x: site.x, v: topSpeed(p) })
  setKeys(p, KEY.GAS)
  return { race, p }
}

test('Each outer brass ring freezes exactly one quadrant, including across the cylinder seam', () => {
  const count = [0, 0, 0, 0]
  for (let i = 0; i < 1000; i++) count[(frozenSegment(i / 1000) + 4) % 4]++
  assert.deepEqual(count, [400, 250, 100, 250])
  for (const [i, course] of courses.entries()) {
    if (course.theme !== theme) continue
    const track = new Track(i)
    const walls = track.ice.filter(o => o.kind === 'iceWall')
    assert.ok(walls.length)
    assert.deepEqual(walls.map(o => o.ca), Array.from(track.orbits(), o => o.ca))
    for (const o of walls) {
      assert.equal(track.section(o.d).inside, false)
      assertClose(o.halfWidth, 0.8 * ORBIT_SECTOR * o.radius)
      const race = new Race(track, [pilot])
      // Include the kart's one-metre clearance at either edge of the ice.
      for (const side of [-1, 1]) {
        const contact = gap => {
          const x = wrap(o.x + side * (o.halfWidth + gap), o.radius)
          return iceContact(race, { d: o.d + 2, x }, o.d - 2, x)
        }
        assert.equal(contact(0.99)?.ca, o.ca)
        assert.equal(contact(1.01), undefined)
      }
      for (let j = 0; j < 4; j++) {
        const x = wrap(o.x + j * o.radius * TAU / 4, o.radius)
        const hit = iceContact(race, { d: o.d + 2, x }, o.d - 2, x)
        assert.equal(hit?.ca, j ? undefined : o.ca)
      }
    }
    const restored = new Track(courses.length, JSON.parse(JSON.stringify(course)))
    assert.deepEqual(restored.ice, track.ice)
  }
  assert.equal(new Track(iceway.index, { ...iceway.course, theme: 'winter-observatory' }).ice, undefined)
})

test('Glass Tide keeps the raised helix and fits three slides where the regular quota is two', () => {
  const normal = new Track(iceway.index, { ...iceway.course, theme: 'vesper-station' })
  assert.equal(normal.slides.length, 2)
  assert.equal(iceway.slides.length, 3)
  assert.ok(iceway.raggedHelices.length)
  assert.ok(iceway.ice.some(o => o.kind === 'iceberg' && iceway.section(o.d).slide))
})

test('Every sheet aromatic gets a two-fifths iceberg, two sugar pickups and a clear launch lane', () => {
  const traits = 'FAYWFTYWFFWA'
  const custom = straightTrack(traits.length, { theme, traits, sheets: [[3, 8]] })
  assert.deepEqual(custom.ice.map(o => o.ca), [3, 4, 5, 7, 8])
  for (const width of [75, 100, 125]) {
    const track = new Track(iceway.index, iceway.course, 1, width)
    const bergs = track.ice.filter(o => o.kind === 'iceberg')
    assert.deepEqual(bergs.map(o => o.ca), [20, 38, 39, 55, 78, 87, 88, 99, 100])
    assert.equal(new Set(bergs.map(o => o.variant)).size, BERG_SHAPES)
    for (const o of bergs) {
      const span = track.sample(o.d, 'span'), center = track.sample(o.d, 'offset')
      assertClose(o.d, track.residues[o.ca - 1])
      assertClose(o.halfWidth, span * 0.4)
      assert.ok(Math.abs(o.x - center) + o.halfWidth <= span + 1e-8)
      const sugars = track.items.filter(item => item.ca === o.ca && item.iceSugar)
      assert.equal(sugars.length, 2)
      if (Math.abs(o.x - center) + o.halfWidth < span - 1) {
        assert.ok(sugars.some(s => s.x < o.x) && sugars.some(s => s.x > o.x))
      }
      for (const s of sugars) {
        assert.equal(s.kind, 'sugar')
        assert.ok(Math.abs(s.x - center) + s.halfWidth < span)
        assert.ok(Math.abs(s.x - o.x) > o.halfWidth + s.halfWidth)
        assert.ok(!track.section(s.d).slide?.missing(s.d, s.x))
      }
    }
    const ramps = track.items.filter(o => o.kind === 'ramp')
    assert.deepEqual(ramps.map(o => o.ca), [38, 55, 87, 99])
    for (const ramp of ramps) for (const o of bergs) {
      if (o.d + o.depth < ramp.d - 12 || o.d - o.depth > ramp.d + 180) continue
      assert.ok(Math.abs(o.x - ramp.x) > ramp.halfWidth + o.halfWidth + 1)
    }
  }
})

test('An ordinary impact sets the driver back even when jumping or shielded', () => {
  const { race, p } = approach(wall)
  Object.assign(p, { shield: 2, jump: 0.32 })
  assert.ok(iceLane(race, p, p.x))
  race.step()
  assert.equal(p.fall, FALL_TIME)
  assert.equal(p.iceFall, 1)
  assert.equal(race.brokenIce.size, 0)
  const client = new ClientRace(iceway, [pilot], 1)
  client.receive(race.snapshot(), 100)
  assert.equal(client.racers[0].iceFall, 1)
  const at = p.d
  tick(race, Math.ceil(FALL_TIME / STEP) + 1)
  assert.ok(p.d <= at - 31 && !p.iceFall)
  assert.ok(Math.abs(p.x) > wall.halfWidth + 1)
})

test('A ring broken on lap two stays open on lap three and returns with the next race', () => {
  const track = new Track(courses.findIndex(c => c.name === 'Albumin Arch'), undefined, 1, 100, 90, 3)
  const ring = track.ice.find(o => o.segment === 0)
  const race = new Race(track, [pilot])
  const [p] = race.racers
  race.time = 60
  Object.assign(p, { x: 0, d: track.length + ring.d - 0.2, v: topSpeed(p), kick: 1 })
  race.step()
  assert.ok(race.brokenIce.has(ring.ca))
  assert.ok(!p.kick)
  p.d = 2 * track.length + ring.d - 0.2
  race.step()
  assert.equal(p.fall, 0)
  assert.equal(p.stats.wallsBroken, 1)
  assert.equal(new Race(track, [pilot]).brokenIce.size, 0)
})

test('A buffer spends its extra speed breaking ice, including when launched below cruise', () => {
  const { race, p } = approach(wall, 12)
  p.v = 31
  setKeys(p, KEY.GAS | KEY.BOOST)
  tick(race, 10)
  assert.ok(p.v > 31 && p.boosting)
  while (p.d < wall.d && !p.fall && race.time < 13) race.step()
  assert.equal(p.v, 31)
  assert.ok(!p.fall && !turbo(p))
  assert.equal(p.stats.wallsBroken, 1)
  const tick1 = race.snapshot()
  assert.equal(tick1.events.filter(e => e[0] === 'iceBreak').length, 1)
  const client = new ClientRace(iceway, [pilot], 1)
  client.receive(race.snapshot(), 300)
  assert.ok(client.brokenIce.has(wall.ca))
  assert.equal(iceContact(race, p, wall.d - 1, 0), undefined)
  assert.equal(new Race(iceway, [pilot]).brokenIce.size, 0)
})

test('Testosterone breaks through without losing speed or an active boost', () => {
  for (const boosting of [0, 0.7]) {
    const { race, p } = approach(wall)
    Object.assign(p, { testosterone: 5, boosting })
    p.v = topSpeed(p) + (boosting ? 20 : 0)
    const before = p.v
    race.step()
    assert.ok(!p.fall && p.v >= before && race.brokenIce.has(wall.ca))
    assertClose(p.boosting, Math.max(0, boosting - STEP))
  }
})

test('Icebergs stay solid through armor and boost. Sugar on the open bank can be collected', () => {
  const { race, p } = approach(berg)
  Object.assign(p, { testosterone: 3, boosting: 1 })
  race.step()
  assert.equal(p.iceFall, 2)
  assert.ok(!race.brokenIce.size)
  const { race: other, p: driver } = approach(berg, -berg.depth + 0.15)
  driver.x = iceway.items.find(o => o.iceSugar && o.ca === berg.ca).x
  other.step()
  assert.equal(driver.stats.sugars, 1)
  assert.ok(!driver.fall)
})
