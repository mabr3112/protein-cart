import { riff } from './parts.js'

// Two-step in E-flat minor. Let the odd sixteenths fall late, including
// the short electric-piano chords. The slower line rides across that swing.
const eb = [39, 54, 61, 65], bb = [34, 53, 56, 61], gb = [30, 53, 58, 61]
const ab = [32, 54, 59, 63], cb = [35, 54, 58, 63], db = [37, 53, 56, 60]
const sus = [34, 53, 56, 63], dom = [34, 53, 56, 62], halfDim = [41, 56, 59, 63]
const drift = [
  [eb, [[1, 70, 4], [6, 73, 2], [9, 77, 4]]],
  [bb, [[3, 73, 3], [7, 68, 5], [14, 65, 2]]],
  [cb, [[1, 66, 4], [6, 70, 2], [9, 75, 4]]],
  [dom,[[3, 74, 3], [7, 71, 2], [9, 70, 2], [12, 65, 3]]],
  [ab, [[1, 66, 4], [6, 68, 2], [9, 71, 4]]],
  [eb, [[3, 70, 3], [7, 66, 5], [14, 63, 2]]],
  [halfDim, [[1, 65, 3], [5, 68, 3], [10, 71, 2], [13, 75, 3]]],
  [dom,[[1, 74, 5], [9, 68, 2], [12, 65, 4]]],
]
const current = [
  [eb, [[0, 77, 4], [5, 78, 2], [7, 75, 4], [13, 73, 3]]],
  [halfDim, [[0, 71, 4], [6, 68, 3], [11, 65, 3]]],
  [eb, [[0, 66, 2], [3, 70, 2], [6, 75, 5], [13, 77, 2]]],
  [bb, [[0, 73, 7], [9, 68, 3], [14, 70, 2]]],
  [cb, [[1, 71, 6], [8, 75, 3], [12, 78, 3]]],
  [ab, [[2, 80, 4], [7, 75, 3], [11, 71, 4]]],
  [sus,[[0, 70, 6], [7, 68, 2], [11, 63, 4]]],
  [dom,[[2, 62, 3], [6, 65, 2], [10, 68, 4]]],
]
const undertow = [
  [ab, [[0, 59, 5], [8, 63, 5]]],
  [bb, [[2, 61, 4], [7, 65, 8]]],
  [gb, [[0, 66, 5], [9, 61, 6]]],
  [eb, [[1, 58, 7], [11, 65, 4]]],
  [ab, [[0, 68, 6], [7, 66, 2], [12, 63, 3]]],
  [cb, [[2, 59, 3], [6, 63, 2], [11, 66, 4]]],
  [db, [[0, 65, 4], [5, 68, 3], [9, 72, 6]]],
  [bb, [[1, 73, 5], [8, 70, 5]]],
]

// Keep the two-step swing. Little groups of three echo an eighth
// behind one another, then spill across the snare into the bass.
const eddy = riff([1, 3, 5, 6, 9, 11, 12, 15], [
  [eb, 70, 73, 77, 75, 70, 66, 65], [ab, 63, 66, 71, 70, 68, 66, 63],
  [cb, 66, 70, 75, 73, 71, 70, 66], [bb, 65, 68, 73, 70, 65, 64, 65],
])
const pull = riff([0, 4, 7, 8, 10, 14, 16], [
  [eb, 75, 77, 78, 70, 66, 65], [halfDim, 65, 68, 71, 68, 63, 59],
  [sus, 58, 65, 70, 68, 65, 63], [dom, 62, 65, 68, 70, 71, 70],
])
const overdrive = {
  title: 'Rip Current', style: 'Speed garage', bpm: 148, steps: 16, echo: [2, 0.21], gain: 0.662,
  bars: [...eddy, ...pull, ...drift, ...eddy, ...current.slice(4), ...undertow,
    ...current, ...pull, ...eddy, ...drift.slice(0, 4), ...pull],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const dive = bar >= 24 && bar < 29
    const skip = bar % 2 === 1
    const late = t + (n % 2 ? 0.019 : 0)
    if (!n || n === (skip ? 9 : 10) || (!dive && (n === 7 || (skip && n === 14)))) {
      m.hit(late, 'kick', n === 7 || n === 14 ? 0.32 : 0.48, 1.09)
    }
    if (n === 4 || n === 12) {
      m.hit(t, 'snare', 0.24, 1.24)
      m.hit(t + 0.012, 'clap', 0.16, 1.06)
    }
    if (!dive && (n % 2 === 1 || n % 4 === 2)) m.hit(late, 'hat', n % 4 === 2 ? 0.127 : 0.051, n % 2 ? 1.16 : 0.69)
    if (n === 2 || n === 11 || (n === 6 && !skip)) {
      const bass = n === 6 ? root + 7 : root
      m.note(t, 'sub', bass, n === 6 ? 1.73 : 3.91, 0.232)
      m.note(t, 'reese', bass + (skip || n === 11 ? 12 : 0), n === 6 ? 1.4 : 3.86, 0.163)
    }
    if (!dive && (n === 5 || n === 8 || n === 15)) {
      m.note(late, 'acid', n === 8 ? root + 12 : low, 1.24, 0.154)
      m.hit(late, 'shaker', 0.105, 0.88)
    }
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.096)
    if (n === 3 || n === 10) m.chord(late, dive ? 'hollow' : 'tine', [low, mid, high], dive ? 5.86 : 2.8, 0.078)
    if (bar % 4 === 3 && n >= 13) m.hit(late, 'snare', 0.044 * (n - 11), 1.45 - (n - 13) * 0.28)
    for (const [at, key, len] of line) if (at === n) {
      m.note(late, 'tine', key, len + 1.6, 0.148, m.lead)
      m.note(late, dive ? 'flute' : 'reed', key - 12, len * 0.74, 0.139, m.lead, -7)
      if (bar >= 32) m.note(late, 'pulse', key, 0.85, 0.067, m.lead)
    }
  },
}

export default {
  overdrive,
  title: 'Undertow', style: 'Two-step garage', bpm: 138, steps: 16, echo: [5, 0.229],
  bars: [...drift, ...current, ...undertow, ...current, ...drift, ...undertow, ...current],
  play(m, at, bar, n, [root, low, mid, high], line) {
    const t = at + (n % 2 ? 0.19 * m.tick : 0)
    const deep = bar >= 16 && bar < 22
    const lift = bar >= 24 || (bar >= 8 && bar < 16)
    if (!n || (!deep && (n === 9 || (bar % 2 && n === 6)))) m.hit(t, 'kick', 0.462, 1.03)
    if (!deep && (n === 5 || n === 11 || (n === 15 && bar % 2))) {
      m.note(t, 'growl', root + (n === 11 ? 12 : 0), 1.45, 0.158)
      m.hit(t, 'snare', 0.079, 0.71)
    }
    if (n === 4 || n === 12) {
      m.hit(t, 'snare', 0.172, 1.32)
      m.hit(t, 'clap', 0.207, 1.21)
    }
    if (n % 4 === 2 || n === 3 || n === 11 || n === 15) m.hit(t, 'hat', n % 2 ? 0.069 : 0.122, 1.14)
    if (lift && (n === 1 || n === 7 || n === 13)) m.hit(t, 'shaker', 0.111, 1.4)
    if (n === 0 || n === 7 || n === 13) {
      const bass = root + (n === 13 && bar % 2 ? 7 : 0)
      m.note(t, 'sub', bass, n === 13 ? 2.58 : 5.42, 0.197)
      m.note(t, 'hollow', bass + 12, 2.4, 0.075, m.mix, 11)
    }
    if (n === 3 || n === 10 || (n === 15 && lift)) m.chord(t, 'tine', [low, mid, high], n === 15 ? 1.8 : 3.9, 0.124)
    if (deep && !n) m.chord(t, 'bowed', [mid, high], 15, 0.057)
    for (const [step, note, length] of line) {
      if (step !== n) continue
      m.note(t, deep ? 'hollow' : 'tine', note, length + 1.8, 0.139, m.lead)
      m.note(t, 'flute', note - 12, length, 0.089, m.lead, -4)
      if (lift && length >= 4) m.note(t, 'pulse', note - 12, 2.4, 0.078, m.lead)
    }
  },
}
