import { four, riff } from './parts.js'

// F-sharp pedal. Both mixes answer the low semitone pulse with a falling
// C, B, G figure. Keep the tritone hanging over the turn back to bar one.
const pedal = [30], grind = [31], low = [28], split = [36]
const pressure = riff([0, 3, 5, 6, 9, 11, 14, 16], [
  [pedal, 55, 54, 42, 54, 48, 43, 42], [pedal, 55, 54, 42, 54, 48, 47, 43],
  [grind, 55, 54, 43, 55, 54, 48, 47], [pedal, 54, 42, 48, 47, 43, 42, 42],
  [pedal, 55, 54, 42, 54, 48, 43, 42], [low,   52, 48, 40, 52, 48, 47, 43],
  [grind, 55, 54, 43, 55, 54, 48, 47], [pedal, 48, 47, 43, 42, 48, 47, 43],
])
const siren = [
  [pedal, [[0, 60, 6], [7, 59, 2], [10, 55, 5]]],
  [pedal, [[1, 54, 7], [11, 54, 1], [14, 55, 2]]],
  [grind, [[0, 60, 6], [7, 59, 2], [10, 55, 4], [14, 54, 2]]],
  [pedal, [[0, 54, 9], [10, 48, 2], [13, 47, 2]]],
  [low,   [[0, 59, 5], [6, 55, 2], [9, 54, 3], [13, 52, 3]]],
  [low,   [[0, 48, 7], [10, 47, 2], [13, 43, 2]]],
  [grind, [[0, 55, 5], [6, 54, 5], [12, 48, 3]]],
  [split, [[0, 48, 5], [6, 47, 2], [9, 43, 3]]],
]
const fracture = [
  [pedal, [[1, 42, 5], [7, 43, 1], [8, 42, 2], [11, 48, 2], [14, 47, 2]]],
  [pedal, [[1, 42, 2], [3, 42, 1], [6, 43, 3], [10, 42, 5]]],
  [grind, [[1, 43, 5], [7, 48, 1], [8, 47, 2], [11, 43, 4]]],
  [pedal, [[1, 42, 3], [6, 42, 2], [9, 42, 1], [11, 54, 1], [13, 48, 2]]],
  [pedal, [[1, 42, 5], [7, 43, 1], [8, 42, 2], [11, 48, 2], [14, 47, 2]]],
  [low,   [[1, 40, 5], [6, 52, 2], [9, 48, 1], [11, 47, 3]]],
  [grind, [[1, 43, 3], [6, 43, 2], [8, 55, 2], [11, 54, 4]]],
  [pedal, [[1, 42, 5], [6, 48, 2], [8, 47, 2], [10, 43, 2]]],
]

const kicks = [[0, 7, 10], [0, 3, 10, 14], [0, 7, 10, 13], [0, 6, 9]]
const overdrive = {
  title: 'Core Breach', style: 'Dark drum and bass', bpm: 180, steps: 16, echo: [3, 0.22], gain: 0.59,
  bars: [...fracture, ...siren, ...pressure, ...siren, ...fracture, ...pressure, ...siren, ...fracture],
  play(m, t, bar, n, [root], line) {
    const half = (bar >= 24 && bar < 28) || (bar >= 48 && bar < 52)
    const cut = bar % 8 === 7 && n >= 12
    const chase = (bar >= 16 && bar < 24) || bar >= 32
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.15, 0.67)
    if (n === 0 && (half || bar % 4 === 0)) {
      m.note(t, 'siren', bar % 2 ? 66 : 71, 13, 0.061, m.lead)
      m.note(t, 'siren', 54, 15, 0.088, m.mix, -11)
    }
    if (cut) {
      if (bar % 16 === 7) m.hit(t, 'snare', 0.12 + (n - 12) * 0.045, 1.24 - (n - 12) * 0.13)
      else if (n === 12) m.hit(t, 'metal', 0.23, 0.57)
      return
    }
    if (half ? n === 0 || n === 11 : kicks[bar % 4].includes(n)) m.hit(t, 'kick', 0.44, 1.08)
    if (half ? n === 8 : n % 8 === 4) {
      m.hit(t, 'snare', 0.33, 1.09)
      m.hit(t + 0.009, 'crunch', 0.235, 1.23)
      if (chase) m.hit(t + 0.017, 'clap', 0.125, 0.85)
    } else if (!half && (n === 6 || (bar % 2 && n === 15))) m.hit(t, 'snare', 0.085, 1.29)
    if (n % 2 === 0) m.hit(t, n % 4 === 2 ? 'ride' : 'hat', half ? 0.055 : 0.108, n % 4 ? 0.82 : 1.07)
    if (!half && chase && n % 2) m.hit(t, 'shaker', 0.084, n % 4 === 1 ? 1.23 : 0.89)

    // Interlock the syncopated sub with the kick. In half time let the
    // detuned bass ring under the entire descending alarm.
    if (half) {
      if (n === 1) m.note(t, 'reese', root, 14.8, 0.32)
    } else if (n === 1 || n === 6 || n === 11) {
      const len = n === 6 ? 3.65 : 4.7
      m.note(t, 'sub', root, len, 0.28)
      if (chase) m.note(t, 'reese', root + 12, len, 0.119)
    }
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, half ? 'hollow' : 'fm', key, len * 0.95, 0.215, m.lead)
      if (!half && key < 50) m.note(t, 'acid', key + 12, len * 0.85, 0.115, m.lead)
      if (len >= 3) m.note(t, 'reese', key, len, 0.131, m.lead, -7)
      if (half || (bar >= 56 && len >= 2)) m.note(t, 'glass', key + 12, len + 2, 0.107, m.lead)
    }
    if (bar % 4 === 3 && n >= 12) m.hit(t, 'tom', 0.17, 1.47 - (n - 12) * 0.21)
  },
}

export default {
  overdrive,
  title: 'Cinder Pulse', style: 'Industrial acid techno', bpm: 166, steps: 16, echo: [3, 0.19], gain: 0.642,
  bars: [...pressure, ...siren, ...pressure, ...fracture, ...siren, ...pressure, ...fracture, ...pressure],
  play(m, t, bar, n, [root], line) {
    const breakbeat = (bar >= 24 && bar < 28) || (bar >= 52 && bar < 56)
    const double = (bar >= 16 && bar < 24) || (bar >= 32 && bar < 48) || bar >= 56
    const fill = bar % 8 === 7 && n >= 12
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.14, 0.78)
    if (n === 0 && bar % 4 === 2) m.note(t, 'siren', 66, 21, 0.071, m.lead)
    if (n === 0 && bar % 4 === 0) m.note(t, 'reese', 42, 15, 0.146, m.lead)
    if (n % 4 === 2 && double) m.hit(t, 'ride', 0.083, 0.88)
    if (fill) {
      if (bar % 16 === 7) m.hit(t, 'crunch', 0.145 + (n - 12) * 0.041, 1.45 - (n - 12) * 0.18)
      else if (n === 12) m.hit(t, 'kick', 0.47, 0.91)
      return
    }
    if (breakbeat) {
      if (n === 0 || n === 6) m.hit(t, 'kick', 0.45, 0.92)
      if (n === 8) m.hit(t, 'crunch', 0.32, 0.83)
      if (n === 1) m.note(t, 'reese', root, 14, 0.31)
      if (n % 3 === 1) m.hit(t, 'tom', 0.167, 1.45 - 0.048 * n)
    } else {
      four(m, t, n, 0.96)
      if (n % 4 === 1) m.note(t, 'growl', root + 12, 0.88, 0.137)
      if (n % 4 === 2) {
        m.note(t, 'sub', root, 1.95, 0.34)
        m.note(t, 'reese', root + 12, 1.89, 0.166)
      }
      if (double && n % 4 === 3) m.hit(t, 'hat', 0.092, 1.18)
      if (double && (n === 7 || n === 15)) m.hit(t, 'kick', 0.239, 1.16)
    }
    if (n === 3 || n === 9 || n === 14) m.hit(t, 'metal', n === 9 ? 0.093 : 0.155, n === 3 ? 0.79 : 1.28)
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, 'acid', key + 12, len * 0.88, 0.157, m.lead)
      m.note(t, breakbeat ? 'fm' : 'reese', key, len * 0.94, 0.146)
      if (double && len >= 2) m.note(t, 'pulse', key + 12, 0.74, 0.108, m.lead, 9)
    }
  },
}
