// Each tab owns one room. No socket or shared multiplayer service is involved.
import { Room, simulationLoop } from '../room.js'

const room = new Room(self.location.href)
const player = { send: message => self.postMessage(message) }
self.onmessage = ({ data }) => room.handle(player, data, performance.now())
simulationLoop(room)
