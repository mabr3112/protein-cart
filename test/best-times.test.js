import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BestTimes, describeRace, raceKey } from '../best-times.js'
import { Lobbies } from '../lobbies.js'
import { Room } from '../room.js'
import { serve } from '../server.js'
import { courses } from '../public/circuits.js'
import { courseTheme } from '../public/themes.js'

const site = 'https://cart.example.ts.net'
const theme = courseTheme(courses[0], 0)
const race = (course = courses[0], speed = 1, level = 0) => describeRace({ course, theme: theme.id, speed, level })
const path = (n, name = 'Short') => ({ name, pdb: '1ABC', ca: [[0, 0, 0], [3.8, 0, 0], [7.6, n, 0], [11.4, n, 1]], helices: [], sheets: [] })

function saved(t) {
  const dir = mkdtempSync(join(tmpdir(), 'best-times-'))
  t.after(() => rmSync(dir, { recursive: true }))
  return join(dir, 'times.json')
}

test('Only the five best times are kept, one for each name', t => {
  const file = saved(t), best = new BestTimes(file)
  const { key } = race()
  assert.deepEqual(best.top(key), [])
  best.add(race(), [{ name: 'Astra', time: 70.5 }, { name: 'Boron', time: 69 }])
  best.add(race(), [{ name: 'Astra', time: 71 }])
  assert.deepEqual(best.top(key).map(({ name, time }) => [name, time]), [['Boron', 69], ['Astra', 70.5]])
  best.add(race(), [{ name: 'Astra', time: 60.125 }, ...['C', 'D', 'E', 'F'].map((name, i) => ({ name, time: 80 + i }))])
  assert.deepEqual(best.top(key).map(({ name }) => name), ['Astra', 'Boron', 'C', 'D', 'E'])
  assert.match(best.top(key)[0].date, /^\d{4}-\d\d-\d\d$/)
  const before = readFileSync(file, 'utf8')
  best.add(race(), [{ name: 'Slow', time: 200 }])
  assert.equal(readFileSync(file, 'utf8'), before)
  assert.deepEqual(new BestTimes(file).top(key), best.top(key))
})

test('A course is known by its shape, theme, race speed and track level, not by its name', () => {
  const race = { course: path(1), theme: 'glass-tide', speed: 1, level: 0 }, key = raceKey(race)
  assert.equal(raceKey({ ...race, course: path(1, 'Renamed') }), key)
  for (const change of [{ course: path(2) }, { course: { ...path(1), route: [[1, 4]] } }, { theme: 'last-spectrum' }, { speed: 2 }, { level: 1 }]) {
    assert.notEqual(raceKey({ ...race, ...change }), key)
  }
})

test('Many imported courses never push out the ones of the library', t => {
  const best = new BestTimes(saved(t))
  const copy = race({ ...structuredClone(courses[0]), name: 'Bad name' })
  assert.deepEqual(copy, race())
  best.add(copy, [{ name: 'Astra', time: 70 }])
  best.save = () => {}
  best.loaded = best.modified()
  for (let i = 1; i <= 302; i++) best.add(race(path(i)), [{ name: 'Astra', time: 9 }])
  assert.equal(best.lists.size, 301)
  assert.equal(best.top(race().key).length, 1)
  assert.equal(best.top(race(path(1)).key).length, 0)
  assert.equal(best.top(race(path(302)).key).length, 1)
})

test('The owner can list and remove entries while the game runs', t => {
  const file = saved(t), best = new BestTimes(file)
  best.add(race(), [{ name: 'Astra', time: 70 }, { name: 'Rude', time: 60 }])
  const tool = (...args) => execFileSync(process.execPath, ['tools/best-times.js', file, ...args], { encoding: 'utf8' })
  const [, id] = tool().match(/#(\d+) .* Rude/)
  assert.ok(tool().includes('Lysozyme Sprint · 1LYZ · ' + theme.name + ' · Medium speed · Easy track\n'))
  assert.match(tool('remove', id), /Removed: 1/)
  assert.deepEqual(best.top(race().key).map(({ name }) => name), ['Astra'])
  best.add(race(), [{ name: 'Boron', time: 65 }])
  assert.doesNotMatch(tool(), /Rude/)
  assert.doesNotMatch(tool(), new RegExp('#' + id + ' '))
  assert.notEqual(spawnSync(process.execPath, ['tools/best-times.js', file, 'remove', 'all']).status, 0)

  // A mistyped path must not cost anyone another file.
  writeFileSync(file, 'My notes')
  assert.notEqual(spawnSync(process.execPath, ['tools/best-times.js', file]).status, 0)
  assert.equal(readFileSync(file, 'utf8'), 'My notes')
})

test('A damaged or read-only file does not stop the game', t => {
  const file = saved(t)
  t.mock.method(console, 'error', () => {})
  writeFileSync(file, '{"lists": [')
  const best = new BestTimes(file)
  assert.deepEqual(best.top(race().key), [])
  assert.ok(existsSync(file + '.broken'))
  best.add(race(), [{ name: 'Astra', time: 70 }])
  assert.equal(new BestTimes(file).top(race().key).length, 1)

  for (const text of ['{"lists":[]}', '{"nextId":1,"lists":[{"key":"a"}]}', '{"nextId":1,"lists":[null]}', '[]']) {
    writeFileSync(file, text)
    assert.deepEqual(new BestTimes(file).top(race().key), [])
    assert.equal(readFileSync(file + '.broken', 'utf8'), text)
  }

  // A file that is only out of reach stays where it is.
  mkdirSync(file)
  const locked = new BestTimes(file)
  locked.add(race(), [{ name: 'Astra', time: 70 }])
  assert.equal(locked.top(race().key).length, 1)
  assert.throws(() => locked.remove([1]))
  assert.ok(statSync(file).isDirectory())

  const lost = new BestTimes(join(file, 'missing', 'times.json'))
  lost.add(race(), [{ name: 'Astra', time: 70 }])
  assert.equal(lost.top(race().key).length, 1)
})

test('A room records people who finish, and shares the list with its racers', () => {
  const asked = [], added = []
  const room = new Room('test', { times: { ask: race => asked.push(race), add: (race, results) => added.push([race, results]) } })
  const client = () => ({ messages: [], send(msg) { this.messages.push(msg) } })
  const host = client(), visitor = client()
  for (const c of [host, visitor]) room.handle(c, { type: 'hello' }, 0)
  room.handle(host, { type: 'join', name: 'Astra' }, 0)
  assert.equal(asked.length, 1)
  assert.deepEqual(asked[0], { course: courses[0], theme: theme.id, speed: 1, level: 0 })
  room.setTimes([{ name: 'Boron', time: 70, date: '2026-01-01' }])
  assert.equal(host.messages.at(-1).type, 'times')
  assert.ok(!visitor.messages.some(msg => msg.type === 'times'))
  room.handle(host, { type: 'chat', text: 'Hi' }, 0)
  assert.equal(asked.length, 1)
  room.handle(host, { type: 'setup', raceSpeed: 2, trackDifficulty: 1 }, 0)
  assert.deepEqual([asked.at(-1).speed, asked.at(-1).level], [2, 1])

  room.handle(host, { type: 'start' }, 0)
  const [astra, bot] = room.race.racers
  bot.finish = 50
  room.scoreHeat()
  assert.deepEqual(added, [])
  astra.finish = 61.23456
  room.scoreHeat()
  assert.deepEqual(added, [[asked.at(-1), [{ name: 'Astra', time: 61.235 }]]])
  const count = asked.length
  room.lobby()
  room.announce()
  assert.equal(asked.length, count + 1)
})

test('Every theme has its own times', () => {
  const asked = []
  const room = new Room('test', { times: { ask: race => asked.push(race), add() {} } }), host = { send() {} }
  room.handle(host, { type: 'hello' }, 0)
  room.handle(host, { type: 'join' }, 0)
  for (const [i, theme] of ['glass-tide', 'last-spectrum', 'glass-tide'].entries()) {
    room.handle(host, { type: 'import', course: { ...structuredClone(courses[0]), theme } }, 5000 * (i + 1))
  }
  assert.deepEqual(asked.slice(1).map(({ theme }) => theme), ['glass-tide', 'last-spectrum', 'glass-tide'])
  const keys = asked.slice(1).map(raceKey)
  assert.equal(keys[0], keys[2])
  assert.notEqual(keys[0], keys[1])
})

test('A circuit keeps the fastest lap for any number of laps', () => {
  const asked = [], added = []
  const room = new Room('test', { times: { ask: race => asked.push(race), add: (race, results) => added.push(...results) } })
  const host = { send() {} }
  room.handle(host, { type: 'hello' }, 0)
  room.handle(host, { type: 'join', name: 'Astra' }, 0)
  room.handle(host, { type: 'setup', course: courses.findIndex(course => course.route), bots: 0 }, 0)
  room.handle(host, { type: 'setup', laps: 2 }, 0)
  assert.equal(asked.length, 2)
  room.handle(host, { type: 'start' }, 0)
  const { race, track } = room, [p] = race.racers
  const cross = (lap, time) => {
    Object.assign(p, { d: lap * track.length + 5, v: 50 })
    race.time = time
    race.timeLap(p)
  }
  cross(1, 40.1)
  // Pushed back over the gate and across it again.
  p.d = track.length - 1
  race.timeLap(p)
  cross(1, 42)
  assert.ok(Math.abs(p.bestLap - 40) < 1e-9)
  cross(2, 75.1)
  assert.ok(Math.abs(p.bestLap - 35) < 1e-9)
  p.finish = 75
  room.scoreHeat()
  assert.deepEqual(added, [{ name: 'Astra', time: 35 }])
  assert.equal(room.standings[0].best, 35)
})

test('A finished racer may leave before the results', () => {
  const added = []
  const room = new Room('test', { times: { ask() {}, add: (race, results) => added.push(...results) } })
  const [host, guest] = ['Astra', 'Boron'].map(name => {
    const client = { send() {} }
    room.handle(client, { type: 'hello' }, 0)
    room.handle(client, { type: 'join', name }, 0)
    return client
  })
  room.handle(guest, { type: 'ready', ready: true }, 0)
  room.handle(host, { type: 'start' }, 0)
  assert.equal(room.phase, 'racing')
  const [first, second] = room.race.racers
  first.finish = 50
  room.leave(host.player)
  assert.deepEqual(added, [{ name: 'Astra', time: 50 }])
  second.finish = 60
  room.scoreHeat()
  room.phase = 'results'
  room.leave(guest.player)
  assert.deepEqual(added.map(({ name }) => name), ['Astra', 'Boron'])
})

test('Without a file nothing is asked, stored or sent', () => {
  const room = new Room('test'), host = { messages: [], send(msg) { this.messages.push(msg) } }
  room.handle(host, { type: 'hello' }, 0)
  room.handle(host, { type: 'join' }, 0)
  room.handle(host, { type: 'start' }, 0)
  room.race.racers[0].finish = 60
  room.scoreHeat()
  assert.ok(!host.messages.some(msg => msg.type === 'times'))
})

test('A developer server leaves the file alone', async t => {
  const file = saved(t)
  writeFileSync(file, 'draft')
  const game = await serve({ port: 0, local: true, development: true, timesFile: file })
  game.close()
  assert.equal(readFileSync(file, 'utf8'), 'draft')
})

test('Lobbies on their own threads share one list', { timeout: 30000 }, async t => {
  const best = new BestTimes(saved(t))
  best.add(race(), [{ name: 'Astra', time: 70 }])
  const lobbies = new Lobbies(site, { best })
  t.after(() => lobbies.close())
  const messages = []
  const client = { send(msg) { messages.push(msg) }, write(text) { messages.push(JSON.parse(text)) }, close() {} }
  const say = msg => lobbies.handle(client, msg, 0, JSON.stringify(msg))
  const next = async accepts => {
    for (;;) {
      const found = messages.findLast(msg => msg.type === 'times' && accepts(msg.times))
      if (found) return found.times
      await new Promise(resolve => setTimeout(resolve, 5))
    }
  }
  say({ type: 'hello' })
  say({ type: 'create' })
  assert.equal((await next(times => times.length))[0].name, 'Astra')
  say({ type: 'setup', raceSpeed: 2 })
  await next(times => !times.length)
})
