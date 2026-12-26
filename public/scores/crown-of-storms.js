import { riff } from './parts.js'

// 12/8. Four dotted beats to the bar. The low toms state a rolling
// three-note figure and the high pipes take it across the bar line.
const cm = [36, 51, 55, 60], bb = [34, 53, 58, 62], fm = [41, 53, 56, 60]
const pedal = [36, 51, 55, 58], gm = [31, 50, 55, 58], g = [31, 53, 55, 59]
const ab = [32, 51, 56, 60], dim = [38, 53, 56, 59]
const squall = [
  [cm, [[0, 60, 2], [2, 67, 1], [3, 68, 2], [5, 67, 1], [6, 63, 2], [8, 62, 1], [9, 60, 3]]],
  [dim,[[0, 59, 2], [2, 62, 1], [3, 65, 3], [7, 68, 1], [8, 65, 1], [9, 62, 3]]],
  [fm, [[0, 68, 3], [3, 67, 2], [5, 65, 1], [6, 60, 4], [11, 65, 1]]],
  [cm, [[0, 63, 5], [5, 62, 1], [6, 60, 4]]],
  [cm, [[0, 60, 2], [2, 67, 1], [3, 70, 3], [6, 72, 2], [8, 70, 1], [9, 67, 3]]],
  [pedal, [[0, 75, 4], [5, 74, 1], [6, 70, 2], [8, 67, 1], [9, 63, 3]]],
  [dim,[[0, 65, 1], [1, 68, 1], [2, 71, 1], [3, 74, 3], [6, 71, 3], [9, 68, 3]]],
  [g,  [[0, 67, 5], [6, 62, 3], [9, 59, 2]]],
]
const gale = [
  [pedal, [[0, 70, 1], [1, 72, 1], [2, 74, 1], [3, 75, 3], [6, 70, 4], [10, 67, 2]]],
  [bb, [[0, 65, 2], [2, 67, 1], [3, 70, 2], [5, 74, 1], [6, 77, 4]]],
  [cm, [[0, 75, 3], [3, 72, 2], [5, 70, 1], [6, 67, 3], [9, 63, 2]]],
  [gm, [[0, 62, 5], [6, 67, 5]]],
  [ab, [[0, 68, 3], [3, 72, 2], [5, 75, 1], [6, 79, 5]]],
  [pedal, [[0, 77, 2], [2, 75, 1], [3, 74, 2], [5, 70, 1], [6, 67, 3], [9, 63, 3]]],
  [fm, [[0, 65, 2], [2, 67, 1], [3, 68, 3], [6, 72, 3], [9, 77, 2]]],
  [g,  [[0, 74, 3], [3, 71, 3], [6, 67, 3], [9, 62, 1], [10, 59, 1], [11, 55, 1]]],
]
const eye = [
  [ab, [[0, 63, 8], [9, 60, 3]]],
  [pedal, [[0, 58, 5], [6, 55, 5]]],
  [bb, [[0, 62, 8], [9, 65, 3]]],
  [cm, [[0, 67, 10]]],
  [ab, [[0, 68, 5], [6, 67, 3], [9, 63, 3]]],
  [bb, [[0, 65, 5], [6, 62, 5]]],
  [cm, [[0, 60, 3], [3, 63, 3], [6, 67, 3], [9, 72, 3]]],
  [g,  [[0, 71, 5], [5, 67, 1], [6, 62, 5]]],
]

// Two interlocking triplet lines. The low strings hit the first two
// thirds of each beat and the bass lands late, like a clap of thunder.
const vortex = riff([0, 2, 3, 5, 6, 8, 9, 11, 12], [
  [cm, 60, 67, 68, 67, 63, 67, 62, 63], [pedal, 60, 63, 62, 60, 58, 60, 55, 59],
  [dim, 62, 65, 68, 71, 74, 71, 68, 65], [g, 62, 59, 55, 56, 55, 53, 50, 59],
  [cm, 60, 67, 68, 67, 72, 70, 68, 67], [fm, 65, 60, 65, 67, 68, 72, 73, 72],
  [dim, 71, 68, 65, 62, 59, 62, 65, 68], [g, 67, 62, 59, 55, 56, 55, 53, 59],
])
const overdrive = {
  title: 'Storm Surge', style: 'Triplet hard dance', bpm: 161, steps: 12, echo: [2, 0.173], gain: 0.584,
  bars: [...vortex, ...squall, ...gale, ...eye, ...vortex, ...gale, ...squall.slice(0, 4), ...vortex.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const lull = bar >= 24 && bar < 29
    const cross = bar % 8 >= 4
    if (n % 3 === 0 && (!lull || n % 6 === 0)) m.hit(t, 'kick', 0.465, 1.03)
    if (n % 6 === 3 && !lull) m.hit(t, 'snare', 0.256, 0.97)
    if (n % 3 === 2) m.hit(t, 'ride', 0.096, 1.03)
    if (bar % 8 === 0 && !n) m.hit(t, 'wash', 0.124, 0.65)
    if ((cross && n % 2 === 0) || n === 11) m.hit(t, 'tom', n === 11 ? 0.183 : 0.135, 0.75 + (11 - n) * 0.043)
    if (lull) {
      if (!n) m.chord(t, 'bowed', [root + 12, mid, high], 11.6, 0.09)
      if (n === 1) m.note(t, 'sub', root, 9.84, 0.23)
    } else if (n % 3 === 2) {
      m.hit(t, n === 5 && bar % 2 ? root + 7 : root, 0.264)
    } else {
      m.note(t, 'cello', n % 3 ? low : root + 12, 0.92, 0.173)
      if (n % 3 && (cross || bar >= 32)) m.note(t, 'pluck', n < 6 ? mid : high, 1.12, 0.114)
    }
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, lull ? 'horn' : 'stack', key, len * 0.94, 0.151, m.lead)
      m.note(t, 'cello', key - 12, len * 0.9, 0.143)
      if (bar >= 32 && len >= 2) m.note(t, 'bowed', key + 12, len, 0.06, m.lead, -7)
    }
  },
}

export default {
  overdrive,
  title: 'Isobar', style: 'Orchestral gallop', bpm: 152, steps: 12, echo: [3, 0.17], gain: 0.66,
  bars: [...squall, ...gale, ...squall, ...eye, ...gale, ...squall, ...gale],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const calm = bar >= 24 && bar < 30
    const pipes = bar >= 32 || (bar >= 8 && bar < 16)
    if (n === 0 || (n === 6 && !calm)) {
      m.hit(t, 'kick', 0.42, 0.92)
      m.note(t, 'bass', root, 5, 0.29)
    }
    if (n % 3 === 0) m.note(t, 'bowed', n % 6 ? mid : low, 2.92, 0.096)
    if (!calm) {
      if (n % 3 !== 2) m.note(t, 'cello', n % 3 ? low : root + 12, 0.95, n % 3 ? 0.098 : 0.156)
      if (n % 6 === 3) m.hit(t, 'snare', 0.223, 0.87)
      if (n % 3 === 2 || n === 7) m.hit(t, 'tom', n === 5 || n === 11 ? 0.204 : 0.127, 1.24 - (n % 6) * 0.111)
      if (n % 3 === 1) m.hit(t, 'shaker', 0.119, 1.09)
      if (n % 3 === 2) m.note(t, 'pluck', n % 6 === 5 ? root + 12 : high, 1.15, 0.122)
      if (n === 0 && bar % 8 === 0) m.hit(t, 'wash', 0.119, 0.75)
    }
    if (bar % 4 === 3 && n > 8) m.hit(t, 'tom', 0.211, 1.51 - (n - 9) * 0.29)
    for (const [at, note, length] of line) {
      if (n !== at) continue
      m.note(t, pipes ? 'reed' : 'horn', note, length * 0.94, 0.155, m.lead)
      m.note(t, 'bowed', note - 12, length, 0.104, m.lead, -8)
      if (pipes && length >= 2) m.note(t, 'horn', note - 12, length * 0.91, 0.094, m.lead)
    }
  },
}
