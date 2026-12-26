import { four, riff } from './parts.js'

// Long, slightly detuned saws emerge from a rigid eighth-note sequence.
// On the dark side of the disk, leave just the pulse and the delayed lead.
const em = [40, 55, 59, 64], c = [36, 55, 59, 64], am = [33, 52, 57, 60]
const bm = [35, 54, 59, 62], b = [35, 54, 57, 63], d = [38, 54, 57, 62]
const pedal = [40, 55, 59, 62], fs = [30, 54, 57, 60], eclipse = [40, 53, 57, 60]
const transit = [
  [em, [[0, 71, 6], [7, 67, 1], [8, 76, 5], [14, 75, 2]]],
  [c,  [[2, 74, 3], [6, 71, 4], [11, 67, 4]]],
  [am, [[0, 69, 6], [7, 64, 1], [8, 72, 7]]],
  [bm, [[0, 71, 5], [6, 66, 3], [10, 62, 5]]],
  [em, [[0, 71, 6], [7, 67, 1], [8, 76, 5], [14, 75, 2]]],
  [eclipse, [[2, 77, 4], [7, 76, 3], [11, 72, 4]]],
  [c,  [[0, 67, 5], [6, 64, 2], [8, 60, 6]]],
  [b,  [[0, 63, 8], [10, 66, 2], [13, 71, 3]]],
]
const corona = [
  [pedal, [[0, 79, 7], [9, 78, 3], [12, 74, 3]]],
  [bm, [[0, 71, 4], [6, 74, 3], [10, 78, 6]]],
  [am, [[0, 76, 7], [8, 72, 3], [13, 69, 3]]],
  [c,  [[2, 67, 3], [6, 71, 3], [10, 76, 5]]],
  [d,  [[0, 78, 6], [7, 81, 3], [11, 74, 4]]],
  [em, [[0, 79, 6], [8, 76, 6]]],
  [fs, [[0, 72, 4], [4, 69, 3], [9, 66, 4]]],
  [b,  [[0, 71, 7], [8, 66, 2], [11, 63, 4]]],
]
const shadow = [
  [em, [[3, 64, 3], [9, 67, 6]]],
  [em, [[3, 71, 3], [9, 66, 6]]],
  [am, [[3, 64, 3], [9, 60, 6]]],
  [bm, [[3, 62, 3], [9, 59, 6]]],
  [c,  [[0, 60, 6], [8, 64, 3], [12, 67, 4]]],
  [d,  [[0, 62, 6], [8, 66, 3], [12, 69, 4]]],
  [em, [[0, 64, 4], [4, 67, 4], [8, 71, 4], [12, 76, 4]]],
  [b,  [[0, 75, 12]]],
]

// The offbeat disappears from one side of the phrase, then the other.
// The semitone between E and F stays in the bass under the whole break.
const occult = riff([0, 3, 4, 7, 9, 10, 13, 16], [
  [em, 71, 67, 64, 71, 76, 75, 71], [eclipse, 72, 71, 69, 65, 64, 60, 59],
  [pedal, 59, 64, 67, 71, 69, 67, 64], [b, 63, 66, 71, 75, 72, 71, 66],
  [am, 69, 64, 60, 64, 72, 71, 69], [eclipse, 65, 64, 60, 59, 60, 65, 69],
  [fs, 66, 69, 72, 71, 69, 66, 60], [b, 59, 63, 66, 69, 67, 66, 63],
])
const overdrive = {
  title: 'Noon at Zero', style: 'Darkwave Eurobeat', bpm: 141, steps: 16, echo: [6, 0.206], gain: 0.65,
  bars: [...occult, ...transit, ...corona, ...occult, ...shadow, ...transit, ...occult],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const total = bar >= 32 && bar < 38
    const darkSide = (n < 8) === (bar % 2 === 0)
    if (total) {
      if (n % 8 === 0) m.hit(t, n ? 'snare' : 'kick', n ? 0.26 : 0.46, 0.81)
      if (n === 1 || n === 9) m.note(t, 'reese', n === 1 ? 28 : 29, 7.24, 0.232)
    } else {
      four(m, t, n, 0.95)
      if (n % 4 === 2) {
        m.note(t, 'sub', root, 2.45, 0.226)
        m.note(t, 'reese', darkSide ? root : root + 12, 1.96, 0.173)
      }
      if (n % 4 === 1 || (n % 4 === 3 && !darkSide)) {
        m.note(t, 'bass', root + (n % 4 === 1 ? 12 : 7), 0.89, 0.16)
        m.hit(t, 'hat', 0.064, 1.27)
      }
      if (bar % 8 === 7 && n > 12) m.hit(t, 'tom', 0.143, 1.27 - (n - 12) * 0.191)
    }
    if (!n) m.chord(t, 'bowed', [mid, high], 15.88, 0.054)
    if (!darkSide && n % 2 === 1) m.note(t, 'tine', [mid, low, high, mid][(n >> 1) % 4] + 12, 1.79, 0.086, m.lead)
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.115, 0.63)
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, total ? 'hollow' : 'stack', key - 12, len, 0.17, m.lead)
      m.note(t, total ? 'glass' : 'saw', key, len * 0.91, 0.096, m.lead, -8)
      if (bar >= 40) m.note(t, 'pulse', key, len * 0.78, 0.063, m.lead, 9)
    }
  },
}

export default {
  overdrive,
  title: 'Penumbra', style: 'Dark synthwave', bpm: 130, steps: 16, echo: [6, 0.26], gain: 0.66,
  bars: [...transit, ...corona, ...shadow, ...transit, ...corona, ...shadow.slice(4), ...transit.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const dark = bar >= 16 && bar < 22
    const light = (bar >= 8 && bar < 16) || bar >= 32
    if (n === 0 || (!dark && n % 4 === 0)) m.hit(t, 'kick', 0.435, 0.97)
    if (!dark && n % 8 === 4) {
      m.hit(t, 'snare', 0.259, 0.88)
      m.hit(t + 0.036, 'clap', 0.113, 0.76)
    }
    if (n % 4 === 2) m.hit(t, 'hat', 0.101, 0.58)
    if (!dark && (n === 7 || n === 13 || n === 15)) {
      m.note(t, 'growl', n === 15 ? root + 11 : root + 12, 0.84, 0.103)
      m.hit(t, 'hat', 0.054, 1.07)
    }
    if (n % 2 === 0) {
      const bass = root + (n === 6 || (n === 14 && bar % 2) ? 12 : 0)
      m.note(t, 'saw', bass, 1.84, 0.139)
      m.note(t, 'sub', bass, 1.8, 0.154)
    }
    if (n === 0 && !dark) m.chord(t, 'bowed', [low, mid, high], 15.9, 0.053)
    if (light && n % 2) m.note(t, 'pulse', [low, high, mid, high][(n >> 1) % 4] + 12, 0.91, 0.049, m.lead)
    if (bar % 8 === 7 && n >= 12) m.hit(t, 'tom', 0.162, 1.72 - (n - 12) * 0.24)
    for (const [at, note, length] of line) {
      if (n !== at) continue
      m.note(t, dark ? 'tine' : 'saw', note, length, 0.119, m.lead, -7)
      m.note(t, dark ? 'hollow' : 'saw', note, length, 0.083, m.lead, 8)
      if (!dark) m.note(t, 'pulse', note - 12, length, 0.077, m.lead)
    }
  },
}
