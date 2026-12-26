import { four, riff } from './parts.js'

// A five-sixteenth canon against a four-on-the-floor pulse. As the first
// voice moves on, the second is still finishing the previous harmony.
const gs = [32, 54, 59, 63], cs = [37, 52, 59, 63], b = [35, 54, 58, 63]
const ds = [39, 54, 58, 61], fs = [30, 53, 58, 61], as = [34, 53, 56, 61]
const e = [40, 56, 59, 63], halfDim = [34, 52, 56, 61], turn = [39, 55, 58, 61]
const current = [
  [gs, [[0, 68, 3], [3, 75, 2], [6, 70, 2], [9, 71, 3], [14, 67, 2]]],
  [gs, [[1, 68, 3], [6, 75, 2], [9, 73, 2], [12, 71, 3]]],
  [cs, [[0, 64, 3], [3, 68, 2], [6, 71, 2], [9, 75, 3], [14, 73, 2]]],
  [turn, [[1, 70, 3], [6, 67, 3], [12, 63, 3]]],
  [b,  [[0, 66, 3], [3, 71, 2], [6, 70, 2], [9, 75, 3], [14, 78, 2]]],
  [fs, [[1, 77, 3], [6, 73, 3], [9, 70, 2], [12, 68, 3]]],
  [as, [[0, 65, 3], [3, 68, 2], [6, 73, 2], [9, 70, 3], [14, 68, 2]]],
  [ds, [[1, 66, 3], [6, 63, 3], [12, 66, 3]]],
]
const opening = [
  [e,  [[0, 71, 5], [6, 75, 2], [10, 78, 4]]],
  [fs, [[0, 77, 3], [3, 75, 2], [8, 73, 3], [12, 70, 3]]],
  [gs, [[0, 71, 5], [6, 75, 2], [10, 80, 4]]],
  [ds, [[0, 78, 3], [3, 77, 2], [8, 75, 3], [12, 70, 3]]],
  [cs, [[0, 68, 5], [6, 71, 2], [10, 76, 4]]],
  [gs, [[0, 75, 3], [3, 71, 2], [8, 68, 3], [12, 66, 3]]],
  [fs, [[0, 65, 3], [6, 70, 2], [10, 73, 4]]],
  [turn, [[0, 70, 5], [8, 67, 3], [12, 63, 3]]],
]
const tide = [
  [cs, [[2, 61, 6], [11, 68, 4]]],
  [ds, [[2, 66, 3], [7, 63, 6]]],
  [gs, [[2, 59, 6], [11, 70, 4]]],
  [gs, [[2, 68, 3], [7, 63, 6]]],
  [halfDim, [[2, 64, 6], [11, 70, 4]]],
  [cs, [[2, 64, 3], [7, 68, 6]]],
  [b,  [[2, 66, 4], [8, 70, 3], [11, 71, 3]]],
  [turn, [[0, 73, 4], [6, 70, 3], [11, 67, 3]]],
]

// Split Counterstrand's two parts between opposite ends of the bar.
// The answering voice reads the same pitches backward. Every seven
// strokes a different part of the ostinato catches the metal accent.
const splice = riff([0, 1, 4, 6, 7, 10, 12, 15, 16], [
  [gs, 68, 75, 70, 71, 68, 67, 63, 67], [cs, 68, 73, 71, 68, 64, 63, 61, 64],
  [halfDim, 64, 70, 68, 64, 61, 58, 61, 64], [turn, 67, 70, 73, 70, 67, 63, 61, 58],
])
const unwind = riff([0, 3, 6, 8, 9, 12, 14, 16], [
  [gs, 68, 67, 63, 59, 63, 68, 71], [e, 71, 68, 64, 63, 64, 68, 71],
  [ds, 70, 66, 63, 61, 63, 66, 70], [turn, 73, 70, 67, 63, 61, 58, 67],
])
const overdrive = {
  title: 'Reverse Read', style: 'Acid canon', bpm: 149, steps: 16, echo: [3, 0.138], gain: 0.654,
  bars: [...splice, ...unwind, ...current, ...opening, ...splice, ...unwind, ...tide,
    ...current, ...splice, ...current.slice(0, 4), ...unwind, ...splice],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const open = bar >= 32 && bar < 38
    const metallic = (bar * 16 + n) % 7 === 0
    if (open) {
      if (!n || n === 7 || n === 10) m.hit(t, 'kick', 0.433, 0.94)
      if (n === 8) m.hit(t, 'snare', 0.28)
      if (n === 2) m.note(t, 'hollow', root, 12.93, 0.221)
    } else {
      four(m, t, n, 1.08)
      if (n % 4 === 2) m.hit(t, n === 6 && bar % 2 ? root + 7 : root, 0.281)
      if (n % 2) {
        const key = [root, root + 12, low, root, high, mid, low, root + 12][n >> 1]
        m.note(t, 'acid', key, metallic ? 1.93 : 1.04, metallic ? 0.175 : 0.119)
      }
    }
    if (metallic) {
      m.hit(t, 'metal', 0.108, 0.64)
      m.hit(t, 'tom', 0.139, 1.27)
    }
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.105, 0.86)
    if (bar % 8 === 7 && n >= 13) m.hit(t, 'clap', 0.112, 0.94 + (n - 13) * 0.13)
    for (const [i, [at, key, len]] of line.entries()) {
      if (at === n) {
        m.note(t, 'tine', key, len + 1.47, 0.157, m.lead)
        if (!open) m.note(t, 'saw', key - 12, len * 0.83, 0.097, m.lead, 6)
      }
      if (15 - at === n) {
        m.note(t, 'mallet', key - 12, 3.89, 0.162, m.lead)
        if (bar >= 40 && i % 2 === 0) m.note(t, 'glass', key, 2.35, 0.091, m.lead, -8)
      }
    }
  },
}

export default {
  overdrive,
  title: 'Counterstrand', style: 'Minimal techno', bpm: 140, steps: 16, echo: [3, 0.22], gain: 0.64,
  bars: [...current, ...opening, ...tide, ...current, ...opening, ...tide, ...current],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const breakAt = (bar >= 16 && bar < 22) || (bar >= 40 && bar < 44)
    const bright = (bar >= 24 && bar < 40) || bar >= 48
    if (n % 4 === 0 && (!breakAt || n === 0)) m.hit(t, 'kick', 0.458, 0.95)
    if (!breakAt && n % 8 === 4) {
      m.hit(t, 'clap', 0.158, 1.17)
      m.hit(t, 'snare', 0.12, 0.82)
    }
    if (n % 4 === 2) m.hit(t, 'hat', breakAt ? 0.055 : 0.111, 0.58)
    if (bright && n % 2 === 1) m.hit(t, 'shaker', n % 8 === 5 ? 0.089 : 0.049, 1.16)
    if (n === 0 && bar % 8 === 0) m.hit(t, 'wash', 0.095, 0.72)
    if (n === 0) m.chord(t, 'hollow', [low, mid, high], 15.92, breakAt ? 0.068 : 0.041)
    if (breakAt) {
      if (n === 2) m.note(t, 'sub', root, 12, 0.166)
    } else if (n % 4 === 2) {
      m.note(t, 'sub', n === 10 ? root + 7 : root, 2.71, 0.239)
      m.note(t, 'tine', root + 12, 1.64, 0.109)
    }
    if ((16 * bar + n) % 7 === 0) {
      m.hit(t, 'wood', 0.073, 1.25)
      m.hit(t, 'tom', 0.157, 0.85)
    }
    for (const [at, key, len] of line) {
      if (n !== at) continue
      m.note(t, 'tine', key, len + 1.7, 0.165, m.lead)
      m.note(t, 'glass', key, len + 2, 0.08, m.lead, -7)
      if (bright) m.note(t, 'pluck', key - 12, 1.98, 0.091)
    }
    const response = n < 5 ? this.bars[(bar + this.bars.length - 1) % this.bars.length][1] : line
    for (const [at, key, len] of response) {
      if (n === (at + 5) % 16) m.note(t, 'mallet', key - 12, len + 2.73, 0.192, m.lead, 4)
    }
  },
}
