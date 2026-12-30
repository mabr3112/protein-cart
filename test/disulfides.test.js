import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Room } from '../room.js'
import { disulfides } from '../public/assets/disulfides.js'
import { courses, courseStructure, customSlot } from '../public/circuits.js'
import { checkedCourse, sectionCounts } from '../public/course.js'
import { bridgeRoutes, eligibleCircuit, reverseRoute, routeSize } from '../public/disulfides.js'
import { ClientRace } from '../public/client-race.js'
import { checkedDraw, eligible, libraryDraw, libraryRedraw } from '../public/random-cup.js'
import { drawRcsbCup } from '../public/rcsb.js'
import { Race, STEP, rank } from '../public/race.js'
import { rng } from '../public/random.js'
import { readTrackFile, trackJSON } from '../public/saved-tracks.js'
import { parseStructure, circuitFromChain, courseFromChain } from '../public/structure.js'
import { Track } from '../public/track.js'
import { circuitCif, ring } from './disulfide-fixtures.js'

const drivers = [1, 2].map(id => ({ id, name: 'Test ' + id, jet: 0, car: 0, buffer: 0 }))
const circuit = (laps = 3) => new Track(courses.indexOf(disulfides[1]), undefined, 0, 100, 80, laps)
const atom = (n, xyz, name = 'CA', alt = ' ', code = ' ') =>
  'ATOM  ' + String(n + 50).padStart(5) + '  ' + name + ' ' + alt + 'CYS A' + String(n).padStart(4) + code +
  '   ' + xyz.map(x => x.toFixed(3).padStart(8)).join('') + '  1.00  7.00           ' + name[0]

test('PDB bonds use the observed chain, including insertions, and exclude crystal mates and short spans', () => {
  const sites = ring(26).map((v, i) => atom(i + 5, v, 'CA', ' ', i === 0 ? 'B' : ' ')).join('\n')
  const bond = 'SSBOND   1 CYS A    5B   CYS A   30'.padEnd(59) + '  1555   1555  2.04'
  const pairs = line => parseStructure(line + '\n' + sites).chains[0].bridges
  assert.deepEqual(pairs(bond + '\n' + bond), [[1, 26]])
  for (const other of [bond.replace('5B', '5C'), bond.replace('A   30', 'B   30'),
    bond.replace('30', '29'), bond.replace('1555  2.', '2555  2.')]) {
    assert.deepEqual(pairs(other), [])
  }
  assert.deepEqual(pairs(''), [])
  const sg = (d, alt = 'A') => atom(5, [3, 0, 0], 'SG', 'A', 'B') + '\n' + atom(30, [3, 0, d], 'SG', alt)
  assert.deepEqual(pairs(sg(2.04)), [[1, 26]])
  assert.deepEqual(pairs(sg(2.04, 'B')), [])
  assert.deepEqual(pairs(sg(3)), [])
  assert.deepEqual(parseStructure(sites + '\nENDMDL\n' + sg(2.04)).chains[0].bridges, [])
})

test('mmCIF connection labels resolve to author chain and insertion codes in either direction', () => {
  const text = circuitCif('1ABC', 32, true)
  const { pdb, chains: [chain] } = parseStructure(text)
  assert.equal(chain.id, 'A')
  assert.deepEqual(chain.bridges, [[1, 33], [17, 49]])
  assert.deepEqual(parseStructure(text.replace('L 1 L 33', 'L 1 M 33')).chains[0].bridges, [[17, 49]])
  assert.deepEqual(parseStructure(text.replaceAll('disulf', 'covale')).chains[0].bridges, [])
  const runs = [...bridgeRoutes(chain.bridges)]
  assert.deepEqual(runs, [[[1, 33]], [[17, 49]], [[1, 17], [49, 33]]])
  const forward = circuitFromChain(pdb, chain, runs[2])
  const back = circuitFromChain(pdb, chain, reverseRoute(runs[2]))
  assert.deepEqual(back.ca, forward.ca.slice().reverse())
  assert.equal(back.traits, forward.traits.split('').reverse().join(''))
  assert.equal(forward.ca.length, 34)
  assert.equal(new Track(customSlot, back).bridges.length, 2)
  assert.equal(courseFromChain(pdb, chain).route, undefined)
  assert.throws(() => circuitFromChain(pdb, chain, [[1, 49]]), /bridge/)
  assert.throws(() => circuitFromChain(pdb, chain, [[0, 33]]))
})

test('Every simple combination appears once, including jumps over unused bridges and changes of direction', () => {
  const bonds = [[1, 51], [7, 62], [13, 43], [27, 91], [32, 127], [54, 100], [150, 177]]
  // Independent oracle. For any subset, pair consecutive endpoints along
  // the backbone. Accept only if the resulting links form one connected loop.
  const expected = []
  for (let mask = 1; mask < 2 ** bonds.length; mask++) {
    const subset = bonds.filter((_, i) => (1 << i) & mask)
    const partner = new Map(subset.flatMap(([a, b]) => [[a, b], [b, a]]))
    const sites = [...partner.keys()].sort((a, b) => a - b)
    const loop = []
    let i = 0
    do {
      loop.push([sites[i], sites[i ^ 1]])
      i = sites.indexOf(partner.get(sites[i ^ 1]))
    } while (i)
    if (loop.length === subset.length) expected.push(JSON.stringify(loop))
  }
  const actual = [...bridgeRoutes(bonds)].map(r => JSON.stringify(r))
  assert.deepEqual(actual.sort(), expected.sort())
  const separate = Array.from({ length: 250 }, (_, i) => [30 * i + 1, 30 * i + 26])
  assert.equal([...bridgeRoutes(separate)].length, 250)
})

test('The gap starts at 25 and stops before 200 in draws. Long uploads still build and round trip', async () => {
  for (const n of [25, 26, 200, 201, 1100]) {
    const { pdb, chains: [chain] } = parseStructure(circuitCif('1ABC', n))
    if (n === 25) {
      assert.deepEqual(chain.bridges, [])
      continue
    }
    const course = { ...circuitFromChain(pdb, chain, [[1, n]]), theme: disulfides[0].theme }
    assert.equal(eligibleCircuit(course), n <= 200)
    assert.equal(eligible(course), false)
    const json = trackJSON(course)
    assert.equal(JSON.parse(json).version, 2)
    assert.deepEqual(await readTrackFile(new Blob([json])), course)
    const track = new Track(customSlot, course)
    assert.equal(track.residues.length, n)
    assert.ok(track.section(track.raceLength).bridge)
    const sprint = courseFromChain(pdb, chain)
    assert.equal(sprint.ca.length, n)
    assert.equal(sprint.traits, chain.traits)
  }
})

test('Imported route validation rejects a missing endpoint, overlapping runs and forged closures', () => {
  const multi = disulfides.find(c => c.route.length > 1)
  assert.deepEqual(checkedCourse(multi), multi)
  for (const route of [[], [[0, 44]], [[1, 30], [20, 33]], [[1, 11], [12, 44]],
    [[3, 28], [73, 87], [48, 49]], [[3, 28], [73, 87], [17, 19]]]) {
    assert.throws(() => checkedCourse({ ...multi, route }), /disulfide/)
  }
  assert.throws(() => checkedCourse({ ...multi, traits: '-' + multi.traits.slice(1) }), /disulfide/)
  assert.throws(() => checkedCourse({ ...multi, helices: [[1, 3]], sheets: [] }), /overlap/)
  const ca = multi.ca.slice()
  ca[0] = [100, 0, 0]
  assert.throws(() => checkedCourse({ ...multi, ca }), /disulfide/)
})

test('Offline cup and individual redraw keep the format with no repeated proteins or skies', () => {
  const random = rng(5)
  const tracks = libraryDraw(courses, random, true)
  const copies = checkedDraw(tracks)
  assert.deepEqual(copies, tracks)
  assert.ok(tracks.every(eligibleCircuit))
  assert.ok(copies.every(courseStructure))
  copies[0].ca[1][0] += 0.1
  assert.equal(courseStructure(copies[0]), undefined)
  const another = libraryRedraw(courses, tracks, 1, random)
  assert.ok(another.route && !tracks.some(c => c.pdb === another.pdb))
  assert.equal(another.theme, tracks[1].theme)
  const sprints = libraryDraw(courses, random)
  assert.ok(sprints.every(c => !c.route))
  assert.throws(() => checkedDraw([sprints[0], ...tracks.slice(1)]), /Random Cup/)
  assert.throws(() => checkedDraw([tracks[0], ...sprints.slice(1)]), /Random Cup/)
})

test('Online draws ask for disulfides, filter the observed run, and support single redraws', async t => {
  const lengths = [25, 26, 53, 200, 201, 49, 132, 41]
  const ids = lengths.map((_, i) => '1DI' + i)
  t.mock.method(globalThis, 'fetch', async url => {
    const req = new URL(url)
    if (req.hostname === 'search.rcsb.org') {
      const body = JSON.parse(req.searchParams.get('json'))
      assert.ok(body.query.nodes.some(n => n.parameters.value === 'disulfide bridge'))
      return Response.json({ total_count: ids.length, result_set: ids.map(id => ({ identifier: id + '_1' })) })
    }
    const id = req.pathname.split('/').pop().slice(0, 4).toUpperCase()
    return new Response(circuitCif(id, lengths[ids.indexOf(id)]))
  })
  const tracks = []
  const accept = ({ course }) => { if (course) tracks.push(course) }
  await drawRcsbCup(accept, rng(18), undefined, true)
  assert.equal(checkedDraw(tracks).length, 4)
  assert.ok(tracks.every(c => eligibleCircuit(c) && c.ca.length >= 26 && c.ca.length <= 200))
  await drawRcsbCup(accept, rng(40), { theme: tracks[0].theme, exclude: tracks }, true)
  assert.equal(tracks.length, 5)
  assert.equal(tracks[4].theme, tracks[0].theme)
  assert.equal(new Set(tracks.map(c => c.pdb)).size, 5)
})

test('All 16 tracks close on the bridge with aligned edges, a clear road and one theme tile apiece', () => {
  const tiles = new Set()
  for (const c of disulfides) {
    const track = new Track(courses.indexOf(c))
    const { length, bridges, items, frames } = track
    assert.deepEqual(checkedCourse(c), c)
    assert.equal(track.raceLength, length * 3)
    assert.equal(track.laps, 3)
    assert.equal(track.residues.length, routeSize(c.route))
    const counts = sectionCounts(c)
    assert.equal(counts.bridge, 2 * bridges.length)
    assert.equal(Object.values(counts).reduce((a, b) => a + b), c.ca.length)
    assert.equal(bridges.length, c.route.length)
    assert.equal(track.section(0).bridge, bridges.at(-1))
    for (const b of bridges) {
      const midpoint = (b.start + b.end) / 2
      assert.equal(track.section(midpoint).bridge, b)
      assert.equal(track.sample(midpoint, 'guard'), 1)
      for (let d = b.start + 2; d < b.end - 2; d += 2) {
        assert.equal(track.section(d).bridge, b)
        assert.equal(track.section(d).tube, 0)
      }
      const anchors = [b.ca, b.ca % c.ca.length + 1]
      assert.ok(!items.some(o => o.kind === 'sulfur' && anchors.includes(o.ca)))
    }
    for (const x of [-10, 0, 10]) {
      const a = track.frame(-0.002, x), b = track.frame(0.002, x)
      assert.ok(a.pos.distanceTo(b.pos) < 0.02, c.pdb)
      assert.ok(a.forward.dot(b.forward) > 0.999)
      assert.ok(a.up.dot(b.up) > 0.999)
    }
    assert.ok(frames.at(-2).up.dot(frames[0].up) > 0.995)
    assert.ok(Math.abs(track.turn(-5, 5, 0) - track.turn(length - 5, length + 5, 0)) < 1e-8)
    const tile = readFileSync(new URL('../public/assets/bridges/' + c.theme + '.webp', import.meta.url))
    assert.equal(tile.toString('ascii', 8, 12), 'WEBP')
    assert.equal(tile.readUInt16LE(26) & 0x3fff, 512)
    assert.equal(tile.readUInt16LE(28) & 0x3fff, 512)
    tiles.add(tile.toString('base64'))
  }
  assert.equal(tiles.size, 16)
})

test('Exact gate distances and item rows belong to a single lap even after rounding', () => {
  const track = circuit(9)
  for (let lap = 0; lap < 9; lap++) {
    const base = lap * track.length
    assert.equal(track.lap(base), lap + 1)
    assert.equal(track.local(base), 0)
    assert.equal(track.lap(base - 0.001), Math.max(1, lap))
    const items = [...track.itemsBetween(base, (lap + 1) * track.length)]
    assert.deepEqual(items.map(o => o.id), track.items.map(o => o.id))
    for (const { d } of items) assert.deepEqual([...track.itemsBetween(d, d)], [])
  }
})

test('Lap crossings keep speed, reset the box row and finish only on the last lap, including in prediction', () => {
  const track = circuit(), race = new Race(track, drivers)
  const client = new ClientRace(track, drivers, 1)
  const [p, q] = race.racers
  race.time = 22
  q.d = 90
  const cutoff = race.endAt
  const events = []
  const box = track.items.find(o => o.kind === 'box' && !o.hurdle)
  assert.ok(box)
  for (let lap = 1; lap <= 3; lap++) {
    p.d = track.length * (lap - 1) + box.d
    p.x = box.x
    race.time += 23
    race.hidden.clear()
    race.collect(p, p.d - 0.1)
    assert.ok(race.hidden.has(box.id))
    assert.equal(p.lastBox, box.ca)
    Object.assign(p, { d: track.length * lap - 0.1, x: 0, yaw: 0, v: 50 })
    const snapshot = race.snapshot()
    events.push(...snapshot.events)
    client.receive(snapshot, 100)
    client.animate(134, 0.034, 0)
    assert.ok(client.racers[0].d >= track.length * lap)
    race.step()
    assert.ok(p.v > 45)
    assert.equal([p, q].sort(rank)[0], p)
    if (lap < 3) {
      assert.equal(track.lap(p.d), lap + 1)
      assert.equal(p.finish, 0)
      assert.equal(p.lastBox, undefined)
      assert.equal(race.endAt, cutoff)
      assert.ok(!race.done)
    }
  }
  assert.equal(p.d, track.raceLength)
  assert.ok(p.finish > 0 && race.endAt === p.finish + 300)
  events.push(...race.snapshot().events)
  assert.deepEqual(events.filter(([kind]) => kind === 'lap' || kind === 'finish'),
    [['lap', 1, 2], ['lap', 1, 3], ['finish', 1]])
})

test('Lapped karts can draft, hit a rival and meet a wall or a slick across the line', () => {
  const track = circuit(), race = new Race(track, drivers)
  const [leader, other] = race.racers
  race.time = 10
  Object.assign(leader, { d: 2 * track.length - 4, v: 30, x: 0 })
  Object.assign(other, { d: 4, v: 30, x: 0 })
  race.step()
  assert.equal(leader.followId, other.id)
  assert.equal([other, leader].sort(rank)[0], leader)
  race.shots.push({ d: 2 * track.length - 1, x: 0, kind: 'oxygen', owner: leader.id, life: 3 })
  for (let i = 0; i < 10 && race.shots.length; i++) race.projectiles()
  assert.ok(other.hit)
  assert.equal(race.shots.length, 0)
  race.walls.push({ d: 1, until: race.time + 10, kind: 'slam' })
  leader.d = 2 * track.length + 1.1
  race.collect(leader, leader.d - 1)
  assert.ok(race.events.some(([kind]) => kind === 'wall'))
  Object.assign(leader, { d: 2 * track.length + 5, shield: 0, hop: 0, jump: 0 })
  race.slicks.push({ d: 4.5, x: leader.x, owner: other.id })
  race.collect(leader, leader.d - 1)
  assert.equal(race.slicks.length, 0)
  assert.ok(leader.slip)
  // Returning to the road never gives back a lap or triggers a second crossing.
  Object.assign(leader, { fall: STEP / 2, d: track.length + 1 })
  race.step()
  assert.equal(leader.d, track.length)
  assert.equal(track.lap(leader.d), 2)
  assert.equal(race.events.filter(([kind]) => kind === 'lap').length, 0)
})

test('Only the host sets laps, with the same setting on every heat, and a sprint still ends once', () => {
  const room = new Room('test')
  function join(name) {
    const client = {
      messages: {},
      send(msg) { this.messages[msg.type] = structuredClone(msg) },
      press(type, data) { room.handle(this, { type, ...data }, 1) },
    }
    client.press('hello')
    client.press('join', { name })
    return client
  }
  const host = join('Host'), guest = join('Guest')
  host.press('cup', { id: 'disulfide-lantern' })
  assert.equal(room.track.laps, 3)
  assert.equal(guest.messages.playlist.tracks.filter(t => t.circuit).length, 4)
  guest.press('ready', { ready: true })
  guest.press('setup', { laps: 6 })
  for (const laps of [0, -1, 3.2, 10, '4']) host.press('setup', { laps })
  assert.equal(room.state().laps, 3)
  assert.ok(room.seats[1].ready)
  const frames = room.track.frames
  host.press('setup', { laps: 4, bots: 0 })
  assert.equal(room.state().laps, 4)
  assert.equal(room.track.laps, 4)
  assert.equal(room.track.frames, frames)
  assert.equal(room.track.raceLength, room.track.length * 4)
  assert.equal(room.seats[1].ready, false)
  guest.press('ready', { ready: true })
  host.press('start')
  host.press('setup', { laps: 1 })
  assert.equal(room.race.track.laps, 4)
  for (let i = 0; i < 4; i++) {
    assert.equal(room.track.laps, 4)
    room.race.time = room.race.endAt = 130
    room.race.racers.forEach((p, i) => Object.assign(p, { d: room.track.raceLength, finish: 120 + i }))
    room.step(10 + i)
    assert.equal(room.phase, 'results')
    assert.equal(room.points[1], 2 * (i + 1))
    host.press('again')
    guest.press('again')
  }
  host.press('queue', { action: 'single' })
  host.press('queue', { action: 'add', index: 0 })
  guest.press('ready', { ready: true })
  host.press('start')
  assert.equal(room.track.laps, 4)
  room.race.time = room.race.endAt = 300
  room.step(50)
  host.press('again')
  guest.press('again')
  assert.equal(room.track.laps, 1)
  assert.equal(room.track.raceLength, room.track.length)
})

test('Residue distances follow unequal intervals and stay continuous across the closing bridge', () => {
  const t = circuit()
  const sites = t.residues, n = sites.length
  assert.equal(t.raceResidues, n * t.laps)
  for (let i = 0; i < n; i++) {
    const start = sites[i], end = sites[i + 1] ?? t.length + sites[0]
    assert.ok(Math.abs(t.residueDistance(start, (start + end) / 2) - 0.5) < 1e-8)
    assert.ok(Math.abs(t.residueDistance(start, end) - 1) < 1e-8)
    assert.ok(Math.abs(t.residueDistance(start - t.length, end) - n - 1) < 1e-8)
  }
  assert.ok(Math.abs(t.residueDistance(0, t.raceLength) - t.raceResidues) < 1e-8)
})
