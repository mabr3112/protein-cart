import { four, riff } from './scores/parts.js'

// Original scores in D minor. Each melody entry is [sixteenth, MIDI note, length].
// The same descending answer (F–E–D) changes rhythm between the two themes.
const dm = [38, 53, 57, 62], bb = [34, 53, 58, 62], gm = [31, 55, 58, 62]
const c = [36, 52, 55, 60], a = [33, 52, 57, 61], eb = [39, 51, 55, 58]
const f = [41, 53, 57, 60], am = [33, 52, 57, 60]

// Night watch. Give the answers a bar to decay into the space between calls.
const watch = [
  [dm, [[2, 57, 2], [5, 62, 4], [10, 65, 2], [12, 64, 3]]],
  [dm, [[1, 62, 6], [11, 57, 2]]],
  [bb, [[3, 58, 3], [7, 62, 2], [10, 65, 4]]],
  [am, [[1, 64, 4], [8, 60, 2], [11, 57, 3]]],
  [dm, [[2, 57, 2], [5, 62, 4], [10, 65, 2], [12, 64, 3]]],
  [bb, [[1, 62, 5], [9, 57, 2], [12, 58, 3]]],
  [gm, [[2, 55, 4], [8, 58, 2], [11, 62, 4]]],
  [a,  [[1, 61, 6], [12, 57, 2]]],
]
const eclipse = [
  [gm, [[0, 62, 6], [8, 67, 3], [12, 65, 2]]],
  [dm, [[1, 64, 2], [4, 65, 4], [11, 62, 3]]],
  [eb, [[0, 63, 5], [7, 62, 2], [10, 58, 4]]],
  [dm, [[2, 57, 7]]],
  [gm, [[0, 62, 4], [7, 58, 3], [12, 55, 3]]],
  [bb, [[2, 53, 4], [8, 57, 2], [11, 58, 3]]],
  [a,  [[0, 61, 5], [7, 64, 2], [10, 67, 4]]],
  [a,  [[1, 64, 2], [5, 61, 6]]],
]
const quiet = [[dm, []], [dm, [[11, 57, 2]]], [bb, [[4, 58, 4]]], [a, [[8, 61, 5]]]]
export const lobby = {
  title: 'Night Watch', style: 'Chiptune nocturne', bpm: 94, steps: 16,
  bars: [...watch, ...quiet, ...watch.slice(4), ...eclipse, ...watch.slice(0, 4), ...quiet],
}

// Redline. An eight-bar hook, a low reply, a climb and a half-time break.
// Chords are voiced explicitly so the melody doesn't jump with the bass.
const hook = [
  [dm, [[0, 69, 3], [3, 69, 2], [6, 62, 2], [8, 65, 3], [11, 64, 2], [14, 62, 2]]],
  [bb, [[0, 65, 6], [7, 62, 1], [8, 65, 2], [10, 69, 2], [12, 70, 3]]],
  [c,  [[0, 67, 3], [3, 67, 2], [6, 60, 2], [8, 64, 3], [11, 62, 2], [14, 60, 2]]],
  [a,  [[0, 61, 5], [6, 64, 2], [8, 69, 5], [14, 67, 2]]],
  [dm, [[0, 69, 3], [3, 69, 2], [6, 62, 2], [8, 65, 3], [11, 64, 2], [14, 62, 2]]],
  [bb, [[0, 70, 5], [6, 69, 2], [8, 65, 3], [12, 62, 3]]],
  [gm, [[0, 67, 4], [5, 65, 2], [8, 62, 3], [12, 58, 4]]],
  [a,  [[0, 57, 3], [4, 61, 2], [6, 64, 4], [12, 61, 2], [14, 64, 2]]],
]
const reply = [
  [dm, [[0, 62, 5], [6, 57, 2], [10, 62, 2], [13, 65, 3]]],
  [dm, [[2, 64, 2], [5, 62, 5], [12, 57, 2]]],
  [eb, [[0, 63, 5], [6, 58, 2], [10, 63, 2], [13, 67, 3]]],
  [dm, [[2, 65, 2], [5, 62, 6], [12, 60, 2], [14, 57, 2]]],
  [bb, [[0, 58, 5], [6, 53, 2], [10, 58, 2], [13, 62, 3]]],
  [gm, [[2, 62, 2], [5, 67, 4], [10, 65, 2], [12, 62, 3]]],
  [a,  [[0, 61, 3], [4, 57, 2], [7, 61, 3], [10, 64, 2], [12, 67, 4]]],
  [a,  [[0, 64, 6], [8, 61, 4]]],
]
const climb = [
  [gm, [[0, 67, 6], [6, 69, 2], [8, 70, 5], [14, 69, 2]]],
  [dm, [[0, 65, 5], [6, 64, 2], [8, 62, 4], [12, 65, 3]]],
  [bb, [[0, 70, 6], [6, 69, 2], [8, 65, 3], [12, 62, 4]]],
  [f,  [[0, 60, 3], [4, 65, 2], [6, 69, 5], [12, 67, 3]]],
  [gm, [[0, 67, 6], [6, 69, 2], [8, 70, 5], [14, 69, 2]]],
  [bb, [[0, 70, 6], [6, 72, 2], [8, 74, 6]]],
  [a,  [[0, 73, 4], [5, 69, 2], [8, 67, 3], [12, 64, 4]]],
  [a,  [[0, 61, 7], [10, 64, 2], [12, 67, 2], [14, 69, 2]]],
]
const breakdown = [
  [dm, [[0, 62, 10]]], [eb, [[0, 63, 7], [10, 58, 5]]],
  [dm, [[0, 57, 6], [10, 53, 4]]], [a, [[0, 52, 8]]],
  ...reply.slice(4),
]
// Keep Redline's repeated fifth, then trap it between E-flat and D.
// The bass ducks out for the snare turn and returns on the pickup.
const pursuit = riff([0, 2, 5, 6, 9, 11, 14, 16], [
  [dm, 69, 69, 63, 62, 65, 64, 62], [eb, 63, 70, 69, 67, 63, 62, 58],
  [dm, 69, 69, 63, 62, 57, 60, 62], [a, 64, 64, 62, 61, 58, 57, 55],
  [gm, 62, 62, 58, 55, 62, 65, 63], [eb, 62, 63, 67, 70, 69, 67, 63],
  [dm, 65, 65, 64, 62, 57, 62, 65], [a, 64, 61, 58, 57, 55, 52, 61],
])
const switchback = {
  title: 'Switchback', style: 'Reverse bass', bpm: 168, steps: 16, echo: [3, 0.13], gain: 0.637,
  bars: [...pursuit, ...reply, ...hook, ...pursuit, ...breakdown, ...reply, ...pursuit,
    ...hook.slice(0, 4), ...pursuit.slice(4)],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const brake = bar >= 32 && bar < 36
    const chase = bar >= 48 || (bar >= 16 && bar < 32)
    const roll = bar % 8 === 7 && n >= 12
    if (brake) {
      if (!n || n === 10) m.hit(t, 'kick', 0.47, 0.93)
      if (n === 8) m.hit(t, 'crunch', 0.31)
      if (n === 1) m.note(t, 'reese', root, 13, 0.31)
    } else four(m, t, n, 1.07)
    if (!n && bar % 8 === 0) m.hit(t, 'wash', 0.105)
    if (roll) {
      if (n !== 12) m.hit(t, 'snare', 0.067 * (n - 11), 0.99 + (n - 12) * 0.15)
    } else if (!brake) {
      if (n % 4 === 2) m.hit(t, n === 10 && bar % 2 ? root + 7 : root, 0.315)
      if (n % 4 === 1 || (chase && n % 4 === 3)) {
        m.note(t, 'acid', n === 15 ? root + 11 : root + 12, 0.93, 0.151)
        m.hit(t, 'hat', 0.057, 1.36)
      }
      if (n === 3 || n === 6 || n === 11) m.chord(t, 'drive', [low, mid], 1.36, 0.066)
      if (chase && n % 4 === 0) m.note(t, 'pluck', [high, mid, low, mid][n / 4] + 12, 1.8, 0.087)
    }
    for (const [at, key, len] of line) if (at === n) {
      m.note(t, brake ? 'reed' : 'stack', key, len * 0.91, 0.172, m.lead)
      m.note(t, 'pulse', key - 12, len * 0.84, 0.115, m.lead, -8)
      if (chase) m.note(t, 'saw', key, len * 0.75, 0.061, m.lead, 12)
    }
  },
}

export const race = {
  overdrive: {
    title: 'Solar Wind', style: 'Hard trance', bpm: 160, steps: 16,
    file: 'music/solar-wind', duration: 180, gain: 1, fallback: switchback,
  },
  title: 'Redline', style: 'Hardbass', bpm: 160, steps: 16,
  bars: [...hook, ...reply, ...climb, ...hook, ...breakdown, ...climb, ...hook, ...hook.slice(0, 4),
    [bb, [[0, 70, 6], [6, 69, 2], [8, 65, 4], [12, 62, 4]]],
    [gm, [[0, 67, 5], [6, 65, 2], [8, 62, 3], [12, 58, 3]]],
    [a, [[0, 61, 3], [3, 64, 2], [6, 67, 2], [8, 69, 6]]],
    [a, [[0, 73, 4], [4, 69, 3], [8, 64, 2], [10, 61, 2]]]],
}
