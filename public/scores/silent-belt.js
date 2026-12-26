import { riff } from './parts.js'

// Dusty half-time groove. The G pedal catches the A-flat as the two
// halves pass. Let the echo answer the bent notes in the long gaps.
const gm = [31, 50, 55, 58], ab = [32, 51, 56, 60], fm = [41, 53, 56, 60]
const eb = [39, 50, 55, 58], cm = [36, 51, 55, 60], d = [38, 50, 54, 60]
const split = [31, 51, 56, 62]
const dust = [
  [gm, [[0, 62, 5], [6, 63, 2], [9, 62, 3], [12, 55, 3]]],
  [gm, [[3, 58, 2], [6, 55, 4], [11, 54, 3]]],
  [split, [[0, 56, 5], [6, 55, 3], [10, 63, 2], [13, 62, 2]]],
  [gm, [[2, 62, 3], [5, 58, 2], [7, 55, 5]]],
  [cm, [[0, 67, 5], [6, 68, 2], [9, 67, 3], [12, 60, 3]]],
  [gm, [[0, 62, 2], [4, 58, 4], [11, 55, 2]]],
  [ab, [[2, 56, 6], [10, 60, 3]]],
  [d,  [[0, 57, 3], [4, 54, 7], [14, 57, 2]]],
]
const iron = [
  [cm, [[0, 67, 4], [6, 63, 2], [8, 60, 3], [12, 62, 3]]],
  [fm, [[1, 65, 2], [4, 68, 6], [12, 65, 2]]],
  [gm, [[0, 67, 7], [9, 62, 3]]],
  [gm, [[2, 58, 2], [4, 62, 3], [10, 67, 4]]],
  [eb, [[0, 70, 4], [6, 67, 2], [9, 72, 4]]],
  [cm, [[0, 75, 6], [8, 72, 4]]],
  [ab, [[2, 68, 4], [7, 67, 2], [10, 63, 4]]],
  [d,  [[1, 62, 5], [6, 63, 1], [7, 62, 2], [10, 57, 2], [13, 54, 3]]],
]
const vacuum = [
  [gm, [[2, 55, 6], [10, 62, 3]]],
  [split, [[0, 63, 9]]],
  [gm, [[4, 58, 4], [10, 55, 5]]],
  [split, [[6, 56, 7]]],
  [eb, [[0, 55, 7], [9, 58, 4]]],
  [cm, [[1, 60, 4], [7, 63, 6]]],
  [ab, [[0, 68, 7], [8, 63, 3]]],
  [d,  [[1, 66, 4], [6, 62, 2], [10, 57, 4]]],
]

// A dry, low guitar doubles back on itself. The gaps for its long echo
// stay open even when the mechanical gallop goes into double time.
const spur = riff([0, 3, 5, 6, 8, 11, 14, 16], [
  [gm, 62, 63, 62, 58, 55, 54, 55], [split, 56, 55, 50, 51, 56, 58, 62],
  [cm, 63, 62, 60, 55, 51, 55, 60], [d, 57, 60, 57, 54, 50, 51, 54],
  [gm, 55, 58, 62, 63, 62, 67, 65], [fm, 65, 60, 61, 60, 56, 55, 53],
  [ab, 56, 60, 63, 62, 60, 56, 55], [d, 54, 57, 60, 63, 62, 57, 54],
])
const overdrive = {
  title: 'Iron Spurs', style: 'Outlaw breaks', bpm: 119, steps: 16, echo: [3, 0.28], gain: 0.72,
  bars: [...spur, ...dust, ...iron, ...vacuum, ...spur, ...dust.slice(0, 4), ...spur.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const empty = bar >= 24 && bar < 30
    const run = (bar >= 8 && bar < 16) || bar >= 32
    const late = t + (n % 2 ? 0.014 : 0)
    if (!n || n === 10 || (!empty && (n === 6 || (run && n === 13)))) m.hit(t, 'kick', n % 5 ? 0.32 : 0.47, 0.98)
    if (empty ? n === 8 : n === 4 || n === 12) {
      m.hit(t, 'snare', 0.27, 0.86)
      m.hit(t + 0.018, 'crunch', 0.142, 1.23)
    }
    if (n === 2 || n === 11 || (run && n === 7)) m.hit(late, 'metal', 0.105, n === 2 ? 1.23 : 0.77)
    if (!empty && (n % 4 !== 1 || run)) m.hit(late, 'hat', n % 4 === 2 ? 0.131 : 0.055, n % 2 ? 1.36 : 0.67)
    if (!n) {
      m.note(t, 'bowed', mid, 15.94, 0.057, m.mix, -8)
      m.note(t, 'hollow', high, 14.4, 0.046)
    }
    if (n === 1 || n === 7 || n === 11) {
      m.note(late, 'reese', root, n === 7 ? 2.61 : 3.87, 0.248)
      m.note(late, 'sub', root, n === 7 ? 2.61 : 3.87, 0.157)
    }
    if (!empty && (n === 3 || n === 5 || n === 9 || n === 14 || (run && n === 15))) {
      m.note(late, 'bass', n === 14 ? root + 7 : root + 12, 0.83, 0.19)
      m.hit(late, 'wood', 0.088, n === 14 ? 0.57 : 0.82)
    }
    for (const [at, key, len] of line) if (at === n) {
      m.note(late, 'twang', key, len + 1.84, 0.216, m.lead)
      m.note(late, empty ? 'flute' : 'growl', key - 12, len * 0.88, 0.108, m.lead, 7)
      if (run && len > 2) m.note(late, 'hollow', key + 12, len, 0.069, m.lead)
    }
  },
}

export default {
  overdrive,
  title: 'Dust Signal', style: 'Western trip-hop', bpm: 108, steps: 16, echo: [6, 0.31], gain: 0.77,
  bars: [...dust, ...iron, ...vacuum, ...dust, ...iron],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const empty = bar >= 16 && bar < 22
    const answer = bar >= 32 || (bar >= 8 && bar < 16)
    if (!n || (!empty && (n === 6 || (bar % 2 && n === 13)))) m.hit(t, 'kick', 0.46, 0.93)
    if (!empty && (n === 3 || n === 11)) {
      m.hit(t, 'tom', n === 3 ? 0.17 : 0.129, n === 3 ? 0.8 : 0.69)
      m.note(t, 'cello', root + 12, 1.77, 0.112)
    }
    if (n === 8) {
      m.hit(t, 'snare', 0.27, 0.74)
      m.hit(t, 'wood', 0.122, 0.7)
    }
    if (!empty && (n === 3 || n === 11 || n === 15)) m.hit(t, 'shaker', 0.126, 0.88)
    if (!empty && (n % 2 === 0 || (n > 12 && bar % 2))) m.hit(t, 'hat', n % 4 === 2 ? 0.078 : 0.044, 0.71)
    if (bar % 4 === 3 && n >= 12) m.hit(t, 'tom', n % 2 ? 0.085 : 0.177, 1.28 - 0.16 * (n - 12))
    if (n === 0) {
      m.note(t, 'sub', root, empty ? 12 : 5.9, 0.216)
      m.chord(t, 'hollow', [low, high], 14, 0.043)
    }
    if (!empty && n === 6) m.note(t, 'cello', root + 12, 2.8, 0.187)
    if (n === 10) m.note(t, 'sub', root + (bar % 2 ? 0 : 7), 4.65, 0.176)
    if (n === 14 && !empty) m.note(t, 'twang', mid, 2, 0.091, m.lead)
    for (const [at, note, length] of line) {
      if (n !== at) continue
      m.note(t, 'twang', note, length + 0.58, 0.197, m.lead)
      m.note(t, answer ? 'reed' : 'hollow', note, length, 0.085, m.lead, -7)
      if (answer) m.note(t, 'twang', note - 12, length, 0.088)
    }
  },
}
