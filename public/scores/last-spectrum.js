import { riff } from './parts.js'

// Seven eighths grouped 3 + 2 + 2. A descending semitone keeps turning
// into a tritone leap, then the backbeat slips across the short bar.
const em = [40, 55, 59, 66], f = [41, 53, 57, 64], b = [35, 54, 57, 63]
const c = [36, 55, 59, 64], am = [33, 55, 60, 64], fs = [30, 54, 57, 60]
const pedal = [40, 55, 59, 62], d = [38, 54, 57, 64], bb = [34, 53, 58, 62]
const edge = [
  [em, [[0, 76, 2], [3, 75, 1], [4, 69, 2], [6, 71, 3], [10, 67, 2], [12, 66, 1]]],
  [f,  [[0, 65, 3], [5, 64, 1], [6, 69, 2], [10, 72, 3]]],
  [em, [[0, 76, 2], [3, 75, 1], [4, 69, 2], [6, 71, 3], [10, 78, 2], [12, 79, 1]]],
  [c,  [[0, 76, 5], [6, 72, 1], [8, 71, 2], [10, 67, 3]]],
  [am, [[0, 69, 2], [3, 68, 1], [4, 62, 2], [6, 64, 3], [10, 60, 3]]],
  [bb, [[1, 62, 2], [4, 65, 1], [6, 70, 2], [9, 69, 1], [10, 65, 3]]],
  [fs, [[0, 66, 3], [4, 69, 2], [6, 72, 3], [10, 78, 3]]],
  [b,  [[0, 75, 2], [3, 71, 2], [6, 69, 2], [8, 66, 2], [10, 63, 2], [12, 59, 1]]],
]
const fracture = [
  [c,  [[2, 67, 2], [4, 72, 2], [6, 71, 4], [11, 64, 2]]],
  [d,  [[0, 66, 5], [7, 69, 2], [10, 74, 3]]],
  [pedal, [[0, 79, 4], [4, 78, 1], [6, 74, 2], [8, 71, 1], [10, 67, 3]]],
  [b,  [[1, 66, 1], [2, 69, 3], [6, 75, 3], [10, 71, 3]]],
  [bb, [[0, 70, 4], [5, 69, 1], [6, 65, 3], [10, 64, 3]]],
  [em, [[0, 78, 3], [4, 76, 2], [7, 71, 2], [10, 67, 2]]],
  [f,  [[0, 69, 2], [2, 72, 2], [4, 76, 2], [6, 77, 3], [10, 76, 2]]],
  [b,  [[0, 75, 5], [6, 69, 2], [10, 71, 1], [12, 75, 2]]],
]
const voids = [
  [em, [[0, 64, 5], [10, 58, 3]]],
  [bb, [[1, 57, 4], [6, 58, 6]]],
  [am, [[0, 60, 3], [4, 64, 1], [6, 69, 7]]],
  [fs, [[0, 66, 9], [10, 60, 2]]],
  [f,  [[2, 65, 4], [6, 64, 2], [10, 60, 2]]],
  [c,  [[0, 59, 2], [4, 60, 1], [6, 67, 5]]],
  [fs, [[0, 69, 2], [3, 72, 2], [6, 75, 3], [10, 78, 2]]],
  [b,  [[0, 81, 3], [4, 78, 1], [6, 75, 2], [8, 71, 2], [10, 69, 2], [12, 63, 2]]],
]

// Keep the seven eighths, split 3+2+2 then 2+2+3. Each bar starts
// a semitone down from the last note of the preceding little descent.
const prism = riff([0, 2, 3, 5, 6, 8, 10, 12, 14], [
  [em, 76, 75, 69, 71, 67, 66, 64, 66], [f, 65, 64, 58, 60, 69, 67, 65, 65],
  [em, 64, 63, 57, 59, 64, 67, 71, 71], [bb, 70, 69, 63, 65, 62, 58, 65, 70],
])
const teeth = riff([0, 1, 4, 5, 8, 9, 11, 14], [
  [am, 69, 68, 64, 62, 60, 59, 65], [em, 64, 63, 59, 57, 55, 59, 67],
  [fs, 66, 65, 60, 66, 69, 72, 76], [b, 75, 74, 71, 69, 66, 63, 77],
])
const overdrive = {
  title: 'Blind Angle', style: '7/8 hardbass', bpm: 166, beats: 3.5, steps: 14, echo: [3, 0.143], gain: 0.649,
  bars: [...prism, ...teeth, ...edge, ...fracture, ...teeth, ...prism, ...voids,
    ...fracture, ...edge, ...prism, ...teeth, ...edge.slice(0, 4), ...teeth],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const voidBar = bar >= 32 && bar < 38
    const flip = bar % 2 === 1
    const beat = flip ? [0, 4, 8] : [0, 6, 10]
    const off = flip ? [2, 6, 10] : [2, 8, 12]
    if (beat.includes(n)) {
      m.hit(t, 'kick', 0.454, 1.05)
      m.hit(t, 'metal', 0.084, 1.39 - n * 0.056)
    }
    if (n === (flip ? 4 : 6) || (!voidBar && n === 12)) m.hit(t, 'snare', 0.25, n === 12 ? 1.28 : 0.91)
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.117, 0.7)
    if (voidBar) {
      if (n === 1) m.note(t, 'reese', root, 11, 0.26)
      if (n === 7) m.chord(t, 'glass', [low, mid], 5.79, 0.118, m.lead)
    } else {
      if (off.includes(n)) m.hit(t, n === 8 || n === 6 ? root + 6 : root, 0.271)
      if (n === (flip ? 12 : 4)) m.note(t, 'growl', root + 11, 1.59, 0.185)
      if (n % 2) m.note(t, 'acid', [low, mid, high, mid, low, mid, high][n >> 1], 0.96, 0.106)
      if (n % 2 || bar >= 40) m.hit(t, 'hat', n % 2 ? 0.089 : 0.068, n % 2 ? 0.74 : 1.31)
    }
    if (bar % 4 === 3 && n >= 10) m.hit(t, 'crunch', 0.089 + (n - 10) * 0.028, 0.88 + 0.16 * (n - 10))
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, 'glass', key, len + 1, 0.147, m.lead, 7)
      m.note(t, voidBar ? 'hollow' : 'drive', key - 12, len * 0.93, 0.153, m.lead, -8)
      if (bar >= 48) m.note(t, 'pulse', key, len * 0.73, 0.061)
    }
  },
}

export default {
  overdrive,
  title: 'Afterimage', style: '7/8 breakbeat', bpm: 158, steps: 14, beats: 3.5, echo: [4, 0.21], gain: 0.678,
  bars: [...edge, ...fracture, ...edge, ...voids, ...fracture, ...edge, ...voids, ...fracture, ...edge],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const drop = (bar >= 24 && bar < 30) || (bar >= 48 && bar < 54)
    const peak = bar >= 56 || (bar >= 16 && bar < 24)
    const accent = n === 0 || n === 6 || n === 10
    if (n === 0 || (!drop && (n === 7 || n === 10 || (n === 3 && bar % 2)))) m.hit(t, 'kick', 0.434)
    if (drop ? n === 6 : n === 4 || n === (bar % 2 ? 11 : 12)) {
      m.hit(t, 'snare', 0.23, n === 4 ? 1.16 : 0.92)
      m.hit(t, 'clap', 0.105, 0.78)
    }
    if (bar % 4 === 3 && n > 9) m.hit(t, 'snare', 0.05 + (n - 10) * 0.036, 1.7 - (n - 10) * 0.21)
    if (!drop && (!(n % 2) || peak)) m.hit(t, 'hat', accent ? 0.116 : 0.058, accent ? 0.78 : 1.31)
    if (bar % 8 === 0 && !n) m.hit(t, 'wash', 0.126, 0.86)
    if (accent) {
      m.note(t, 'sub', root, n === 0 ? 5.54 : 3.44, 0.22)
      if (!drop || n === 0) m.note(t, 'drive', root + 12, drop ? 5.1 : 1.86, 0.119)
    }
    if (drop && n === 0) m.chord(t, 'bowed', [mid, high], 13.9, 0.089)
    if (!drop && (n === 5 || n === 9 || n === 13)) {
      m.note(t, 'growl', n === 9 ? root + 6 : root + 11, 0.78, 0.136)
    }
    if (!drop && n % 2 === 1) {
      const key = [high, mid, low, high, mid, low, mid][n >> 1]
      m.note(t, 'clav', key + (peak && n > 9 ? 12 : 0), 1.48, 0.142)
    }
    for (const [at, note, length] of line) {
      if (n !== at) continue
      m.note(t, drop ? 'glass' : 'pulse', note, length * 0.93, 0.138, m.lead, -5)
      m.note(t, 'chime', note, length + 1.44, 0.087, m.lead)
      m.note(t, 'saw', note - 12, length, peak ? 0.128 : 0.074, m.lead, 8)
    }
  },
}
