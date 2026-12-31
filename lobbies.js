import { randomInt } from 'node:crypto'
import { Worker } from 'node:worker_threads'
import { MAX_PLAYERS } from './public/race.js'

// No I, L, O, 0 or 1, which are easy to confuse when read aloud.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const MAX_RACES = 32
const MAX_FAILURES = 5
const ENTER_MS = 1000
const EMPTY_MS = 30000
const LIST_MS = 500
// Messages that may wait for a busy lobby, whether or not their senders stay.
const MAX_QUEUED = 256
const MAX_QUEUED_BYTES = 1024 * 1024
// Everything but driving is sent on to the whole lobby. Clicks never get near this.
const ACTION_BURST = 64
const ACTIONS_PER_MS = 0.015
// Joining makes the lobby send its course and every racer again.
const ENTRY_COST = 16
// Four lobbies at this limit still fit a small computer. One that needs more closes.
const MEMORY = { maxOldGenerationSizeMb: 96, maxYoungGenerationSizeMb: 16 }
export const MAX_WAITING = 24

const newCode = () => Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
const cleanCode = code => typeof code === 'string' && code.length < 40 ? code.replace(/[\s-]/g, '').toUpperCase() : ''

// A published server keeps one Room per code, each on its own thread. This
// takes the place of the single LAN room in serve(). Clients wait at the
// entrance, where they see only public lobbies. Private ones need a code.
export class Lobbies {
  constructor(url, { maxLobbies = 4, development = false, invite = () => '', best } = {}) {
    if (!Number.isInteger(maxLobbies) || maxLobbies < 1 || maxLobbies > 16) {
      throw new Error('MAX_LOBBIES must be a whole number from 1 to 16')
    }
    this.url = url
    this.maxLobbies = maxLobbies
    this.development = development
    this.invite = invite
    this.best = best
    this.clients = new Set()
    this.lobbies = new Map()
    this.entering = new Map()
    this.nextId = 1
    this.listedAt = 0
  }

  get members() {
    let count = 0
    for (const { members } of this.lobbies.values()) count += members.size
    return count
  }

  entrance(client, message) {
    client.lobby = null
    const list = this.list()
    client.listed = JSON.stringify(list)
    client.send({ ...list, type: 'entrance', message })
  }

  list() {
    const lobbies = [...this.lobbies.values()].filter(({ open, racers }) => open && racers)
    return { type: 'lobbies', lobbies: lobbies.map(({ code, host, racers, racing }) => ({ code, host, racers, racing })) }
  }

  handle(client, msg, now, raw) {
    if (typeof msg?.type !== 'string') return
    if (!this.clients.has(client)) {
      if (msg.type === 'hello') this.hello(client, msg, now)
      return
    }
    if (client.lobby) {
      if (msg.type === 'input' || this.spend(client, 1, now)) this.forward(client, raw)
      return
    }
    if (raw.length > 1024 || this.entering.has(client)) return
    if (!['play', 'create', 'enter'].includes(msg.type) || !this.spend(client, ENTRY_COST, now)) return
    if (msg.type === 'play') this.play(client, msg, now)
    if (msg.type === 'create') this.create(client, msg, now)
    // Listed codes are no secret. Every other one takes a second, right or
    // wrong. Hanging up early to guess faster reveals nothing.
    if (msg.type === 'enter') {
      const listed = this.lobbies.get(cleanCode(msg.code))?.open
      this.entering.set(client, { msg, at: now + (listed ? 0 : ENTER_MS) })
    }
  }

  spend(client, cost, now) {
    client.actions = Math.min(ACTION_BURST, client.actions + (now - client.actedAt) * ACTIONS_PER_MS) - cost
    client.actedAt = now
    if (client.actions < 0) client.close()
    return client.actions >= 0
  }

  // Only the private key of a held seat leads straight back inside. Codes are
  // not even looked at here, so a reply says nothing about them.
  hello(client, msg, now) {
    this.clients.add(client)
    Object.assign(client, { actions: ACTION_BURST, actedAt: now })
    const lobby = [...this.lobbies.values()].find(({ keys }) => keys.includes(msg.key))
    if (lobby) this.admit(client, lobby, { type: 'hello', key: msg.key }, now)
    else this.entrance(client)
  }

  // One click leads to other racers, or opens a public lobby to wait in.
  play(client, msg, now) {
    const open = [...this.lobbies.values()].filter(lobby => lobby.open && lobby !== client.removedFrom)
    // Racers still on their way in are members before they have a seat.
    const taken = ({ racers, members }) => Math.max(racers, members.size)
    const waiting = open.filter(lobby => !lobby.racing && taken(lobby) < MAX_PLAYERS)
    const lobby = waiting.sort((a, b) => taken(b) - taken(a))[0]
      || (this.lobbies.size >= this.maxLobbies && open.find(({ racing }) => racing))
    if (lobby) this.admit(client, lobby, { ...msg, type: 'join' }, now)
    else this.create(client, { ...msg, open: true }, now)
  }

  create(client, msg, now) {
    if (this.lobbies.size >= this.maxLobbies) {
      return this.entrance(client, 'No more lobbies can be created right now. Try again later or join one with its code.')
    }
    const lobby = { open: msg.open === true, racers: 0, members: new Map(), keys: [], queued: 0, queuedBytes: 0, usedAt: now }
    this.publish(lobby)
    const worker = new Worker(new URL('./lobby-worker.js', import.meta.url), {
      workerData: { url: lobby.url, development: this.development, maxRaces: MAX_RACES, times: !!this.best },
      resourceLimits: MEMORY,
    })
    lobby.worker = worker
    worker.on('message', reply => this.receive(lobby, reply))
    worker.on('error', error => console.error('A lobby stopped.', error.message))
    worker.on('exit', () => {
      this.lobbies.delete(lobby.code)
      for (const member of lobby.members.values()) this.entrance(member, 'This lobby has closed. Create a new one.')
      lobby.members.clear()
    })
    this.admit(client, lobby, { ...msg, type: 'join' }, now)
  }

  // Also replaces the code of a lobby, which makes its old link useless.
  publish(lobby) {
    let code
    do code = newCode()
    while (this.lobbies.has(code))
    this.lobbies.delete(lobby.code)
    this.lobbies.set(code, lobby)
    lobby.code = code
    lobby.url = this.url + '/#' + code
    lobby.qr = this.invite(lobby.url)
  }

  invitation(client, { code, url, qr, open }) {
    client.send({ type: 'lobby', code, url, qr, open })
  }

  enter(client, msg, now) {
    const lobby = this.lobbies.get(cleanCode(msg.code))
    if (lobby) return this.admit(client, lobby, { ...msg, type: 'join' }, now)
    this.entrance(client, 'No lobby has this code. Check it or ask the host for a new link.')
    client.failures = (client.failures || 0) + 1
    if (client.failures >= MAX_FAILURES) client.close()
  }

  // Each visit gets a new id, so late messages never reach the next one.
  admit(client, lobby, msg, now) {
    Object.assign(client, { lobby, id: this.nextId++ })
    lobby.members.set(client.id, client)
    this.invitation(client, lobby)
    this.forward(client, JSON.stringify(msg), true)
  }

  forward(client, raw, enter) {
    const { lobby } = client
    const size = raw.length
    if (lobby.queued >= MAX_QUEUED || lobby.queuedBytes + size > MAX_QUEUED_BYTES) return client.close()
    lobby.queued++
    lobby.queuedBytes += size
    lobby.worker.postMessage({ id: client.id, raw: String(raw), size, enter })
  }

  receive(lobby, { id, seats, text, keep, done, left, reason, kicked, renew, invite, race, results }) {
    if (race) {
      if (results) this.best.add(race, results)
      lobby.worker.postMessage({ key: race.key, times: this.best.top(race.key) })
    }
    if (seats) Object.assign(lobby, seats)
    if (done) {
      lobby.queued--
      lobby.queuedBytes -= done
    }
    if (renew) {
      this.publish(lobby)
      lobby.worker.postMessage({ url: lobby.url })
    }
    // The removed racer may have been reconnecting. By now the lobby has sent
    // that connection away as well, so only welcome members get the new code.
    if (invite && invite === lobby.url) for (const member of lobby.members.values()) this.invitation(member, lobby)
    const client = lobby.members.get(id)
    if (!client) return
    if (text) client.write(text, keep)
    if (left) {
      lobby.members.delete(id)
      // Play must not lead straight back to a host who just removed them.
      if (kicked) client.removedFrom = lobby
      this.entrance(client, reason)
    }
  }

  disconnect(client) {
    this.clients.delete(client)
    this.entering.delete(client)
    if (!client.lobby) return
    client.lobby.members.delete(client.id)
    client.lobby.worker.postMessage({ id: client.id })
  }

  step(now) {
    for (const [client, { msg, at }] of this.entering) {
      if (now < at) continue
      this.entering.delete(client)
      this.enter(client, msg, now)
    }
    for (const [code, lobby] of this.lobbies) {
      if (lobby.members.size || lobby.keys.length) lobby.usedAt = now
      else if (now - lobby.usedAt >= EMPTY_MS) {
        this.lobbies.delete(code)
        lobby.worker.terminate()
      }
    }
    if (now - this.listedAt >= LIST_MS) this.announce(now)
  }

  announce(now) {
    this.listedAt = now
    const list = JSON.stringify(this.list())
    for (const client of this.clients) {
      if (client.lobby || client.listed === list) continue
      client.listed = list
      client.write(list, true)
    }
  }

  close() {
    for (const { worker } of this.lobbies.values()) worker.terminate()
  }
}
