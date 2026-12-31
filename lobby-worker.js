// One published lobby. Its own thread keeps a slow road, a memory hog or a
// fault in here away from the races in other lobbies.
import { parentPort, workerData } from 'node:worker_threads'
import { describeRace } from './best-times.js'
import { Room, simulationLoop } from './room.js'

// The server keeps the file. A late answer must not replace a newer list.
let asked
function tell(race, results) {
  const about = describeRace(race)
  asked = about.key
  parentPort.postMessage({ race: about, results })
}
const times = workerData.times && { ask: tell, add: tell }
const room = new Room(workerData.url, { ...workerData, times })
const clients = new Map()
let known = ''

function remove(client, reason, kicked) {
  clients.delete(client.id)
  room.clients.delete(client)
  parentPort.postMessage({ id: client.id, left: true, reason, kicked })
}

// Only racers and spectators stay. The server also learns which seats exist,
// so it can recognise a returning racer and list a public lobby without
// asking this thread.
function settle(kicked) {
  const seats = {
    keys: room.seats.map(p => p.key), host: room.seats[0]?.name,
    racers: room.seats.length, racing: room.phase !== 'lobby',
  }
  const text = JSON.stringify(seats)
  if (text !== known) parentPort.postMessage({ seats })
  known = text
  for (const client of room.clients) if (!client.player && !client.watching) remove(client, undefined, kicked)
}

function admit(id, msg, now) {
  const client = {
    id,
    // A paused snapshot has no following tick to replace it.
    send(data) { parentPort.postMessage({ id, text: JSON.stringify(data), keep: data.type !== 'tick' || room.paused }) },
  }
  clients.set(id, client)
  if (msg.type === 'join') room.clients.add(client)
  else {
    // A phone can change networks long before its old connection times out.
    const old = room.seats.find(p => p.key === msg.key)?.client
    if (old) {
      room.disconnect(old, now)
      remove(old, 'You continued this race in another tab.')
    }
  }
  return client
}

parentPort.on('message', ({ id, raw, size, enter, url, key, times }) => {
  if (times) {
    if (key === asked) room.setTimes(times)
    return
  }
  if (url) {
    room.url = url
    parentPort.postMessage({ invite: url })
    return
  }
  const now = performance.now()
  let kicked = false
  if (raw === undefined) {
    const client = clients.get(id)
    clients.delete(id)
    if (client) room.disconnect(client, now)
  } else {
    const msg = JSON.parse(raw)
    const client = enter ? admit(id, msg, now) : clients.get(id)
    const seats = room.seats.length
    if (client) room.handle(client, msg, now)
    kicked = msg.type === 'kick' && room.seats.length < seats
    parentPort.postMessage({ id, done: size })
  }
  settle(kicked)
  // Ask for a new code only after the removed racer has left.
  if (kicked) parentPort.postMessage({ renew: true })
})

simulationLoop({
  step(now) {
    room.step(now)
    settle()
  },
})
