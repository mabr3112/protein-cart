import { four, riff } from './parts.js'

// F harmonic minor. Play the subject in short organ notes against a
// held pedal. The answer starts on C and climbs through the suspended fourth.
const fm = [41, 53, 56, 60], db = [37, 53, 56, 61], bbm = [34, 53, 58, 61]
const c = [36, 52, 55, 58], ab = [32, 51, 56, 60], eb = [39, 51, 55, 58]
const gdim = [31, 49, 55, 58], csus = [36, 53, 55, 60], edim = [40, 52, 58, 61]
const subject = [
  [fm,  [[0, 65, 2], [2, 72, 2], [4, 68, 3], [7, 67, 1], [8, 65, 2], [10, 64, 2], [12, 65, 4]]],
  [db,  [[0, 68, 2], [2, 73, 2], [4, 72, 2], [6, 68, 2], [8, 65, 6]]],
  [bbm, [[0, 70, 2], [2, 77, 2], [4, 73, 3], [7, 72, 1], [8, 70, 2], [10, 68, 2], [12, 70, 4]]],
  [c,   [[0, 67, 3], [3, 68, 1], [4, 67, 2], [6, 65, 2], [8, 64, 5], [14, 60, 2]]],
  [fm,  [[0, 65, 2], [2, 72, 2], [4, 68, 3], [7, 67, 1], [8, 65, 2], [10, 68, 2], [12, 72, 4]]],
  [edim,[[0, 76, 3], [3, 73, 1], [4, 70, 2], [6, 67, 2], [8, 64, 2], [10, 61, 2], [12, 58, 4]]],
  [gdim,[[0, 61, 2], [2, 67, 2], [4, 70, 2], [6, 73, 2], [8, 79, 3], [12, 73, 4]]],
  [c,   [[0, 72, 6], [6, 67, 2], [8, 64, 4], [12, 60, 4]]],
]
const answer = [
  [c,   [[0, 72, 2], [2, 79, 2], [4, 76, 3], [7, 74, 1], [8, 72, 4], [12, 67, 3]]],
  [fm,  [[0, 68, 4], [4, 72, 4], [8, 77, 6]]],
  [edim,[[0, 76, 3], [3, 77, 1], [4, 79, 3], [7, 76, 1], [8, 73, 4], [12, 70, 4]]],
  [ab,  [[0, 72, 3], [3, 70, 1], [4, 68, 2], [6, 67, 2], [8, 68, 3], [12, 67, 2], [14, 65, 2]]],
  [db,  [[0, 73, 4], [4, 72, 4], [8, 68, 2], [10, 65, 2], [12, 61, 4]]],
  [bbm, [[0, 65, 4], [4, 70, 2], [6, 73, 2], [8, 77, 4], [12, 73, 4]]],
  [csus,[[0, 72, 4], [4, 77, 4], [8, 79, 3], [12, 77, 4]]],
  [c,   [[0, 76, 8], [8, 72, 3], [12, 67, 2], [14, 64, 2]]],
]
const crypt = [
  [bbm, [[0, 58, 8], [8, 65, 8]]],
  [fm,  [[0, 60, 5], [6, 65, 4], [10, 68, 6]]],
  [gdim,[[0, 67, 8], [8, 61, 8]]],
  [c,   [[0, 64, 12], [12, 60, 4]]],
  [db,  [[0, 61, 6], [6, 65, 2], [8, 68, 4], [12, 73, 4]]],
  [eb,  [[0, 63, 6], [6, 67, 2], [8, 70, 4], [12, 75, 4]]],
  [fm,  [[0, 65, 6], [6, 68, 2], [8, 72, 4], [12, 77, 4]]],
  [c,   [[0, 76, 5], [6, 72, 2], [8, 67, 2], [10, 64, 2], [12, 60, 4]]],
]

// A descending organ subject in F minor. A cello enters behind it
// in stretto, closing from four sixteenths to two on the last pass.
const vault = riff([0, 2, 4, 5, 7, 8, 10, 12, 14, 16], [
  [fm, 72, 68, 67, 65, 64, 65, 60, 65, 68], [edim, 70, 67, 65, 64, 62, 64, 58, 61, 64],
  [bbm, 65, 61, 60, 58, 57, 58, 53, 58, 61], [c, 64, 67, 70, 68, 67, 64, 60, 61, 64],
])
const nave = riff([1, 4, 6, 8, 11, 12, 14, 16], [
  [db, 65, 68, 73, 72, 68, 65, 61], [bbm, 65, 70, 73, 77, 75, 73, 70],
  [gdim, 67, 70, 73, 70, 67, 65, 61], [c, 60, 64, 67, 70, 68, 67, 64],
])
const overdrive = {
  title: 'The Pursuing Voice', style: 'Organ hard trance', bpm: 155, steps: 16, echo: [3, 0.12], gain: 0.61,
  bars: [...vault, ...nave, ...subject, ...answer, ...vault, ...subject.slice(4), ...crypt,
    ...answer, ...nave, ...vault, ...subject.slice(0, 4), ...vault],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const breakdown = bar >= 32 && bar < 38
    const delay = bar < 24 ? 4 : bar < 48 ? 3 : 2
    if (!breakdown) {
      four(m, t, n, 0.99)
      if (n % 4 === 2) m.note(t, 'sub', root, 2.19, 0.268)
      if (n % 2 === 1) m.note(t, 'acid', n % 4 === 1 ? root + 12 : root, 0.94, 0.176)
      if (n % 4 === 3 && bar >= 16) m.hit(t, 'hat', 0.059, 1.24)
    } else {
      if (!n || n === 9) m.hit(t, 'kick', 0.414, 0.85)
      if (n === 8) m.hit(t, 'tom', 0.231, 0.94)
      if (n === 2) m.note(t, 'reese', root, 12.7, 0.229)
    }
    if (!n) {
      m.chord(t, 'bowed', [mid, high], 15.6, 0.053)
      if (bar % 8 === 0) m.hit(t, 'wash', 0.123, 0.83)
    }
    if (bar % 8 === 7 && n >= 12) m.hit(t, 'snare', 0.052 + 0.027 * (n - 12), 1.26)
    if (!breakdown && (n === 2 || n === 10)) m.chord(t, 'pluck', [low, mid], 3.4, 0.093)
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, 'organ', key, len * 0.92, 0.143, m.lead)
      if (bar >= 40) m.note(t, 'saw', key, len * 0.85, 0.066, m.lead, -7)
    }
    const previous = n < delay ? this.bars[(bar + this.bars.length - 1) % this.bars.length][1] : line
    for (const [at, key, len] of previous) if ((at + delay) % 16 === n) {
      m.note(t, 'cello', key - 12, len * 0.96, 0.184, m.lead)
    }
  },
}

export default {
  overdrive,
  title: 'Proton Pump', style: 'Baroque trance', bpm: 146, steps: 16, echo: [4, 0.197],
  bars: [...subject, ...answer, ...subject, ...crypt, ...answer, ...crypt.slice(4), ...subject.slice(4), ...answer],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const pedals = bar >= 24 && bar < 28
    const forte = bar >= 32 || (bar >= 8 && bar < 16)
    if (!pedals && n % 4 === 0) m.hit(t, 'kick', 0.437, 1.1)
    if (n % 4 === 2) {
      m.note(t, 'pulse', root, 1.86, 0.244)
      if (!pedals) m.hit(t, 'hat', 0.103, 0.78)
    }
    if (n % 8 === 4 && !pedals) m.hit(t, 'clap', 0.165)
    if (!pedals && n % 4 === 3) m.note(t, 'growl', n === 15 ? root + 7 : root, 0.93, 0.124)
    if (!pedals && n % 8 === 4) m.hit(t, 'snare', 0.121, 0.87)
    if (n === 0) {
      m.note(t, 'organ', root, 15.95, 0.105)
      m.chord(t, 'bowed', [mid, high], 14, 0.048)
    }
    if (n % 2 && !pedals) {
      const broken = [low, high, mid, low + 12, high, mid, low, mid]
      m.note(t, 'pluck', broken[(n - 1) / 2], 1.91, forte ? 0.129 : 0.089)
    }
    if (bar % 8 === 7 && n >= 12) m.hit(t, 'snare', 0.038 * (n - 10), 1.1)
    for (const [at, note, length] of line) {
      if (n !== at) continue
      m.note(t, 'organ', note, length * 0.89, 0.133, m.lead)
      m.note(t, 'organ', note - 12, length, 0.061, m.lead, -4)
      if (forte) m.note(t, 'reed', note, length * 0.86, 0.065, m.lead, 7)
    }
  },
}
