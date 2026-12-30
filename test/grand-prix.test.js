import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Room } from '../room.js'
import { standard, wild } from '../public/assets/circuits.js'
import { disulfides } from '../public/assets/disulfides.js'
import { eligibleCircuit } from '../public/disulfides.js'
import { courses, cups, customSlot, RESULTS_SECONDS } from '../public/circuits.js'
import { sectionCounts } from '../public/course.js'
import { proteinInfo } from '../public/protein-info.js'
import { Track } from '../public/track.js'
import { buffers, cars, jets, KEY, MAX_PLAYERS, setKeys } from '../public/race.js'
import { rivals, racerModel } from '../public/rivals.js'
import { themes } from '../public/themes.js'
import { fanfare } from '../public/scores/podium.js'
import { steer } from './pilot.js'

function join(room, name, key) {
  const received = {}
  const player = {
    received,
    send(msg) { received[msg.type] = structuredClone(msg) },
    press(type, data) { room.handle(this, { type, ...data }, room.now || 0) },
  }
  player.press('hello', { key })
  if (!key) player.press('join', { name })
  return player
}

function finish(room, order, now) {
  const race = room.race
  race.time = race.endAt = 185
  for (const [i, p] of race.racers.entries()) {
    const place = order.indexOf(i)
    p.finish = place === -1 ? 0 : 139.875 + 2.46 * place
    p.d = p.finish ? room.track.raceLength : room.track.raceLength - 350 - i
  }
  room.step(now)
  assert.equal(room.phase, 'results')
}

test('All libraries cover the same themes with distinct protein traces and facts', () => {
  const all = [...standard, ...wild, ...disulfides]
  assert.equal(new Set(all.map(c => c.pdb.slice(0, 4))).size, 48)
  for (const set of [standard, wild, disulfides]) {
    assert.equal(set.length, themes.length)
    assert.deepEqual(new Set(set.map(c => c.theme)), new Set(themes.map(t => t.id)))
  }
  assert.equal(customSlot, courses.length)
  for (const c of all) {
    const { helix, sheet, loop } = sectionCounts(c)
    const n = c.ca.length
    assert.equal(c.traits.length, n)
    if (disulfides.includes(c)) assert.ok(eligibleCircuit(c), c.pdb)
    else assert.ok(n >= 150 && n <= 400, c.pdb)
    if (standard.includes(c)) {
      assert.ok(n <= 300 && loop >= 0 && loop / n <= 0.4, c.pdb)
      for (const count of [helix, sheet]) assert.ok(count / (helix + sheet) >= 0.3, c.pdb)
    }
    const info = proteinInfo(c)
    assert.ok(info.name && info.note.length > 30 && info.note.length < 110, c.name)
    assert.equal(proteinInfo({ ...c }), undefined, 'Imports do not inherit labels just by matching a PDB ID')
    if (!c.route) for (const [i, point] of c.ca.entries()) {
      if (i) assert.ok(Math.hypot(...point.map((x, j) => x - c.ca[i - 1][j])) <= 4.2, c.pdb)
    }
  }
})

test('Wild folds get longer in cup order and include the structural extremes', () => {
  const order = set => cups.filter(c => c.set === set).flatMap(c => c.tracks)
  const races = order('wild')
  assert.deepEqual(races.map(r => r.theme), order('standard').map(r => r.theme))
  const lengths = races.map(c => new Track(courses.indexOf(c)).length)
  assert.ok(lengths.every((d, i) => !i || d > lengths[i - 1]))
  assert.ok(races.filter(c => !c.sheets.length).length >= 2)
  assert.ok(races.filter(c => !c.helices.length).length >= 2)
  assert.ok(races.some(c => c.helices.some(([a, b]) => b - a + 1 >= 250)))
  assert.ok(races.some(c => sectionCounts(c).loop / c.ca.length > 0.6))
})

test('All cups have four distinct tracks and the selection is host-only, reversible and lightweight', () => {
  const room = new Room('test')
  const host = join(room, 'Nova'), guest = join(room, 'Toby')
  assert.equal(cups.length, 12)
  assert.equal(new Set(cups.map(c => c.id)).size, cups.length)
  assert.deepEqual(new Set(cups.flatMap(c => c.tracks)), new Set([...standard, ...wild, ...disulfides]))
  guest.press('cup', { id: cups[0].id })
  host.press('cup', { id: 'unknown' })
  assert.equal(room.queue.length, 1)
  for (const cup of cups) {
    assert.equal(cup.tracks.length, 4)
    assert.equal(new Set(cup.tracks).size, 4)
    guest.press('ready', { ready: true })
    host.press('cup', { id: cup.id })
    assert.deepEqual(room.queue, cup.tracks)
    assert.equal(room.track.course, cup.tracks[0])
    assert.equal(room.state().cup, cup.id)
    assert.equal(room.seats[1].ready, false)
    assert.equal(guest.received.course, undefined)
    assert.ok(!JSON.stringify(guest.received.playlist).includes('"ca"'))
    guest.press('queue', { action: 'single' })
    assert.equal(room.queue.length, 4)
    host.press('queue', { action: 'move', index: 1, to: 0 })
    assert.equal(room.state().cup, undefined)
    assert.equal(room.track.course, cup.tracks[1])
    host.press('queue', { action: 'move', index: 0, to: 1 })
    assert.equal(room.state().cup, cup.id)
    host.press('queue', { action: 'single' })
    assert.deepEqual(room.queue, [cup.tracks[0]])
    assert.equal(room.cup, undefined)
  }
})

test('The host chooses road difficulty independently of CPU level for the whole cup', () => {
  const room = new Room('test')
  const host = join(room, 'Ella'), guest = join(room, 'Kai')
  host.press('cup', { id: 'wild-prism' })
  guest.press('setup', { trackDifficulty: 1 })
  host.press('setup', { trackDifficulty: 4 })
  assert.equal(room.track.trackDifficulty, 0)
  host.press('setup', { trackDifficulty: 3 })
  assert.equal(room.track.level.name, 'Boomer')
  assert.equal(guest.received.room.trackBend, 80)
  guest.press('ready', { ready: true })
  host.press('setup', { trackDifficulty: 2, difficulty: 0 })
  assert.equal(room.seats[1].ready, false)
  assert.equal(guest.received.room.trackDifficulty, 2)
  assert.equal(room.track.trackDifficulty, 2)
  assert.equal(room.difficulty, 0)
  guest.press('ready', { ready: true })
  host.press('start')
  host.press('setup', { trackDifficulty: 0 })
  finish(room, [0, 1], 500)
  host.press('again')
  guest.press('again')
  assert.equal(room.leg, 1)
  assert.equal(room.race.track.trackDifficulty, 2)
  assert.equal(room.cup, 'wild-prism')
})

test('Sixteen playable protein racers use distinct meshes and gear', () => {
  const expected = [[230], [141, 146, 141, 146], [21, 30], [76], [144], [129], [153],
    [82], [366, 366], [249], [173], [123], [340, 68], [172], [348], [495]]
  const landmarks = [[21, 22], [172, 200], [18, 15], [0, 0], [4, 0], [0, 0], [43, 50],
    [48, 40], [0, 0], [0, 0], [0, 0], [16, 17], [0, 0], [2, 0], [20, 20], [1, 0]]
  assert.equal(rivals.length, 16)
  for (const field of ['name', 'id', 'color']) assert.equal(new Set(rivals.map(r => r[field])).size, rivals.length)
  assert.equal(new Set(rivals.map(r => r.jet + '/' + r.buffer)).size, rivals.length)
  for (const [index, r] of rivals.entries()) {
    assert.ok(r.car === undefined && jets[r.jet] && buffers[r.buffer])
    const blob = readFileSync(new URL('../public/assets/rivals/' + r.id + '.bin', import.meta.url))
    const n = blob.readUInt16LE()
    assert.equal(blob.readUInt16LE(2), 2)
    const sections = blob.subarray(4 + n * 6, 4 + n * 7)
    const lengths = [0]
    for (const mark of sections) {
      if (mark & 128) lengths.push(0)
      lengths[lengths.length - 1]++
    }
    assert.deepEqual(lengths, expected[index], r.id)
    // Skip the two surface meshes and check the highlighted atoms and bonds.
    let offset = 4 + 7 * n
    for (let i = 0; i < 2; i++) {
      offset += offset % 2
      const vertices = blob.readUInt16LE(offset), faces = blob.readUInt16LE(offset + 2)
      offset += 4 + vertices * 9 + faces * 6
      offset += offset % 2
    }
    const [atoms, bonds] = landmarks[index]
    if (atoms) {
      assert.equal(blob.readUInt16LE(offset), atoms, r.id)
      assert.equal(blob.readUInt16LE(offset + 2), bonds, r.id)
      offset += 4 + 7 * atoms + 4 * bonds
    }
    assert.equal(offset, blob.length, r.id)
  }
})

test('Humans select any fold and keep their gear. The CPU grid rotates without duplicates between events', () => {
  const room = new Room('test'), host = join(room, 'Pilot')
  host.press('custom', { jet: 3, buffer: 1 })
  for (const [i, rival] of rivals.entries()) {
    host.press('custom', { rival: i })
    const [driver] = room.state().seats
    assert.equal(racerModel(driver), rival)
    assert.equal(driver.car, 0)
    assert.equal(driver.jet, 3)
    assert.equal(driver.buffer, 1)
    assert.ok(!room.state().botGrid.includes(i))
  }
  host.press('custom', { rival: rivals.length })
  assert.equal(host.player.rival, 15)
  host.press('custom', { rival: 0 })
  host.press('setup', { bots: MAX_PLAYERS - 1 })
  const seen = new Set()
  for (let i = 0; i < 3; i++) {
    const expected = room.state().botGrid
    host.press('start')
    const [human, ...bots] = room.state().lineup
    assert.equal(racerModel(human), rivals[0])
    assert.equal(bots.length, MAX_PLAYERS - 1)
    assert.deepEqual(bots.map(p => p.rival), expected)
    assert.equal(new Set([human, ...bots].map(racerModel)).size, MAX_PLAYERS)
    for (const bot of bots) seen.add(bot.rival)
    finish(room, [...room.race.racers.keys()], 2000 * (i + 1))
    host.press('again')
  }
  assert.equal(seen.size, rivals.length - 1)
  host.press('custom', { car: 0 })
  assert.equal(racerModel(host.player), cars[0])
})

test('All 16 CPU racers finish standard courses at 60 Hz in full grids', () => {
  const room = new Room('test')
  const host = join(room, 'Pilot')
  const seen = new Set()
  for (const course of standard) {
    host.press('setup', { bots: MAX_PLAYERS - 1, course: courses.indexOf(course) })
    host.press('start')
    const { race } = room
    const pilot = race.racers[0]
    for (let frame = 0; frame < 60 * 520 && !race.done; frame++) {
      if (frame % 4 === 0) setKeys(pilot, KEY.GAS | steer(race, pilot))
      race.step()
    }
    assert.equal(race.racers.length, MAX_PLAYERS)
    assert.deepEqual(race.racers.filter(p => !p.finish).map(p => p.name), [], course.name)
    for (const p of race.racers) if (p.bot) seen.add(p.rival)
    room.lobby()
  }
  assert.equal(seen.size, rivals.length)
})

test('Standings use all four heats. A guest reconnect or new viewer cannot reset a heat or score twice', () => {
  const room = new Room('test')
  const host = join(room, 'Nova')
  let guest = join(room, 'Kai')
  host.press('cup', { id: 'helix' })
  host.press('setup', { bots: 2 })
  guest.press('ready', { ready: true })
  host.press('start')
  const initial = room.state().lineup
  const tracks = room.queue.slice()
  const orders = [[0, 1, 2], [2, 0, 3, 1], [0, 3, 1, 2], [2, 1, 0, 3]]
  const grids = [[0, 1, 2, 3], [3, 2, 1, 0], [1, 3, 0, 2], [2, 1, 3, 0]]
  for (const [i, order] of orders.entries()) {
    assert.equal(room.leg, i)
    assert.equal(room.track.course, tracks[i])
    assert.deepEqual(room.state().lineup, initial)
    const grid = [...room.race.racers].sort((a, b) => b.d - a.d)
    assert.deepEqual(grid.map(p => p.id), grids[i].map(index => initial[index].id))
    assert.deepEqual(grid.map(p => p.x), [-2.6, 2.6, -2.6, 2.6])
    assert.deepEqual(grid.map(p => Math.abs(p.d)), [0, 3.25, 6.5, 9.75])
    assert.equal(room.state().standings, undefined)
    host.press('cup', { id: 'prism' })
    assert.equal(room.cup, 'helix')
    const t = 50000 * (i + 1)
    finish(room, order, t)
    const { standings, points } = host.received.room
    assert.deepEqual(standings, guest.received.room.standings)
    assert.equal(standings.reduce((n, r) => n + r.earned, 0), i ? 10 : 9)
    assert.equal(Object.values(points).reduce((a, b) => a + b), 9 + i * 10)
    if (i === 0) {
      assert.equal(standings[3].earned, 0)
      assert.equal(standings[3].place, 0)
      assert.equal(standings[0].change, undefined)
      const late = join(room, 'Viewer')
      assert.deepEqual(late.received.room.standings, standings)
      const key = guest.received.hello.key
      room.disconnect(guest, t + 400)
      guest = join(room, 'Kai', key)
      assert.deepEqual(guest.received.room.standings, standings)
      assert.deepEqual(room.points, points)
      room.step(t + 29999)
      assert.equal(room.phase, 'results')
      room.step(t + 30000)
    } else if (i < 3) {
      if (i === 1) assert.deepEqual(standings.map(r => r.change), [0, 1, -1, 0])
      guest.press('again')
      assert.equal(room.phase, 'results')
      host.press('again')
    } else {
      assert.equal(room.state().next, undefined)
      assert.equal(room.state().remaining, 30000)
      assert.deepEqual(standings.map(r => [r.name, points[r.id], r.place]),
        [['Nova', 13, 3], ['GFP', 11, 1], ['Kai', 9, 2], ['Hemoglobin', 6, 4]])
      guest.press('leave')
      assert.deepEqual(host.received.room.standings, standings)
      room.step(t + 1000 * RESULTS_SECONDS)
    }
  }
  assert.equal(room.phase, 'lobby')
  assert.equal(room.leg, 0)
  assert.equal(room.cup, 'helix')
  assert.deepEqual(room.points, {})
  assert.deepEqual(room.standings, [])
  assert.deepEqual(room.queue, tracks)
  assert.equal(room.track.course, tracks[0])
  assert.equal(fanfare.bars.length * 240 / fanfare.bpm, 20)
})

test('Equal totals are resolved by the latest finish in a custom series', () => {
  const room = new Room('test')
  const host = join(room, 'Ada')
  host.press('setup', { bots: 1 })
  host.press('queue', { action: 'add', index: 1 })
  host.press('start')
  finish(room, [0, 1], 500)
  host.press('again')
  finish(room, [1, 0], 2000)
  assert.deepEqual(Object.values(room.points), [3, 3])
  assert.deepEqual(room.standings.map(p => [p.name, p.change]), [['GFP', 1], ['Ada', -1]])
})

test('Team tournament is host-only, uses a fixed grid and keeps earned points across heats and departures', () => {
  const room = new Room('test')
  const host = join(room, 'Nova'), guest = join(room, 'Orbit')
  guest.press('setup', { teamMode: true })
  host.press('setup', { teamMode: 'false' })
  assert.equal(room.state().teamMode, false)
  host.press('queue', { action: 'add', index: 1 })
  guest.press('ready', { ready: true })
  host.press('setup', { teamMode: true, bots: 3 })
  assert.equal(guest.received.room.teamMode, true)
  assert.deepEqual(room.state().seats.map(s => s.team), [0, 1])
  assert.equal(guest.player.ready, false)
  guest.press('ready', { ready: true })
  host.press('start')
  assert.deepEqual(room.state().lineup.map(p => p.team), [0, 1, 0, 1, 0])
  host.press('setup', { teamMode: false })
  assert.ok(room.teamMode)
  for (const [i, p] of room.race.racers.entries()) p.finish = i < 4 ? 40 + i : 0
  room.race.time = room.race.endAt = 350
  room.step(10)
  const first = structuredClone(room.state().teamScores)
  assert.deepEqual(first, [{ size: 3, points: 8 }, { size: 2, points: 6 }])
  guest.press('leave')
  host.press('again')
  assert.deepEqual(room.state().lineup.map(p => p.team), [0, 0, 1, 0])
  for (const [i, p] of room.race.racers.entries()) p.finish = 50 + i
  room.race.time = 60
  room.step(20)
  assert.deepEqual(room.state().teamScores, [{ size: 3, points: 16 }, { size: 2, points: 8 }])
  host.press('again')
  assert.equal(room.phase, 'lobby')
  host.press('setup', { bots: 0 })
  host.press('start')
  assert.equal(room.phase, 'lobby')
  host.press('setup', { bots: 1 })
  host.press('start')
  assert.deepEqual(room.teamScores, [{ size: 1, points: 0 }, { size: 1, points: 0 }])
})
