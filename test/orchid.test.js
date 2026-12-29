import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courses } from '../public/circuits.js'
import { ClientRace } from '../public/client-race.js'
import { BRANCH_RADIUS, branchGrowth, branchLane, branchThrow, swat, swatReach, SWAT_TIME } from '../public/orchid.js'
import { AIR_TIME, KEY, Race, setKeys, STEP, topSpeed } from '../public/race.js'
import { Track } from '../public/track.js'
import { assertClose, straightTrack, tick } from './race-helpers.js'
import { ring } from './disulfide-fixtures.js'

const theme = 'orchid-flood'
const entry = { id: 1, car: 0 }

function straight(traits = '----A-------', sheets = [[4, 10]]) {
  const track = straightTrack(traits.length, { theme, traits, sheets })
  track.items = []
  return track
}

function approach(track, count = 1, roll = 0, speed = 1) {
  const grid = Array.from({ length: count }, (_, i) => ({ ...entry, id: i + 1 }))
  const race = new Race(track, grid, () => roll, speed)
  race.time = 1
  const site = race.orchid.sites.values().next().value
  for (const [i, p] of race.racers.entries()) {
    p.v = topSpeed(p)
    p.x = -3 + 6 * i
    p.d = site.d - p.v * 3.1
    setKeys(p, KEY.GAS)
  }
  return race
}

test('Only Orchid Flood sheets have roots, with one fifth of the normal Medium width', () => {
  const t = straight('VAVILMFYWGCDEHKNPQRST-I', [[2, 22]])
  const medium = new Track(t.index, t.course, 1)
  const roots = roll => [...new Race(medium, [entry], () => roll).orchid.sites.keys()]
  assert.deepEqual(roots(0), [2, 4, 6, 8])
  assert.deepEqual(roots(0.99), [3, 5, 7, 9])
  assertClose(BRANCH_RADIUS * 5, medium.sample(medium.residues[4], 'span'))
  const other = new Track(t.index, { ...t.course, theme: 'vesper-station' }, 1)
  assert.deepEqual(other.items, medium.items)
  assert.equal(new Race(other, [entry]).orchid, undefined)
  const old = new Track(t.index, { ...t.course, traits: undefined })
  assert.equal(new Race(old, [entry]).orchid.sites.size, 0)
})

test('All built-in Orchid sites sit on sheet pavement clear of ramps and torn edges', () => {
  for (const [i, course] of courses.entries()) {
    if (course.theme !== theme) continue
    const track = new Track(i)
    const { sites } = new Race(track, [entry], () => 0).orchid
    const count = course.sheets.reduce((n, [a, b]) =>
      n + course.traits.slice(a - 1, b).replace(/[^AILMVFWY]/g, '').length, 0)
    assert.ok(count && sites.size === Math.ceil(count / 2))
    for (const { ca, d } of sites.values()) {
      const { arrow, tube, bridge, slide } = track.section(d)
      assert.ok(arrow && !tube && !bridge && !slide?.cutAt(d))
      const ramp = track.items.find(item => item.ca === ca && item.kind === 'ramp')
      if (ramp) assert.equal(track.rampLift(d, ramp.x), 0)
    }
  }
})

test('Claws leave the whole ramp lane clear on approach and through the landing, then resume targeting', () => {
  const track = straightTrack(23, { theme, traits: '----AFAAA--------------', sheets: [[4, 18]] })
  const ramp = track.items.find(o => o.kind === 'ramp')
  // The sites run from 63 m before the wedge lip to 226 m beyond it.
  for (const ca of [5, 6, 7, 8, 9]) {
    const race = new Race(track, [entry], () => ca % 2 ? 0 : .9)
    const [p] = race.racers, site = race.orchid.sites.get(ca)
    race.time = 1
    Object.assign(p, { x: ramp.x, d: site.d - 3.1 * topSpeed(p), v: topSpeed(p) })
    race.step()
    const [b] = race.branches
    assert.equal(b.ca, ca)
    if (ca === 9) {
      assert.equal(b.x, ramp.x)
      continue
    }
    assert.ok(Math.abs(b.x) + BRANCH_RADIUS < track.sample(b.d, 'span'))
    assert.ok(Math.abs(b.x - ramp.x) > ramp.halfWidth + swatReach(track, b) + 1.6)
    assert.equal(branchLane(race, p, ramp.x, 4), undefined)
    const client = new ClientRace(track, [entry], p.id)
    client.receive(JSON.parse(JSON.stringify(race.snapshot())), 0)
    assertClose(client.branches[0].x, b.x, .006)
  }
})

test('A kart can take either edge of a ramp past active claws and land at every speed', () => {
  const track = straightTrack(23, { theme, traits: '----AFAAA--------------', sheets: [[4, 18]] })
  const ramp = track.items.find(o => o.kind === 'ramp')
  for (const speed of [0, 1, 2]) for (const side of [-1, 1]) {
    const race = approach(track, 1, .9, speed)
    const [p] = race.racers
    p.x = ramp.x + side * (ramp.halfWidth - .05)
    tick(race, 10)
    assert.equal(race.branches[0].ca, ramp.ca)
    let launched = false
    for (let i = 0; i < 480 && p.d < ramp.d + 164; i++) {
      if (p.d >= ramp.d - 3) setKeys(p, KEY.GAS | KEY.BOOST)
      race.step()
      if (p.ramp === ramp.ca) launched = true
    }
    assert.ok(launched && p.d >= ramp.d + 164 && !p.jump)
    assert.equal(p.stats.falls, 0)
  }
})

test('The host draws among moving racers and fixes the warning lane before any dodge', () => {
  const track = straight()
  for (const roll of [0, 0.99]) {
    const race = approach(track, 6, roll)
    const [a, b, done, falling, stopped, stunned] = race.racers
    b.d -= 12
    done.finish = 0.5
    falling.fall = 1
    stopped.v = 0
    stunned.stun = 1
    race.step()
    const target = roll ? b : a
    const [root] = race.branches
    assert.equal(root.target, target.id)
    assert.equal(root.x, target.x)
    assert.ok(root.d - target.d > target.v * 2.6)
    target.x += 8
    tick(race, 90)
    assert.equal(race.branches.length, 1)
    assert.equal(root.x, target.x - 8)
  }
})

test('Three per rolling five includes warning dirt. A third consecutive draw must switch drivers', () => {
  const track = straight('---AAAAAAAAAAAAAAA-', [[4, 13], [14, 18]])
  const race = approach(track, 2)
  // Move the pack through successive trigger zones while all roots are still out.
  for (const site of race.orchid.sites.values()) {
    for (const p of race.racers) p.d = site.d - p.v * 3
    tick(race, 8)
    for (let first = 1; first <= 18; first++) {
      assert.ok(race.branches.filter(b => b.ca >= first && b.ca < first + 5).length <= 3)
    }
  }
  assert.deepEqual(race.branches.map(b => b.ca), [4, 6, 8, 10, 12, 14, 16, 18])
  assert.deepEqual(race.branches.map(b => b.target), [1, 1, 2, 1, 1, 1, 1, 2])
  const solo = approach(track)
  for (const site of solo.orchid.sites.values()) {
    solo.racers[0].d = site.d - solo.racers[0].v * 3
    tick(solo, 8)
  }
  assert.deepEqual(solo.branches.map(b => b.ca), [4, 6, 14, 16])
})

test('Two harmless seconds, four seconds of reaching, then complete removal on host and clients', () => {
  const track = straight(), race = approach(track)
  const [p] = race.racers
  const client = new ClientRace(track, [entry], 1)
  const receive = () => client.receive(JSON.parse(JSON.stringify(race.snapshot())), 100)
  race.step()
  const [b] = race.branches
  p.d = b.d - 1
  p.v = p.keys = 0
  tick(race, 120)
  assertClose(race.time - b.born, 2)
  assert.equal(p.fall, 0)
  assert.equal(branchGrowth(2), 0)
  receive()
  assertClose(client.branches[0].born, b.born, 0.006)
  assertClose(client.branches[0].d, b.d, 0.006)
  assert.equal(client.branches[0].x, b.x)
  tick(race, 20)
  receive()
  assert.ok(p.fall && p.branchFall < 0)
  assert.equal(client.racers[0].branchFall, p.branchFall)
  assert.equal(p.stats.falls, 1)
  for (let i = 0; i < 75 && p.fall; i++) race.step()
  assert.ok(!p.fall && !p.branchFall && p.shield)
  assertClose(p.d, b.d - 1 - 32)
  tick(race, Math.round((b.born + 6 - race.time) / STEP) - 1)
  assert.equal(race.branches.length, 1)
  race.step()
  assertClose(race.time - b.born, 6)
  receive()
  assert.deepEqual(race.branches, [])
  assert.deepEqual(client.branches, [])
  assert.equal(client.racers[0].branchFall, 0)
})

test('The swat reaches 18% of the local road width ahead and to each side, even on a boosted pass', () => {
  for (const width of [75, 100, 125]) {
    const track = new Track(0, straight().course, 1, width)
    const race = approach(track)
    race.step()
    const [b] = race.branches
    race.time = b.born + 3
    const radius = swatReach(track, b)
    const roadWidth = 2 * track.sample(b.d, 'span')
    assertClose(radius, 0.18 * roadWidth)
    function crosses(from, to, dx = 0, height = 0, startX = dx) {
      b.swat = null
      const kart = { id: 1, d: b.d + to, x: b.x + dx }
      return swat(race, kart, b.d + from, b.x + startX, height)
    }
    assert.ok(!crosses(-20, -radius - 0.1))
    assert.ok(crosses(-20, -radius + 0.1))
    assert.ok(!crosses(0.1, 3))
    assert.ok(!crosses(-20, 20, 0, 7))
    for (const side of [-1, 1]) {
      assert.equal(crosses(-20, 20, side * (radius - 0.1)), side)
      assert.equal(crosses(-20, 20, side * (radius + 0.1)), 0)
      assert.equal(crosses(-radius, -0.8 * radius, side * 0.8 * radius), 0)
      // Both endpoints are clear, but the diagonal path cuts across the hand.
      assert.equal(crosses(-radius, 0, side * 1.2 * radius, 0, side * 0.15 * radius), side)
    }
  }
})

test('Passing inside an off-centre tree immediately launches the kart across the far rail', () => {
  for (const side of [-1, 1]) {
    const race = approach(straight())
    const [p] = race.racers
    p.x = -side * 12
    race.step()
    const [b] = race.branches
    race.time = b.born + 3
    Object.assign(p, { x: b.x + side * 6, d: b.d - 6, jump: AIR_TIME / 2 })
    race.step()
    assert.ok(b.d - p.d > BRANCH_RADIUS)
    assert.equal(p.branchFall, side)
    assert.equal(p.branchStart, b.swat.start)
    assert.ok(p.branchHeight > 3.8)
    assert.deepEqual(race.events, [['swat', p.id]])
    const road = race.track.section(p.d)
    const pose = t => branchThrow(p, road, b.swat.start + t)
    assertClose(pose(0).y, p.branchHeight)
    assert.ok(side * pose(STEP).x > 0 && pose(STEP).y > p.branchHeight)
    assert.ok(side * pose(0.2).x > 6 && side * pose(0.2).roll < 0)
    assert.ok(side * (p.x + pose(0.78).x - road.offset) > road.span && pose(0.78).y > 0)
    assert.ok(pose(1.1).y < 0)
    const client = new ClientRace(race.track, [entry], 1)
    client.receive(JSON.parse(JSON.stringify(race.snapshot())), 100)
    const [kart] = client.racers, [root] = client.branches
    assert.equal(kart.branchStart, root.swat.start)
    assert.equal(kart.branchFall, side)
    assertClose(kart.branchHeight, p.branchHeight, 0.006)
    assert.deepEqual(root.swat.victims, [p.id])
  }
})

test('Two passes split left and right on the same swat, then a follower can slip through', () => {
  const race = approach(straight(), 3)
  const [a, b, follower] = race.racers
  race.step()
  const [root] = race.branches
  race.time = root.born + 3
  a.d = b.d = root.d - 7
  a.x = root.x - 4
  b.x = root.x + 4
  follower.d = root.d - 60
  tick(race, 6)
  assert.equal(a.branchFall, -1)
  assert.equal(b.branchFall, 1)
  assert.equal(a.branchStart, b.branchStart)
  assert.deepEqual(root.swat.victims, [a.id, b.id])
  tick(race, 12)
  follower.x = root.x
  follower.d = root.d - 4
  assert.equal(branchLane(race, follower, follower.x, 1), undefined)
  race.step()
  assert.equal(follower.fall, 0)
  tick(race, Math.ceil(SWAT_TIME / STEP))
  assert.ok(!root.swat)
  follower.d = root.d - 4
  race.step()
  assert.ok(follower.branchFall)
  assert.ok(follower.branchStart > a.branchStart)
})

test('A sheet just after the lap gate can warn on approach but never past the finish', () => {
  const track = new Track(0, { name: 'Ring', pdb: 'Test', theme, ca: ring(32), route: [[1, 32]],
    traits: 'CA' + '-'.repeat(29) + 'C', sheets: [[2, 4]], helices: [] })
  for (const lap of [1, track.laps]) {
    const race = approach(track)
    const [p] = race.racers
    p.d += lap * track.length
    assert.ok(p.d < lap * track.length)
    race.step()
    assert.deepEqual(race.branches.map(b => b.ca), lap === 1 ? [2] : [])
  }
})

test('A first-residue sheet still gives a full warning during acceleration from the grid', () => {
  for (const speed of [0, 1, 2]) {
    const race = new Race(straight('A----', [[1, 3]]), [entry], () => 0, speed)
    const [p] = race.racers
    race.time = 0
    setKeys(p, KEY.GAS)
    for (let i = 0; i < 300 && !p.fall; i++) race.step()
    assert.ok(p.branchFall && race.time - race.branches[0].born > 2)
  }
})

test('A wide dodge clears the hand at all speeds while another kart takes the swat', () => {
  for (const speed of [0, 1, 2]) {
    const race = approach(straight(), 2, 0, speed)
    const [target, other] = race.racers
    other.x = -9
    tick(race, 66)
    const [b] = race.branches
    assert.equal(b.target, target.id)
    assert.ok(branchLane(race, target, target.x, 2.45) > b.x)
    setKeys(target, KEY.GAS | KEY.RIGHT)
    tick(race, 35)
    setKeys(target, KEY.GAS | KEY.LEFT)
    tick(race, 35)
    setKeys(target, KEY.GAS)
    other.x = b.x
    tick(race, 62)
    assert.ok(target.d > b.d && !target.stats.falls)
    assert.ok(target.x - b.x > swatReach(race.track, b))
    assert.ok(other.branchFall && other.fall)
    assert.equal(other.stats.falls, 1)
  }
})
