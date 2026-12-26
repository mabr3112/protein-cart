import { four, riff } from './parts.js'

// The three mallet strokes move a sixteenth out of phase on the second
// pass. Leave the gap after each group to the bass, two octaves below.
const cs = [37, 52, 56, 61], d = [38, 54, 57, 61], b = [35, 54, 57, 62]
const fs = [30, 52, 57, 61], a = [33, 52, 56, 61], gs = [32, 54, 57, 60]
const pedal = [37, 50, 56, 57], split = [36, 51, 54, 57]
const read = [
  [cs, [68, 73, 74, 73, 68, 64]], [pedal, [68, 69, 68, 62, 64, 61]],
  [b,  [66, 71, 74, 71, 69, 66]], [gs, [63, 64, 63, 60, 63, 68]],
  [cs, [68, 73, 74, 76, 74, 73]], [d, [69, 74, 73, 69, 66, 62]],
  [fs, [64, 66, 69, 73, 69, 64]], [gs, [63, 68, 69, 68, 63, 60]],
]
const shift = [
  [fs, [73, 76, 73, 69, 68, 66]], [cs, [64, 68, 73, 71, 68, 64]],
  [d,  [62, 66, 69, 73, 74, 73]], [split, [75, 72, 69, 66, 63, 60]],
  [fs, [73, 76, 73, 69, 73, 78]], [a, [76, 73, 68, 69, 73, 71]],
  [pedal, [69, 68, 62, 61, 68, 74]], [gs, [72, 68, 66, 63, 60, 56]],
]
const pause = [
  [cs, [61, 68, 73]], [d, [74, 69, 66]], [cs, [68, 64, 61]], [b, [62, 61, 59]],
  [a, [61, 64, 68]], [fs, [69, 66, 64]], [split, [63, 66, 69]], [gs, [68, 63, 60]],
]

// Invert the exchange. Now the low lead calls in threes, and the
// marimba answers between the hardbass offbeats.
const cut = riff([0, 1, 3, 5, 6, 8, 10, 11, 13, 16], [
  [cs, 61, 68, 62, 61, 64, 68, 61, 62, 61], [pedal, 57, 61, 62, 57, 61, 62, 68, 64, 62],
  [d, 62, 66, 69, 73, 69, 66, 62, 61, 57], [gs, 56, 63, 60, 56, 60, 63, 66, 64, 63],
  [cs, 61, 68, 62, 61, 64, 68, 73, 74, 73], [fs, 69, 68, 66, 64, 66, 61, 57, 61, 66],
  [split, 66, 63, 60, 57, 60, 63, 66, 69, 72], [gs, 68, 66, 63, 60, 63, 56, 57, 56, 60],
])
const double = riff([1, 2, 4, 9, 10, 12, 15], read.map(([chord, keys]) => [chord, ...keys]))
const chase = riff([0, 2, 3, 6, 8, 9, 13], shift.map(([chord, keys]) => [chord, ...keys]))
const held = riff([0, 4, 9, 15], pause.map(([chord, keys]) => [chord, ...keys]))
const overdrive = {
  title: 'Frameshift', style: 'Syncopated hardbass', bpm: 164, steps: 16, echo: [3, 0.125], gain: 0.65,
  bars: [...cut, ...double, ...chase, ...cut, ...held, ...chase, ...double, ...cut],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const gap = line.length === 3
    const run = line.length === 9
    const triplet = (bar * 16 + n) % 3
    if (gap || bar % 8 === 7) {
      if (!n || n === 7 || n === 10) m.hit(t, 'kick', 0.451, 1.15)
      if (n === 4 || n === 12 || (!gap && n > 12)) m.hit(t, 'snare', n > 12 ? 0.13 : 0.278, 1.16)
    } else four(m, t, n, 1.12)
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.114)
    if (triplet === 0) {
      m.hit(t, 'wood', 0.128, n % 2 ? 0.86 : 1.33)
      m.hit(t, 'shaker', 0.092, 1.28)
    }
    if (gap) {
      if (n === 2 || n === 11) m.note(t, 'sub', root, n === 2 ? 5.47 : 4.1, 0.238)
      if (n === 6 || n === 7 || n === 9) m.note(t, 'mallet', [high, mid, low, high][n - 6], 2.92, 0.159, m.lead)
    } else {
      if (n % 4 === 2) m.hit(t, n === 10 && !run ? root + 7 : root, 0.283)
      if (n % 4 === 1) m.note(t, 'growl', root + 12, 0.94, 0.167)
      if (run ? n === 4 || n === 9 || n >= 14 : triplet === 2) {
        const pitch = [high, mid, low][Math.floor(n / 3) % 3]
        m.note(t, 'mallet', pitch + 12, 3.13, 0.167, m.lead)
      }
    }
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, run ? 'acid' : 'clav', key, len + 0.54, 0.176, m.lead)
      m.note(t, gap ? 'reed' : 'pulse', key - 12, len * 0.89, 0.106, m.lead, -7)
      if (bar >= 40) m.note(t, 'tine', key, len + 1, 0.098, m.lead, 4)
    }
  },
}

export default {
  overdrive,
  title: 'Reading Frame', style: 'Mallet breaks', bpm: 156, steps: 16, echo: [3, 0.145], gain: 0.705,
  bars: [...read, ...shift, ...read, ...pause, ...shift, ...read, ...shift.slice(0, 4), ...pause.slice(4),
    ...read.slice(0, 4), ...shift.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const gap = line.length === 3
    const tight = bar % 16 >= 8 && !gap
    const fill = bar % 8 === 7 && n >= 12
    if (!n || (gap ? n === 10 : n === 6 || n === 10 || (n === 13 && bar % 2))) {
      m.hit(t, 'kick', !n || n === 10 ? 0.46 : 0.34, 1.09)
    }
    if (gap ? n === 8 : n === 4 || n === 12) {
      m.hit(t, 'snare', 0.28, 1.05)
      m.hit(t + 0.011, 'clap', 0.094, 1.32)
    }
    if (n % 2 === 0 || (tight && n % 4 === 3)) m.hit(t, 'hat', n % 4 === 2 ? 0.12 : 0.05, 0.84 + 0.13 * (n % 3))
    if ((bar * 16 + n) % 3 === 0 && !gap) m.hit(t, 'wood', 0.083, n % 2 ? 0.74 : 1.08)
    if (fill) m.hit(t, 'tom', 0.105 + (n - 12) * 0.034, 1.38 - (n - 12) * 0.17)
    if (!n) {
      if (bar % 8 === 0) m.hit(t, 'wash', 0.11, 0.82)
      m.chord(t, gap ? 'hollow' : 'bowed', [low, mid], 15, gap ? 0.076 : 0.051)
    }
    if (n === 1 || n === 7 || n === 11 || (n === 15 && !gap && !fill)) {
      const bass = n === 7 ? root + 7 : n === 15 ? root + 12 : root
      m.note(t, 'sub', bass, n === 1 ? 4.8 : 2.8, 0.24)
      m.note(t, 'growl', bass + 12, 1.6, 0.107)
    }
    const rhythm = gap ? [0, 5, 9] : tight ? [1, 3, 4, 8, 9, 11] : [0, 2, 3, 7, 9, 10]
    const i = rhythm.indexOf(n)
    if (i >= 0) {
      m.note(t, 'mallet', line[i], gap ? 6 : 3.2, i % 3 ? 0.159 : 0.206, m.lead)
      m.note(t, gap ? 'reed' : 'clav', line[i] - 12, gap ? 4.5 : 2.1, 0.114, m.lead, -5)
    }
    if (!gap && !fill && (n === 5 || n === 6 || n === 12 || n === 14)) {
      const pitch = n === 6 || n === 14 ? root : n === 5 ? line[2] - 24 : line[5] - 24
      m.note(t, 'bass', pitch, n === 12 ? 1.91 : 1.19, 0.18)
    }
    if (tight && !fill && n === 13) m.chord(t, 'pulse', [low, high], 1.36, 0.066)
  },
}
