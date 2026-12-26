import { four, riff } from './parts.js'

// The receiver picks up a descending signal above an F pedal. The bass
// takes it down another octave. Two short double-time bursts break the fall.
const f = [41, 53, 56, 60], gb = [42, 54, 58, 61], db = [37, 53, 56, 60]
const c = [36, 52, 55, 58], b = [35, 53, 56, 59], bb = [34, 53, 56, 61]
const dark = [29, 48, 54, 56], eb = [39, 51, 54, 58]
const fall = [
  [f, [[0, 72, 6], [7, 71, 1], [10, 68, 5]]], [dark, [[2, 66, 4], [9, 65, 6]]],
  [eb, [[0, 70, 5], [6, 66, 2], [11, 63, 4]]], [db, [[0, 61, 9], [13, 60, 2]]],
  [c, [[0, 67, 6], [7, 68, 2], [10, 64, 5]]], [b, [[2, 65, 5], [10, 59, 5]]],
  [bb, [[0, 61, 4], [5, 60, 2], [9, 58, 6]]], [c, [[0, 55, 7], [10, 58, 3], [14, 64, 2]]],
]
const orbit = [
  [dark, [[1, 65, 2], [4, 72, 3], [8, 71, 3], [13, 68, 3]]],
  [gb, [[0, 66, 5], [7, 70, 2], [10, 73, 3], [14, 72, 2]]],
  [f, [[1, 68, 2], [4, 65, 3], [8, 60, 4], [13, 65, 2]]],
  [c, [[0, 64, 6], [7, 61, 2], [10, 60, 5]]],
  [bb, [[1, 61, 2], [4, 65, 3], [8, 68, 3], [13, 70, 3]]],
  [b, [[0, 71, 4], [6, 68, 2], [10, 65, 3], [14, 62, 2]]],
  [c, [[1, 60, 3], [5, 64, 3], [10, 67, 4]]],
  [c, [[0, 70, 6], [9, 67, 2], [12, 64, 3]]],
]
const shadow = [
  [dark, [[2, 54, 11]]], [dark, [[0, 53, 8], [12, 60, 3]]],
  [db, [[3, 56, 12]]], [c, [[1, 55, 6], [10, 52, 4]]],
]

// Tighten the descending signal to a one-bar distress call. A low
// double kick shadows the offbeat before the drums open all the way.
const plunge = riff([0, 2, 3, 6, 7, 9, 12, 14, 16], [
  [dark, 72, 71, 68, 66, 65, 60, 59, 60], [f, 65, 64, 60, 59, 60, 65, 68, 67],
  [eb, 66, 65, 63, 58, 59, 63, 66, 65], [db, 61, 60, 56, 53, 56, 61, 65, 61],
])
const shear = riff([1, 5, 8, 10, 11, 13, 15], [
  [c, 60, 55, 52, 55, 58, 64], [b, 65, 59, 56, 59, 62, 65],
  [bb, 68, 65, 61, 60, 58, 53], [c, 52, 55, 58, 61, 60, 55],
])
const overdrive = {
  title: 'Last Transmission', style: 'Distorted half-time', bpm: 157, steps: 16, echo: [5, 0.185], gain: 0.62,
  bars: [...plunge, ...shear, ...fall, ...orbit, ...shadow, ...shear, ...plunge,
    ...fall.slice(4), ...orbit, ...plunge, ...shear, ...shadow, ...fall.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const blackout = (bar >= 24 && bar < 28) || (bar >= 56 && bar < 60)
    const sprint = (bar >= 12 && bar < 24) || (bar >= 40 && bar < 56)
    if ((bar === 23 || bar === 55 || bar === 63) && n >= 12) return
    if (sprint) {
      four(m, t, n, 0.922)
      if (n % 4 === 2) m.hit(t, root, 0.282)
      if (n % 4 === 3) m.hit(t, 'ride', 0.079, 0.78)
      if (n % 4 === 1) m.note(t, 'acid', root + 12, 1.13, 0.169)
    } else {
      if (!n || (!blackout && (n === 6 || n === 10 || (n === 11 && bar % 2)))) {
        m.hit(t, 'kick', n === 11 ? 0.329 : 0.493, 0.91)
        m.hit(t, 'crunch', 0.127, 0.71)
      }
      if (n === 8) {
        m.hit(t, 'snare', 0.327, 0.76)
        m.hit(t + 0.022, 'clap', 0.149, 0.77)
      }
      if (n % 2 === 0 || (!blackout && n >= 11)) m.hit(t, 'hat', n % 4 === 2 ? 0.125 : 0.064, 0.81)
      if (n === 2 || n === 9 || n === 13) {
        const len = n === 2 ? 5.75 : 3.36
        const bass = n === 13 ? this.bars[(bar + 1) % this.bars.length][0][0] : root
        m.note(t, 'sub', bass, len, 0.194)
        m.note(t, 'reese', bass, len, 0.224)
      }
    }
    if (!n) m.chord(t, 'hollow', [mid, high], 14.89, 0.064)
    if (n === 3 || n === 7 || n === 13) {
      m.hit(t, 'metal', 0.127, n === 13 ? 0.43 : 0.73)
      m.note(t, 'tine', n === 7 ? low + 12 : high + 12, 1.49, 0.103, m.lead)
    }
    for (const [at, key, len] of line) if (n === at) {
      m.note(t, blackout ? 'bowed' : 'drive', key - 12, len * 0.92, 0.139, m.lead, -5)
      m.note(t, sprint ? 'stack' : 'saw', key, len * 0.85, 0.135, m.lead, 7)
    }
  },
}

export default {
  overdrive,
  title: 'Redshift', style: 'Half-time bass', bpm: 148, steps: 16, echo: [6, 0.24], gain: 0.596,
  bars: [...fall, ...orbit, ...shadow, ...fall.slice(4), ...orbit,
    ...fall, ...orbit, ...shadow, ...fall.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const double = (bar >= 12 && bar < 16) || (bar >= 44 && bar < 48)
    const drop = (bar >= 16 && bar < 20) || (bar >= 48 && bar < 52)
    const cut = (bar === 15 || bar === 47 || bar === 55) && n >= 12
    if (cut) return
    if (!n || (double ? n % 4 === 0 : !drop && (n === 6 || (bar % 2 && n === 11)))) {
      m.hit(t, 'kick', !n ? 0.52 : 0.406, 0.91)
      m.hit(t, 'crunch', 0.09, 0.68)
    }
    if (double ? n % 8 === 4 : n === 8) {
      m.hit(t, 'snare', 0.28, 0.79)
      m.hit(t + 0.021, 'clap', 0.15, 0.75)
    }
    if (n === 0 && bar % 8 === 0) m.hit(t, 'wash', 0.112, 0.57)
    if (!drop && (!(n % 2) || double || (bar % 4 === 3 && n > 10))) {
      m.hit(t, 'hat', n % 4 === 2 ? 0.115 : 0.054, n % 4 === 2 ? 0.63 : 1.06)
    }
    if (n === 0 || n === 10) {
      m.chord(t, 'hollow', n ? [low, mid] : [mid, high], n ? 5.7 : 9.5, 0.069)
      m.note(t, 'cello', low - 12, 4, 0.113)
    }
    if (double ? n % 4 === 2 : n === 2 || n === 9 || (!drop && n === 14)) {
      const key = n === 14 ? this.bars[(bar + 1) % this.bars.length][0][0] : root
      const len = double || n === 14 ? 1.96 : n === 2 ? 5.88 : 4.65
      m.note(t, 'sub', key, len, 0.265)
      m.note(t, 'growl', key, len, 0.131, m.mix, -11)
      m.note(t, 'drive', key + 12, len * 0.78, 0.09, m.mix, 8)
    }
    if (!drop && (n === 3 || n === 7 || n === 13)) {
      m.note(t, 'tine', (n === 7 ? high : mid) + 12, 1.79, 0.085, m.lead)
      if (bar % 2) m.hit(t, 'tom', 0.156, 0.95 - n * 0.021)
    }
    for (const [at, note, len] of line) {
      if (n !== at) continue
      m.note(t, drop ? 'bowed' : 'saw', note - 12, len, 0.125, m.lead, -6)
      m.note(t, 'hollow', note, len, 0.117, m.lead, 4)
      if (double) m.note(t, 'drive', note, len * 0.73, 0.078)
    }
  },
}
