import { riff } from './parts.js'

// Liquid drum and bass. A held A under the descending half steps gives
// way to a two-bar break. The sub anticipates the downbeat by a sixteenth.
const f = [41, 52, 57, 60], am = [33, 55, 60, 64], g = [31, 53, 58, 62]
const em = [40, 55, 59, 64], dm = [38, 53, 57, 60], c = [36, 55, 58, 64]
const bb = [34, 53, 57, 62], e7 = [40, 56, 59, 62], ice = [33, 53, 58, 62]
const floes = [
  [am, [[2, 76, 3], [5, 77, 2], [7, 76, 5], [13, 72, 2]]],
  [ice,[[0, 70, 5], [7, 69, 3], [10, 65, 2], [13, 70, 3]]],
  [am, [[2, 72, 3], [5, 71, 2], [7, 69, 5], [13, 67, 3]]],
  [e7, [[0, 68, 6], [9, 65, 2], [11, 64, 4]]],
  [am, [[2, 76, 3], [5, 77, 2], [7, 76, 5], [13, 80, 2]]],
  [bb, [[0, 81, 5], [6, 77, 3], [10, 74, 5]]],
  [dm, [[1, 77, 3], [5, 76, 2], [7, 72, 4], [11, 69, 3]]],
  [e7, [[0, 68, 5], [6, 71, 2], [8, 74, 3], [13, 77, 3]]],
]
const spray = [
  [dm, [[0, 77, 2], [3, 76, 2], [6, 72, 4], [12, 74, 3]]],
  [em, [[0, 76, 2], [3, 79, 2], [6, 71, 4], [13, 76, 3]]],
  [dm, [[0, 81, 2], [3, 77, 2], [6, 76, 3], [10, 74, 2], [13, 72, 2]]],
  [f,  [[1, 69, 5], [10, 72, 3]]],
  [am, [[0, 71, 2], [3, 72, 2], [6, 76, 4], [12, 79, 3]]],
  [g,  [[0, 82, 2], [3, 81, 2], [6, 79, 5], [13, 77, 2]]],
  [bb, [[0, 81, 5], [7, 77, 2], [10, 74, 3]]],
  [e7, [[1, 74, 6], [9, 71, 3], [13, 68, 3]]],
]
const below = [
  [dm, [[0, 65, 8], [10, 69, 6]]],
  [am, [[3, 67, 4], [8, 64, 6]]],
  [bb, [[0, 65, 11], [13, 69, 3]]],
  [c,  [[0, 70, 8], [12, 67, 4]]],
  [dm, [[0, 65, 5], [7, 69, 3], [12, 72, 4]]],
  [em, [[2, 76, 6], [10, 71, 4]]],
  [f,  [[0, 72, 9], [10, 69, 5]]],
  [e7, [[0, 68, 6], [6, 71, 3], [10, 74, 3], [13, 76, 3]]],
]

// Keep the ice chime just behind the snare. A detuned bass slides
// under the break and comes back a sixteenth before the next wave.
const fissure = riff([1, 4, 5, 7, 10, 12, 15, 16], [
  [am, 76, 77, 76, 72, 71, 69, 68], [ice, 69, 70, 69, 65, 64, 62, 65],
  [dm, 69, 74, 72, 69, 65, 62, 64], [e7, 68, 71, 70, 68, 65, 64, 68],
  [am, 76, 77, 76, 72, 71, 76, 79], [g, 77, 74, 72, 70, 69, 67, 65],
  [bb, 65, 69, 70, 74, 72, 69, 65], [e7, 64, 68, 71, 74, 77, 74, 68],
])
const overdrive = {
  title: 'Pressure Crack', style: 'Neurofunk', bpm: 178, steps: 16, echo: [5, 0.19], gain: 0.667,
  bars: [...fissure, ...floes, ...spray, ...fissure, ...below, ...floes, ...fissure, ...spray.slice(0, 4),
    ...fissure.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const sink = bar >= 32 && bar < 38
    const chop = bar % 8 >= 6 || (bar >= 16 && bar < 24)
    if (!n || n === 10 || (!sink && n === (bar % 2 ? 7 : 6))) m.hit(t, 'kick', n % 5 ? 0.31 : 0.49, 1.21)
    if (sink ? n === 8 : n === 4 || n === 12) m.hit(t, 'snare', 0.313, 1.14)
    if (!sink && (n === 3 || n === 9 || (chop && n >= 13))) m.hit(t, 'snare', n > 13 ? 0.127 : 0.078, 1.51)
    if (n % 2 === 0 || chop) m.hit(t, 'hat', n % 4 === 2 ? 0.126 : 0.052, n % 4 ? 1.09 : 0.81)
    if (!n) {
      m.chord(t, 'hollow', [mid, high], 15, 0.056)
      if (bar % 8 === 0) m.hit(t, 'wash', 0.103, 1.14)
    }
    if (n === 5 || n === 11 || n === 15) {
      const key = n === 15 ? this.bars[(bar + 1) % this.bars.length][0][0] : root + (n === 11 && bar % 2 ? 7 : 0)
      const length = n === 15 ? 5.4 : n === 11 ? 3.2 : chop ? 1.88 : 4.65
      m.note(t, 'sub', key, length, 0.183)
      m.note(t, 'reese', key, length, sink ? 0.124 : 0.22, m.mix, -6)
    }
    if (!sink && (n === 2 || n === 8 || n === 13)) {
      m.note(t, 'acid', n === 8 ? root + 19 : root + 12, 1.52, 0.152)
      if (chop) m.note(t, 'drive', low, 0.92, 0.106)
    }
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, 'glass', key, len + 1.13, 0.132, m.lead)
      m.note(t, sink ? 'flute' : 'pulse', key - 12, len * 0.96, 0.109, m.lead, -8)
    }
  },
}

export default {
  overdrive,
  title: 'Iceblink', style: 'Liquid drum and bass', bpm: 172, steps: 16, echo: [5, 0.24],
  bars: [...floes, ...spray, ...below, ...floes, ...below, ...spray, ...floes, ...spray],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const deep = bar >= 32 && bar < 40
    const lift = bar >= 40 || (bar >= 8 && bar < 16)
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.115, 0.89)
    if (!n || (!deep && (n === 10 || (n === 7 && bar % 2)))) m.hit(t, 'kick', n === 7 ? 0.28 : 0.42, 1.21)
    if (deep ? n === 8 : n === 4 || n === 12) m.hit(t, 'snare', 0.31, 1.16)
    if (!deep && (n === 7 || n === 9 || (bar % 2 && n === 15))) m.hit(t, 'snare', 0.074, 1.44)
    if (!deep && (n === 3 || n === 8 || n === 13)) {
      m.note(t, 'growl', n === 8 ? root + 7 : root, 1.79, 0.13)
    }
    if (bar % 4 === 3 && n > 12) m.hit(t, 'snare', 0.082 + (n - 13) * 0.042, 0.89 + (n - 13) * 0.14)
    if (n % 2 === 0 || lift) m.hit(t, 'hat', n % 4 === 2 ? 0.116 : 0.054, n % 4 === 2 ? 0.92 : 1.39)
    if (n === 0) {
      m.chord(t, 'bowed', [low, mid, high], 15.8, 0.061)
      if (bar === 0) m.note(t, 'sub', root, 6, 0.2)
    }
    if (n === 6 || (n === 11 && bar % 2)) m.note(t, 'sub', root + (n === 11 ? 12 : 0), n === 6 ? 4.7 : 3.4, 0.222)
    if (n === 15 && bar + 1 < this.bars.length) m.note(t, 'sub', this.bars[bar + 1][0][0], 6.7, 0.218)
    if (lift && n % 2) m.note(t, 'pluck', [mid, high, low + 12, high][(n >> 1) % 4], 1.84, 0.065)
    for (const [at, note, length] of line) {
      if (n !== at) continue
      m.note(t, deep ? 'hollow' : 'glass', note, length + 1, 0.146, m.lead)
      m.note(t, 'flute', note - 12, length, 0.084, m.lead, -7)
    }
  },
}
