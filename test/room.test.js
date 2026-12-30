import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import qrcode from 'qrcode-generator'
import WebSocket from 'ws'
import { Room } from '../room.js'
import { ClientRace } from '../public/client-race.js'
import { interfaces, publicOrigin, serve } from '../server.js'
import { COUNTDOWN, defaultTuning, DRIFT_LENGTH, FLYOVER, KEY, MAX_PLAYERS, STEP } from '../public/race.js'
import { steer } from './pilot.js'
import { courses, customSlot } from '../public/circuits.js'
import { libraryDraw } from '../public/random-cup.js'
import { rng } from '../public/random.js'

function fake(room, key, now = 0) {
  const client = {
    received: {},
    send(msg) { this.received[msg.type] = msg },
    action(type, props = {}) { room.handle(this, { type, ...props }, now) },
  }
  client.action('hello', { key })
  if (!key) client.action('join')
  return client
}

test('Host and guest share the same Caldera eruption when the race pauses', () => {
  const room = new Room('test')
  const host = fake(room), guest = fake(room)
  host.action('setup', { course: courses.findIndex(c => c.theme === 'caldera-of-bells') })
  guest.action('ready', { ready: true })
  host.action('start')
  room.race.caldera.eruption = { level: 5, start: 5 }
  room.race.time = 9
  host.action('pause', { paused: true })
  assert.equal(room.paused, true)
  assert.deepEqual(guest.received.tick.caldera.eruption, room.race.caldera.eruption)
  assert.deepEqual(guest.received.tick.caldera, host.received.tick.caldera)
})

test('A new lobby starts its first race at Medium speed', () => {
  const room = new Room('test')
  const host = fake(room)
  host.action('start')
  assert.equal(room.raceSpeed, 1)
  assert.equal(room.race.speedFactor, 0.85)
})

test('Hosts can set race speed and difficulty, but only development hosts can tune the road', () => {
  for (const development of [false, true]) {
    const room = new Room('test', { development })
    const host = fake(room), guest = fake(room)
    const road = room.track
    guest.action('ready', { ready: true })
    guest.action('setup', { raceSpeed: 2, trackWidth: 75, trackBend: 120 })
    for (const [raceSpeed, trackWidth, trackBend] of [[-1, 74, -1], [3, 126, 151], [1.5, 85.5, 0.5], ['0', '120', '80']]) {
      host.action('setup', { raceSpeed, trackWidth, trackBend })
    }
    assert.deepEqual(room.tuning, { inertia: 100, speed: 100, handling: 100 })
    assert.equal(room.raceSpeed, 1)
    assert.equal(room.trackWidth, 100)
    assert.equal(room.trackBend, 80)
    assert.ok(guest.player.ready)
    host.action('setup', { raceSpeed: 0 })
    assert.equal(guest.received.room.raceSpeed, 0)
    assert.equal(room.track, road)
    assert.ok(!guest.player.ready)
    guest.action('ready', { ready: true })
    host.action('setup', { trackWidth: 75, trackBend: 0 })
    assert.equal(guest.player.ready, !development)
    assert.equal(guest.received.room.trackWidth, development ? 75 : 100)
    assert.equal(room.track.trackWidth, development ? 75 : 100)
    assert.equal(guest.received.room.trackBend, development ? 0 : 80)
    assert.equal(room.track.trackBend, development ? 0 : 80)
    host.action('setup', { trackBend: 150 })
    assert.equal(room.track.trackBend, development ? 150 : 80)
    host.action('setup', { course: 1, trackWidth: 125 })
    assert.equal(room.track.trackWidth, development ? 125 : 100)
    assert.equal(room.track.course, courses[1])
    assert.equal(room.track.trackBend, development ? 150 : 80)
    for (const level of [1, 2, 0]) {
      host.action('setup', { trackDifficulty: level })
      assert.equal(room.track.trackBend, [80, 90, 100][level])
      assert.equal(guest.received.room.trackBend, room.track.trackBend)
    }
  }
})

test('Only a paused development host can tune the field, with the same settings on reconnect and the next heat', () => {
  for (const development of [false, true]) {
    const room = new Room('test', { development })
    const host = fake(room), guest = fake(room)
    const tuning = { inertia: 25, speed: 150, handling: 200 }
    host.action('setup', { raceSpeed: 2 })
    host.action('queue', { action: 'add', index: 1 })
    host.action('tuning', { tuning })
    guest.action('ready', { ready: true })
    host.action('start')
    host.action('tuning', { tuning })
    host.action('pause', { paused: true })
    host.action('setup', { trackWidth: 90, trackBend: 107 })
    assert.equal(room.trackWidth, 100)
    assert.equal(room.trackBend, 80)
    guest.action('tuning', { tuning })
    for (const bad of [null, { speed: 150 }, { ...tuning, mass: 100 }, { ...tuning, inertia: 24 },
      { ...tuning, speed: '110' }, { ...tuning, speed: 62.5 }, { ...tuning, handling: 201 }]) {
      host.action('tuning', { tuning: bad })
    }
    assert.deepEqual(room.race.tuning, defaultTuning)
    assert.deepEqual(room.tuning, defaultTuning)
    const time = room.race.time
    host.action('tuning', { tuning })
    const expected = development ? tuning : defaultTuning
    assert.deepEqual(guest.received.room.tuning, expected)
    assert.deepEqual(guest.received.tick.tuning, expected)
    assert.equal(room.race.time, time)
    room.disconnect(host, 100)
    const back = fake(room, host.received.hello.key, 500)
    assert.equal(back.received.room.paused, true)
    assert.deepEqual(back.received.room.tuning, expected)
    back.action('pause', { paused: false })
    back.action('tuning', { tuning: defaultTuning })
    for (const leg of [0, 1]) {
      assert.equal(room.leg, leg)
      for (const driver of room.race.racers) {
        assert.deepEqual(driver.tuning, expected)
        assert.equal(driver.speedFactor, 1.05 * (expected.speed / 100))
      }
      room.race.time = room.race.endAt = 300
      room.step(1000 + leg)
      back.action('again')
      guest.action('again')
    }
    assert.deepEqual(room.tuning, expected)
    back.action('leave')
    guest.action('leave')
    assert.deepEqual(room.tuning, defaultTuning)
  }
})

test('Random Cup commits four valid tracks together, and only the host can replace them', () => {
  const room = new Room('test', { development: true })
  const host = fake(room), guest = fake(room)
  const title = { send(msg) { this[msg.type] = msg } }
  room.handle(title, { type: 'hello' }, 0)
  const tracks = libraryDraw(courses, rng(37))
  const draw = { id: 'random', tracks }
  guest.action('ready', { ready: true })
  guest.action('cup', draw)
  const broken = structuredClone(draw)
  broken.tracks[3].ca[0] = broken.tracks[3].ca[1]
  host.action('cup', broken)
  assert.ok(host.received.cupError)
  assert.deepEqual(room.queue, [courses[0]])
  assert.ok(guest.player.ready)
  host.action('cup', draw)
  assert.equal(room.state().cup, 'random')
  assert.equal(room.track.course, room.queue[0])
  assert.equal(room.course, customSlot)
  assert.equal(room.queue.length, 4)
  assert.ok(!guest.player.ready && !title.playlist && !title.course)
  assert.deepEqual(guest.received.playlist.tracks, room.queue)
  assert.ok(!JSON.stringify(room.state()).includes('"ca"'))
  delete guest.received.playlist
  host.action('setup', { trackDifficulty: 2, bots: 0, trackWidth: 115, trackBend: 106, raceSpeed: 2 })
  assert.equal(guest.received.playlist, undefined)
  assert.equal(room.cup, 'random')
  room.disconnect(guest, 500)
  const back = fake(room, guest.received.hello.key, 600)
  assert.deepEqual(back.received.playlist.tracks, room.queue)
  back.action('ready', { ready: true })
  host.action('start')
  for (const [leg, track] of room.queue.entries()) {
    assert.equal(room.phase, 'racing')
    assert.equal(room.leg, leg)
    assert.equal(room.track.course, track)
    assert.equal(room.track.trackDifficulty, 2)
    assert.equal(room.track.trackWidth, 115)
    assert.equal(room.track.trackBend, 106)
    assert.ok(room.race.racers.every(p => p.speedFactor === 1.05))
    assert.equal(back.received.course.course.theme, track.theme)
    room.race.time = room.race.endAt = 120
    for (const [i, p] of room.race.racers.entries()) p.finish = 110 + i
    room.step(1000 + leg)
    assert.equal(room.phase, 'results')
    assert.equal(room.points[host.player.id], 2 * (leg + 1))
    host.action('again')
    back.action('again')
  }
  assert.equal(room.phase, 'lobby')
  assert.equal(room.cup, 'random')
  assert.equal(room.track.trackWidth, 115)
  assert.equal(room.raceSpeed, 2)
  assert.equal(room.track.course, room.queue[0])
  host.action('queue', { action: 'single' })
  assert.equal(room.cup, undefined)
  assert.equal(room.queue.length, 1)
  assert.equal(room.queue[0].pdb, tracks[0].pdb)
})

test('CPUs fill free seats by default and respect a smaller grid until the room empties', () => {
  const room = new Room('test')
  const host = fake(room), guest = fake(room)
  assert.equal(host.received.room.botGrid.length, MAX_PLAYERS - 2)
  guest.action('leave')
  assert.equal(host.received.room.bots, MAX_PLAYERS - 1)
  host.action('setup', { bots: 2 })
  const next = fake(room)
  assert.equal(next.received.room.botGrid.length, 2)
  next.action('leave')
  assert.equal(host.received.room.bots, 2)
  host.action('leave')
  assert.equal(fake(room).received.room.botGrid.length, MAX_PLAYERS - 1)
})

test('Guests ready up, only the host sets the race and the seat cap applies', () => {
  const room = new Room('http://127.0.0.1')
  const host = fake(room), guest = fake(room)
  assert.ok(!JSON.stringify(room.state()).includes(host.received.hello.key))
  assert.equal(guest.received.room.host, host.player.id)
  guest.action('setup', { course: 1, bots: 0 })
  guest.action('start')
  assert.equal(room.phase, 'lobby')
  assert.equal(room.course, 0)
  host.action('setup', { course: 1, bots: MAX_PLAYERS - 1 })
  host.action('start')
  assert.equal(room.phase, 'lobby')
  assert.equal(room.course, 1)
  guest.action('ready', { ready: true })
  guest.action('custom', { car: 0, jet: 1, name: '  Ada   Lovelace  ' })
  assert.equal(guest.player.ready, false)
  assert.equal(guest.player.name, 'Ada Lovelace')
  guest.action('custom', { car: 19, jet: -3, name: {} })
  assert.equal(guest.player.car, 0)
  assert.equal(guest.player.jet, 1)
  guest.action('ready', { ready: true })
  host.action('start')
  assert.equal(room.phase, 'racing')
  assert.equal(room.race.racers.length, 12)
  const late = fake(room)
  late.action('input', { keys: 1 })
  assert.equal(room.race.racers.some(p => p.id === late.player.id), false)
  assert.ok(late.received.tick)
  for (let i = room.seats.length; i < MAX_PLAYERS; i++) fake(room)
  assert.equal(room.seats.length, MAX_PLAYERS)
  const spectator = fake(room)
  assert.ok(spectator.received.hello.watching)
  assert.ok(spectator.received.tick)
  assert.ok(!spectator.player)
  spectator.action('input', { keys: 1 })
  assert.ok(room.race.racers.every(p => p.keys === 0))
  host.action('leave')
  assert.equal(room.state().host, guest.player.id)
  guest.action('leave')
  assert.equal(room.phase, 'lobby')
  assert.equal(spectator.watching, false)
  fake(room)
  fake(room)
  assert.ok(fake(room).received.full)
})

test('Lost input and the race menu do not cash in a charged drift', () => {
  for (const reason of ['menu', 'timeout', 'disconnect']) {
    const room = new Room('test')
    const host = fake(room)
    host.action('setup', { bots: 0 })
    host.action('start')
    room.race.time = 1
    const p = room.race.racers[0]
    host.action('input', { keys: KEY.GAS | KEY.DRIFT | KEY.RIGHT })
    Object.assign(p, { v: 42, drift: DRIFT_LENGTH, driftSide: 1 })
    if (reason === 'menu') host.action('input', { keys: 0, cancel: true })
    if (reason === 'disconnect') room.disconnect(host, 25)
    room.step(reason === 'timeout' ? 800 : 50)
    assert.equal(p.drift, 0)
    assert.equal(p.mini, 0)
    assert.equal(p.keys, 0)
  }
})

test('Only the host can freeze a heat, including its countdown, controls and client prediction', () => {
  const room = new Room('test')
  const host = fake(room), guest = fake(room)
  host.action('pause', { paused: true })
  assert.equal(room.paused, false)
  guest.action('ready', { ready: true })
  host.action('start')
  guest.action('pause', { paused: true })
  host.action('pause', { paused: 'true' })
  assert.equal(room.paused, false)
  const race = room.race
  const initial = race.time
  host.action('pause', { paused: true })
  room.step(1500)
  assert.equal(race.time, initial)
  host.action('pause', { paused: false })
  room.step(1600)
  assert.equal(race.time, initial + STEP)
  race.time = 5
  const driver = race.racers[1]
  Object.assign(driver, { v: 35, d: 60, pad: 0.4 })
  guest.action('input', { keys: KEY.GAS | KEY.FIRE | KEY.BOOST })
  host.action('pause', { paused: true })
  assert.equal(guest.received.room.paused, true)
  assert.equal(driver.keys, 0)
  assert.ok(!driver.fire && !driver.boostTap)
  const tick = guest.received.tick
  const late = fake(room)
  assert.equal(late.received.room.paused, true)
  assert.deepEqual(late.received.tick, tick)
  guest.action('pause', { paused: false })
  late.action('pause', { paused: false })
  guest.action('input', { keys: KEY.GAS })
  host.action('pause', { paused: true })
  for (let i = 0; i < 600; i++) room.step(1700 + i * STEP * 1000)
  assert.equal(driver.keys, 0)
  assert.deepEqual(race.snapshot(), tick)

  const view = new ClientRace(room.track, room.state().lineup, guest.player.id)
  view.receive(tick, 1600)
  view.animate(1640, 0.04, KEY.GAS)
  view.setPaused(true, 1650)
  view.receive(tick, 1650)
  const focus = view.animate(1700, 0.05, KEY.GAS)
  assert.equal(focus.d, driver.d)
  assert.equal(view.time, 5)
  assert.equal(view.displayTime(11700), 1650)
  host.action('pause', { paused: false })
  view.setPaused(false, 11700)
  assert.equal(view.displayTime(11710), 1660)
  assert.equal(late.received.room.paused, false)
  room.step(11710)
  assert.equal(race.time, 5 + STEP)
  assert.ok(driver.d > 60 && driver.pad < 0.4)
  host.action('pause', { paused: true })
  host.action('leave')
  assert.equal(guest.received.room.paused, false)
  assert.equal(room.state().host, guest.player.id)
})

test('Disconnects preserve the seat for eight seconds and transfer ownership after timeout', () => {
  const room = new Room('test')
  const host = fake(room), guest = fake(room)
  const { id, key } = host.player
  host.action('setup', { bots: 0 })
  guest.action('ready', { ready: true })
  host.action('start')
  host.action('input', { keys: 1 })
  room.disconnect(host, 100)
  assert.equal(room.race.racers[0].keys, 0)
  const resumed = fake(room, key, 5100)
  assert.equal(resumed.player.id, id)
  assert.equal(resumed.received.room.phase, 'racing')
  assert.ok(resumed.received.tick)
  assert.ok(!fake(room, key, 5200).player)
  resumed.action('pause', { paused: true })
  room.disconnect(resumed, 5100)
  const back = fake(room, key, 5200)
  assert.equal(back.received.room.paused, true)
  room.disconnect(back, 5200)
  room.step(13199)
  assert.equal(room.paused, true)
  assert.equal(room.seats.length, 2)
  room.step(13200)
  assert.equal(room.seats.length, 1)
  assert.equal(room.state().host, guest.player.id)
  assert.equal(room.paused, false)
  guest.action('leave')
  assert.equal(room.phase, 'lobby')
  assert.equal(room.race, null)
})

test('A host can replace one transient course. Only seated players receive the trace, also on reconnect', () => {
  const room = new Room('test')
  const host = fake(room), guest = fake(room)
  const viewer = fake(room, 'no seat')
  const course = { ...courses[0], name: 'Moonlit Arch' }
  guest.action('import', { course })
  assert.equal(room.course, 0)
  host.action('import', { course: { ...course, helices: [[1, 2000]] } })
  assert.equal(room.course, 0)
  assert.match(host.received.courseError.message, /boundaries/)
  host.action('import', { course: { ...course, theme: '/assets/dusk.webp' } })
  assert.equal(room.course, 0)
  assert.match(host.received.courseError.message, /theme/)
  guest.action('ready', { ready: true })
  host.action('import', { course: { ...course, other: 'not for sharing' } })
  assert.equal(guest.player.ready, false)
  assert.deepEqual(guest.received.course.course, course)
  assert.equal(guest.received.room.course, customSlot)
  assert.ok(!viewer.received.course && !viewer.received.room.custom.ca)
  delete guest.received.course
  host.action('setup', { course: 0 })
  host.action('setup', { course: customSlot })
  guest.action('ready', { ready: true })
  host.action('start')
  assert.equal(guest.received.course, undefined)
  assert.deepEqual(room.race.track.course, course)
  host.action('import', { course: courses[1] })
  const key = guest.player.key
  room.disconnect(guest, 1500)
  const resumed = fake(room, key, 2500)
  assert.deepEqual(resumed.received.course.course, course)
  assert.equal(resumed.received.room.phase, 'racing')
  assert.ok(!JSON.stringify(resumed.received.tick).includes('helices'))
  room.lobby()
  room.handle(host, { type: 'import', course: courses[1] }, 2700)
  assert.equal(room.tracks.length, courses.length + 1)
  assert.deepEqual(resumed.received.course.course, courses[1])
  assert.equal(resumed.received.course.revision, 2)
  host.action('leave')
  resumed.action('leave')
  assert.equal(room.tracks.length, courses.length)
  assert.equal(room.state().custom, undefined)
})

test('Results wait for all human racers, keep votes on reconnect and recheck when a racer leaves', () => {
  const room = new Room('test')
  const host = fake(room), guest = fake(room), other = fake(room)
  guest.action('ready', { ready: true })
  other.action('ready', { ready: true })
  host.action('start')
  room.race.time = room.race.endAt = 300
  room.step(1000)
  assert.equal(room.state().remaining, 30000)
  const viewer = fake(room)
  viewer.action('again')
  host.action('again')
  host.action('again')
  assert.deepEqual(room.state().skipped, [host.player.id])
  room.disconnect(host, 2000)
  const back = fake(room, host.player.key, 2300)
  room.step(2400)
  assert.deepEqual(back.received.room.skipped, [host.player.id])
  assert.equal(room.state().remaining, 28600)
  guest.action('again')
  assert.equal(room.phase, 'results')
  other.action('leave')
  assert.equal(room.phase, 'lobby')
  assert.equal(room.state().skipped, undefined)
})

test('End-to-end simulation accepts input only, finishes once and resets for another sprint', () => {
  const room = new Room('test')
  const host = fake(room), guest = fake(room)
  host.action('setup', { bots: 0 })
  guest.action('ready', { ready: true })
  host.action('start')
  const initial = room.race.racers[0]
  host.action('input', { keys: 1, d: 4000, v: 200, ammo: 200 })
  assert.equal(initial.ammo, 0)
  assert.equal(initial.v, 0)
  assert.ok(initial.d <= 0)
  room.step(25)
  assert.equal(initial.v, 0)
  for (let t = 0; t < 180000 && room.phase === 'racing'; t += STEP * 1000) {
    for (const [i, p] of [host, guest].entries()) {
      const keys = 1 | steer(room.race, room.race.racers[i])
      room.handle(p, { type: 'input', keys }, t)
    }
    room.step(t)
  }
  assert.equal(room.phase, 'results')
  assert.ok(host.received.tick.racers.every(p => p[12] > 0))
  assert.deepEqual(host.received.tick, guest.received.tick)
  guest.action('again')
  assert.equal(room.phase, 'results')
  host.action('again')
  assert.equal(room.phase, 'lobby')
  assert.equal(guest.player.ready, false)
  guest.action('ready', { ready: true })
  host.action('start')
  assert.equal(room.series, 2)
  assert.equal(room.race.racers[0].ammo, 0)
  assert.equal(room.race.time, -COUNTDOWN - FLYOVER)
})

test('Network selection omits public, VPN and virtual interfaces', () => {
  const nic = address => [{ family: 'IPv4', address, internal: false }]
  const table = {
    wlan0: nic('10.0.0.12'), tun0: nic('10.6.1.8'), docker0: nic('172.17.0.1'),
    wg0: nic('192.168.3.8'), eth0: nic('192.168.1.10'), eth1: nic('157.12.45.12'),
    vethabc: nic('10.0.0.4'),
  }
  assert.deepEqual(interfaces(table).map(a => a.address), ['10.0.0.12', '192.168.1.10'])
})

test('HTTP assets and two real WebSockets share one authoritative lobby', { timeout: 8000 }, async t => {
  const server = await serve({ port: 0, local: true })
  t.after(() => server.close())
  const url = server.urls[0]
  assert.equal(server.urls.length, 1)
  assert.match(await (await fetch(url)).text(), /<title>Protein Cart/)
  for (const name of ['/server.js', '/.git/config', '/tools/bake.py', '/node_modules/ws/package.json']) {
    assert.equal((await fetch(url + name)).status, 404)
  }
  assert.equal((await fetch(url + '/invite.svg')).headers.get('content-type'), 'image/svg+xml')
  assert.equal((await fetch(url + '/assets/RAD35.bin')).status, 200)
  assert.equal((await fetch(url + '/assets/RAD29.bin')).status, 404)
  const ws = url.replace('http:', 'ws:') + '/race'
  const a = new WebSocket(ws, { origin: url }), b = new WebSocket(ws, { origin: url })
  await Promise.all([once(a, 'open'), once(b, 'open')])
  const send = (w, type, props) => w.send(JSON.stringify({ type, ...props }))
  function wait(w, type, accepts = () => true) {
    return new Promise(resolve => {
      function listener(raw) {
        const msg = JSON.parse(raw)
        if (msg.type === type && accepts(msg)) {
          w.off('message', listener)
          resolve(msg)
        }
      }
      w.on('message', listener)
    })
  }
  send(a, 'hello')
  send(a, 'join', { name: 'Host' })
  const lobby = await wait(a, 'room', r => r.seats.length === 1)
  assert.equal(lobby.seats[0].name, 'Host')
  assert.equal(lobby.development, false)
  send(b, 'hello')
  send(b, 'join', { name: 'Guest' })
  await wait(a, 'room', r => r.seats.length === 2)
  // A full sprint can exceed the normal packet limit, just like a circuit.
  const traits = 'ACDEFGHIKLMNPQRSTVWY'.repeat(170)
  const course = { name: 'Long sprint', pdb: 'TEST', theme: 'polymerase-drift', traits, helices: [], sheets: [],
    ca: Array.from(traits, (_, i) => [15000.123 + 3 * i, 12345.678, 12345.678]) }
  assert.ok(Buffer.byteLength(JSON.stringify(course)) > 96 * 1024)
  send(a, 'import', { course })
  const received = await wait(b, 'course')
  assert.equal(received.course.traits, traits)
  assert.equal(received.course.ca.length, traits.length)
  assert.equal(server.room.track.items.filter(o => o.ca === traits.length && o.base === 'A').length, 3)
  send(b, 'ready', { ready: true })
  await wait(a, 'room', r => r.seats[1]?.ready)
  send(a, 'start')
  const [first, second] = await Promise.all([wait(a, 'tick'), wait(b, 'tick')])
  assert.deepEqual(first, second)
  send(b, 'leave')
  assert.equal((await wait(a, 'room', r => r.seats.length === 1)).lineup.length, MAX_PLAYERS - 1)
})

test('Connections that hang up at once do not stop the server', { timeout: 20000 }, async t => {
  const server = await serve({ port: 0, local: true })
  t.after(() => server.close())
  const { hostname, port, host } = new URL(server.urls[0])
  const request = 'GET / HTTP/1.1\r\nHost: ' + host + '\r\n\r\n'
  for (let i = 0; i < 100; i++) {
    await Promise.all(Array.from({ length: 20 }, () => new Promise(resolve => {
      const socket = net.connect(port, hostname, () => {
        socket.write(request.repeat(4))
        socket.resetAndDestroy()
      })
      socket.on('error', () => {})
      socket.on('close', resolve)
    })))
    // Waiting for an answer lets the server work through the round first.
    assert.equal((await fetch(server.urls[0])).status, 200)
  }
})

test('PUBLIC_URL must be a bare HTTPS origin', () => {
  for (const value of [undefined, '']) assert.equal(publicOrigin(value), undefined)
  for (const [value, origin] of [
    ['https://cart.example.ts.net', 'https://cart.example.ts.net'],
    ['https://Cart.example.ts.net:443/', 'https://cart.example.ts.net'],
    ['https://cart.example.ts.net:8443', 'https://cart.example.ts.net:8443'],
  ]) assert.equal(publicOrigin(value).origin, origin)
  for (const value of ['cart.example.ts.net', 'http://cart.example.ts.net', 'wss://cart.example.ts.net', 'https://', '*',
    'https://cart.example.ts.net/game', 'https://cart.example.ts.net/?a', 'https://cart.example.ts.net/#a',
    'https://user:secret@cart.example.ts.net']) {
    assert.throws(() => publicOrigin(value), /^Error: PUBLIC_URL must be/, value)
  }
})

test('A proxy can publish exactly one extra host and origin', { timeout: 8000 }, async t => {
  const site = 'https://cart.example.ts.net', name = 'cart.example.ts.net'
  async function open(options) {
    const server = await serve({ port: 0, local: true, ...options })
    t.after(() => server.close())
    const port = new URL(server.urls[0]).port
    async function get(host, path = '/') {
      const req = http.get({ host: '127.0.0.1', port, path, headers: { host } })
      const [res] = await once(req, 'response')
      let body = ''
      for await (const chunk of res) body += chunk
      return { status: res.statusCode, body }
    }
    // Resolves to the first message, or to undefined if the server hangs up.
    function hello(host, origin) {
      return new Promise(resolve => {
        const ws = new WebSocket('ws://127.0.0.1:' + port + '/race', { origin, headers: { host } })
        ws.on('error', () => resolve())
        ws.on('open', () => ws.send(JSON.stringify({ type: 'hello' })))
        ws.once('message', raw => { resolve(JSON.parse(raw)); ws.close() })
      })
    }
    return { server, get, hello, local: '127.0.0.1:' + port }
  }

  const closed = await open()
  assert.equal((await closed.get(name)).status, 404)
  assert.equal(await closed.hello(name, site), undefined)
  assert.equal((await closed.hello(closed.local, 'http://' + closed.local)).url, closed.server.urls[0])

  const game = await open({ publicUrl: site + '/' })
  assert.match((await game.get(name)).body, /<title>Protein Cart/)
  assert.equal((await game.get(name, '/server.js')).status, 404)
  assert.equal((await game.get(game.local)).status, 200)
  for (const host of ['other.example.ts.net', name + '.evil.example', 'evil.' + name, name + ':8080', 'evil.example']) {
    assert.equal((await game.get(host)).status, 404, host)
    assert.equal(await game.hello(host, site), undefined, host)
  }
  assert.deepEqual(await game.hello(name, site), { type: 'entrance', lobbies: [] })
  assert.deepEqual(await game.hello(game.local, 'http://' + game.local), { type: 'entrance', lobbies: [] })
  for (const [host, origin] of [[name, 'http://' + name], [name, 'https://evil.example'], [name, 'null'],
    [name, 'http://' + game.local], [game.local, site]]) {
    assert.equal(await game.hello(host, origin), undefined, host + ' from ' + origin)
  }

  // The public name is only for the proxy, never for peers on the network.
  const lan = await serve({ port: 0, publicUrl: site })
  t.after(() => lan.close())
  for (const url of lan.urls.slice(1)) {
    const { hostname, port } = new URL(url)
    const [res] = await once(http.get({ host: hostname, port, headers: { host: name } }), 'response')
    assert.equal(res.resume().statusCode, 404, url)
  }

  const qr = qrcode(0, 'M')
  qr.addData(site)
  qr.make()
  assert.equal((await game.get(name, '/invite.svg')).body, qr.createSvgTag(5, 15))
})

test('The server reads PUBLIC_URL from the environment', { timeout: 8000 }, async t => {
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server.js', import.meta.url)), '--local'], {
    env: { ...process.env, PORT: '0', PUBLIC_URL: 'https://cart.example.ts.net' }, stdio: ['ignore', 'pipe', 'inherit'],
  })
  t.after(() => child.kill())
  let out = ''
  for await (const chunk of child.stdout.setEncoding('utf8')) {
    out += chunk
    if (out.split('\n').length > 2) break
  }
  assert.match(out.split('\n')[1], /^Invite racers through your proxy .* https:\/\/cart\.example\.ts\.net$/)
})

test('Only the host can remove a racer, and only from the lobby', () => {
  const room = new Room('test')
  const host = fake(room), guest = fake(room), friend = fake(room)
  const [first, second, third] = room.seats.map(p => p.id)
  guest.action('kick', { id: third })
  for (const id of [first, 99, undefined, '2']) host.action('kick', { id })
  assert.equal(room.seats.length, 3)
  host.action('kick', { id: second })
  assert.deepEqual(room.seats.map(p => p.id), [first, third])
  assert.ok(guest.received.kicked)
  assert.equal(guest.received.hello.id, undefined)
  assert.equal(friend.received.room.seats.length, 2)
  assert.equal(friend.received.kicked, undefined)
  // A LAN guest may take a new seat. An absent racer can be removed as well.
  guest.action('join')
  assert.equal(room.seats.length, 3)
  room.disconnect(guest, 0)
  host.action('kick', { id: room.seats[2].id })
  assert.equal(room.seats.length, 2)
  friend.action('ready', { ready: true })
  host.action('start')
  host.action('kick', { id: third })
  assert.equal(room.race.racers.filter(p => !p.bot).length, 2)
})

test('Chat stays with seated lobby players, survives reconnect, and clears with the last seat', () => {
  const room = new Room('test')
  const host = fake(room), guest = fake(room), title = fake(room, 'title')
  host.action('custom', { name: 'Pilot' })
  host.action('chat', { text: '   Hello\nworld!   ', name: 'Spoof', id: 2 })
  assert.deepEqual(guest.received.chat.message, { id: 1, name: 'Pilot', text: 'Hello world!', car: 0 })
  assert.ok(!title.received.chat && !title.received.history)
  assert.ok(!JSON.stringify(room.state()).includes('Hello'))
  host.action('chat', { text: 'x'.repeat(650) })
  assert.equal(guest.received.chat.message.text.length, 240)
  for (let i = 0; i < 10; i++) host.action('chat', { text: 'burst' })
  assert.ok(host.received.chatError)
  assert.equal(room.messages.length, 4)
  for (let i = 0; i < 55; i++) room.handle(host, { type: 'chat', text: 'line ' + i }, 5000 + 500 * i)
  assert.equal(room.messages.length, 50)
  const key = guest.player.key
  room.disconnect(guest, 35000)
  const back = fake(room, key, 35500)
  assert.equal(back.received.history.messages[0].text, 'line 5')
  back.action('ready', { ready: true })
  host.action('start')
  back.action('chat', { text: 'no racing chat' })
  assert.equal(room.messages.at(-1).text, 'line 54')
  back.action('leave')
  host.action('leave')
  assert.deepEqual(fake(room).received.history.messages, [])
})

test('Only the host edits the series. Queued custom traces stay out of lobby packets and ticks', () => {
  const room = new Room('test')
  const host = fake(room), guest = fake(room), title = fake(room, 'no seat')
  host.action('custom', { buffer: 3 })
  guest.action('custom', { buffer: 2 })
  guest.action('custom', { buffer: 999 })
  guest.action('setup', { difficulty: 2 })
  guest.action('queue', { action: 'add', index: 1 })
  assert.equal(room.difficulty, 1)
  assert.equal(room.queue.length, 1)
  assert.equal(guest.player.buffer, 2)
  guest.action('ready', { ready: true })
  const course = { ...courses[0], theme: 'glass-tide', name: 'Arctic' }
  host.action('import', { append: true, course })
  assert.equal(guest.player.ready, false)
  assert.equal(guest.received.playlist.tracks[1].theme, 'glass-tide')
  assert.ok(!guest.received.course && !title.received.playlist)
  assert.ok(!JSON.stringify(guest.received.playlist).includes('traits'))
  host.action('queue', { action: 'move', index: 1, to: 0 })
  assert.deepEqual(guest.received.course.course, course)
  host.action('queue', { action: 'add', index: 1 })
  guest.action('queue', { action: 'remove', index: 2 })
  host.action('queue', { action: 'remove', index: -1 })
  assert.equal(room.queue.length, 3)
  host.action('queue', { action: 'remove', index: 1 })
  host.action('setup', { bots: 1, difficulty: 2 })
  guest.action('ready', { ready: true })
  host.action('start')
  assert.equal(room.race.racers[2].difficulty, 2)
  assert.equal(room.race.racers[0].buffer, 3)
  assert.equal(room.state().lineup[1].buffer, 2)
  assert.equal(room.state().total, 2)
  assert.equal(room.state().leg, 0)
  assert.ok(!JSON.stringify(guest.received.tick).includes('traits'))
  host.action('input', { keys: 512 })
  assert.equal(room.race.racers[0].keys, 0)
  const spectator = fake(room)
  const finish = (now, times) => {
    room.race.racers.forEach((p, i) => { p.finish = times[i] })
    room.step(now)
    assert.equal(room.phase, 'results')
  }
  finish(2000, [2, 1, 3])
  assert.deepEqual(room.points, { 1: 2, 2: 3, '-1': 1 })
  guest.action('again')
  assert.equal(room.phase, 'results')
  room.step(31999)
  assert.equal(room.phase, 'results')
  room.step(32000)
  assert.equal(room.phase, 'racing')
  assert.equal(room.leg, 1)
  assert.equal(room.race.track.course, courses[1])
  assert.equal(room.race.racers.length, 3)
  assert.ok(room.race.racers.every(p => !p.finish && p.id !== spectator.player.id))
  assert.equal(room.race.racers[2].difficulty, 2)
  assert.equal(room.state().lineup[0].buffer, 3)
  assert.equal(room.race.time, -COUNTDOWN - FLYOVER)
  finish(40000, [1, 3, 2])
  assert.deepEqual(room.points, { 1: 5, 2: 4, '-1': 3 })
  host.action('again')
  assert.equal(room.phase, 'results')
  guest.action('again')
  assert.equal(room.phase, 'lobby')
  assert.deepEqual(room.points, {})
  assert.deepEqual(room.track.course, course)
  assert.equal(room.queue.length, 2)
  assert.equal(room.seats.length, 3)
})

test('A long playlist has no fixed slot count and never stores a world per race', () => {
  const room = new Room('test')
  const host = fake(room)
  for (let i = 0; i < 120; i++) host.action('queue', { action: 'add', index: i % 2 })
  assert.equal(room.queue.length, 121)
  assert.equal(room.tracks.length, courses.length)
  assert.equal(host.received.playlist.tracks.length, 121)
  assert.ok(JSON.stringify(room.state()).length < 1024)
})

test('First finish starts five minutes. Only racers can cancel in the last 30 seconds or skip CPUs after all humans finish', () => {
  const room = new Room('test')
  const host = fake(room), guest = fake(room)
  host.action('setup', { bots: 2 })
  guest.action('ready', { ready: true })
  host.action('start')
  const viewer = fake(room)
  const race = room.race
  const [a, b, cpu] = race.racers
  race.time = 480
  assert.equal(race.snapshot().endAt, null)
  const finish = p => {
    Object.assign(p, { d: room.track.raceLength - 0.1, x: 0, v: 50, keys: KEY.GAS })
    room.step(1000)
    assert.ok(p.finish)
  }
  finish(cpu)
  const cutoff = cpu.finish + 300
  assert.equal(race.endAt, cutoff)
  race.time = cutoff - 31
  host.action('cancelDeadline')
  finish(a)
  host.action('skipWait')
  assert.equal(race.endAt, cutoff)
  race.time = cutoff - 30
  viewer.action('cancelDeadline')
  assert.equal(race.endAt, cutoff)
  guest.action('cancelDeadline')
  assert.equal(race.endAt, Infinity)
  assert.equal(host.received.tick.endAt, null)
  race.time = cutoff + 1
  finish(b)
  viewer.action('skipWait')
  assert.equal(race.endAt, Infinity)
  guest.action('skipWait')
  for (let n = 0; n < 110; n++) room.step(2000 + n * 16)
  assert.equal(room.phase, 'results')
  assert.equal(room.state().endReason, 'skipped')
  assert.equal(room.points[-2], 0)
})

test('Unfinished drivers get a reason for a five-minute timeout', () => {
  const room = new Room('test')
  const host = fake(room)
  host.action('setup', { bots: 1 })
  host.action('start')
  const race = room.race
  race.time = 10
  Object.assign(race.racers[1], { d: room.track.raceLength - 0.1, v: 50 })
  room.step(10)
  race.time = race.endAt - STEP / 2
  room.step(20)
  assert.equal(room.state().endReason, 'timeout')
  assert.equal(room.points[host.player.id], 0)
})
