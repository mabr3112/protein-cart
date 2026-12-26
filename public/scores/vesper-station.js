import { four, riff } from './parts.js'

// The last shift on the station. Octave bass and clipped keys meet on
// the last sixteenth. Give the middle eight to the lower brass section.
const fs = [30, 52, 57, 61], a = [33, 52, 57, 60], b = [35, 54, 57, 62]
const e = [40, 50, 55, 59], d = [38, 54, 57, 61], cs = [37, 53, 56, 59]
const gs = [32, 54, 59, 62], bm9 = [35, 50, 57, 61], stop = [37, 53, 59, 62]
const lights = [
  [fs, [[0, 66, 1], [2, 73, 2], [5, 74, 2], [9, 73, 3], [15, 68, 1]]],
  [fs, [[2, 69, 2], [5, 68, 2], [7, 66, 3], [12, 65, 2]]],
  [b,  [[0, 66, 1], [2, 69, 2], [5, 74, 2], [9, 73, 3], [13, 69, 2]]],
  [stop, [[1, 68, 3], [6, 71, 2], [9, 65, 4], [14, 62, 1]]],
  [fs, [[0, 66, 1], [2, 73, 2], [5, 74, 2], [9, 73, 3], [13, 76, 2]]],
  [d,  [[2, 74, 2], [5, 73, 2], [7, 69, 3], [12, 66, 2]]],
  [gs, [[0, 71, 3], [4, 74, 2], [7, 71, 2], [11, 68, 3]]],
  [cs, [[1, 65, 3], [6, 68, 2], [10, 73, 3], [14, 68, 2]]],
]
const spin = [
  [d,   [[1, 78, 4], [7, 76, 2], [10, 73, 3]]],
  [e,   [[0, 74, 2], [3, 73, 2], [7, 71, 4], [13, 67, 2]]],
  [fs,  [[1, 69, 2], [4, 73, 2], [8, 76, 2], [11, 78, 4]]],
  [stop,[[0, 77, 5], [7, 74, 2], [10, 71, 2], [13, 68, 2]]],
  [bm9, [[0, 69, 2], [3, 66, 2], [6, 69, 2], [9, 73, 4]]],
  [d,   [[0, 74, 4], [7, 73, 3], [12, 69, 2]]],
  [gs,  [[0, 68, 2], [3, 71, 2], [6, 74, 3], [11, 78, 2]]],
  [cs,  [[0, 77, 3], [5, 73, 2], [8, 71, 2], [12, 68, 3]]],
]
const night = [
  [b,  [[0, 62, 4], [6, 66, 2], [10, 69, 2]]],
  [e,  [[1, 67, 3], [5, 64, 3], [14, 62, 2]]],
  [a,  [[0, 60, 4], [6, 64, 2], [10, 69, 2]]],
  [fs, [[1, 69, 3], [5, 66, 5]]],
  [d,  [[0, 66, 2], [6, 64, 2], [10, 61, 2]]],
  [b,  [[0, 62, 4], [5, 66, 3], [11, 69, 2]]],
  [gs, [[0, 68, 2], [4, 71, 2], [8, 74, 3]]],
  [cs, [[0, 73, 3], [6, 68, 2], [9, 65, 2], [14, 68, 1]]],
]

// A clipped disco bass jumps two registers under the alarm. On each
// fourth pass the station goes dark for the last half of the bar.
const blackout = riff([0, 1, 4, 6, 8, 11, 12, 14, 16], [
  [fs, 66, 73, 74, 73, 69, 68, 66, 65], [fs, 66, 61, 66, 69, 68, 65, 66, 68],
  [b, 69, 74, 73, 71, 66, 65, 66, 62], [cs, 61, 65, 68, 71, 74, 73, 68, 65],
  [d, 66, 69, 74, 76, 78, 76, 74, 73], [bm9, 71, 73, 74, 69, 66, 62, 61, 59],
  [gs, 62, 66, 68, 71, 74, 73, 71, 68], [stop, 65, 68, 74, 73, 68, 65, 62, 61],
])
const overdrive = {
  title: 'Grid Failure', style: 'Italo Eurobeat', bpm: 142, steps: 16, echo: [3, 0.145], gain: 0.724,
  bars: [...blackout, ...spin, ...lights, ...night, ...blackout, ...lights.slice(0, 4),
    ...night.slice(4), ...spin.slice(0, 4), ...blackout.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const dim = bar >= 24 && bar < 30
    const cut = bar % 16 === 15 && n >= 8
    if (cut) {
      if (n === 8 || n === 11) m.hit(t, 'metal', 0.155, n === 8 ? 1.07 : 0.84)
      if (n === 15) m.note(t, 'bass', this.bars[(bar + 1) % this.bars.length][0][0] - 1, 1.1, 0.24)
      return
    }
    if (!dim) four(m, t, n, 1.16)
    else if (n % 8 === 0) m.hit(t, n ? 'clap' : 'kick', n ? 0.26 : 0.4)
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.093, 1.25)
    if (n % 4 === 3 || (!dim && n % 4 === 1)) m.hit(t, 'shaker', n % 4 === 3 ? 0.109 : 0.06, 1.4)
    if (n % 4 === 2 || n === 5 || n === 13) {
      const bass = n === 5 || n === 13 ? root + 12 : n === 10 && bar % 2 ? root + 7 : root
      m.note(t, 'bass', bass, n % 2 ? 0.87 : 2.44, 0.271)
      m.note(t, 'sub', bass, n % 2 ? 0.87 : 2.29, 0.131)
    }
    if (n === 3 || n === 7 || n === 9 || n === 15) {
      m.chord(t, 'clav', [low, mid, high], 1.45, 0.112)
      if (bar >= 32) m.note(t, 'acid', n === 9 ? mid : low, 1.13, 0.124)
    }
    if (dim && !n) m.chord(t, 'bowed', [mid, high], 15, 0.066)
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, dim ? 'tine' : 'stack', key, dim ? len + 1.5 : len * 0.9, 0.166, m.lead)
      m.note(t, 'pulse', key - 12, len * 0.76, 0.093, m.lead, -5)
      if (bar % 16 < 8) m.note(t, 'saw', key, len * 0.82, 0.058, m.lead, 12)
    }
  },
}

export default {
  overdrive,
  title: 'Night Shift', style: 'Electro disco', bpm: 130, steps: 16, echo: [3, 0.13], gain: 0.81,
  bars: [...lights, ...spin, ...night, ...lights, ...spin, ...night.slice(0, 4), ...lights.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const lowBrass = (bar >= 16 && bar < 24) || (bar >= 40 && bar < 44)
    const chorus = bar >= 32 || (bar >= 8 && bar < 16)
    if (n % 4 === 0 && (!lowBrass || n !== 12)) m.hit(t, 'kick', 0.434)
    if (n % 8 === 4) {
      m.hit(t, 'clap', 0.218)
      m.hit(t, 'snare', 0.11, 1.15)
    }
    if (n % 2 === 0 || n === 11) m.hit(t, 'hat', n % 4 === 2 ? 0.122 : 0.054, n % 4 === 2 ? 0.64 : 1.03)
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.097)
    if (n === 0 || n === 6 || n === 8 || n === 12) m.note(t, 'bass', root, n === 6 ? 1.55 : 2.45, 0.351)
    if (n === 3 || n === 10) m.note(t, 'bass', root + (n === 10 && bar % 2 ? 7 : 12), 0.84, 0.272)
    if (n === 14 || n === 15) {
      const next = this.bars[(bar + 1) % this.bars.length][0][0]
      m.note(t, 'growl', n === 14 ? root + 12 : next + 11, 0.87, 0.164)
    }
    if (n === 2 || n === 5 || n === 11 || n === 15) m.chord(t, 'clav', [low, mid, high], 0.96, 0.132)
    if (n === 7 && !lowBrass) m.chord(t, 'pulse', [mid, high], 2.44, 0.072)
    if (chorus && n === 0) m.chord(t, 'bowed', [mid + 12, high + 12], 13.6, 0.044)
    for (const [at, note, length] of line) {
      if (at !== n) continue
      m.note(t, lowBrass ? 'horn' : 'pulse', note, length * 0.9, 0.134, m.lead)
      m.note(t, 'saw', note - 12, length * 0.91, 0.122, m.lead, -11)
      if (chorus) m.note(t, 'clav', note, 1.45, 0.082, m.lead)
    }
  },
}
