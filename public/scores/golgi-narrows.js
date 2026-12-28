import { riff } from './parts.js'

// Minor-key swing. The brass and reed trade a falling chromatic figure
// over walking bass. The keys answer on the late triplet.
const bb = [34, 49, 56, 60], eb = [39, 54, 61, 65], halfDim = [36, 51, 54, 58]
const f = [41, 51, 57, 60], gb = [30, 53, 58, 61], f9 = [41, 51, 57, 66]
const ab = [32, 54, 60, 63], c = [36, 52, 58, 62], dim = [33, 54, 60, 63]
const send = [
  [bb, [[0, 65, 2], [2, 66, 1], [3, 65, 2], [6, 61, 1], [8, 60, 1], [9, 58, 2]]],
  [eb, [[2, 54, 1], [3, 58, 2], [5, 61, 1], [6, 63, 2], [9, 66, 2]]],
  [bb, [[0, 65, 2], [2, 66, 1], [3, 65, 2], [6, 61, 1], [8, 60, 1], [9, 58, 2]]],
  [dim,[[0, 57, 2], [3, 60, 2], [5, 63, 1], [6, 66, 2], [9, 69, 2]]],
  [halfDim, [[0, 72, 1], [2, 70, 1], [3, 66, 2], [5, 65, 1], [6, 63, 3]]],
  [f9, [[2, 60, 1], [3, 57, 2], [6, 65, 2], [9, 66, 2]]],
  [bb, [[0, 65, 2], [3, 61, 2], [5, 60, 1], [6, 58, 3]]],
  [f,  [[0, 57, 2], [3, 60, 1], [5, 63, 1], [6, 65, 2], [9, 69, 2]]],
]
const returnTrip = [
  [eb, [[0, 70, 3], [3, 69, 2], [5, 66, 1], [6, 63, 4]]],
  [ab, [[0, 68, 2], [3, 66, 1], [5, 63, 2], [8, 60, 1], [9, 56, 2]]],
  [bb, [[0, 58, 2], [2, 61, 1], [3, 65, 3], [8, 68, 1], [9, 70, 2]]],
  [dim,[[0, 69, 2], [2, 66, 1], [3, 63, 2], [6, 60, 2], [9, 57, 2]]],
  [gb, [[0, 58, 4], [5, 61, 1], [6, 66, 3]]],
  [c,  [[0, 64, 4], [5, 67, 1], [6, 70, 3]]],
  [f,  [[0, 69, 2], [3, 65, 2], [5, 63, 1], [6, 60, 2], [8, 63, 1], [9, 65, 2]]],
  [f9, [[0, 66, 3], [5, 63, 1], [6, 57, 4]]],
]
const hold = [
  [eb, [[2, 61, 1], [3, 63, 3], [9, 66, 2]]],
  [bb, [[0, 65, 3], [5, 61, 1], [6, 58, 2]]],
  [eb, [[2, 61, 1], [3, 63, 3], [9, 70, 2]]],
  [bb, [[0, 68, 3], [5, 65, 1], [6, 61, 2]]],
  [gb, [[0, 58, 2], [2, 61, 1], [3, 66, 3], [9, 70, 2]]],
  [c,  [[0, 64, 2], [2, 67, 1], [3, 70, 3], [9, 72, 2]]],
  [halfDim, [[0, 75, 2], [2, 72, 1], [3, 70, 2], [6, 66, 2], [9, 63, 2]]],
  [f9, [[0, 65, 2], [3, 63, 2], [6, 60, 2], [9, 57, 2]]],
]

// The walking line cuts into a hard shuffle. The late third of each
// beat belongs to the bass while the keys play the middle triplet.
const chute = riff([0, 2, 3, 4, 6, 8, 9, 11, 12], [
  [bb, 65, 66, 65, 61, 60, 58, 57, 58], [bb, 61, 60, 58, 53, 56, 57, 58, 61],
  [eb, 63, 66, 70, 69, 66, 63, 61, 60], [dim, 57, 60, 63, 66, 69, 66, 63, 60],
])
const detour = riff([1, 3, 5, 6, 9, 11, 12], [
  [halfDim, 60, 63, 66, 70, 66, 63], [gb, 61, 66, 70, 73, 70, 66],
  [f9, 66, 65, 63, 60, 57, 54], [f, 53, 57, 60, 63, 60, 57],
])
const switchyard = {
  title: 'Switchyard', style: 'Hard swing', bpm: 144, steps: 12, echo: [2, 0.115], gain: 0.66,
  bars: [...chute, ...detour, ...send, ...returnTrip, ...chute, ...hold.slice(4),
    ...hold, ...send.slice(0, 4), ...detour, ...chute, ...returnTrip.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const walk = bar >= 32 && bar < 38
    const reply = bar % 4 === 1 || bar % 4 === 3
    if (n % 3 === 0) {
      const next = this.bars[(bar + 1) % this.bars.length][0][0]
      if (!walk || n % 6 === 0) m.hit(t, 'kick', 0.462, 1.12)
      if (n % 6 === 3) m.hit(t, 'clap', 0.238, 1.17)
      if (walk) m.note(t, 'bass', [root, low - 12, mid - 12, next - 1][n / 3], 2.81, 0.31)
      if (bar >= 40) m.hit(t, 'ride', 0.086, 0.87)
    } else if (n % 3 === 2) {
      const step = n === 11 && reply ? this.bars[(bar + 1) % this.bars.length][0][0] + 1 : root
      if (!walk) m.hit(t, n === 5 ? mid - 12 : step, 0.254)
      m.hit(t, 'hat', 0.127, 0.93)
    } else {
      m.chord(t, 'clav', [low, mid, high], 1.51, 0.101)
      if (reply) m.hit(t, 'wood', 0.142, n < 6 ? 0.88 : 1.12)
    }
    if (n === 3 || n === 9) m.hit(t, 'snare', 0.183, 1.15)
    if (bar % 8 === 7 && n > 7) m.hit(t, 'tom', 0.153, (12 - n) * 0.16 + 0.68)
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, reply ? 'twang' : 'reed', key, len + (reply ? 1.5 : -0.14), 0.171, m.lead)
      m.note(t, walk ? 'clav' : 'drive', key - 12, len * 0.79, 0.119, m.lead, 4)
      if (bar >= 24 && !walk) m.note(t, 'pulse', key, len * 0.77, 0.066, m.lead, -9)
    }
  },
}

export default {
  overdrive: {
    title: 'Undertow', style: 'Atmospheric drum and bass', bpm: 176, steps: 16,
    file: 'music/undertow', duration: 180, gain: 1, fallback: switchyard,
  },
  title: 'Special Delivery', style: 'Electro swing', bpm: 134, steps: 12, echo: [2, 0.125], gain: 0.736,
  bars: [...send, ...returnTrip, ...hold, ...send, ...hold, ...returnTrip],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const solo = bar >= 16 && bar < 24
    const duet = bar >= 32 || (bar >= 8 && bar < 16)
    if (n % 3 === 0) {
      const next = this.bars[(bar + 1) % this.bars.length][0][0]
      const chord = this.bars[bar][0]
      const fifth = chord === halfDim || chord === dim ? 6 : 7
      const walk = [root, low - 12, root + fifth, next + (bar % 2 ? 1 : -1)]
      m.note(t, 'bass', walk[n / 3], 2.82, 0.344)
      if (!solo || n % 6 === 0) m.hit(t, 'kick', n % 6 ? 0.286 : 0.42, 1.07)
      if (n % 6) m.hit(t, 'snare', 0.198, 1.05)
    }
    if (n % 3 === 2 || n % 6 === 3) m.hit(t, 'hat', n % 6 === 5 ? 0.111 : 0.067, n % 6 === 3 ? 0.68 : 1.07)
    if (n === 5 || n === 11) m.hit(t, 'tom', n === 5 ? 0.123 : 0.164, n === 5 ? 1.19 : 0.9)
    if (n === 2 || n === 5 || n === 9 || (bar % 2 && n === 11)) m.chord(t, 'clav', [low, mid, high], 1.67, 0.117)
    if (solo && (n === 0 || n === 8)) m.hit(t, 'wood', 0.128, n === 0 ? 0.91 : 1.41)
    if (n === 0 && bar % 8 === 0) m.hit(t, 'wash', 0.084, 1.54)
    for (const [at, note, length] of line) {
      if (n !== at) continue
      m.note(t, bar % 2 ? 'horn' : 'reed', note, length * 0.81, 0.157, m.lead)
      m.note(t, 'clav', note, 1.02, 0.068)
      if (duet || length > 2) m.note(t, 'brass', note - 12, length * 0.87, 0.126, m.lead)
    }
  },
}
