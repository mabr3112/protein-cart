import { riff } from './parts.js'

// A minor samba. Marimba and flute circle a descending bass, then
// trade a clipped figure over the hand drums and two-bar woodblock line.
const c = [36, 52, 58, 62], d = [38, 53, 60, 64], g = [31, 53, 58, 62]
const f = [41, 52, 57, 60], e = [40, 56, 59, 62], a = [33, 55, 60, 64]
const a7 = [33, 55, 61, 64], fm = [41, 53, 56, 63], halfDim = [35, 53, 57, 62]
const canopy = [
  [a, [[0, 69, 2], [3, 68, 1], [4, 69, 1], [6, 72, 3], [10, 71, 2], [13, 64, 2]]],
  [g, [[2, 65, 2], [5, 67, 3], [9, 70, 2], [11, 69, 2], [14, 67, 2]]],
  [f, [[0, 65, 3], [4, 64, 2], [7, 60, 3], [11, 65, 1], [13, 69, 2]]],
  [e, [[1, 68, 3], [5, 65, 3], [10, 64, 2], [13, 59, 2]]],
  [a, [[0, 69, 2], [3, 68, 1], [4, 69, 1], [6, 72, 3], [10, 71, 2], [13, 76, 2]]],
  [a7,[[2, 73, 2], [5, 69, 3], [10, 67, 2], [13, 64, 2]]],
  [d, [[0, 65, 3], [3, 69, 2], [7, 72, 2], [10, 74, 3], [14, 69, 2]]],
  [e, [[0, 68, 3], [5, 71, 2], [8, 74, 3], [12, 77, 1], [14, 76, 2]]],
]
const rain = [
  [d, [[1, 77, 4], [7, 76, 3], [11, 74, 4]]],
  [fm,[[0, 75, 4], [6, 72, 4], [12, 68, 3]]],
  [e, [[1, 71, 2], [4, 74, 3], [9, 77, 3], [13, 76, 2]]],
  [a, [[0, 76, 5], [7, 72, 3], [12, 69, 2]]],
  [f, [[1, 72, 4], [7, 71, 3], [11, 69, 4]]],
  [d, [[0, 65, 4], [6, 69, 4], [12, 72, 3]]],
  [halfDim, [[0, 71, 3], [5, 65, 2], [9, 69, 3], [13, 74, 2]]],
  [e, [[0, 76, 4], [6, 74, 3], [11, 68, 4]]],
]
const roots = [
  [a, [[0, 60, 2], [3, 64, 2], [7, 67, 2], [11, 69, 2]]],
  [e, [[2, 68, 1], [4, 64, 2], [7, 59, 3]]],
  [f, [[0, 57, 2], [3, 60, 2], [7, 64, 2], [11, 65, 2]]],
  [c, [[2, 64, 2], [5, 62, 2], [9, 60, 3]]],
  [d, [[0, 62, 2], [3, 65, 2], [7, 69, 2], [11, 72, 2]]],
  [a, [[2, 69, 1], [4, 64, 2], [7, 60, 3], [13, 64, 2]]],
  [d, [[0, 65, 2], [3, 69, 2], [6, 72, 2], [9, 77, 2]]],
  [e, [[0, 74, 3], [5, 71, 3], [10, 68, 2], [13, 71, 2]]],
]

// A five-stroke clave runs through two bars of syncopated kicks. Let
// the marimba pass the chromatic turn to a low, bent synth lead.
const ambush = riff([0, 3, 4, 6, 9, 10, 13, 16], [
  [a, 69, 68, 69, 72, 71, 68, 64], [fm, 65, 64, 65, 68, 72, 68, 63],
  [d, 62, 64, 65, 69, 72, 69, 65], [e, 64, 63, 64, 68, 71, 74, 68],
])
const undertree = riff([1, 2, 5, 7, 8, 11, 12, 14, 16], [
  [a, 69, 76, 72, 71, 69, 68, 69, 64], [g, 65, 67, 70, 69, 67, 65, 62, 58],
  [halfDim, 59, 62, 65, 69, 71, 69, 65, 62], [e, 64, 68, 71, 74, 77, 74, 71, 68],
])
const overdrive = {
  title: 'Beneath the Canopy', style: 'Tribal techno', bpm: 138, steps: 16, echo: [3, 0.163], gain: 0.644,
  bars: [...ambush, ...undertree, ...canopy, ...rain, ...roots, ...ambush, ...canopy.slice(4),
    ...undertree, ...ambush, ...rain.slice(0, 4), ...undertree],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const vines = bar >= 24 && bar < 30
    const clave = bar % 2 ? n === 4 || n === 8 : n === 0 || n === 6 || n === 12
    if (clave) {
      m.hit(t, 'wood', 0.151, n === 6 ? 1.33 : 0.84)
      m.hit(t, 'tom', 0.164, n === 8 ? 0.81 : 1.17)
    }
    if (!vines) {
      if (n % 4 === 0 || (n === 7 && bar % 2)) m.hit(t, 'kick', n === 7 ? 0.239 : n % 8 === 4 ? 0.339 : 0.449, 1.04)
      if (n % 8 === 4) m.hit(t + 0.009, 'snare', 0.215, 1.11)
      if (n === 3 || n === 10 || n === 15) m.hit(t, 'clap', 0.123, 1.41)
    } else if (n === 0 || n === 10) m.hit(t, 'kick', 0.42, 0.97)
    if (n % 2 === 1 || clave) m.hit(t, 'shaker', clave ? 0.144 : 0.099, 1 + (n % 3) * 0.17)
    if (n === 2 || n === 6 || n === 9 || n === 14) {
      const bass = n === 9 ? root + 7 : root
      m.note(t, 'sub', bass, n === 9 ? 3.9 : 2.45, 0.225)
      m.note(t, 'bass', bass + 12, 1.91, 0.196)
    }
    if (n === 1 || n === 7 || n === 11) m.chord(t, 'clav', [low, high], 1.74, 0.104)
    if (bar % 4 === 3 && n > 12) m.hit(t, 'tom', 0.166, 1.29 - (n - 13) * 0.23)
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, 'mallet', key, len + 1.78, 0.175, m.lead)
      m.note(t, vines ? 'flute' : 'stack', key - 12, len * 0.92, 0.157, m.lead, -5)
      if (bar >= 32 && !clave) m.note(t, 'acid', mid, 1.36, 0.085)
    }
  },
}

export default {
  overdrive,
  title: 'After the Rain', style: 'Marimba samba', bpm: 126, steps: 16, echo: [3, 0.17], gain: 0.78,
  bars: [...canopy, ...rain, ...roots, ...canopy, ...rain, ...roots.slice(0, 4), ...canopy.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const flute = bar % 24 >= 8 && bar % 24 < 16
    const breakbeat = bar >= 16 && bar < 22
    const time = t + (n % 4 === 3 ? 0.008 : 0)
    if (n % 4 === 0) m.hit(t, 'kick', n % 8 ? 0.397 : 0.276, n % 8 ? 0.94 : 1.21)
    m.hit(time, 'shaker', [0.105, 0.062, 0.136, 0.069][n % 4], 1.19)
    if ((bar % 2 ? [2, 5, 8, 11, 14] : [0, 3, 6, 10, 13]).includes(n)) m.hit(time, 'wood', 0.123, 1.17)
    if (n === 7 || n === 12 || n === 15) m.hit(time, 'tom', n === 12 ? 0.14 : 0.16, n === 7 ? 1.91 : 1.43)
    if (n === 4 || n === 12 || (n === 14 && bar % 2)) m.hit(time, 'snare', n === 14 ? 0.078 : 0.134, 1.19)
    if (n === 3 || n === 6 || (breakbeat && n === 13)) m.hit(time, 'tom', 0.156, 0.87)
    if (n === 0 || n === 7 || n === 10 || n === 15) {
      m.note(time, 'bass', root + (n === 7 || n === 15 ? 7 : 0), n === 0 ? 5.3 : 2.4, 0.314)
    }
    if (!breakbeat && [2, 5, 9, 12, 14].includes(n)) m.chord(time, 'pluck', [low, mid, high], 1.65, 0.092)
    if (flute && n % 4 === 2) m.note(time, 'mallet', n % 8 === 2 ? mid : high, 3, 0.13)
    for (const [at, note, length] of line) {
      if (at !== n) continue
      m.note(time, flute ? 'flute' : 'mallet', note, length + (flute ? 0 : 1.72), flute ? 0.115 : 0.218, m.lead)
      m.note(time, bar >= 24 ? 'cello' : 'pluck', note - 12, length + 0.27, 0.126, m.lead)
    }
  },
}
