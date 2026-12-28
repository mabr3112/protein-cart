import { test } from 'node:test'
import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import WebSocket from 'ws'
import { Lobbies, MAX_WAITING } from '../lobbies.js'
import { Room } from '../room.js'
import { serve } from '../server.js'
import { courses } from '../public/circuits.js'
import { MAX_PLAYERS } from '../public/race.js'

const site = 'https://cart.example.ts.net'
// The longest path a hand-made file may have. Its road takes far longer to build than any other.
const longest = { name: 'Long', pdb: 'LONG', ca: Array.from({ length: 1000 }, (_, i) => [i * 4.9, Math.sin(i / 9), 0]), helices: [], sheets: [] }

async function until(condition, name) {
  const end = performance.now() + 20000
  while (!condition()) {
    if (performance.now() > end) assert.fail('Timed out waiting for ' + name)
    await new Promise(resolve => setTimeout(resolve, 5))
  }
}

// Lobbies run on real threads. Tests pass the time to everything outside them.
function published(t, options) {
  const lobbies = new Lobbies(site, options)
  t.after(() => lobbies.close())
  let now = 0
  function visitor(hello = {}) {
    const client = {
      messages: [], closed: false,
      send(msg) { this.write(JSON.stringify(msg)) },
      write(text) { this.messages.push(JSON.parse(text)) },
      close() { this.closed = true },
      action(type, props) {
        const raw = JSON.stringify({ type, ...props })
        lobbies.handle(this, JSON.parse(raw), now, raw)
      },
      last(type) { return this.messages.findLast(msg => msg.type === type) },
      take() { return this.messages.splice(0) },
      async wait(type, accepts = () => true) {
        await until(() => this.messages.some(msg => msg.type === type && accepts(msg)), type)
        return this.messages.findLast(msg => msg.type === type && accepts(msg))
      },
      enter(code, props) {
        this.action('enter', { code, ...props })
        lobbies.step(now += 1000)
      },
      async join(code, props) {
        this.enter(code, props)
        return this.wait('room', room => room.seats.length)
      },
      seated() { return this.wait('hello', msg => msg.key) },
    }
    client.action('hello', hello)
    return client
  }
  async function host(props) {
    const client = visitor()
    client.action('create', props)
    await client.wait('room', room => room.seats.length)
    return { client, code: client.last('lobby').code }
  }
  return { lobbies, visitor, host, step(ms) { lobbies.step(now += ms) } }
}

test('Creating a lobby seats its host and returns a code, link and QR code', { timeout: 30000 }, async t => {
  const { host } = published(t, { invite: url => 'QR ' + url })
  const { client, code } = await host({ name: 'Astra' })
  assert.deepEqual(client.messages[0], { type: 'entrance', lobbies: [] })
  assert.match(code, /^[A-HJKMNP-Z2-9]{6}$/)
  assert.equal(client.last('lobby').qr, 'QR ' + site + '/#' + code)
  const { url, id } = await client.seated()
  assert.equal(url, site + '/#' + code)
  assert.equal(client.last('room').host, id)
  assert.deepEqual(client.last('room').seats.map(p => p.name), ['Astra'])
})

test('Lobbies share neither racers, chat, course nor races', { timeout: 30000 }, async t => {
  const { visitor, host } = published(t)
  const a = await host(), b = await host()
  assert.notEqual(a.code, b.code)
  const guest = visitor()
  await guest.join(' ' + a.code.slice(0, 3).toLowerCase() + '-' + a.code.slice(3) + ' ', { name: 'Guest' })
  b.client.take()
  guest.action('chat', { text: 'Hello' })
  assert.equal((await a.client.wait('chat')).message.name, 'Guest')
  a.client.action('setup', { course: 2, bots: 0 })
  await guest.wait('room', room => room.course === 2)
  guest.action('ready', { ready: true })
  await a.client.wait('room', room => room.seats[1]?.ready)
  a.client.action('start')
  assert.equal((await guest.wait('tick')).type, 'tick')
  assert.deepEqual(b.client.take(), [])
  b.client.action('setup', { bots: 1 })
  const room = await b.client.wait('room')
  assert.deepEqual([room.phase, room.course, room.seats.length], ['lobby', 0, 1])
})

test('Play fills the public lobby with the most racers, and private ones stay unlisted', { timeout: 30000 }, async t => {
  const { lobbies, visitor, host, step } = published(t)
  const secret = await host({ name: 'Secret' })
  const watcher = visitor()
  const first = visitor(), second = visitor(), third = visitor()
  first.action('play', { name: 'Astra' })
  // The second click comes before the new lobby has reported any seat.
  second.action('play')
  await first.wait('room', room => room.seats.length === 2)
  assert.equal(first.last('lobby').open, true)
  assert.equal(secret.client.last('lobby').open, false)
  const { code } = first.last('lobby')
  const other = await host({ name: 'Boron', open: true })
  await until(() => lobbies.list().lobbies.length === 2, 'both public lobbies')
  step(500)
  assert.deepEqual(watcher.last('lobbies').lobbies, [
    { code, host: 'Astra', racers: 2, racing: false }, { code: other.code, host: 'Boron', racers: 1, racing: false },
  ])
  assert.deepEqual(visitor().last('entrance').lobbies, watcher.last('lobbies').lobbies)
  third.action('play')
  assert.equal(third.last('lobby').code, code)
  await until(() => lobbies.list().lobbies[0].racers === 3, 'the third seat')

  // Visitors hear about changes only, and members not at all.
  watcher.take()
  step(500)
  step(500)
  assert.deepEqual(watcher.take().map(msg => msg.type), ['lobbies'])
  assert.equal(first.last('lobbies'), undefined)
  assert.ok(!JSON.stringify(watcher.messages).includes('Secret'))

  // A listed code is no secret, so it opens at once.
  watcher.action('enter', { code: other.code })
  step(0)
  assert.equal(watcher.last('lobby').code, other.code)
})

test('Visitors who arrive between two updates still get the latest list', { timeout: 30000 }, async t => {
  const { lobbies, visitor, host, step } = published(t)
  const early = visitor()
  step(500)
  const { client } = await host({ open: true })
  await until(() => lobbies.list().lobbies.length, 'the public lobby')
  const late = visitor()
  assert.equal(late.last('entrance').lobbies.length, 1)
  client.action('leave')
  await client.wait('entrance', msg => msg !== client.messages[0])
  assert.deepEqual(client.last('entrance').lobbies, [])
  step(500)
  assert.deepEqual(late.last('lobbies').lobbies, [])
  assert.equal(early.last('lobbies'), undefined)
})

test('Joining and leaving in a loop closes the connection', { timeout: 30000 }, async t => {
  const { visitor, host } = published(t)
  await host({ open: true })
  const client = visitor()
  for (let i = 0; i < 3; i++) {
    client.take()
    client.action('play')
    assert.ok(!client.closed)
    client.action('leave')
    await client.wait('entrance')
  }
  client.action('play')
  assert.ok(client.closed)
})

test('Play avoids races, full lobbies and a host who removed the racer', { timeout: 30000 }, async t => {
  const { lobbies, visitor, step } = published(t, { maxLobbies: 2 })
  const crowd = Array.from({ length: MAX_PLAYERS + 1 }, () => visitor())
  for (const client of crowd) client.action('play')
  assert.equal(new Set(crowd.slice(0, MAX_PLAYERS).map(client => client.last('lobby').code)).size, 1)
  const last = crowd.at(-1)
  assert.notEqual(last.last('lobby').code, crowd[0].last('lobby').code)
  await last.seated()
  const guest = visitor()
  guest.action('play')
  const { id } = await guest.seated()
  assert.equal(guest.last('lobby').code, last.last('lobby').code)
  last.action('kick', { id })
  await guest.wait('entrance', msg => msg !== guest.messages[0])
  guest.action('play')
  assert.match(guest.last('entrance').message, /No more lobbies/)

  last.action('setup', { bots: 0 })
  last.action('start')
  await until(() => lobbies.list().lobbies.some(({ racing }) => racing), 'the race')
  const late = visitor()
  late.action('play')
  assert.equal(late.last('lobby').code, last.last('lobby').code)
  await late.wait('tick')
  step(0)
})

test('Visitors without a code see and change nothing', { timeout: 30000 }, async t => {
  const { lobbies, visitor, host, step } = published(t)
  const { client, code } = await host()
  const stranger = visitor()
  stranger.take()
  client.take()
  for (const type of ['join', 'start', 'leave', 'chat', 'setup', 'input', 'pause', 'hello']) {
    stranger.action(type, { text: 'Hi', course: 1, keys: 1, paused: true })
  }
  // Large messages are not worth keeping, even with the right code.
  stranger.action('enter', { code, name: 'A'.repeat(2000) })
  stranger.action('create', { name: 'A'.repeat(2000) })
  step(5000)
  client.action('chat', { text: 'Still here' })
  await client.wait('chat')
  assert.deepEqual(client.take().map(msg => msg.type), ['chat'])
  assert.deepEqual(stranger.messages, [])
  assert.equal(lobbies.lobbies.size, 1)
})

test('Every code takes a second, and five wrong ones close the connection', { timeout: 30000 }, async t => {
  const { lobbies, visitor, host, step } = published(t)
  const { code } = await host()
  const client = visitor()
  client.take()
  const answers = []
  for (const wrong of ['AAAAAA', '', undefined, { length: 6 }, 'A'.repeat(900)]) {
    assert.ok(!client.closed)
    client.action('enter', { code: wrong })
    client.action('enter', { code })
    client.action('create')
    step(990)
    assert.deepEqual(client.messages, [])
    step(10)
    answers.push(...client.take())
  }
  assert.equal(answers.length, 5)
  assert.match(answers[0].message, /No lobby has this code/)
  for (const answer of answers) assert.deepEqual(answer, answers[0])
  assert.ok(client.closed)
  assert.equal(lobbies.lobbies.size, 1)

  // A right code must not answer sooner, or silence would mean a wrong one.
  const typo = visitor()
  typo.action('enter', { code: 'AAAAAA' })
  step(1000)
  typo.take()
  typo.action('enter', { code })
  step(990)
  assert.deepEqual(typo.messages, [])
  step(10)
  assert.equal(typo.last('lobby').code, code)
  await typo.seated()
})

test('A returning racer keeps the seat, and a code alone reveals nothing', { timeout: 30000 }, async t => {
  const { lobbies, visitor, host } = published(t)
  await host()
  const a = await host()
  const { id, key } = await a.client.seated()
  await until(() => lobbies.lobbies.get(a.code).keys.length, 'seat keys')
  for (const hello of [{ code: a.code }, { code: a.code, key: 'wrong' }, { key: null }, { key: [key] }]) {
    assert.deepEqual(visitor(hello).messages, [{ type: 'entrance', lobbies: [] }])
  }
  lobbies.disconnect(a.client)
  const back = visitor({ key })
  assert.equal((await back.seated()).id, id)
  assert.equal(back.last('lobby').code, a.code)
  // The old connection may look open for a while after a phone changed networks.
  const roaming = visitor({ key })
  assert.equal((await roaming.seated()).id, id)
  assert.match((await back.wait('entrance')).message, /another tab/)
  roaming.take()
  roaming.action('setup', { bots: 1 })
  assert.deepEqual((await roaming.wait('room', room => room.bots === 1)).seats.map(p => p.online), [true])
})

test('Late guests watch a full race and return to the entrance afterwards', { timeout: 30000 }, async t => {
  const { visitor, host } = published(t)
  const { client, code } = await host()
  const racers = [client]
  while (racers.length < MAX_PLAYERS) {
    const guest = visitor()
    await guest.join(code)
    guest.action('ready', { ready: true })
    racers.push(guest)
  }
  await client.wait('room', room => room.seats.filter(p => p.ready).length === MAX_PLAYERS - 1)
  const late = visitor()
  late.take()
  late.enter(code)
  await late.wait('entrance')
  assert.deepEqual(late.take().map(msg => msg.type), ['lobby', 'full', 'entrance'])
  client.action('start')
  await client.wait('tick')
  late.enter(code)
  await late.wait('hello', msg => msg.watching)
  await late.wait('tick')
  assert.equal(late.last('entrance'), undefined)
  for (const racer of racers) racer.action('leave')
  await late.wait('entrance')
  assert.equal(late.lobby, null)
  await client.wait('entrance')
})

test('Only four lobbies exist at once, and an empty one closes after 30 seconds', { timeout: 30000 }, async t => {
  const { lobbies, visitor, host, step } = published(t)
  const hosts = await Promise.all([host(), host(), host(), host()])
  const extra = visitor()
  extra.action('create')
  assert.match(extra.last('entrance').message, /No more lobbies can be created right now/)
  const [{ client, code }] = hosts
  const { worker } = lobbies.lobbies.get(code)
  const stopped = once(worker, 'exit')
  step(0)
  client.action('leave')
  await client.wait('entrance', msg => msg !== client.messages[0])
  await until(() => !lobbies.lobbies.get(code).keys.length, 'the seat to clear')
  step(29000)
  assert.equal(lobbies.lobbies.size, 4)
  step(1000)
  assert.equal(lobbies.lobbies.size, 3)
  await stopped
  assert.equal(lobbies.members, 3)
  extra.enter(code)
  assert.match(extra.last('entrance').message, /No lobby has this code/)
  extra.action('create')
  await extra.seated()
})

test('The number of lobbies can be set', { timeout: 30000 }, async t => {
  for (const maxLobbies of [0, 17, 1.5, NaN, '4']) assert.throws(() => new Lobbies(site, { maxLobbies }), /MAX_LOBBIES must be/)
  const { visitor, host } = published(t, { maxLobbies: 1 })
  const { code } = await host()
  const extra = visitor()
  extra.action('create')
  assert.match(extra.last('entrance').message, /No more lobbies/)
  await extra.join(code)
})

test('A busy lobby holds up neither the others nor the server', { timeout: 30000 }, async t => {
  const { lobbies, visitor, host } = published(t)
  const busy = await host(), calm = await host()
  busy.client.action('import', { course: longest })
  for (let i = 1; i <= 40; i++) busy.client.action('setup', { trackDifficulty: i % 3 })
  calm.client.action('chat', { text: 'Hello' })
  await calm.client.wait('chat')
  const lobby = lobbies.lobbies.get(busy.code)
  assert.ok(lobby.queued > 20, 'only ' + lobby.queued + ' changes left')
  assert.ok(!busy.client.closed)
  // Hanging up does not take back what is already waiting.
  for (let i = 0; i < 20; i++) {
    const sender = visitor()
    sender.enter(busy.code)
    for (let j = 0; j < 2 && sender.lobby; j++) sender.action('chat', { text: 'A'.repeat(60000) })
    lobbies.disconnect(sender)
  }
  assert.ok(lobby.queuedBytes > 900000 && lobby.queuedBytes <= 1024 * 1024, lobby.queuedBytes + ' bytes waiting')
  const last = visitor()
  last.enter(busy.code)
  last.action('chat', { text: 'A'.repeat(60000) })
  last.action('chat', { text: 'A'.repeat(60000) })
  assert.ok(last.closed)
  assert.ok(!calm.client.closed)
})

test('Racers may click quickly, but floods close the connection', { timeout: 30000 }, async t => {
  const { lobbies, host, step } = published(t)
  const { client, code } = await host()
  for (let i = 0; i < 100; i++) client.action('input', { keys: 1 })
  // Long chats in any script leave no trace once they are handled.
  for (let i = 0; i < 100; i++) {
    client.action('chat', { text: '漢'.repeat(240) })
    step(100)
  }
  assert.ok(!client.closed)
  const lobby = lobbies.lobbies.get(code)
  await until(() => !lobby.queued, 'the queue to empty')
  assert.equal(lobby.queuedBytes, 0)
  for (let i = 0; i < 70; i++) client.action('setup', { bots: i % 3 })
  assert.ok(client.closed)
})

test('Closed connections leave neither guests nor lobbies behind', { timeout: 30000 }, async t => {
  const { lobbies, visitor, host, step } = published(t)
  const { client, code } = await host()
  const { worker, members } = lobbies.lobbies.get(code)
  assert.deepEqual([worker.resourceLimits.maxOldGenerationSizeMb, worker.resourceLimits.maxYoungGenerationSizeMb], [96, 16])
  const hasty = visitor()
  hasty.action('enter', { code })
  lobbies.disconnect(hasty)
  step(1000)
  assert.equal(members.size, 1)
  const guest = visitor()
  await guest.join(code)
  const visit = guest.id
  guest.action('leave')
  await guest.wait('entrance', msg => msg !== guest.messages[0])
  await guest.join(code)
  assert.notEqual(guest.id, visit)
  lobbies.disconnect(guest)
  await client.wait('room', room => room.seats[1]?.online === false)
  // Both seats are still held, so the lobby must stay for a returning racer.
  lobbies.disconnect(client)
  assert.equal(lobbies.members, 0)
  step(31000)
  assert.equal(lobbies.lobbies.size, 1)
})

test('Removing a racer replaces the code, so the old link is useless', { timeout: 30000 }, async t => {
  const { lobbies, visitor, host } = published(t, { invite: url => 'QR ' + url })
  const { client, code } = await host()
  const guest = visitor(), friend = visitor()
  await guest.join(code)
  await friend.join(code)
  const { id, key } = await guest.seated()
  friend.action('kick', { id })
  client.action('kick', { id })
  await guest.wait('kicked')
  await guest.wait('entrance', msg => msg !== guest.messages[0])
  const renewed = await client.wait('lobby', msg => msg.code !== code)
  assert.equal(renewed.url, site + '/#' + renewed.code)
  assert.equal(renewed.qr, 'QR ' + renewed.url)
  assert.deepEqual(await friend.wait('lobby', msg => msg.code !== code), renewed)
  assert.deepEqual(guest.messages.filter(msg => msg.type === 'lobby').map(msg => msg.code), [code])
  assert.deepEqual([...lobbies.lobbies.keys()], [renewed.code])
  assert.deepEqual(client.last('room').seats.map(p => p.name), ['Racer 1', 'Racer 3'])

  guest.enter(code)
  assert.match(guest.last('entrance').message, /No lobby has this code/)
  for (const old of [code, renewed.code]) assert.deepEqual(visitor({ code: old, key }).messages, [{ type: 'entrance', lobbies: [] }])
  const late = visitor()
  await late.join(renewed.code)
  assert.equal((await late.seated()).url, renewed.url)
})

test('Only racers who may stay learn the new code', { timeout: 30000 }, async t => {
  const { lobbies, visitor, host } = published(t)
  const { client, code } = await host()
  const [first, second, friend] = [visitor(), visitor(), visitor()]
  for (const guest of [first, second, friend]) await guest.join(code)
  const removed = [await first.seated(), await second.seated()]
  const { id, key } = await friend.seated()
  await until(() => lobbies.lobbies.get(code).keys.length === 4, 'seat keys')
  // Everyone reconnects while a slow road still holds up both removals.
  client.action('import', { course: longest })
  for (const { id } of removed) client.action('kick', { id })
  const back = removed.map(({ key }) => visitor({ key }))
  lobbies.disconnect(friend)
  const renewed = await client.wait('lobby', msg => msg.code !== code)
  for (const guest of back) await guest.wait('entrance')
  const returned = visitor({ key })
  assert.equal((await returned.seated()).id, id)
  assert.equal(returned.last('lobby').code, renewed.code)
  const lobby = lobbies.lobbies.get(renewed.code)
  assert.equal(lobby.members.size, 2)
  // A late reply to an earlier removal must not announce the code of the next one.
  client.take()
  lobbies.receive(lobby, { invite: site + '/#' + code })
  assert.equal(client.last('lobby'), undefined)
  for (const guest of [first, second, ...back]) {
    assert.deepEqual(guest.messages.filter(msg => msg.type === 'lobby' && msg.code !== code), [])
  }
})

test('A lobby that fails closes alone and returns its racers to the entrance', { timeout: 30000 }, async t => {
  const { lobbies, visitor, host } = published(t)
  const a = await host(), b = await host()
  const guest = visitor()
  await guest.join(a.code)
  await lobbies.lobbies.get(a.code).worker.terminate()
  for (const client of [a.client, guest]) assert.match((await client.wait('entrance', msg => msg.message)).message, /has closed/)
  assert.deepEqual([...lobbies.lobbies.keys()], [b.code])
  a.client.action('create')
  await a.client.wait('lobby', msg => msg.code !== a.code)
})

test('A published series is limited to 32 races, while a LAN series is not', { timeout: 30000 }, async t => {
  const { client } = await published(t).host()
  const append = send => {
    for (let i = 0; i < 40; i++) send('queue', { action: 'add', index: 0 })
    send('import', { course: { ...courses[1], name: 'Copy' }, append: true })
  }
  append((type, props) => client.action(type, props))
  await client.wait('courseError')
  await until(() => client.last('room').total === 32, 'all changes')
  assert.equal(client.last('courseError').message, 'This series is full.')
  assert.equal(client.last('room').total, 32)

  const room = new Room('test'), guest = { send() {} }
  for (const type of ['hello', 'join']) room.handle(guest, { type }, 0)
  append((type, props) => room.handle(guest, { type, ...props }, 0))
  assert.equal(room.queue.length, 42)
})

test('Published servers ask for a code, reserve room for members and drop unwanted connections', { timeout: 20000 }, async t => {
  async function open(options) {
    const server = await serve({ port: 0, local: true, ...options })
    t.after(() => server.close())
    async function connect(hello = true) {
      const ws = new WebSocket(server.urls[0].replace('http:', 'ws:') + '/race')
      const messages = on(ws, 'message')
      ws.next = async () => JSON.parse((await messages.next()).value[0])
      ws.tell = (type, props) => ws.send(JSON.stringify({ type, ...props }))
      const opened = await new Promise(resolve => ws.once('open', () => resolve(true)).once('error', () => resolve(false)))
      if (!opened) return
      if (hello) {
        ws.tell('hello')
        ws.first = (await ws.next()).type
      }
      return ws
    }
    return { server, connect }
  }

  const lan = await open()
  const guest = await lan.connect()
  assert.equal(guest.first, 'hello')
  guest.tell('create')
  guest.tell('join')
  for (;;) {
    const msg = await guest.next()
    assert.ok(!['lobby', 'entrance'].includes(msg.type))
    if (msg.seats?.length) break
  }

  await Promise.all(Array.from({ length: 47 }, () => lan.connect(false)))
  assert.equal(await lan.connect(), undefined)

  const game = await open({ publicUrl: site, maxLobbies: 1 })
  const invite = async () => (await fetch(game.server.urls[0] + '/invite.svg')).text()
  const before = await invite()
  const silent = await game.connect(false), guesser = await game.connect()
  const dropped = [once(silent, 'close'), once(guesser, 'close')]
  const guess = async () => {
    for (let i = 0; i < 5; i++) {
      guesser.tell('enter', { code: 'AAAAAA' })
      assert.match((await guesser.next()).message, /No lobby/)
    }
  }
  const guessing = guess()
  const waiting = [await game.connect()]
  while (waiting.length < MAX_WAITING - 2) waiting.push(await game.connect())
  assert.ok(waiting.every(ws => ws.first === 'entrance'))
  assert.equal(await game.connect(), undefined)
  waiting[0].tell('create')
  const lobby = await waiting[0].next()
  assert.equal(lobby.type, 'lobby')
  assert.match(lobby.qr, /^<svg/)
  assert.equal(await invite(), before)
  const late = await game.connect()
  late.tell('create')
  assert.match((await late.next()).message, /No more lobbies/)
  await guessing
  await Promise.all(dropped)
  assert.equal(waiting[1].readyState, WebSocket.OPEN)
})
