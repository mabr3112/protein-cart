import { four, riff } from './parts.js'

// Drop C-sharp. Choke the power chords on the double kicks and let them
// ring over the snare. The break leaves just the low toms and the pedal.
const cs = [37, 44, 49, 56], d = [38, 45, 50, 57], e = [40, 47, 52, 59]
const fs = [30, 42, 49, 54], a = [33, 40, 45, 52], b = [35, 42, 47, 54]
const gs = [32, 39, 44, 51]
const rift = [
  [cs, [[0, 61, 2], [3, 61, 1], [6, 62, 2], [10, 61, 1], [11, 57, 2], [14, 56, 2]]],
  [cs, [[0, 61, 2], [3, 61, 1], [6, 64, 3], [11, 62, 2]]],
  [d,  [[0, 62, 3], [6, 66, 1], [7, 69, 3], [12, 66, 3]]],
  [cs, [[0, 68, 6], [8, 61, 1], [10, 61, 1], [14, 56, 2]]],
  [cs, [[0, 61, 2], [3, 61, 1], [6, 62, 2], [10, 61, 1], [11, 57, 2], [14, 56, 2]]],
  [d,  [[0, 62, 3], [4, 61, 2], [7, 62, 1], [10, 57, 2], [13, 56, 2]]],
  [b,  [[0, 66, 3], [5, 64, 2], [8, 63, 2], [11, 59, 4]]],
  [gs, [[0, 60, 6], [8, 56, 2], [11, 60, 2], [14, 63, 2]]],
]
const torrent = [
  [a,  [[0, 69, 7], [8, 68, 3], [12, 64, 4]]],
  [b,  [[0, 66, 5], [6, 71, 2], [8, 75, 6]]],
  [cs, [[0, 73, 4], [6, 68, 3], [10, 64, 2], [12, 61, 4]]],
  [e,  [[0, 64, 3], [4, 67, 1], [5, 68, 2], [7, 71, 3], [11, 70, 2], [14, 68, 2]]],
  [fs, [[0, 78, 4], [6, 73, 4], [11, 69, 3]]],
  [d,  [[0, 74, 6], [7, 69, 3], [11, 66, 4]]],
  [a,  [[0, 64, 3], [4, 69, 2], [8, 73, 3], [12, 69, 3]]],
  [gs, [[0, 68, 8], [10, 63, 3], [14, 60, 2]]],
]
const rupture = [
  [cs, [[0, 49, 5], [8, 49, 2], [11, 50, 2]]],
  [cs, [[0, 49, 5], [6, 49, 2], [10, 56, 3]]],
  [d,  [[0, 50, 5], [8, 50, 2], [11, 57, 2]]],
  [cs, [[0, 49, 9]]],
  [fs, [[0, 54, 4], [6, 61, 3], [11, 57, 4]]],
  [a,  [[0, 57, 4], [6, 64, 3], [11, 61, 4]]],
  [b,  [[0, 59, 4], [6, 66, 3], [11, 63, 4]]],
  [gs, [[0, 56, 4], [4, 60, 4], [8, 63, 5]]],
]

// Hammers in 3 + 3 + 2. Choke the power chords on the first two
// blows, then let the third ring through the next kick.
const forge = riff([0, 2, 3, 5, 6, 8, 11, 14, 16], [
  [cs, 61, 61, 62, 61, 56, 61, 64, 62], [cs, 61, 56, 61, 56, 57, 56, 52, 49],
  [d, 50, 57, 62, 66, 64, 62, 57, 56], [gs, 56, 56, 57, 56, 51, 56, 60, 63],
  [fs, 66, 66, 64, 62, 61, 57, 61, 62], [d, 62, 61, 57, 54, 57, 62, 66, 64],
  [cs, 61, 61, 62, 61, 56, 61, 68, 67], [gs, 68, 63, 60, 56, 57, 56, 54, 51],
])
const overdrive = {
  title: 'Slag Hammer', style: 'Industrial hardbass', bpm: 170, steps: 16, echo: [2, 0.092], gain: 0.595,
  bars: [...forge, ...rift, ...torrent, ...rupture, ...forge, ...rift, ...rupture.slice(0, 4),
    ...torrent.slice(4), ...forge],
  play(m, t, bar, n, [root, fifth, octave, top], line) {
    const vent = (bar >= 24 && bar < 28) || (bar >= 48 && bar < 52)
    const hammer = n % 8 === 0 || n % 8 === 3 || n % 8 === 6
    if (vent) {
      if (hammer) m.hit(t, 'tom', 0.32, n % 8 === 6 ? 0.78 : 1.16)
      if (n === 8) m.hit(t, 'snare', 0.3, 0.77)
      if (!n) m.note(t, 'reese', root, 15, 0.28)
    } else {
      four(m, t, n, 0.97)
      if (n % 4 === 2) m.hit(t, n === 14 && bar % 2 ? fifth : root, 0.264)
      if (n === 7 || (bar % 2 === 1 && n === 15)) m.hit(t, 'kick', 0.28, 1.34)
      if (n % 4 === 1) m.note(t, 'growl', root, 0.91, 0.19)
    }
    if (hammer) {
      const len = n % 8 === 6 ? 2.45 : 1.12
      m.chord(t, 'drive', [fifth, octave], len, 0.103)
      m.hit(t, 'metal', n % 8 === 6 ? 0.152 : 0.07, n % 8 === 3 ? 1.49 : 0.77)
      if (bar >= 32) m.note(t, 'acid', top, len, 0.102)
    }
    if (bar % 8 === 7 && n >= 12) m.hit(t, 'crunch', 0.097 + (n - 12) * 0.037, 1.34 - (n - 12) * 0.18)
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.134, 0.69)
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, vent ? 'cello' : 'drive', key, len * 0.94, 0.154, m.lead, -8)
      m.note(t, 'saw', key - 12, len, 0.122, m.lead, 4)
      if (len >= 3) m.note(t, 'chime', key + 12, len + 3, 0.099, m.lead)
    }
  },
}

export default {
  overdrive,
  title: 'Fault Line', style: 'Industrial rock', bpm: 162, steps: 16, echo: [2, 0.083], gain: 0.637,
  bars: [...rift, ...torrent, ...rift, ...rupture, ...torrent, ...rupture, ...rift, ...torrent],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const heavy = (bar >= 8 && bar < 16) || (bar >= 32 && bar < 40) || bar >= 56
    const drop = (bar >= 24 && bar < 28) || (bar >= 40 && bar < 44)
    const kick = drop ? n === 0 || n === 6 : [0, 3, 6, 8, 10, 11, 14].includes(n)
    if (kick) {
      m.hit(t, 'kick', n % 2 ? 0.29 : 0.439, 1.07)
      m.note(t, 'bass', root, n === 10 ? 0.9 : 1.94, 0.257)
    }
    if (heavy && (n === 7 || n === 15)) {
      m.hit(t, 'kick', 0.255, 1.16)
      m.note(t, 'growl', root + 1, 0.86, 0.17)
    }
    if (drop ? n === 8 : n === 4 || n === 12) {
      m.hit(t, 'crunch', 0.21, 0.94)
      m.hit(t, 'snare', 0.22, 1.05)
    }
    if (!drop && n % 2 === 0) m.hit(t, 'hat', 0.111, n % 4 === 2 ? 0.94 : 0.57)
    if ((bar % 4 === 3 && n > 11) || (drop && n % 3 === 1)) m.hit(t, 'tom', 0.215, 1.52 - n * 0.053)
    if (n === 0 && bar % 4 === 0) m.hit(t, 'wash', 0.158, 0.79)
    if ((heavy || drop) ? n === 0 || n === 6 || n === 11 : kick) {
      const length = heavy ? 4.66 : drop ? 2.92 : n === 10 ? 0.86 : 1.48
      m.chord(t, 'drive', [low, mid], length, 0.116)
      m.note(t, 'saw', high, length, 0.054, m.mix, -11)
    }
    for (const [at, note, length] of line) {
      if (at !== n) continue
      m.note(t, 'drive', note, length * 0.91, 0.141, m.lead)
      m.note(t, heavy ? 'growl' : 'pulse', note - 12, length, 0.12, m.lead, 9)
    }
  },
}
