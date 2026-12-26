import { riff } from './parts.js'

// 3/4 in B minor. The celesta hangs on a leading tone over a running
// cello. The low strings take the melody in the middle eight.
const bm = [35, 54, 59, 62], g = [31, 54, 59, 62], diminished = [37, 52, 55, 59]
const em = [40, 55, 59, 64], a = [33, 52, 55, 61], fs = [30, 52, 58, 61]
const pedal = [30, 54, 59, 62], b7 = [35, 51, 57, 59]
const orbit = [
  [bm, [[0, 71, 3], [3, 70, 1], [4, 71, 2], [6, 78, 3], [10, 73, 2]]],
  [g,  [[0, 74, 3], [4, 73, 1], [6, 71, 2], [8, 67, 3]]],
  [diminished, [[0, 67, 3], [3, 64, 1], [4, 61, 2], [7, 67, 1], [8, 71, 3]]],
  [fs, [[0, 70, 5], [6, 67, 2], [8, 66, 2], [10, 70, 1]]],
  [bm, [[0, 71, 3], [3, 70, 1], [4, 71, 2], [6, 78, 3], [10, 79, 2]]],
  [em, [[0, 79, 3], [4, 76, 3], [8, 71, 3]]],
  [g,  [[0, 74, 4], [6, 71, 2], [8, 69, 2], [10, 67, 2]]],
  [fs, [[0, 66, 5], [6, 61, 2], [8, 70, 2], [10, 73, 2]]],
]
const ascent = [
  [bm,  [[0, 66, 2], [2, 70, 2], [4, 71, 3], [8, 74, 3]]],
  [diminished, [[2, 67, 2], [4, 73, 4], [9, 76, 3]]],
  [g,   [[0, 79, 4], [4, 78, 2], [6, 76, 2], [8, 74, 4]]],
  [fs,  [[0, 73, 5], [6, 70, 2], [8, 67, 2], [10, 66, 2]]],
  [em,  [[0, 76, 2], [2, 79, 2], [4, 83, 6]]],
  [bm,  [[0, 81, 3], [4, 78, 6]]],
  [em,  [[0, 76, 3], [4, 74, 3], [8, 71, 3]]],
  [fs,  [[0, 70, 7], [8, 73, 2], [10, 78, 2]]],
]
const twilight = [
  [g,  [[0, 67, 6], [8, 71, 4]]],
  [pedal, [[0, 66, 8]]],
  [a,  [[0, 64, 5], [6, 61, 2], [8, 64, 4]]],
  [b7, [[0, 63, 7], [8, 66, 4]]],
  [em, [[0, 67, 6], [7, 71, 1], [8, 76, 4]]],
  [g,  [[0, 74, 8], [8, 71, 2], [10, 69, 2]]],
  [fs, [[0, 70, 4], [5, 66, 3], [8, 61, 3]]],
  [fs, [[0, 58, 6], [6, 61, 2], [8, 66, 2], [10, 70, 2]]],
]

// Three beats per bar. The bells keep the waltz, but the snare and
// detuned strings pull across it in pairs of dotted quarters.
const frost = riff([0, 1, 3, 5, 6, 8, 10, 12], [
  [bm, 71, 70, 71, 66, 74, 73, 71], [pedal, 66, 67, 66, 61, 62, 66, 70],
  [em, 71, 72, 71, 67, 64, 66, 67], [fs, 70, 71, 70, 66, 61, 58, 61],
  [g, 62, 66, 67, 71, 74, 73, 71], [diminished, 73, 74, 73, 67, 64, 61, 64],
  [em, 67, 66, 67, 71, 76, 74, 71], [fs, 70, 66, 61, 58, 61, 67, 66],
])
const overdrive = {
  title: 'Perihelion', style: 'Clockwork waltz', bpm: 165, beats: 3, steps: 12, echo: [3, 0.17], gain: 0.62,
  bars: [...frost, ...orbit, ...frost, ...twilight, ...ascent, ...frost, ...orbit, ...twilight,
    ...frost.slice(0, 4), ...orbit.slice(4), ...frost],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const still = bar >= 24 && bar < 30
    const whirl = bar >= 60 || (bar >= 16 && bar < 24)
    if (!n || (!still && n % 4 === 0)) m.hit(t, 'kick', 0.44, 1.11)
    if (n === 6) m.hit(t, 'snare', 0.246, 1.13)
    if (n % 3 === 0 && !still) m.hit(t, 'ride', n === 0 ? 0.1 : 0.063, 1.28)
    if (bar % 4 === 3 && n > 8) m.hit(t, 'tom', (n - 7) * 0.044, 1.55 - 0.21 * (n - 9))
    if (n === 0) {
      m.chord(t, 'bowed', [mid, high], 11.6, 0.061)
      if (still) m.note(t, 'sub', root, 11, 0.24)
    }
    if (!still && n % 4 === 2) {
      m.hit(t, n === 6 && bar % 2 ? root + 7 : root, 0.267)
      m.hit(t, 'shaker', 0.103, 1.09)
    }
    if (!still && n % 2 === 1) {
      m.note(t, 'cello', [root + 12, low, mid, root + 12, high, low][n >> 1], 1.47, 0.149)
      if (whirl) m.note(t, 'tine', [high, mid, low][(n >> 1) % 3] + 12, 2.32, 0.07, m.lead)
    }
    for (const [at, key, len] of line) if (n === at) {
      m.note(t, 'chime', key, len + 1.47, 0.155, m.lead)
      m.note(t, still ? 'bowed' : 'stack', key - 12, len, 0.158, m.lead, -4)
      if (whirl) m.note(t, 'reed', key, len * 0.87, 0.065)
    }
  },
}

export default {
  overdrive,
  title: 'Sidereal', style: 'Celesta waltz', bpm: 156, beats: 3, steps: 12, echo: [4, 0.18], gain: 0.79,
  bars: [...orbit, ...ascent, ...orbit, ...twilight, ...ascent, ...orbit,
    ...twilight, ...ascent, ...orbit, ...ascent.slice(0, 4), ...twilight.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const still = bar >= 24 && bar < 32
    const highWind = bar >= 48 || (bar >= 8 && bar < 16)
    if (n === 0) {
      m.hit(t, 'kick', still ? 0.23 : 0.44, 1.12)
      m.note(t, 'bass', root, 5.2, 0.288)
      m.note(t, 'bowed', mid, 11.6, 0.054, m.mix, -6)
      if (bar % 16 === 0) m.hit(t, 'wash', 0.092, 1.24)
    }
    if (n === 4 || n === 8) {
      m.chord(t, 'pluck', [low, high], 3.4, n === 4 ? 0.128 : 0.097)
      if (!still) m.hit(t, n === 4 ? 'snare' : 'tom', n === 4 ? 0.194 : 0.146, n === 4 ? 1.02 : 0.9)
    }
    if (!still && n === 7) m.hit(t, 'kick', 0.235, 0.96)
    if (!still && n % 2 === 0) {
      const step = [root + 12, low, root + 12, mid, low, mid - 1][n / 2]
      m.note(t, 'cello', step, 1.68, n % 4 ? 0.095 : 0.132)
    }
    if (!still && n % 2 === 0) m.hit(t, 'shaker', n % 4 === 2 ? 0.14 : 0.075)
    if (n === 8) m.note(t, 'pluck', root + (bar % 2 ? 7 : 12), 3.6, 0.2)
    if (highWind && n % 2 === 0) m.note(t, 'glass', [low, mid, high, mid, low, high][n / 2] + 12, 2, 0.044)
    if (bar % 8 === 7 && n >= 9) m.hit(t, 'snare', 0.047 * (n - 8), 0.82 + 0.09 * (n - 8))
    for (const [at, note, length] of line) {
      if (at !== n) continue
      m.note(t, still ? 'bowed' : 'chime', note, length + (still ? 0 : 1.1), still ? 0.147 : 0.163, m.lead)
      m.note(t, 'bowed', note - 12, length, highWind ? 0.132 : 0.115, m.lead, 4)
    }
  },
}
